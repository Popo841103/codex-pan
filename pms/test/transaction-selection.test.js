import test from 'node:test';
import assert from 'node:assert/strict';
import { cashflowReport, parityReport } from '../src/financial-reports.js';

const day='2027-01-02', query={propertyId:'TEST-KL',from:day,to:day};
const receipt=(kind,amount,extra={})=>({
  kind,amount,method:'cash',actor:'TEST A',at:'2027-01-01T16:05:00Z',businessDate:'2026-12-31',...extra
});
const stay={
  propertyId:'TEST-KL',id:'TEST-STAY',reservationId:'TEST-PARENT',guest:'TEST',source:'direct',
  roomTypeId:'TEST-TYPE',resourceId:'TEST-ROOM',start:'2027-02-04',end:'2027-02-08',
  createdAt:'2026-12-31T16:01:00Z',createdBusinessDate:'2026-12-30'
};
const state={orders:[
  {...stay,transactions:[
    receipt('payment',2000,{id:'TEST-PAY:0',batchId:'TEST-PAY'}),
    receipt('refund',2000,{id:'TEST-UNDO:0',batchId:'TEST-UNDO',reverses:'TEST-PAY:0',reversesBatchId:'TEST-PAY'}),
    receipt('deposit_in',1200,{id:'TEST-D1',method:'bank',actor:'TEST B'}),
    receipt('deposit_out',150,{id:'TEST-D2',method:'bank',actor:'TEST B'}),
    receipt('transfer',300),receipt('unknown',300),receipt('refund',50,{at:null})
  ],folioTransfers:[{amount:300},{amount:300,reverses:'TEST-TRANSFER'}]},
  {...stay,id:'TEST-HOURLY',hourly:{usageDate:stay.start},end:'2027-02-05',roomTypeId:'TEST-TYPE-2',resourceId:'TEST-ROOM-2',
    transactions:[receipt('payment',450,{id:'TEST-PAY:1',batchId:'TEST-PAY'})]},
  {...stay,propertyId:'TEST-OTHER',guest:'TEST OUTSIDE',transactions:[receipt('payment',99999)]}
]};
const detail=(extra={},s=state)=>parityReport(s,{...query,kind:'transactionDetail',...extra});
const summary=(extra={},s=state)=>parityReport(s,{...query,kind:'transactionSummary',...extra});

test('transaction day, arrival, departure and creation are distinct dates and do not borrow the business date',()=>{
  const on=(dateType,date)=>detail({dateType,from:date,to:date});
  assert.deepEqual(detail(),on('transaction',day));
  assert.equal(on('',day).rows.length,5);
  assert.equal(on('start',day).rows.length,0);
  assert.equal(on('start',stay.start).rows.length,5);
  assert.deepEqual(on('end',stay.start).rows.map(r=>r.orderId),['TEST-HOURLY']);
  assert.equal(on('end',stay.start).rows[0].end,stay.start);
  assert.equal(on('end',stay.end).rows.length,4);
  assert.equal(on('created','2027-01-01').rows.length,5);
  assert.equal(on('created',stay.createdBusinessDate).rows.length,0);
  const row=on('created','2027-01-01').rows[0];
  assert.equal(row.localDate,day);
  assert.equal(row.businessDate,'2026-12-31');
  assert.equal(row.createdDate,'2027-01-01');
  assert.throws(()=>on('unsupported',day),/report_input/);
  const missing={orders:[{...stay,createdAt:null,transactions:[receipt('payment',200)]}]};
  assert.equal(detail({dateType:'created'},missing).unallocated,1);
  assert.equal(detail({dateType:'created',from:'1970-01-01',to:'1970-01-01'},missing).rows.length,0);
});

test('summary and cashier detail reconcile allocations and explicit refunds, excluding transfers and other properties',()=>{
  const before=structuredClone(state);
  const expected={payment:2450,refund:2000,deposit_in:1200,deposit_out:150,netAccommodation:450,netDeposit:1050,
    count:5,paymentCount:2,refundCount:1,depositInCount:1,depositOutCount:1};
  for(const r of [detail(),summary(),summary({dimension:'source',dimension2:'method'}),summary({dimension:'date'})]){
    assert.deepEqual(r.totals,expected);
    assert.equal(r.unallocated,1);
    assert.equal(r.totals.amount,undefined);
    assert(!JSON.stringify(r).includes('TEST OUTSIDE'));
  }
  assert.equal(summary().rows.find(r=>r.method==='cash').count,3);
  const reversal=detail({lineKind:'refund'}).rows[0];
  assert.equal(reversal.reversesBatchId,'TEST-PAY');
  assert.equal(reversal.batchId,'TEST-UNDO');
  assert.equal(reversal.reverses,'TEST-PAY:0');
  assert.equal(reversal.reservationId,stay.reservationId);
  assert.deepEqual(state,before);
});

test('totals follow the visible rows and scoped selectors, including empty selections',()=>{
  assert.equal(detail({search:'TEST-UNDO'}).totals.netAccommodation,-2000);
  assert.equal(summary({search:'bank'}).totals.netAccommodation,0);
  assert.equal(detail({search:'no match'}).totals.count,0);
  for(const run of [summary,detail]){
    assert.equal(run({roomTypeId:'TEST-TYPE-2'}).totals.payment,450);
    assert.equal(run({resourceId:'TEST-ROOM'}).totals.payment,2000);
    assert.equal(run({source:'corporate'}).totals.payment,0);
    assert.equal(run({method:'bank',actor:'TEST B'}).totals.netDeposit,1050);
    assert.equal(run({method:'bank'}).unallocated,0);
    assert.equal(run({operator:'actor:TEST A'}).totals.count,3);
    assert.equal(run({lineKind:'deposit_out'}).totals.netDeposit,-150);
    assert.equal(run({transactionKind:'deposit_in'}).totals.depositInCount,1);
  }
});

test('refunds and deposit returns have distinct signed amounts alongside the original line amount',()=>{
  const r=detail({search:'TEST-UNDO'});
  assert.deepEqual(r.rows.map(t=>[t.amount,t.netAccommodation,t.netDeposit]),[[2000,-2000,0]]);
  assert.equal(r.totals.netAccommodation,-2000);
  assert.equal(r.totals.netDeposit,0);
  const d=detail({search:'TEST-D2'});
  assert.deepEqual(d.rows.map(t=>[t.amount,t.netAccommodation,t.netDeposit]),[[150,0,-150]]);
  assert.equal(d.totals.netAccommodation,0);
  assert.equal(d.totals.netDeposit,-150);
  assert.equal(summary({dimension:'method',search:'cash'}).totals.count,3);
  assert.equal(summary({dimension:'method',search:'cash'}).totals.netAccommodation,450);
});

test('transaction groups drill into exactly their own receipts, including blank and nested dimensions',()=>{
  const grouped={...state,
    reservations:[{propertyId:'TEST-OTHER',id:stay.reservationId,companyName:'TEST OUTSIDE'},
      {propertyId:stay.propertyId,id:stay.reservationId,companyName:'TEST CO'}],
    completionHistory:[{propertyId:stay.propertyId,id:'TEST-D1',type:'quick_entry',name:'TEST DEP'},
      {propertyId:'TEST-OTHER',id:'TEST-D1',type:'quick_entry',name:'TEST OUTSIDE'}]};
  for(const opts of [{},{dimension:'category',dimension2:'actor'},{dimension:'date',dimension2:'roomTypeId'},
    {dimension:'companyName',dimension2:'method',lineKind:'payment'}]){
    const r=summary(opts,grouped);
    assert.ok(r.rows.length);
    assert(!JSON.stringify(r).includes('TEST OUTSIDE'));
    for(const group of r.rows){
      const query={...opts,dateType:'transaction',dimension:opts.dimension||'method',groupKey:group.key??group.method};
      if(opts.dimension2)query.groupKey2=group.key2;
      const selection=detail(query,grouped);
      for(const key of Object.keys(selection.totals))assert.equal(selection.totals[key],group[key],key);
    }
  }
  assert.equal(detail({dimension:'category',groupKey:''},grouped).totals.count,4);
  assert.equal(detail({dimension:'category',groupKey:'TEST DEP'},grouped).totals.count,1);
  assert.equal(detail({dimension:'category',groupKey:'TEST OUTSIDE'},grouped).totals.count,0);
  assert.equal(detail({dimension:'method',groupKey:'bank'},grouped).unallocated,0);
  assert.equal(detail({dimension:'method',groupKey:'cash'},grouped).unallocated,1);
  assert.throws(()=>detail({dimension:'guest',groupKey:'TEST'}),/report_input/);
  assert.throws(()=>detail({dimension:'method',groupKey2:'cash'}),/report_input/);
});

test('all transaction reports reject invalid monetary amounts and unsafe sums without mutating fixture data',()=>{
  for(const bad of [-1,0.1,'100',Number.MAX_SAFE_INTEGER]){
    const malformed={orders:[{...stay,transactions:[receipt('payment',1),receipt('payment',bad)]}]};
    for(const run of [()=>cashflowReport(malformed,query),()=>detail({},malformed),()=>summary({},malformed),()=>summary({dimension:'actor'},malformed)]){
      assert.throws(run,/report_amount/);
    }
  }
});
