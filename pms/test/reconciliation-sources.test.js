import test from 'node:test';
import assert from 'node:assert/strict';
import {apply,seed,directoryEntries} from '../src/demo-store.js';
import * as reports from '../src/financial-reports.js';

const propertyId='TEST-KL',date='2027-01-02',nextDate='2027-01-03';
const query={propertyId,from:date,to:date};
const at='2027-01-01T16:05:00Z',later='2027-01-02T16:01:00Z';
const full=()=>true;
const sources=(s,overrides={},can=full)=>reports.transactionSources(s,{...query,...overrides},can);

function example(){
  let state={...seed(),businessDate:date};
  const send=(id,type,fields={})=>{
    state=apply(state,{propertyId,id,type,at,actor:'TEST actor',...fields});
  };
  const create=(id,nightly)=>send(id,'create',{guest:'TEST',productId:'room',gender:'any',start:'2027-01-01',end:date,nightly,source:'direct'});
  create('A',800);create('B',600);create('C',2000);
  send('account','ar_account_save',{name:'TEST company'});
  for(const orderId of ['A','B'])send('post-'+orderId,'ar_post',{accountId:'account',orderId,dueDate:date});
  send('receipt','ar_write_off',{accountId:'account',amount:1200,method:'cash'});
  assert.equal(state.arEvents.at(-1).allocations.length,2);
  send('undo','ar_undo_write_off',{accountId:'account',receiptId:'receipt',reason:'TEST return',at:later});
  send('corp','directory_entry_save',{kind:'corporate',name:'TEST prepay'});
  const corporateId=directoryEntries(state,propertyId,'corporate')[0].entryId;
  send('top','corporate_topup',{corporateId,amount:7000,method:'cash'});
  send('top-refund','corporate_topup_refund',{corporateId,amount:2000,method:'bank'});
  const pay=(id,kind,amount,method)=>send(id,'payment',{orderId:'C',kind,method,amount,...(method==='corporate'?{corporateId}:{})});
  pay('card','payment',1000,'card');
  pay('card-refund','refund',125,'card');
  pay('deposit','deposit_in',800,'cash');
  pay('used-credit','payment',550,'corporate');
  pay('restored-credit','refund',150,'corporate');
  for(const direction of ['income','expense']){
    send('item-'+direction,'directory_entry_save',{kind:'noteItem',name:'TEST '+direction,direction,active:true});
    const itemId=directoryEntries(state,propertyId,'noteItem').find(item=>item.direction===direction).entryId;
    send(direction,'cash_note',{direction,itemId,amount:direction==='income'?600:50,method:direction==='income'?'cash':'card',date,at:later});
    if(direction==='income'){
      send('duplicate','cash_note',{direction,itemId,amount:200,method:'cash',date});
      send('void','cash_note_void',{noteId:'duplicate',reason:'TEST void'});
    }
  }
  return state;
}

test('unattributed bookkeeping belongs only in the all-channel cash overview',()=>{
  const state=example();
  const all=reports.cashflowOverview(state,{...query,source:'all'});
  assert.deepEqual([all.turnover,all.noteIncome,all.noteExpense,all.netDeposit],[1825,600,50,800]);
  const direct=reports.cashflowOverview(state,{...query,source:'direct'});
  assert.deepEqual([direct.turnover,direct.noteIncome,direct.noteExpense,direct.notes.length],[1275,0,0,0]);
  const other=reports.cashflowOverview(state,{...query,source:'booking'});
  assert.deepEqual([other.turnover,other.notes.length,other.methodBreakdown.length],[0,0,0]);
});

test('payment-source summary counts one AR receipt, stored-value funding only once, and live manual notes on their entered date',()=>{
  const state=example(),before=structuredClone(state);
  const report=sources(state);
  assert.deepEqual(report.restricted,[]);
  assert.deepEqual(report.totals,{
    regularCount:2,regularAmount:875,arCount:1,arAmount:1200,storedCount:2,storedAmount:5000,
    noteCount:2,noteAmount:550,totalCount:7,totalAmount:7625
  });
  assert.deepEqual(report.rows.map(r=>[r.method,r.totalCount,r.totalAmount]),[['bank',1,-2000],['card',3,825],['cash',3,8800]]);
  assert.equal(report.entries.length,7);
  assert.equal(report.unallocated,0);
  for(const row of report.rows){
    const filtered=sources(state,{method:row.method});
    assert.deepEqual(filtered.rows,[row]);
    for(const source of ['regular','ar','stored','note']){
      const detail=filtered.entries.filter(e=>e.source===source);
      assert.equal(detail.length,row[source+'Count']);
      assert.equal(detail.reduce((n,e)=>n+e.amount,0),row[source+'Amount']);
      assert.ok(detail.every(e=>e.date===date&&e.method===row.method&&e.actor==='TEST actor'));
    }
  }
  const next=sources(state,{from:nextDate,to:nextDate});
  assert.deepEqual(next.entries.map(e=>[e.kind,e.amount]),[['ar_undo_write_off',-1200]]);
  assert.equal(sources(state,{to:nextDate}).totals.arAmount,0);
  for(const kind of ['transactionSummary','transactionDetail']){
    const original=reports.parityReport(state,{...query,kind});
    assert.equal(original.totals.netAccommodation,1275,'stored-value usage stays in the folio report');
    assert.equal(original.totals.netDeposit,800);
  }
  assert.deepEqual(state,before);
});

test('limited room views and property permissions omit store-wide source amounts, rows and missing-date counts',()=>{
  const state=example();
  state.arEvents.push({type:'ar_write_off',propertyId,method:'TEST secret',amount:99998,at:null});
  state.operationsHistory.push({type:'corporate_topup',propertyId,method:'TEST secret',amount:99999,at:null});
  const limited={...state,roomScopeLimited:[propertyId]};
  for(const report of [sources(limited),reports.transactionSources(state,query)]){
    assert.deepEqual(report.restricted,['ar','stored','note']);
    assert.deepEqual([report.totals.totalCount,report.totals.totalAmount,report.unallocated],[2,875,0]);
    assert.equal(report.rows.length,1);
    for(const key of report.restricted)for(const row of [report.totals,report.rows[0]]){
      assert.equal(row[key+'Count'],null);
      assert.equal(row[key+'Amount'],null);
    }
    assert.deepEqual(report.entries.map(e=>e.source),['regular','regular']);
    assert.doesNotMatch(JSON.stringify(report),/TEST secret|99998|99999/);
  }
  assert.equal(sources({...state,roomScopeLimited:['TEST-PG']}).totals.totalAmount,7625);
  const ar=sources(state,{},action=>action==='ar_report_view');
  const ops=sources(state,{},action=>action==='payment');
  assert.deepEqual([ar.restricted,ar.unallocated,ar.totals.totalAmount],[['stored','note'],1,2075]);
  assert.deepEqual([ops.restricted,ops.unallocated,ops.totals.totalAmount],[['ar'],1,6425]);
});

test('only the original receipt rows count, not mirrored batch totals, quick entries, AR postings, transfers or another property',()=>{
  const sale=(id,kind,amount,fields={})=>({id,kind,method:'cash',at,amount,...fields});
  const s={orders:[
    {id:'x',propertyId,transactions:[sale('a:0','payment',500,{batchId:'a'}),sale('b:0','refund',500,{reverses:'a:0'}),sale('quick','payment',175)],
      arMoves:[{amount:800}],folioTransfers:[{amount:300}],folioEvents:[{type:'ar_post',amount:800}]},
    {id:'y',propertyId,transactions:[sale('a:1','payment',500,{batchId:'a'}),sale('b:1','refund',500,{reverses:'a:1'})]},
    {id:'x',propertyId:'OTHER',transactions:[sale('a:0','payment',999)]}
  ],audit:[{id:'a',propertyId,type:'payment_reservation',amount:1000}],completionHistory:[{propertyId,type:'quick_entry',id:'quick',amount:175}],
  arEvents:[{propertyId,type:'ar_post',amount:800,at},{propertyId,type:'ar_adjust',amount:600,at},
    {propertyId:'OTHER',type:'ar_write_off',method:'cash',amount:999,at}],
  operationsHistory:[{propertyId:'OTHER',type:'cash_note',amount:999,method:'cash',date,direction:'income'},
    {propertyId:'OTHER',type:'corporate_topup',amount:999,method:'bank',at}]};
  const r=sources(s);
  assert.deepEqual([r.totals.totalCount,r.totals.totalAmount,r.totals.regularCount],[5,175,5]);
});

test('missing dates and out-of-scope values never become receipts, and explicit method names support reserved words',()=>{
  const s={orders:[{id:'stay',propertyId,transactions:[
    {kind:'payment',amount:230,at}, {kind:'payment',amount:100,at:null,businessDate:date},
    {kind:'deposit_in',amount:10,at:null},{kind:'refund',method:'corporate',amount:50,at:null}]}],
    arEvents:[{type:'ar_write_off',propertyId,at:null,amount:500,method:'cash'}],
    operationsHistory:[{type:'cash_note',propertyId,id:'n',method:'all',date,direction:'expense',amount:100},
      {type:'cash_note',propertyId,id:'x',method:'all',date:'bad',direction:'income',amount:350,at},
      {type:'corporate_topup',propertyId,at:'invalid',amount:700,method:'cash'}]};
  assert.equal(sources(s).unallocated,4);
  assert.equal(sources(s,{method:'all'}).totals.totalAmount,130);
  assert.equal(sources(s,{method:'unspecified'}).totals.totalAmount,230);
  assert.equal(sources(s,{method:'method:all'}).totals.totalAmount,-100);
  assert.equal(sources(s,{method:'card'}).rows.length,0);
  assert.throws(()=>sources(s,{from:'bad'}),/report_input/);
  assert.throws(()=>sources(s,{method:[]}),/report_input/);
  for(const value of [-50,1.5,Number.MAX_SAFE_INTEGER+1]){
    const copy=structuredClone(s);
    copy.operationsHistory[0].amount=value;
    assert.throws(()=>sources(copy),/report_amount/);
  }
});
