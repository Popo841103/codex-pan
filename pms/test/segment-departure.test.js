import test from 'node:test';
import assert from 'node:assert/strict';
import {apply,seed,folio,housekeepingStays} from '../src/demo-store.js';
import {overviewQueues} from '../src/dashboard.js';

const propertyId='TEST-KL',start='2028-02-27',today='2028-02-28',later='2028-02-29',end='2028-03-01';
const [r1,r2,r3]=[1,2,3].map(i=>propertyId+'-R'+i);
const applyAt=(s,type,fields={},date=today)=>apply(s,{propertyId,type,orderId:'A',date,at:date+'T02:00:00Z',...fields});
const stay=(s,id='A')=>s.orders.find(o=>o.id===id);
const room=(s,id)=>s.resources.find(r=>r.propertyId===propertyId&&r.id===id);
const create=(s,id,resourceId,day)=>applyAt(s,'create',{id,guest:'TEST '+id,productId:'room',resourceId,start:day,end,nightly:10000,gender:'any'},day);
const checkout=s=>applyAt(s,'checkout',{earlyChoice:'keep',confirmed:true});
const pay=s=>applyAt(s,'payment',{id:'cash',kind:'payment',amount:30000,method:'cash'});
function movedToday(){
  let s=applyAt(create(seed(),'A',r1,start),'checkin',{},start);
  s=applyAt(s,'assign',{resourceId:r2,fromDate:today,reason:'TEST move'});
  s=applyAt(s,'clean',{resourceId:r1});
  s=applyAt(create(s,'B',r1,today),'checkin',{orderId:'B'});
  return pay(s);
}
test('early checkout on the move date cleans the occupied room while keeping the earlier billed night',()=>{
  const before=movedToday(),after=checkout(before),a=stay(after);
  assert.equal(room(after,r1).cleaning,'clean','do not dirty the room now occupied by B');
  assert.equal(room(after,r2).cleaning,'dirty');
  assert.equal(a.resourceId,r2);
  assert.equal(a.end,today);
  assert.deepEqual(a.roomSegments,[{start,end:today,resourceId:r1}]);
  assert.deepEqual(a.nightlyRates,[{date:start,amount:30000}]);
  assert.deepEqual(a.transactions,stay(before).transactions);
  assert.deepEqual(folio(a),{nights:1,charge:30000,paid:30000,due:0,deposit:0});
  assert.deepEqual(stay(after,'B'),stay(before,'B'));
  assert.equal(housekeepingStays(after,propertyId,today).find(r=>r.status==='checked_out').resourceId,r2);
  assert.equal(housekeepingStays(after,propertyId,start)[0].resourceId,r1);
  assert.equal(overviewQueues(after,propertyId,today,{tab:'departed'}).rows[0].unitLabel,'R02');
});
test('undo uses actual departure room, protects it until checkout and rejects another occupant',()=>{
  const after=checkout(movedToday());
  const undone=applyAt(after,'undo_checkout');
  assert.equal(stay(undone).status,'checked_in');
  assert.equal(overviewQueues(undone,propertyId,today,{tab:'departures'}).rows[0].unitLabel,'R02');
  assert.throws(()=>applyAt(undone,'clean',{resourceId:r2}),/occupied/);
  assert.throws(()=>applyAt(create(undone,'C',r2,today),'checkin',{orderId:'C'}),/occupied/);
  const again=applyAt(undone,'checkout');
  assert.equal(stay(again).resourceId,r2);
  assert.deepEqual(stay(again).transactions,stay(after).transactions);
  const another=applyAt(create(applyAt(after,'clean',{resourceId:r2}),'C',r2,today),'checkin',{orderId:'C'});
  assert.throws(()=>applyAt(another,'undo_checkout'),/occupied/);
});
test('a planned later move does not dirty the future room or change the departure total',()=>{
  let s=create(seed(),'A',r1,start);
  s=applyAt(s,'assign',{resourceId:r3,fromDate:later,reason:'TEST future'},start);
  s=applyAt(s,'checkin',{},start);
  const after=checkout(pay(s));
  assert.equal(stay(after).resourceId,r1);
  assert.equal(room(after,r1).cleaning,'dirty');
  assert.equal(room(after,r3).cleaning,'clean');
  assert.equal(folio(stay(after)).charge,30000);
});
