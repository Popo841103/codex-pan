import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {seed,apply,folio,preview} from '../src/demo-store.js';
import {orderChargeLines} from '../src/financial-reports.js';
import {reservationSummary} from '../src/reservations.js';
import {Store} from '../server/store.js';

const propertyId='TEST-KL',date='2028-02-27',start='2028-02-28',end='2028-03-01';
const stay={
  resourceId:propertyId+'-R1',roomTypeId:propertyId+'-legacy-room-any',
  start,end,productId:'room',gender:'any',nightly:10000,
  adults:1,children:0,infants:0,occupants:[{name:'TEST A',gender:'any'}],
  nightlyRates:[{date:start,amount:10025},{date:'2028-02-29',amount:12075}],
  extraCharges:[{kind:'charge',name:'TEST two items',quantity:2,unitAmount:625},
    {kind:'discount',name:'TEST discount',quantity:1,unitAmount:525}]
};
const booking={guest:'TEST group',mode:'reserve',bookingKind:'individual',autoAssign:false,stays:[stay]};
const command=(type,id,fields={})=>({type,id,propertyId,date,actor:'TEST desk',at:date+'T04:00:00Z',...fields});
function cancelled(finalCharge=0,at=date+'T05:00:00Z'){
  let state=apply(seed(),command('business_date_init','init'));
  state=apply(state,command('create_reservation','parent',booking));
  const orderId=state.orders[0].id;
  state=apply(state,command('payment','paid',{orderId,kind:'payment',method:'cash',amount:8000}));
  state=apply(state,command('payment','deposit',{orderId,kind:'deposit_in',method:'card',amount:3000}));
  return apply(state,command('cancel','cancelled',{orderId,reason:'TEST change',at,finalCharge}));
}
const restore=state=>apply(state,command('restore_cancel','restored',{
  orderId:state.orders[0].id,date:state.businessDate,at:'2028-02-28T01:00:00Z'
}));

test('restoring a zero-fee cancellation reactivates each original night, extra and discount without touching receipts',()=>{
  const before=cancelled(),original=structuredClone(before);
  assert.equal(folio(before.orders[0]).charge,0);
  assert.equal(preview(before,propertyId).length,0);
  const after=restore(before),order=after.orders[0];
  assert.deepEqual(before,original);
  assert.equal(order.status,'confirmed');
  assert.deepEqual(folio(order),{nights:2,charge:22825,paid:8000,due:14825,deposit:3000});
  assert.equal(order.finalCharge??null,null);
  assert.deepEqual(order.transactions,original.orders[0].transactions);
  assert.deepEqual(order.nightlyRates,stay.nightlyRates);
  assert.deepEqual(order.extraCharges,original.orders[0].extraCharges);
  assert.equal(preview(after,propertyId)[0].resourceId,stay.resourceId);
  assert.deepEqual(reservationSummary(after,after.reservations[0],folio).totals,
    {charge:22825,paid:8000,due:14825,deposit:3000});
  const {lines,unallocated}=orderChargeLines(order);
  assert.deepEqual(unallocated,[]);
  assert.deepEqual(lines.map(r=>[r.date,r.kind,r.amount]),[
    [start,'room',10025],['2028-02-29','room',12075],[start,'charge',1250],[start,'discount',-525]
  ]);
});

test('restoration audit records both the zero penalty before and the newly active full amount after',()=>{
  const before=cancelled(),after=restore(before);
  assert.deepEqual(after.audit.slice(1),before.audit);
  const [restored,cancel]=after.audit;
  assert.equal(cancel.stayChange.after.finalCharge,0);
  assert.equal(cancel.stayChange.reason,'TEST change');
  assert.equal(restored.type,'restore_cancel');
  assert.equal(restored.stayChange.before.finalCharge,0);
  assert.equal(restored.stayChange.before.charge,0);
  assert.equal(restored.stayChange.after.charge,22825);
  assert.equal(restored.stayChange.after.finalCharge,null);
});

test('a nonzero penalty or a closed KL cancellation date still blocks ordinary restoration',()=>{
  const paidFee=cancelled(1250),before=structuredClone(paidFee);
  assert.throws(()=>restore(paidFee),/bill_state/);
  assert.deepEqual(paidFee,before);
  assert.equal(folio(paidFee.orders[0]).charge,1250);
  for(const [time,closed] of [['15:59:59',true],['16:00:00',false]]){
    const state=cancelled(0,date+'T'+time+'Z');
    state.businessDate=start;
    state.nightAudits=[{businessDate:date,propertyId}];
    if(closed){
      const saved=structuredClone(state);
      assert.throws(()=>restore(state),/audited/);
      assert.deepEqual(state,saved);
    }else assert.equal(folio(restore(state).orders[0]).charge,22825);
  }
});

test('a recent cancellation cannot reintroduce room or extra revenue on an already audited night',()=>{
  for(const closedExtra of [false,true]){
    const state=cancelled(0,'2028-02-29T03:00:00Z');
    state.businessDate=closedExtra?start:'2028-02-29';
    state.nightAudits=[{businessDate:closedExtra?date:start,propertyId}];
    if(closedExtra)state.orders[0].extraCharges[0].businessDate=date;
    const before=structuredClone(state);
    assert.throws(()=>apply(state,command('restore_cancel','later',{
      date:state.businessDate,at:'2028-02-29T04:00:00Z',orderId:state.orders[0].id
    })),/audited/);
    assert.deepEqual(state,before);
  }
});

test('SQLite conflict rolls back restoration, successful retry posts one visible stay change and no transaction',t=>{
  const store=new Store(':memory:');
  t.after(()=>store.close());
  store.seedTestProperties();
  const user=store.createUser({username:'test-restore',password:randomUUID(),role:'admin',propertyIds:[propertyId]});
  const read=()=>store.read(user);
  const send=(type,fields={})=>store.command(user,{key:randomUUID(),expectedRevision:read().revisions[propertyId],
    command:{propertyId,date,type,...fields}});
  send('business_date_init');
  send('create_reservation',booking);
  const orderId=read().orders[0].id;
  send('payment',{orderId,kind:'payment',method:'card',amount:8000});
  send('payment',{orderId,kind:'deposit_in',method:'cash',amount:3000});
  send('cancel',{orderId,reason:'TEST original',finalCharge:0});
  const other=send('create',{resourceId:stay.resourceId,productId:'room',gender:'any',start,end,
    nightly:6000,guest:'TEST substitute'}).id;
  const before=read();
  assert.throws(()=>send('restore_cancel',{orderId}),/inventory_conflict/);
  const failed=read();
  for(const key of ['revisions','orders','audit'])assert.deepEqual(failed[key],before[key]);
  send('cancel',{orderId:other,reason:'TEST release',finalCharge:0});
  const released=read(),receipt=send('restore_cancel',{orderId}),after=read();
  assert.equal(receipt.revision,released.revisions[propertyId]+1);
  assert.equal(after.audit.length,released.audit.length+1);
  const change=after.audit.find(r=>r.id===receipt.id).stayChange;
  assert.equal(change.before.finalCharge,0);
  assert.equal(change.after.charge,22825);
  assert.equal(change.after.finalCharge,null);
  const order=after.orders.find(o=>o.id===orderId);
  assert.deepEqual(order.transactions,before.orders.find(o=>o.id===orderId).transactions);
  assert.deepEqual(folio(order),{nights:2,charge:22825,paid:8000,due:14825,deposit:3000});
});
