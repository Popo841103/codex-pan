// Every order, payment and property in these tests is local and synthetic.
import assert from 'node:assert/strict';
import test from 'node:test';
import {randomUUID} from 'node:crypto';
import {apply,seed} from '../src/demo-store.js';
import {syncCommand} from '../src/smartorder-sync.js';
import {nobedsSyncCommand} from '../src/nobeds-orders.js';
import {Store} from '../server/store.js';

const propertyId='TEST-KL',roomTypeId=propertyId+'-legacy-room-any',start='2029-01-04',end='2029-01-05';
const at='2029-01-01T06:00:00Z',ref='SYN-PRIMARY',alt='00-SYN-ALT',another='SYN-EXTRA';
const room=n=>({roomOrderNum:n,roomSerialNum:'R0'+n,status:40,checkInTime:start,checkOutTime:end,roomTotalAmount:180});
const input=(over={})=>({orderNum:'H1',channelName:'Booking.com',channelOrderNums:[' '+ref,alt+' ',ref],
  reserveStatus:2,currency:'MYR',totalPaidAmount:80,accomOrderInfos:[room(1)],...over});
const smart=(state,over)=>syncCommand(state,propertyId,input(over),'test');
const mirror=(state,over)=>apply(state,{...smart(state,over).command,id:randomUUID(),at});
const nb=(state,over={})=>nobedsSyncCommand(state,propertyId,{order_id:181,room_id:71,checkin:start,
  checkout:end,total:180,prepay:80,referral:'Booking.com',referral_order_id:alt,status:'confirmed',...over},
  {71:roomTypeId},'test');
const create={type:'create',id:'local',propertyId,guest:'TEST',productId:'room',gender:'any',
  start,end,roomTypeId,nightly:16000,at,source:'booking',channelOrderId:alt};
const desk={...create,type:'create_reservation',mode:'reserve',autoAssign:false,date:start,bookingKind:'individual',
  stays:[{...create,occupants:[{name:'TEST',gender:'any'}]}]};
const accounts=s=>s.orders.map(o=>[o.id,o.channelOrderId,o.resourceId,o.status,o.transactions]);
const issue=r=>assert.deepEqual([r.command,r.problems.map(x=>x.code)],[null,['channel_reference_conflict']]);
const withRooms={accomOrderInfos:[room(1),room(2)]};

test('later desk, edit or CSV cannot post a second stay or payment using a parent’s alternate reference',()=>{
  const s=mirror(seed(),withRooms),before=structuredClone(s);
  assert.deepEqual(s.orders.map(o=>o.channelOrderId),[ref,ref]);
  for(const c of [create,desk,{...create,source:'other'}])assert.throws(()=>apply(s,c),/duplicate_channel/);
  const csv={type:'import_batch',propertyId,id:'TEST-1',importId:'TEST-CSV',kind:'bookings',
    fileName:'synthetic.csv',part:1,parts:1,at,rows:[{row:2,commands:[{...create,id:'TEST-CSV-1'},
      {type:'payment',id:'TEST-CSV-2',orderId:'TEST-CSV-1',amount:8000,kind:'payment',method:'cash'}]}]};
  assert.throws(()=>apply(s,csv),/import_row:2:duplicate_channel/);
  const fresh=apply(s,{...create,channelOrderId:another});
  assert.throws(()=>apply(fresh,{...create,type:'edit',id:'edit',orderId:create.id}),/duplicate_channel/);
  assert.deepEqual(s,before);
  for(const c of [{...create,source:'agoda'},{...create,channelOrderId:alt.toLowerCase()},
    {...create,channelOrderId:alt.slice(2)}])assert.equal(apply(s,c).orders.length,3);
});

test('same secondary number cannot cross providers, including after cancellation, release or lost source',()=>{
  const s=mirror(seed());
  for(const snapshot of [s,apply(s,{type:'external_release',propertyId,provider:'smartorder',id:'handoff',at,confirm:'RELEASE'}),
    mirror(s,{totalPaidAmount:0,accomOrderInfos:[{...room(1),status:50}]})]){
    const before=structuredClone(snapshot);
    for(const status of ['confirmed','cancelled']){
      const result=nb(snapshot,{status});
      assert.equal(result.command,null);
      assert.deepEqual(result.duplicates.map(r=>r.existing),[snapshot.orders[0].id]);
      assert.ok(result.reviews[0].fields.includes('reference'));
      assert(!JSON.stringify(result.comparison).includes(alt));
    }
    issue(smart(snapshot,{orderNum:'H2',channelOrderNums:[alt],accomOrderInfos:[room(2)]}));
    issue(smart(snapshot,{orderNum:'H2',channelOrderNums:[another,alt],channelName:'Hotels.com'}));
    assert.ok(smart(snapshot,{orderNum:'H2',channelOrderNums:[alt],channelName:'Agoda'}).command);
    assert.ok(nb(snapshot,{referral:'Agoda'}).command);
    assert.deepEqual(snapshot,before);
  }
});

test('remember new parent references without treating them as room assignments or changing the receipt',()=>{
  const one=mirror(seed(),{channelOrderNums:[ref]});
  const many=mirror(one),ledger=accounts(one);
  assert.deepEqual(accounts(many),ledger);
  assert.throws(()=>mirror(many,{channelOrderNums:[alt,ref,alt]}),/external_unchanged/);
  const added=mirror(many,{...withRooms,channelOrderNums:[ref,another]});
  assert.equal(added.orders.length,2);
  assert.deepEqual(accounts(added)[0],ledger[0]);
  assert.deepEqual(added.orders[1].transactions,[]);
  for(const id of [ref,alt,another]){
    assert.equal(nb(added,{referral_order_id:id}).command,null);
    assert.throws(()=>apply(added,{...create,channelOrderId:id}),/duplicate_channel/);
  }
  assert.throws(()=>mirror(added,{...withRooms,channelOrderNums:[]}),/external_unchanged/);
});

test('adding a new conflicting number to a known stay requires review even without a new room',()=>{
  const s=mirror(seed(),{channelOrderNums:[ref]});
  const local=apply(s,create),before=structuredClone(local);
  issue(smart(local,{}));
  assert.deepEqual(local,before);
  assert.ok(smart(local,{channelOrderNums:[ref],accomOrderInfos:[{...room(1),checkOutTime:'2029-01-06'}]}).command);
});

test('shared apply rechecks a translated command against current aliases before inventory or accounting changes',t=>{
  const store=new Store(':memory:');t.after(()=>store.close());store.seedTestProperties();
  const user=store.createUser({username:'synthetic-duplicate-test',password:randomUUID(),role:'admin',propertyIds:[propertyId]});
  const data=()=>store.db.prepare('SELECT body,revision FROM properties WHERE id=?').get(propertyId);
  const run=command=>store.command(user,{command,expectedRevision:data().revision,key:randomUUID()});
  const raw=JSON.parse(data().body),beforeAlias=nb(raw).command,second=smart(raw,{orderNum:'H2',channelOrderNums:[alt],accomOrderInfos:[room(2)]}).command;
  const result=run(smart(raw,{}).command);
  assert(!JSON.stringify(result).includes(alt));
  assert.equal(JSON.parse(data().body).orders.length,1);
  const counts=()=>['claims','audit','receipts'].map(table=>store.db.prepare('SELECT count(*) AS n FROM '+table).get().n);
  const before=data(),summary=counts();
  assert(!JSON.stringify(store.read(user)).includes(alt));
  assert(!JSON.stringify(store.db.prepare('SELECT * FROM audit').all()).includes(alt));
  for(const c of [beforeAlias,second,create,desk]){
    assert.throws(()=>run(c),e=>e.status===400&&/duplicate_channel|channel_reference_conflict/.test(e.message));
    assert.deepEqual(data(),before);assert.deepEqual(counts(),summary);
  }
});

test('a SmartOrder number without channel attribution cannot be claimed at the desk or by another provider',()=>{
  for(const channelName of [undefined,'','   ']){
    const s=mirror(seed(),{channelName});
    assert.equal(s.orders.length,1);
    const frozen=structuredClone(s);
    for(const key of [ref,alt]){
      for(const entry of [create,desk])assert.throws(()=>apply(s,{...entry,channelOrderId:key}),/duplicate_channel/);
      issue(smart(s,{orderNum:'H2',channelOrderNums:[key],accomOrderInfos:[room(2)]}));
      const replay=nb(s,{referral_order_id:key});
      assert.equal(replay.command,null);
      assert.equal(replay.duplicates[0].existing,s.orders[0].id);
      assert.ok(replay.reviews[0].fields.includes('reference'));
    }
    const released=apply(s,{type:'external_release',propertyId,provider:'smartorder',id:'handoff',at,confirm:'RELEASE'});
    assert.throws(()=>apply(released,create),/duplicate_channel/);
    assert.deepEqual(s,frozen);
  }
});

test('an explicitly direct source remains distinct from a known OTA on the same number',()=>{
  const s=mirror(seed(),{channelName:'Direct'});
  assert.equal(apply(s,create).orders.length,2);
  assert.ok(nb(s).command);
  assert.ok(smart(s,{orderNum:'H2',channelOrderNums:[alt],accomOrderInfos:[room(2)]}).command);
  assert.throws(()=>apply(s,{...create,source:'direct'}),/duplicate_channel/);
});

test('missing mirror attribution cannot bypass a later preflight or a translated command check',t=>{
  const store=new Store(':memory:');t.after(()=>store.close());store.seedTestProperties();
  const actor=store.createUser({username:'synthetic-unknown-refs',password:randomUUID(),role:'admin',propertyIds:[propertyId]});
  const data=()=>store.db.prepare('SELECT revision,body FROM properties WHERE id=?').get(propertyId);
  const write=command=>store.command(actor,{command,key:randomUUID(),expectedRevision:data().revision});
  const before=JSON.parse(data().body);
  const stale=nb(before).command;
  const missing=smart(before,{channelName:''}).command;
  write(missing);
  const prior=data();
  for(const channelOrderId of [ref,alt]){
    assert.throws(()=>store.checkImportReferences(actor,{propertyId,expectedRevision:prior.revision,
      rows:[{row:11,channelOrderId,source:'booking'}]}),/import_row:11:duplicate_channel/);
  }
  assert.throws(()=>write(stale),/channel_reference_conflict/);
  assert.deepEqual(data(),prior);
  const manual=apply(seed(),create);
  const initial=structuredClone(manual);
  assert.throws(()=>apply(manual,{...missing,at,id:'late'}),/channel_reference_conflict/);
  assert.deepEqual(manual,initial);
});

test('reject malformed secondary references and retain exact valid numeric references as text',()=>{
  for(const bad of ['ALT\nID','\x00',{}]){
    const result=smart(seed(),{channelOrderNums:[ref,bad]});
    assert.equal(result.command,null);
    assert.equal(result.problems[0].code,'order_shape');
  }
  const s=mirror(seed(),{channelOrderNums:[ref,725]});
  assert.throws(()=>apply(s,{...create,channelOrderId:'725'}),/duplicate_channel/);
  assert.equal(apply(s,{...create,channelOrderId:'0725'}).orders.length,2);
});

test('a bad email cannot enter through single-room creation or edit, but a historical value stays editable',()=>{
  const s=seed();
  for(const email of ['wrong','a@@example.com','a b@c.com']){
    assert.throws(()=>apply(s,{...create,email}),/invalid_email/);
  }
  const first=apply(s,{...create,email:'test@example.test'});
  const cmd={...create,type:'edit',id:'edit',orderId:create.id,notes:'note'};
  assert.throws(()=>apply(first,{...cmd,email:'bad'}),/invalid_email/);
  first.orders[0].email='historic-unverified';
  for(const patch of [{},{email:'historic-unverified'},{email:''},{email:'new@example.test'}]){
    const out=apply(first,{...cmd,...patch});
    assert.equal(out.orders[0].email,patch.email??'historic-unverified');
    assert.equal(out.orders[0].notes,'note');
  }
});

test('property-wide CSV preflight returns just a row error for a secondary number, without emitting a receipt',t=>{
  const store=new Store(':memory:');t.after(()=>store.close());store.seedTestProperties();
  const user=store.createUser({username:'test-refs-admin',password:randomUUID(),role:'admin',propertyIds:[propertyId,'TEST-PG']});
  const desk=store.createUser({username:'test-refs-front',password:randomUUID(),role:'viewer',propertyIds:[propertyId]});
  const data=(id=propertyId)=>store.db.prepare('SELECT revision,body FROM properties WHERE id=?').get(id);
  const send=command=>store.command(user,{key:randomUUID(),expectedRevision:data().revision,command:{...command,propertyId}});
  send(smart(JSON.parse(data().body),{}).command);
  const role=send({type:'role_save',name:'TEST rooms only',actions:['create'],roomTypeIds:[roomTypeId]});
  const update=()=>send({type:'member_save',username:'test-refs-front',propertyRoles:{[propertyId]:role.id}});
  const check=(actor,rows,id=propertyId,expectedRevision=data(id).revision)=>
    store.checkImportReferences(actor,{propertyId:id,expectedRevision,rows});
  const first={row:2,channelOrderId:'NEW',source:'booking'},last={row:52,channelOrderId:alt,source:'booking'};
  const counts=()=>['claims','audit','receipts'].map(tab=>store.db.prepare('SELECT count(*) AS n FROM '+tab).get().n);
  const before=data(),old=counts();
  assert.deepEqual(check(user,[first]),{checked:1,revision:before.revision});
  assert.throws(()=>check(user,[first,last]),e=>e.status===400&&e.message==='import_row:52:duplicate_channel');
  assert.throws(()=>check(user,[first,{...first,row:3}]),/import_row:3:duplicate_channel/);
  assert.deepEqual(check(user,[{...last,source:'agoda'}]),{checked:1,revision:before.revision});
  assert.equal(check(user,[last],'TEST-PG').checked,1);
  assert.throws(()=>check(user,[last],propertyId,before.revision-1),e=>e.status===409&&e.message==='stale_revision');
  for(const rows of [[],[null],[{...first,guest:'test'}],[{...first,row:0}],[{...first,source:[]}],
    [{...first,channelOrderId:'  '}],Array(501).fill(first)]){
    assert.throws(()=>check(user,rows),e=>e.status===400&&e.message==='input');
  }
  assert.throws(()=>check(desk,[first]),e=>e.status===403&&e.message==='forbidden');
  assert.throws(()=>check(desk,[last],'TEST-PG'),e=>e.status===403);
  assert.deepEqual(counts(),old);assert.deepEqual(data(),before);
  update();
  assert.throws(()=>check(desk,[last]),e=>e.status===403&&e.message==='room_type_scope');
  store.db.prepare('UPDATE users SET active=0 WHERE id=?').run(user.id);
  assert.throws(()=>check(user,[first]),e=>e.status===403||e.status===401);
});
