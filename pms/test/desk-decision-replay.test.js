// Simulate a lost response by submitting the exact envelope again. No HTTP or persistent store.
import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {Store} from '../server/store.js';

const propertyId='TEST-KL',other='TEST-PG',slug='test-desk-replay',contact='desk@example.invalid';
const from='2028-09-01',to='2028-09-03';
const fails=(fn,status,code)=>assert.throws(fn,e=>e.status===status&&e.message===code);
const decision=(requestId,action='accept')=>({type:'booking_request_decision',requestId,decision:action,
  ...(action==='decline'?{reason:'TEST unable to accept'}:{})});

function setup(t){
  const store=new Store(':memory:');
  t.after(()=>store.close());
  store.seedTestProperties();
  const account=(username,role='operations')=>store.createUser({username,role,password:randomUUID(),propertyIds:[propertyId,other]});
  const admin=account('test-owner','admin'),desk=account('test-desk');
  const snapshot=()=>store.read(admin),revision=()=>snapshot().revisions[propertyId];
  const room=id=>snapshot().resources.find(r=>r.id===id).roomTypeId;
  const roomTypeId=room(propertyId+'-R1'),bedTypeId=room(propertyId+'-B25');
  const envelope=(command,key=randomUUID())=>({key,expectedRevision:revision(),command:{propertyId,...command}});
  const send=command=>store.command(admin,envelope(command));
  send({type:'site_save',enabled:true,slug,roomTypeIds:[],planCodes:[]});
  const ask=(fields={})=>store.submitBookingRequest({slug,roomTypeId,from,to,guests:1,name:'TEST synthetic',contact,language:'en',...fields});
  const counts=()=>['claims','receipts','audit','booking_request_events'].map(table=>store.db.prepare('SELECT COUNT(*) n FROM '+table).get().n);
  return {store,admin,desk,account,snapshot,roomTypeId,bedTypeId,envelope,send,ask,counts};
}

test('accepted multi-room request replays its original receipt even after later revisions, without recreating inventory',t=>{
  const {store,desk,snapshot,envelope,send,ask,counts}=setup(t);
  const request=ask({rooms:2}),input=envelope(decision(request.id));
  const answer=store.command(desk,input);
  assert.equal(answer.requestStatus,'accepted');
  assert.equal(answer.bookingRequestId,request.id);
  send({type:'business_date_init',date:from});
  const before=snapshot(),count=counts();
  assert(before.revisions[propertyId]>answer.revision);
  assert.equal(before.orders.length,2);
  assert.equal(before.reservations.length,1);
  assert.equal(before.bookingRequestEvents.filter(r=>r.action==='accept').length,1);
  assert.deepEqual(store.deskReceipt(desk,propertyId,input.key),{saved:true,revision:answer.revision});
  for(const expectedRevision of [input.expectedRevision,before.revisions[propertyId]]){
    const replay=store.command(desk,{...input,expectedRevision},{beforeApply:()=>assert.fail('a replay must not reach apply')});
    assert.deepEqual(replay,{...answer,replayed:true});
  }
  fails(()=>store.command(desk,envelope(decision(request.id))),409,'request_state');
  assert.deepEqual(snapshot(),before);
  assert.deepEqual(counts(),count);
});

test('an original decision key cannot be reused for another action, request or changed command',t=>{
  const {store,desk,envelope,ask,snapshot}=setup(t);
  const first=ask(),second=ask(),input=envelope(decision(first.id));
  store.command(desk,input);
  const before=snapshot();
  for(const changed of [{...input.command,reason:'changed'},decision(first.id,'decline'),decision(second.id)]){
    fails(()=>store.command(desk,envelope(changed,input.key)),409,'idempotency_mismatch');
  }
  assert.deepEqual(snapshot(),before);
});

test('accept and decline receipts cannot cross accounts or properties, or survive loss of property membership',t=>{
  const {store,desk,account,envelope,ask}=setup(t);
  const colleague=account('test-colleague');
  const inputs=['accept','decline'].map(action=>envelope(decision(ask().id,action)));
  for(const input of inputs){
    const first=store.command(desk,input);
    assert.deepEqual(store.command(desk,input),{...first,replayed:true});
    fails(()=>store.command(colleague,input),409,'request_state');
    fails(()=>store.command(desk,{...input,command:{...input.command,propertyId:other}}),404,'not_found');
    assert.deepEqual(store.deskReceipt(colleague,propertyId,input.key),{saved:false});
    assert.deepEqual(store.deskReceipt(desk,other,input.key),{saved:false});
  }
  store.db.prepare('DELETE FROM user_properties WHERE user_id=? AND property_id=?').run(desk.id,propertyId);
  for(const input of inputs){
    fails(()=>store.command(desk,input),403,'forbidden');
    assert.deepEqual(store.deskReceipt(desk,propertyId,input.key),{saved:false});
  }
});

test('decision replay checks current decision, creation, multi-room scope and active account before returning booking identifiers',t=>{
  const {store,desk,envelope,send,ask,roomTypeId,bedTypeId}=setup(t);
  const request=ask({selections:[roomTypeId,bedTypeId].map(roomTypeId=>({roomTypeId,rooms:1}))});
  const input=envelope(decision(request.id)),answer=store.command(desk,input);
  const actions=['booking_request_decision','create_reservation'];
  const save=(roleId,actions,roomTypeIds=[])=>send({type:'role_save',name:'TEST intake',roleId,actions,roomTypeIds});
  const role=save(null,actions,[roomTypeId]);
  send({type:'member_save',username:desk.username,propertyRoles:{[propertyId]:role.id}});
  fails(()=>store.command(desk,input),403,'room_type_scope');
  save(role.id,['create_reservation']);
  fails(()=>store.command(desk,input),403,'forbidden');
  save(role.id,['booking_request_decision']);
  fails(()=>store.command(desk,input),403,'forbidden');
  save(role.id,actions,[roomTypeId,bedTypeId]);
  assert.deepEqual(store.command(desk,input),{...answer,replayed:true});
  send({type:'member_save',username:desk.username,active:false});
  fails(()=>store.command(desk,input),401,'login_required');
});

test('withdrawn and stale requests cannot be accepted under a fresh key; a failed attempt leaves no receipt',t=>{
  const {store,desk,send,envelope,ask,counts}=setup(t);
  const pending=ask(),withdrawn=ask(),input=envelope(decision(pending.id));
  store.withdrawBookingRequest({slug,reference:withdrawn.reference,contact});
  send({type:'business_date_init',date:from});
  const before=counts();
  fails(()=>store.command(desk,input),409,'stale_revision');
  fails(()=>store.command(desk,envelope(decision(withdrawn.id))),409,'request_state');
  assert.deepEqual(store.deskReceipt(desk,propertyId,input.key),{saved:false});
  assert.deepEqual(counts(),before);
});

test('other desk confirmations replay on the original keys without rechecking the changed booking status',t=>{
  const {store,desk,snapshot,envelope,counts,roomTypeId}=setup(t);
  const commands=[],run=command=>{
    const input=envelope(command),answer=store.command(desk,input);
    commands.push([input,answer]);return answer;
  };
  const orderId=run({type:'create',guest:'TEST synthetic',productId:'room',roomTypeId,resourceId:propertyId+'-R1',
    gender:'any',source:'direct',start:from,end:to,nightly:1000}).id;
  run({type:'checkin',orderId,date:from});
  run({type:'payment',orderId,method:'cash',kind:'payment',amount:2000});
  run({type:'checkout',orderId,date:to});
  run({type:'settle',orderId});
  const before=snapshot(),count=counts();
  for(const [input,answer] of commands)assert.deepEqual(store.command(desk,input),{...answer,replayed:true});
  assert.equal(before.orders[0].transactions.length,1);
  assert.deepEqual(snapshot(),before);
  assert.deepEqual(counts(),count);
});

test('site confirmation replays without republishing, including once a different property has claimed the former slug',t=>{
  const {store,admin,envelope,send,snapshot}=setup(t);
  const input=envelope({type:'site_save',slug,enabled:true,title:{en:'TEST public'}});
  const first=store.command(admin,input);
  const count=()=>store.db.prepare('SELECT count(*) n FROM site_audit').get().n;
  const n=count();
  assert.deepEqual(store.command(admin,input),{...first,replayed:true});
  assert.equal(count(),n);
  send({type:'site_save',slug:'test-second',enabled:false});
  send({type:'site_save',propertyId:other,slug,enabled:true});
  const before=snapshot();
  assert.deepEqual(store.command(admin,input),{...first,replayed:true});
  fails(()=>store.command(admin,envelope({...input.command,enabled:false},input.key)),409,'idempotency_mismatch');
  fails(()=>store.command(admin,envelope(input.command)),409,'site_slug_taken');
  assert.deepEqual(snapshot(),before);
});

test('a role save can be replayed after creation, subsequent edits and deletion without restoring obsolete grants',t=>{
  const {store,admin,envelope,snapshot,send,roomTypeId}=setup(t);
  const input=envelope({type:'role_save',name:'TEST role',actions:['create'],roomTypeIds:[roomTypeId]});
  const first=store.command(admin,input);
  assert.deepEqual(store.command(admin,input),{...first,replayed:true});
  fails(()=>store.command(admin,envelope(input.command)),409,'role_name_taken');
  fails(()=>store.command(admin,envelope({...input.command,actions:['payment']},input.key)),409,'idempotency_mismatch');
  const edit=envelope({...input.command,roleId:first.id,actions:['edit']});
  const changed=store.command(admin,edit);
  send({type:'role_delete',roleId:first.id});
  const before=snapshot();
  assert.deepEqual(store.command(admin,edit),{...changed,replayed:true});
  assert.deepEqual(store.command(admin,input),{...first,replayed:true});
  assert.deepEqual(snapshot(),before);
});

test('role removal can replay but a new key still needs an existing unused role',t=>{
  const {store,admin,desk,envelope,send,snapshot}=setup(t);
  const first=send({type:'role_save',name:'TEST removable',actions:['create']});
  const second=send({type:'role_save',name:'TEST assigned',actions:['edit']});
  send({type:'member_save',username:desk.username,propertyRoles:{[propertyId]:second.id}});
  const input=envelope({type:'role_delete',roleId:first.id}),answer=store.command(admin,input);
  const before=snapshot();
  assert.deepEqual(store.command(admin,input),{...answer,replayed:true});
  fails(()=>store.command(admin,envelope(input.command)),404,'not_found');
  const otherRole={...input.command,roleId:second.id};
  fails(()=>store.command(admin,envelope(otherRole,input.key)),409,'idempotency_mismatch');
  fails(()=>store.command(admin,envelope(otherRole)),409,'role_in_use');
  assert.deepEqual(snapshot(),before);
});

test('a second authorized property cannot reuse a settings receipt even with the same manager and key',t=>{
  const {store,admin,envelope,snapshot}=setup(t);
  const inputs=[];
  const confirm=command=>{
    const input=envelope(command),result=store.command(admin,input);
    inputs.push(input);return result;
  };
  const role=confirm({type:'role_save',name:'TEST shared manager',actions:['memo_save']});
  confirm({type:'role_delete',roleId:role.id});
  confirm({type:'site_save',slug,enabled:false});
  const before=snapshot();
  for(const input of inputs){
    const changed={...input.command,propertyId:other};
    fails(()=>store.command(admin,envelope(changed,input.key)),409,'idempotency_mismatch');
  }
  assert.deepEqual(snapshot(),before);
});

test('setting receipts honor the current actor, membership and permissions before replay',t=>{
  const {store,admin,desk,envelope,send,snapshot}=setup(t);
  const actions=['site_save','role_save','role_delete','member_save','edit'];
  const role=send({type:'role_save',name:'TEST manager',actions});
  send({type:'member_save',username:desk.username,propertyRoles:{[propertyId]:role.id}});
  const inputs=[];
  const confirm=command=>{
    const input=envelope(command),result=store.command(desk,input);
    inputs.push(input);return result;
  };
  const created=confirm({type:'role_save',name:'TEST temporary',actions:['edit']});
  confirm({type:'role_delete',roleId:created.id});
  confirm({type:'site_save',slug,enabled:false});
  send({type:'role_save',roleId:role.id,name:'TEST manager',actions:['edit']});
  const before=snapshot();
  for(const input of inputs){
    fails(()=>store.command(desk,input),403,'forbidden');
    fails(()=>store.command(desk,envelope({...input.command,propertyId:other},input.key)),403,'forbidden');
  }
  fails(()=>store.command(admin,inputs[1]),404,'not_found');
  assert.deepEqual(snapshot(),before);
  store.db.prepare('DELETE FROM user_properties WHERE user_id=? AND property_id=?').run(desk.id,propertyId);
  for(const input of inputs)fails(()=>store.command(desk,input),403,'forbidden');
});
