import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {apply,folio,housekeepingSchedule,preview,seed} from '../src/demo-store.js';
import {Store} from '../server/store.js';

const propertyId='TEST-KL',start='2027-03-31',move='2027-04-01',end='2027-04-02';
const room=n=>propertyId+'-R'+n;
const booking={type:'create',propertyId,start,end,productId:'room',gender:'any',
  roomTypeId:'TEST-KL-legacy-room-any',nightly:12000,guest:'TEST moved guest',date:move};
const assigned={type:'assign',propertyId,date:move,fromDate:move,resourceId:room(2),reason:'TEST move'};
const box={type:'box_stays',propertyId,date:move,orderIds:['stay'],reason:'TEST box'};
const restore={...box,type:'restore_stays',reason:'TEST restore',autoAssign:false};
const send=(s,c)=>apply(s,{id:randomUUID(),at:move+'T02:00:00Z',...c});
const book=(s,id,n)=>send(s,{...booking,id,resourceId:room(n)});
const split=()=>send(book(seed(),'stay',1),{...assigned,orderId:'stay'});
const plans=s=>preview(s,propertyId).filter(r=>r.demandId==='stay');
const jobs=(s,date=end)=>housekeepingSchedule(s,propertyId,date);

test('automatic assignment of a legacy unassigned stay never reactivates pre-box room segments',()=>{
  const original=split();
  let s=send(send(original,box),restore);
  s=book(book(s,'current-room-one',1),'current-room-two',2);
  s.orders[0].roomSegments=structuredClone(original.orders[0].roomSegments);
  s=send(s,{type:'business_date_init',propertyId,date:start});
  const [claim]=plans(s);
  const after=send(s,{type:'night_audit_handle_all',propertyId,at:start+'T02:00:00Z'});
  const old=after.orders.find(r=>r.id==='stay');
  assert.equal(old.status,'checked_in');
  assert.equal(old.resourceId,claim.resourceId);
  assert.equal(old.roomSegments,undefined);
  assert.deepEqual(plans(after).map(x=>x.resourceId),[claim.resourceId]);
  assert.deepEqual(folio(old),folio(s.orders[0]));
  assert.deepEqual(s.orders[0].roomSegments,original.orders[0].roomSegments);
});

test('unassigned restoration reserves a continuous room type without fixing either former segment or changing payments',()=>{
  let s=split();
  for(const [kind,amount] of [['payment',12000],['deposit_in',3500]]){
    s=send(s,{type:'payment',propertyId,date:move,orderId:'stay',kind,amount,method:'cash'});
  }
  const original=structuredClone(s.orders[0]);
  assert.deepEqual(plans(s).map(p=>p.resourceId),[room(1),room(2)]);
  assert.deepEqual(jobs(s),[{resourceId:room(2),taskType:'checkout'}]);
  const held=send(s,box);
  assert.deepEqual(plans(held),[]);
  assert.deepEqual(jobs(held),[]);
  const released=send(held,restore);
  assert.equal(released.orders[0].resourceId,null);
  assert.equal(released.orders[0].roomSegments,undefined);
  assert.deepEqual(jobs(released),[]);
  const replacement=book(book(released,'first',1),'second',2);
  const [claim]=plans(replacement);
  assert.equal(plans(replacement).length,1);
  assert(![room(1),room(2)].includes(claim.resourceId));
  assert.deepEqual([claim.start,claim.end],[start,end]);
  assert.deepEqual(replacement.orders[0].transactions,original.transactions);
  assert.deepEqual(folio(replacement.orders[0]),folio(original));
  assert.deepEqual(replacement.orders[0].history,original.history);
  assert.deepEqual(replacement.audit.find(a=>a.type==='assign').stayChange.after.roomSegments,original.roomSegments);
  assert.deepEqual(s.orders[0],original);
});

test('automatic restoration after both previous rooms were sold uses the new room for both nights and cleaning',()=>{
  let s=send(split(),box);
  s=book(book(s,'first',1),'second',2);
  s=send(s,{...restore,autoAssign:true});
  const allocated=s.orders[0].resourceId;
  assert(allocated&&![room(1),room(2)].includes(allocated));
  assert.equal(s.orders[0].inventoryHistory.at(-1).toResourceId,allocated);
  assert.deepEqual(plans(s).map(p=>[p.start,p.end,p.resourceId]),[[start,end,allocated]]);
  for(const [date,type] of [[move,'stayover'],[end,'checkout']]){
    assert.deepEqual(jobs(s,date).filter(j=>j.resourceId===allocated),[{resourceId:allocated,taskType:type}]);
  }
});

test('legacy boxed and restored stays with stale segments are handled without mutating saved snapshots',()=>{
  const active=split(),legacy=send(active,box);
  legacy.orders[0].roomSegments=structuredClone(active.orders[0].roomSegments);
  const before=structuredClone(legacy);
  const rebooked=book(legacy,'other',1);
  const restored=send(rebooked,{...restore,autoAssign:true});
  assert.notEqual(restored.orders[0].resourceId,room(1));
  assert.equal(restored.orders[0].roomSegments,undefined);
  assert.deepEqual(legacy,before);
  rebooked.orders[0].inventoryStatus='reserved';
  const saved=structuredClone(rebooked);
  const claim=plans(rebooked);
  assert.equal(claim.length,1);
  assert.notEqual(claim[0].resourceId,room(1));
  assert.deepEqual(rebooked,saved);
});

test('a full room type rejects a whole restoration batch and keeps both original box histories',()=>{
  const orderIds=['stay','second'];
  let s=send(book(split(),'second',3),{...box,orderIds});
  for(let i=1;i<=10;i++)s=book(s,'taken-'+i,i);
  const before=structuredClone(s);
  for(const autoAssign of [true,false]){
    assert.throws(()=>send(s,{...restore,orderIds,autoAssign}),/continuous allocation/);
    assert.deepEqual(s,before);
  }
});

test('SQLite replays restoration once, preserving the move audit, new claims and room type isolation',t=>{
  const store=new Store(':memory:');
  t.after(()=>store.close());
  store.seedTestProperties();
  const account=role=>store.createUser({username:'test-box-'+role,password:randomUUID(),role,propertyIds:[propertyId]});
  const admin=account('admin'),limited=account('viewer');
  const request=command=>({command,key:randomUUID(),expectedRevision:store.read(admin).revisions[propertyId]});
  const execute=command=>store.command(admin,request(command));
  const bed=store.read(admin).resources.find(r=>r.id==='TEST-KL-B1');
  const role=execute({type:'role_save',propertyId,name:'TEST beds',actions:['clean','restore_stays'],roomTypeIds:[bed.roomTypeId]});
  execute({type:'member_save',propertyId,username:limited.username,propertyRoles:{[propertyId]:role.id}});
  const {id}=execute({...booking,resourceId:room(1)});
  execute({...assigned,orderId:id});
  const segments=store.read(admin).orders.find(o=>o.id===id).roomSegments;
  execute({...box,orderIds:[id]});
  execute({...booking,resourceId:room(1)});
  const req=request({...restore,orderIds:[id],autoAssign:true});
  assert.throws(()=>store.command(limited,req),/room_type_scope/);
  store.command(admin,req);
  assert.equal(store.command(admin,req).replayed,true);
  const full=store.read(admin),stay=full.orders.find(o=>o.id===id);
  assert.equal(full.revisions[propertyId],req.expectedRevision+1);
  assert.notEqual(stay.resourceId,room(1));
  assert.deepEqual(full.audit.find(a=>a.type==='assign'&&a.orderId===id).stayChange.after.roomSegments,segments);
  assert.equal(full.audit.filter(a=>a.type==='restore_stays').length,1);
  const claims=store.db.prepare('SELECT atom, night FROM claims WHERE property_id=? AND owner=?').all(propertyId,id);
  assert.equal(claims.length,48);
  assert(claims.every(c=>c.atom===stay.resourceId));
  assert.deepEqual(new Set(claims.map(c=>c.night.slice(0,10))),new Set([start,move]));
  assert(!JSON.stringify(store.read(limited)).includes(id));
});
