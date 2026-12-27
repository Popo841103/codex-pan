import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {Store} from '../server/store.js';

const kl='TEST-KL', pg='TEST-PG';
const start='2027-08-10',end='2027-08-12';
function setup(t){
  const store=new Store(':memory:');
  t.after(()=>store.close());
  store.seedTestProperties();
  const create=(username,role)=>store.createUser({username,password:randomUUID(),role,propertyIds:[kl,pg]});
  const admin=create('test-scope-admin','admin'),desk=create('test-scope-desk','viewer');
  const send=(command,propertyId=kl)=>store.command(admin,{key:randomUUID(),
    expectedRevision:store.read(admin).revisions[propertyId],command:{propertyId,...command}});
  const units=store.read(admin).resources;
  const [room,bed,other]=['TEST-KL-R1','TEST-KL-B1','TEST-PG-B1'].map(id=>units.find(r=>r.id===id));
  const role=send({type:'role_save',name:'TEST room desk',actions:['create','assign','clean'],roomTypeIds:[room.roomTypeId]});
  send({type:'member_save',username:desk.username,propertyRoles:{[kl]:role.id}});
  const book=(guest,resources)=>{
    const parent=send({type:'create_reservation',date:start,guest,source:'direct',bookingKind:'individual',
      companyName:'',mode:'reserve',autoAssign:false,stays:resources.map(resource=>({
        productId:resource.productId,roomTypeId:resource.roomTypeId,resourceId:resource.id,gender:resource.gender,
        start,end,nightly:10000,adults:1,children:0,infants:0,
        occupants:[{name:'TEST '+resource.label,gender:resource.gender}]
      }))},resources[0].propertyId);
    return store.read(admin).reservations.find(r=>r.id===parent.id);
  };
  return {store,admin,desk,room,bed,other,role,send,book};
}

// Check the serialized read model itself, before a UI or report can omit fields.
function excludes(value,...markers){
  const json=JSON.stringify(value);
  for(const marker of markers)assert.ok(!json.includes(marker),'unexpected out-of-scope value '+marker);
}

test('scoped stays, parents and reception events are independent across two properties',t=>{
  const {store,admin,desk,room,bed,other,book,send}=setup(t);
  const visible=book('TEST visible room',[room]);
  const hidden=book('TEST hidden guest',[bed]);
  const unrestricted=book('TEST second property',[other]);
  const before=store.read(admin),state=store.read(desk);
  assert.deepEqual(state.orders.map(o=>o.id).sort(),[...visible.stayIds,...unrestricted.stayIds].sort());
  assert.deepEqual(state.reservations.map(p=>p.id).sort(),[visible.id,unrestricted.id].sort());
  for(const p of [visible,unrestricted]){
    assert.deepEqual(state.reservations.find(r=>r.id===p.id).stayIds,p.stayIds);
    assert.ok(state.audit.some(a=>a.reservationId===p.id&&a.propertyId===p.propertyId));
    assert.ok(state.receptionHistory.some(a=>a.orderId===p.stayIds[0]));
  }
  excludes(state,hidden.guest,hidden.id,hidden.stayIds[0]);
  assert.ok(before.orders.some(o=>o.id===hidden.stayIds[0]));
  assert.ok(before.audit.some(a=>a.reservationId===hidden.id));
  assert.deepEqual(store.read(admin),before,'scoping must not mutate persisted records or revisions');
  send({type:'member_save',username:desk.username,propertyRoles:{[kl]:'viewer'}});
  const restored=store.read(desk);
  assert.ok(restored.reservations.some(p=>p.id===hidden.id));
  assert.ok(restored.audit.some(a=>a.reservationId===hidden.id));
});

test('room movement snapshots are visible for allowed stays and omitted for other room types',t=>{
  const {store,admin,desk,room,bed,book,send}=setup(t);
  const roomId=book('TEST room',[room]).stayIds[0];
  const bedId=book('TEST bed',[bed]).stayIds[0];
  send({type:'assign',orderId:roomId,resourceId:'TEST-KL-R2',dragDate:start});
  send({type:'assign',orderId:bedId,resourceId:'TEST-KL-B2',dragDate:start});
  const moves=who=>store.read(who).audit.filter(a=>a.type==='assign');
  assert.equal(moves(admin).length,2);
  const allowed=moves(desk);
  assert.deepEqual(allowed.map(a=>a.orderId),[roomId]);
  assert.equal(allowed[0].stayChange.before.resourceId,room.id);
  assert.equal(allowed[0].stayChange.after.resourceId,'TEST-KL-R2');
  excludes(allowed,bedId,bed.id,bed.roomTypeId,'TEST-KL-B2');
  assert.equal(moves(admin).find(a=>a.orderId===bedId).stayChange.after.resourceId,'TEST-KL-B2');
});

test('mixed reservation and box histories expose only permitted children in either ordering',t=>{
  const {store,admin,desk,room,bed,book,send}=setup(t);
  const parent=book('TEST mixed',[bed,room]);
  const [hidden,visible]=parent.stayIds;
  send({type:'box_stays',orderIds:[visible,hidden],reason:'TEST mixed box'});
  send({type:'restore_stays',orderIds:[hidden,visible],reason:'TEST mixed restore',autoAssign:false});
  const full=store.read(admin),state=store.read(desk);
  const mixed=state.reservations.find(r=>r.id===parent.id);
  assert.equal(mixed.partialScope,true);
  assert.deepEqual(mixed.stayIds,[visible]);
  assert.deepEqual(state.orders.map(o=>o.id),[visible]);
  assert.ok(state.receptionHistory.some(a=>a.orderId===visible));
  for(const type of ['box_stays','restore_stays']){
    const original=full.audit.find(a=>a.type===type);
    assert.equal(original.inventoryChange.before.length,2);
    assert.equal(original.inventoryChange.after.length,2);
    const event=state.audit.find(a=>a.type===type);
    if(event){
      assert.deepEqual(event.stayIds,[visible]);
      for(const side of ['before','after'])assert.deepEqual(event.inventoryChange[side].map(row=>row.id),[visible]);
    }
  }
  excludes(state,hidden,'TEST '+bed.label);
  assert.deepEqual(full.reservations.find(r=>r.id===parent.id),parent);
  assert.deepEqual(store.read(admin),full);
});

test('room status logs, physical rooms and blocked atoms follow the local scope for mixed batches',t=>{
  const {store,admin,desk,room,bed,other,send}=setup(t);
  send({type:'bulk_block',resourceIds:[room.id,bed.id],start,end,reason:'TEST mixed maintenance'});
  send({type:'block',resourceId:'TEST-KL-B2',start,end,reason:'TEST hidden reason'});
  send({type:'block',resourceId:other.id,start,end,reason:'TEST other property'},pg);
  const full=store.read(admin),state=store.read(desk);
  const blocks=state.blocks.filter(b=>b.propertyId===kl);
  assert.deepEqual(blocks.flatMap(b=>b.atoms),room.atoms);
  assert.ok(state.physicalRooms.some(r=>r.id===room.roomId));
  assert.ok(state.physicalRooms.some(r=>r.id===other.roomId));
  assert.ok(state.audit.some(a=>a.propertyId===pg&&a.roomStatusRows?.some(r=>r.resourceId===other.id)));
  const batch=state.audit.find(a=>a.type==='bulk_block');
  if(batch){
    assert.deepEqual(batch.resourceIds,[room.id]);
    assert.deepEqual(batch.roomStatusRows.map(r=>r.resourceId),[room.id]);
    if(batch.blockChange)assert.deepEqual(batch.blockChange.after.flatMap(b=>b.atoms),room.atoms);
  }
  excludes(state,bed.id,bed.roomTypeId,bed.roomId,'TEST-KL-B2','TEST hidden reason');
  const original=full.audit.find(a=>a.type==='bulk_block');
  assert.deepEqual(original.resourceIds,[room.id,bed.id]);
  assert.equal(original.roomStatusRows.length,2);
  assert.deepEqual(original.blockChange.after.flatMap(b=>b.atoms),[...room.atoms,...bed.atoms]);
  assert.deepEqual(store.read(admin),full);
});

test('mixed parent payment audit never exposes another room allocation or its combined total',t=>{
  const {store,admin,desk,room,bed,book,send}=setup(t);
  const parent=book('TEST mixed payment',[room,bed]);
  const [visible,hidden]=parent.stayIds;
  const allocations=[{orderId:visible,amount:1000},{orderId:hidden,amount:2100}];
  send({type:'payment_reservation',reservationId:parent.id,method:'cash',amount:3100,allocations});
  const state=store.read(desk);
  assert.equal(state.orders.find(o=>o.id===visible).transactions[0].amount,1000);
  const payment=state.audit.find(a=>a.type==='payment_reservation');
  if(payment){
    assert.notEqual(payment.amount,3100);
    if(payment.allocations)assert.deepEqual(payment.allocations,[allocations[0]]);
  }
  excludes(state.audit,hidden);
  const original=store.read(admin).audit.find(a=>a.type==='payment_reservation');
  assert.equal(original.amount,3100);
  assert.deepEqual(original.allocations,allocations);
});
