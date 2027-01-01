import test from 'node:test';
import assert from 'node:assert/strict';
import {apply,seed} from '../src/demo-store.js';
import {nobedsSyncCommand} from '../src/nobeds-orders.js';

const propertyId='TEST-KL',roomTypeId=propertyId+'-legacy-room-any';
const start='2028-03-01',end='2028-03-03';
const instance=()=>{
  const initial=apply(seed(),{type:'business_date_init',id:'init',date:start,propertyId,at:start+'T00:00:00Z'});
  const sync=(state,delta={})=>{
    const payload={order_id:71,room_id:100,checkin:start,checkout:end,total:300,prepay:100,status:'confirmed',
      name:'Synthetic',referral:'Agoda',referral_order_id:'TEST-71',...delta};
    const {command,problems}=nobedsSyncCommand(state,propertyId,payload,{100:roomTypeId},'fake-1');
    assert.deepEqual(problems,[]);
    const date=state.businessDate;
    return apply(state,{...command,id:date+'-test',date,actor:date+'-test',at:date+'T09:00:00Z'});
  };
  const state=sync(initial);
  const order=state.orders.find(o=>o.id==='nb-71-1');
  assert.equal(order.transactions[0].amount,10000);
  return {state,order,sync};
};
const byId=s=>s.orders.find(o=>o.id==='nb-71-1');
const markDay=s=>{s.businessDate='2028-03-02';s.nightAudits.push({propertyId,businessDate:start});};

test('a metadata-only channel update preserves the receipt, cash history, deposits and original business day',()=>{
  const {state,order,sync}=instance();
  order.transactions.push({id:'local-deposit',kind:'deposit',amount:1000,businessDate:start});
  markDay(state);
  const before=structuredClone(order.transactions);
  const result=byId(sync(state,{name:'Synthetic revision'}));
  assert.equal(result.guest,'Synthetic revision');
  assert.deepEqual(result.transactions,before);
  assert.deepEqual(order.transactions,before);
});
test('cancel after arrival or departure flags the mirror exactly once without replacing dates, stay or money',()=>{
  for(const status of ['checked_in','checked_out']){
    const {state,order,sync}=instance();
    Object.assign(order,{status,localRoom:true,resourceId:'R01'});
    const before=structuredClone(order);
    const cancellation={status:'Cancelled',total:0,prepay:0,checkout:'2028-03-02'};
    const next=sync(state,cancellation);
    before.external.conflict='cancelled_after_checkin';
    assert.deepEqual(byId(next),before);
    assert.throws(()=>sync(next,cancellation),/external_unchanged/);
    assert.equal(order.external.conflict,undefined);
  }
});
test('a channel revision cannot move an occupied stay or reprice an audited night',()=>{
  const {state,order,sync}=instance();
  order.status='checked_in';
  assert.throws(()=>sync(state,{checkin:'2028-03-02'}),/external_in_house/);
  markDay(state);
  assert.throws(()=>sync(state,{total:301}),/audited/);
  assert.deepEqual(byId(sync(state,{total:450,checkout:'2028-03-04'})).nightlyRates.map(r=>r.amount),[15000,15000,15000]);
  assert.equal(order.end,end);
});
test('protected channel bills reject a rate, prepayment or cancellation change without losing the prior stay',()=>{
  for(const flags of [{folioClosed:true},{arItemId:'ar'},{arMoves:[{}]},{splitBills:[{}]},{folioTransfers:[{}]}]){
    const {state,order,sync}=instance();
    Object.assign(order,flags);
    const before=structuredClone(order);
    for(const diff of [{total:301},{prepay:99},{status:'cancelled'}])assert.throws(()=>sync(state,diff),/external_bill_state/);
    assert.deepEqual(order,before);
  }
});
