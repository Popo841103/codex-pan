import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {apply, seed, preview, directoryEntries,hourlyInventory} from '../src/demo-store.js';
import {InventoryConflict} from '../src/inventory.js';
import {Store} from '../server/store.js';

const propertyId='TEST-PG', first='TEST-PG-R1', second='TEST-PG-R2';
const date='2028-02-25', prior='2028-02-26', arrival='2028-02-27', handoff='2028-02-28', after='2028-02-29';
const at=date+'T03:00:00Z';
const send=(s,type,fields={})=>apply(s,{id:randomUUID(),actor:'TEST',propertyId,date,at,type,...fields});
const fixture=()=>send(seed(),'business_date_init');
function request(s,room,start,end,changes={}){
  const r=s.resources.find(r=>r.id===room);
  return {propertyId:r.propertyId,type:'create_reservation',mode:'reserve',bookingKind:'individual',autoAssign:false,
    guest:'TEST handoff',date,stays:[{resourceId:room,roomTypeId:r.roomTypeId,productId:r.productId,gender:'any',
      start,end,arrivalTime:'09:00',departureTime:'12:00',adults:1,occupants:[{name:'TEST',gender:'any'}],...changes}]};
}
const reserve=(s,...args)=>send(s,'create_reservation',request(s,...args));
const priorStay=s=>reserve(s,first,arrival,handoff,{arrivalTime:'15:00'});

test('hour grid does not advertise a slot before the actual checkout minute',()=>{
  const s=reserve(fixture(),first,arrival,handoff,{departureTime:'12:01'});
  const original=structuredClone(s);
  const times=hourlyInventory(s,propertyId,handoff,first);
  assert.equal(times[11].status,'reserved');
  assert.equal(times[12].status,'reserved');
  assert.equal(times[13].status,'available');
  assert.equal(hourlyInventory(s,propertyId,handoff,second)[11].status,'available');
  assert.deepEqual(s,original);
  const exact=hourlyInventory(priorStay(fixture()),propertyId,handoff,first);
  assert.equal(exact[12].status,'available');
});

test('departure-day hourly stay cannot overlap a confirmed overnight stay in either booking order',()=>{
  const s=fixture(),roomTypeId=s.resources.find(r=>r.id===first).roomTypeId;
  const base=send(s,'directory_entry_save',{kind:'hourly',name:'TEST hours',roomTypeId,
    minHours:1,maxHours:4,unitHours:1,baseAmount:1000,unitAmount:500});
  const hourlyId=directoryEntries(base,propertyId,'hourly')[0].entryId;
  const timed=(state,startTime)=>send(state,'create_hourly',{guest:'TEST hours',resourceId:first,
    hourlyId,usageDate:handoff,startTime,hours:2});
  assert.throws(()=>timed(priorStay(base),'09:00'),InventoryConflict);
  assert.throws(()=>priorStay(timed(base,'09:00')),InventoryConflict);
  assert.equal(timed(priorStay(base),'12:00').orders.length,2);
  assert.equal(priorStay(timed(base,'12:00')).orders.length,2);
});

test('SQLite rejects a one-minute overlap atomically and permits an exact same-minute handoff',t=>{
  const store=new Store(':memory:');
  t.after(()=>store.db.close());
  store.seedTestProperties();
  const admin=store.createUser({username:'TEST-handoff',password:randomUUID(),role:'admin',propertyIds:[propertyId]});
  const run=(command,expectedRevision)=>store.command(admin,{key:randomUUID(),command,expectedRevision});
  const initial=store.read(admin);
  run(request(initial,first,arrival,handoff,{departureTime:'12:01'}),initial.revisions[propertyId]);
  const before=store.read(admin),revision=before.revisions[propertyId];
  const next=time=>request(before,first,handoff,after,{arrivalTime:time});
  assert.throws(()=>run(next('12:00'),revision),e=>e.status===409&&e.message==='inventory_conflict');
  const unchanged=store.read(admin);
  assert.equal(unchanged.revisions[propertyId],revision);
  assert.deepEqual(unchanged.orders,before.orders);
  assert.deepEqual(unchanged.audit,before.audit);
  run(next('12:01'),revision);
  assert.equal(store.read(admin).orders.length,2);
});

test('unassigned arrival uses the other room and cannot be assigned to the overlapping one',()=>{
  const s=reserve(priorStay(fixture()),first,handoff,after,{resourceId:null});
  const orderId=s.orders.at(-1).id;
  assert.equal(s.orders.at(-1).resourceId,null);
  assert.equal(preview(s,propertyId).find(p=>p.demandId===orderId).resourceId,second);
  assert.throws(()=>send(s,'assign',{orderId,resourceId:first}),InventoryConflict);
  assert.throws(()=>reserve(s,second,handoff,after),InventoryConflict);
  assert.equal(send(s,'assign',{orderId,resourceId:second}).orders.at(-1).resourceId,second);
});

test('a suite cannot take a component room before departure, while another property is unaffected',()=>{
  let s=send(fixture(),'room_type_save',{names:{zh:'TEST',en:'TEST',ms:'TEST'},productId:'suite',gender:'any',maxGuests:4});
  s=send(s,'suite_save',{label:'TEST whole',roomTypeId:s.roomTypes.at(-1).id,roomIds:[first,second]});
  const suite=s.resources.find(r=>r.label==='TEST whole').id;
  s=priorStay(s);
  assert.throws(()=>reserve(s,suite,handoff,after),InventoryConflict);
  assert.equal(reserve(s,suite,handoff,after,{arrivalTime:'12:00'}).orders.length,2);
  assert.equal(reserve(s,'TEST-KL-R1',handoff,after).orders.length,2);
});

test('a room move checks only real arrival and departure, without inventing times at the internal cut',()=>{
  let s=reserve(fixture(),first,arrival,after);
  s=send(s,'assign',{orderId:s.orders[0].id,resourceId:second,fromDate:handoff,reason:'TEST move'});
  assert.throws(()=>reserve(s,first,prior,arrival),InventoryConflict);
  assert.throws(()=>reserve(s,second,after,'2028-03-01'),InventoryConflict);
  s=reserve(s,first,handoff,after);
  s=reserve(s,second,arrival,handoff);
  assert.equal(preview(s,propertyId).length,4);
});

test('legacy stays with no clock and adjacent operational blocks retain the existing day boundary',()=>{
  const legacy=(s,start,end)=>send(s,'create',{guest:'TEST legacy',productId:'room',resourceId:first,gender:'any',start,end});
  const base=fixture();
  assert.equal(reserve(legacy(base,arrival,handoff),first,handoff,after).orders.length,2);
  assert.equal(legacy(priorStay(base),handoff,after).orders.length,2);
  assert.equal(send(priorStay(base),'block',{resourceId:first,start:handoff,end:after,reason:'TEST'}).blocks.length,1);
  assert.throws(()=>legacy(priorStay(base),arrival,handoff),InventoryConflict);
});
