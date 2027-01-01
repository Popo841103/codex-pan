import test from 'node:test';
import assert from 'node:assert/strict';
import {apply,seed} from '../src/demo-store.js';
import {cashflowReport,parityReport,parityCsv} from '../src/financial-reports.js';
import {parityLabel,parityReportTable,reportCell,reportColumn,reportScope} from '../web/workspace-ui.js';

const propertyId='TEST-KL',day='2028-02-29';
const base={propertyId,date:day,actor:'TEST clerk',at:'2028-02-28T16:05:00Z'};
const query={propertyId,from:day,to:day};
const tender='a82d392b-ae70-43ab-94d1-03ac7b0899d5';
const combined='b484dd9c-296a-46f5-823d-3216cdf97d99';
const reversal='d43ac61e-20d1-4ad8-b11c-8be4dae1f575';
function fixture(){
  let state=seed();
  state.reservations=[{propertyId,id:'P',stayIds:['A','B']}];
  state.orders=['A','B'].map(id=>({
    propertyId,id,guest:'TEST '+id,reservationId:'P',status:'confirmed',productId:'room',
    start:day,end:'2028-03-01',nightly:10000,transactions:[]
  }));
  state=apply(state,{...base,type:'payment',id:tender,orderId:'A',lines:[
    {kind:'payment',method:'cash',amount:3525},{kind:'payment',method:'card',amount:1975},
    {kind:'deposit_in',method:'cash',amount:500}
  ]});
  state=apply(state,{...base,type:'payment_reservation',reservationId:'P',id:combined,amount:3000,method:'bank',
    allocations:[{orderId:'A',amount:1000},{orderId:'B',amount:2000}]});
  state=apply(state,{...base,type:'undo_reservation_payment',reservationId:'P',id:reversal,batchId:combined,reason:'TEST refund'});
  state=apply(state,{...base,type:'payment',id:'SINGLE',orderId:'B',kind:'payment',method:'cash',amount:300});
  state.orders.unshift({...state.orders[0],guest:'TEST OUTSIDE',propertyId:'TEST-PG'});
  return state;
}
const detail=(state,extra={})=>parityReport(state,{...query,kind:'transactionDetail',...extra});

test('the receipt batch column follows the tender group independently of transaction IDs, property and payment method',()=>{
  const state=fixture();
  // A batch is identified by the saved group, even if individual row IDs do not share a prefix.
  state.orders.find(o=>o.propertyId===propertyId&&o.id==='A').transactions.slice(0,3)
    .forEach((row,i)=>{row.id='TEST-independent-'+i;});
  const before=structuredClone(state);
  for(const search of [tender,'A82D392B']){
    const report=detail(state,{search});
    assert.equal(report.rows.length,3);
    assert.equal(report.totals.netAccommodation,5500);
    assert.equal(report.totals.netDeposit,500);
    assert.ok(report.rows.every(r=>r.batchId&&r.batchId===report.rows[0].batchId));
    assert.equal(detail(state,{search,method:'card'}).totals.netAccommodation,1975);
    assert.equal(detail(state,{search,method:'bank'}).rows.length,0);
  }
  assert.equal(detail(state,{search:'SINGLE'}).rows[0].batchId,'');
  assert.deepEqual(state,before);
});

test('receipt tracing cannot turn single-stay tenders into reversible group allocations or change reporting totals',()=>{
  const state=fixture(),before=structuredClone(state);
  const report=detail(state);
  const aggregate=parityReport(state,{...query,kind:'transactionSummary',dimension:'method'});
  assert.deepEqual(aggregate.totals,report.totals);
  assert.deepEqual([report.totals.count,report.totals.netAccommodation,report.totals.netDeposit],[8,5800,500]);
  assert.equal(report.rows.filter(r=>r.batchId===combined).length,2);
  assert.equal(report.rows.filter(r=>r.batchId===reversal&&r.reversesBatchId===combined).length,2);
  const tenderRows=cashflowReport(state,query).rows.filter(t=>t.cashierBatchId===tender);
  assert.equal(tenderRows.length,3);
  assert.ok(tenderRows.every(t=>!t.batchId));
  assert.throws(()=>apply(state,{...base,type:'undo_reservation_payment',reservationId:'P',id:'NO',batchId:tender,reason:'TEST'}),/bill_state/);
  assert.deepEqual(state,before);
});

test('the exact short line printed in the report is searchable, including its reversal and active filters',()=>{
  const state=fixture(),before=structuredClone(state);
  const card=detail(state,{search:'A82D392B:1'});
  assert.equal(card.rows.length,1);
  assert.equal(card.rows[0].id,tender+':1');
  assert.equal(card.totals.netAccommodation,1975);
  assert.equal(card.totals.netDeposit,0);
  assert.equal(detail(state,{search:'a82d392b:1',method:'cash'}).rows.length,0);
  const pair=detail(state,{search:'b484dd9c:0'});
  assert.equal(pair.rows.length,2);
  assert.equal(pair.totals.netAccommodation,0);
  assert.equal(detail(state,{search:combined+':0'}).rows.length,2);
  assert.deepEqual(state,before);
});

for(const [lang,header,local,multi] of [
  ['zh','收款批次','单房多笔','合并收款'],['en','Receipt batch','Single stay','Combined payment'],
  ['ms','Kumpulan terimaan','Satu penginapan','Bayaran gabungan']
]){
  test('receipt identifiers are distinct, searchable and privacy-safe in the table and CSV ('+lang+')',()=>{
    const state=fixture(),report=detail(state),scope=reportScope(state,propertyId);
    const table=parityReportTable(report,lang,String,scope);
    const rows=report.rows.map(row=>Object.fromEntries(report.columns.map(k=>[k,reportCell(report,k,row[k],scope,lang)])));
    const csv=parityCsv({...report,rows},k=>parityLabel(reportColumn(report,k),lang));
    for(const output of [table,csv]){
      assert.ok(output.includes(header));
      assert.equal(output.split(local+' · a82d392b').length-1,3);
      assert.equal(output.split(multi+' · b484dd9c').length-1,2);
      assert.ok(output.includes('a82d392b:0')&&output.includes('a82d392b:1'));
      assert.ok(!output.includes('TEST OUTSIDE'));
      for(const uuid of [tender,combined,reversal])assert.ok(!output.includes(uuid));
    }
    assert.equal(detail(state,{search:'a82d392b'}).rows.length,3);
  });
}
