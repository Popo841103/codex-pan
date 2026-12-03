import test from 'node:test';
import assert from 'node:assert/strict';
import {
  classifyOverviewLine,overviewPresetRange,matchOverviewPreset,overviewTrendRange,
  turnoverOverview,cashflowOverview,channelOverview,salesOverview
} from '../src/financial-reports.js';
import {dataCenterPage,signedOverviewMoney} from '../web/financial-ui.js';

const query={propertyId:'P',from:'2026-12-02',to:'2026-12-02'};
const stay={
  id:'o1',propertyId:'P',guest:'Guest A',source:'booking',channelOrderId:'CH-1',
  status:'confirmed',start:'2026-11-30',end:'2026-12-03',
  createdAt:'2026-11-28T02:00:00Z',createdBy:'desk',
  nightlyRates:[
    {date:'2026-11-30',amount:10000},
    {date:'2026-12-01',amount:20000},
    {date:'2026-12-02',amount:143749}
  ],
  extraCharges:[
    {kind:'charge',name:'breakfast',quantity:1,unitAmount:2000,businessDate:'2026-12-02'},
    {kind:'discount',name:'promo',quantity:1,unitAmount:500,businessDate:'2026-12-02'}
  ],
  transactions:[
    {kind:'payment',method:'card',amount:140000,at:'2026-12-01T16:30:00Z',actor:'desk'},
    {kind:'deposit_in',method:'cash',amount:10000,at:'2026-12-01T16:30:00Z',actor:'desk'}
  ],
  commission:{amount:3000,reference:'INV-1',at:'2026-12-02T01:00:00Z',businessDate:'2026-12-02'}
};
const cancelled={
  id:'o2',propertyId:'P',guest:'Guest B',source:'direct',status:'cancelled',
  start:'2026-12-02',end:'2026-12-04',createdAt:'2026-12-01T10:00:00Z',createdBy:'night',
  finalCharge:4000,cancelBusinessDate:'2026-12-02',nightlyRates:[{date:'2026-12-02',amount:8000}],
  transactions:[]
};
const foreign={...stay,id:'fx',propertyId:'X',commission:{amount:99999,businessDate:'2026-12-02',at:'2026-12-02T00:00:00Z'}};
const t=k=>k,currency=n=>'MYR '+n;
const pageOpts={propertyId:'P',from:'2026-12-02',to:'2026-12-02',today:'2026-12-02',sources:['booking','direct'],t,currency,lang:'zh'};

test('preset and trend windows follow the selected end date without inventing a range',()=>{
  assert.deepEqual(overviewPresetRange('today','2026-12-02'),{from:'2026-12-02',to:'2026-12-02'});
  assert.deepEqual(overviewPresetRange('yesterday','2026-12-02'),{from:'2026-12-01',to:'2026-12-01'});
  assert.deepEqual(overviewPresetRange('last7','2026-12-02'),{from:'2026-11-26',to:'2026-12-02'});
  assert.deepEqual(overviewPresetRange('month','2026-12-02'),{from:'2026-12-01',to:'2026-12-02'});
  assert.equal(matchOverviewPreset('2026-12-02','2026-12-02','2026-12-02'),'today');
  assert.equal(matchOverviewPreset('2026-11-01','2026-11-30','2026-12-02'),'custom');
  assert.deepEqual(overviewTrendRange('2026-12-02','2026-12-02'),{from:'2026-11-26',to:'2026-12-02'});
  assert.deepEqual(overviewTrendRange('2026-11-01','2026-12-02'),{from:'2026-11-02',to:'2026-12-02'});
  assert.throws(()=>overviewPresetRange('custom','2026-12-02'),/report_input/);
  assert.throws(()=>overviewTrendRange('2026-12-03','2026-12-02'),/report_input/);
});

test('charge lines are classified without treating discounts or hourly stays as other consumption',()=>{
  assert.equal(classifyOverviewLine({kind:'room'}),'roomFee');
  assert.equal(classifyOverviewLine({kind:'hourly'}),'roomFee');
  assert.equal(classifyOverviewLine({kind:'cancellation'}),'penalty');
  assert.equal(classifyOverviewLine({kind:'discount'}),'discount');
  assert.equal(classifyOverviewLine({kind:'charge'}),'consumption');
  assert.equal(classifyOverviewLine({kind:'meal'}),'consumption');
});

test('turnover overview uses business-date room, penalty and extras, recorded commission only, and excludes deposits and discounts from stay turnover',()=>{
  const state={orders:[stay,cancelled,foreign],operationsHistory:[]};
  const before=JSON.stringify(state);
  const r=turnoverOverview(state,query);
  assert.equal(r.roomFee,143749);
  assert.equal(r.penalty,4000);
  assert.equal(r.consumption,2000);
  assert.equal(r.discount,-500);
  assert.equal(r.commission,3000);
  assert.equal(r.stayTurnover,149749);
  assert.equal(r.consumptionTotal,149749);
  assert.equal(r.trend.from,'2026-11-26');
  assert.equal(r.daily[0].date,'2026-11-26');
  assert.equal(r.daily.at(-1).date,'2026-12-02');
  const day=r.daily.find(d=>d.date==='2026-12-02');
  assert.equal(day.roomFee,143749);
  assert.equal(day.penalty,4000);
  assert.equal(day.consumption,2000);
  assert.equal(day.commission,3000);
  const prior=r.daily.find(d=>d.date==='2026-11-30');
  assert.equal(prior.roomFee,10000);
  assert.equal(JSON.stringify(state),before);
  assert.equal(turnoverOverview(state,{...query,source:'airbnb'}).stayTurnover,0);
});

test('undated commission and charges stay unallocated instead of being pushed onto the selected day',()=>{
  const r=turnoverOverview({orders:[{...stay,id:'u1',commission:{amount:700,at:'bad'},extraCharges:[],nightlyRates:[],finalCharge:900,status:'confirmed'}]},query);
  assert.equal(r.commission,0);
  assert.equal(r.stayTurnover,0);
  assert.equal(r.unallocatedCommission,700);
  assert.equal(r.unallocatedCharges[0].amount,900);
});

test('cashflow overview uses Malaysian transaction dates, keeps deposits separate, and adds live bookkeeping notes',()=>{
  const state={
    orders:[stay,foreign],
    operationsHistory:[
      {id:'n1',propertyId:'P',type:'cash_note',direction:'income',amount:1500,date:'2026-12-02',method:'cash',itemName:'parking',at:'2026-12-02T02:00:00Z'},
      {id:'n2',propertyId:'P',type:'cash_note',direction:'expense',amount:400,date:'2026-12-02',method:'cash',itemName:'supplies',at:'2026-12-02T03:00:00Z'},
      {id:'n3',propertyId:'P',type:'cash_note',direction:'income',amount:8000,date:'2026-12-02',method:'cash',itemName:'voided',at:'2026-12-02T04:00:00Z'},
      {id:'v3',propertyId:'P',type:'cash_note_void',noteId:'n3',reason:'dup',at:'2026-12-02T05:00:00Z'},
      {id:'nX',propertyId:'X',type:'cash_note',direction:'income',amount:50000,date:'2026-12-02',method:'cash',itemName:'other',at:'2026-12-02T02:00:00Z'}
    ]
  };
  const r=cashflowOverview(state,query);
  assert.equal(r.receipts,141500);
  assert.equal(r.outflows,400);
  assert.equal(r.signedOutflows,-400);
  assert.equal(r.netDeposit,10000);
  assert.equal(r.noteIncome,1500);
  assert.equal(r.noteExpense,400);
  assert.equal(r.turnover,141100,'turnover is signed net of receipts and outflows, excluding deposits');
  assert.equal(r.categories.find(c=>c.key==='cashNote').count,2);
  assert.equal(r.notes.length,2);
  const card=r.methodBreakdown.find(row=>row.method==='card');
  assert.equal(card.receipts,140000);
  assert.equal(card.outflows,0);
  assert.equal(card.net,140000);
  const cash=r.methodBreakdown.find(row=>row.method==='cash');
  assert.equal(cash.receipts,1500);
  assert.equal(cash.outflows,400);
  assert.equal(cash.net,1100);
  assert.equal(cash.depositIn,10000);
  assert.equal(r.kindBreakdown.find(row=>row.key==='payment').receipts,140000);
  assert.equal(r.kindBreakdown.find(row=>row.key==='noteExpense').signedOutflows,-400);
  assert.equal(r.kindBreakdown.find(row=>row.key==='deposit_in').deposit,true);
  assert.equal(r.kindBreakdown.find(row=>row.key==='deposit_in').receipts,10000);
});

test('channel overview groups stay-date consumption and unit nights by source',()=>{
  const r=channelOverview({orders:[stay,{...stay,id:'o3',source:'direct',commission:null,extraCharges:[],nightlyRates:[{date:'2026-12-02',amount:5000}],transactions:[]}]},query);
  assert.equal(r.total,150249);
  const booking=r.groups.find(g=>g.key==='booking');
  assert.equal(booking.roomFee,143749);
  assert.equal(booking.extras,1500);
  assert.equal(booking.unitNights,1);
  const direct=r.groups.find(g=>g.key==='direct');
  assert.equal(direct.total,5000);
  assert.equal(r.daily.at(-1).date,'2026-12-02');
  assert.equal(r.daily.at(-1).total,150249);
});

test('sales overview uses created dates and posted charges, not selected stay-date revenue, and skips boxed or undated bookings',()=>{
  const boxed={...stay,id:'box',inventoryStatus:'boxed',createdAt:'2026-12-02T01:00:00Z',nightlyRates:[{date:'2026-12-02',amount:80000}],extraCharges:[],commission:null};
  const undated={...stay,id:'lost',createdAt:'',createdBusinessDate:'',nightlyRates:[{date:'2026-12-02',amount:1000}],extraCharges:[],commission:null};
  const laterStay={...stay,id:'later',createdAt:'2026-12-02T04:00:00Z',guest:'<script>Later</script>',channelOrderId:'CH-9',nightlyRates:[{date:'2026-12-10',amount:7000}],extraCharges:[],commission:null,transactions:[]};
  const state={orders:[stay,cancelled,boxed,undated,laterStay,foreign]};
  const r=salesOverview(state,{...query,from:'2026-12-01',to:'2026-12-02'});
  assert.equal(r.count,2);
  assert.deepEqual(r.rows.map(row=>row.orderId).sort(),['later','o2']);
  assert.equal(r.rows.find(row=>row.orderId==='later').amount,7000);
  assert.equal(r.rows.find(row=>row.orderId==='o2').amount,4000);
  assert.equal(r.total,11000);
  assert.equal(r.missingCreated,1);
  assert.equal(salesOverview(state,{...query,from:'2026-12-01',to:'2026-12-02',query:'CH-9'}).count,1);
  assert.equal(salesOverview(state,{...query,from:'2026-12-01',to:'2026-12-02',creator:'night'}).rows[0].orderId,'o2');
  assert.throws(()=>salesOverview(state,{...query,creator:1}),/report_input/);
});

test('revenue overview page uses sage chart structure, escapes guest text, and keeps filters editable on a bad range',()=>{
  const html=dataCenterPage({orders:[stay,cancelled],operationsHistory:[]},{...pageOpts,tab:'revenue'});
  assert.match(html,/data-data-center/);
  assert.match(html,/data-overview-current="revenue"/);
  assert.match(html,/data-overview-tab="revenue"/);
  assert.match(html,/data-overview-tab="cashflow"/);
  assert.match(html,/data-kpi="stayTurnover"/);
  assert.match(html,/MYR 149749/);
  assert.match(html,/MYR 143749/);
  assert.match(html,/MYR 3000/);
  assert.match(html,/MYR 4000/);
  assert.match(html,/MYR 2000/);
  assert.match(html,/data-chart="consumptionMix"/);
  assert.match(html,/data-chart="stayTrend"/);
  assert.match(html,/11月26日/);
  assert.match(html,/#3f6a58/);
  assert.doesNotMatch(html,/#0f766e|#d6336c|#2563eb|#3b82f6/i);
  assert.match(html,/data-finance-filter="preset"/);
  assert.match(html,/data-finance-filter="from"/);
  const bad=dataCenterPage({orders:[]},{...pageOpts,from:'2026-02-30',to:'2026-12-02'});
  assert.match(bad,/role="alert"/);
  assert.match(bad,/report_input/);
  assert.match(bad,/data-finance-filter="from"/);
  assert.doesNotMatch(bad,/MYR 0/);
});

test('other overview tabs reuse existing totals, escape sales text, and do not invent unverified AR or stored-value figures',()=>{
  const later={...stay,id:'later',createdAt:'2026-12-02T04:00:00Z',guest:'<script>Later</script>',channelOrderId:'<ch>',nightlyRates:[{date:'2026-12-10',amount:7000}],extraCharges:[],commission:null,transactions:[]};
  const state={orders:[stay,cancelled,later],operationsHistory:[{id:'n1',propertyId:'P',type:'cash_note',direction:'income',amount:1500,date:'2026-12-02',method:'cash',itemName:'park',at:'2026-12-02T02:00:00Z'}]};
  const cash=dataCenterPage(state,{...pageOpts,tab:'cashflow'});
  assert.match(cash,/data-overview-current="cashflow"/);
  assert.match(cash,/cashflowOverviewTitle/);
  assert.match(cash,/data-overview-breakdown="method"/);
  assert.match(cash,/data-overview-breakdown="category"/);
  assert.match(cash,/data-kpi="turnover"/);
  assert.match(cash,/data-cashflow-hero/);
  assert.match(cash,/MYR 141500/);
  assert.match(cash,/data-chart="receiptMix"/);
  assert.match(cash,/data-chart="outflowMix"/);
  assert.match(cash,/data-cashflow-card="card"/);
  assert.doesNotMatch(cash,/企业储值|corporate stored|AR核销/);
  assert.doesNotMatch(cash,/#0f766e|#d6336c|#2563eb|#3b82f6/i);
  const byKind=dataCenterPage(state,{...pageOpts,tab:'cashflow',breakdown:'category'});
  assert.match(byKind,/data-cashflow-cards="category"/);
  assert.match(byKind,/categoryStayReceipts/);
  assert.match(byKind,/categoryNoteIncome/);
  assert.match(byKind,/categoryDepositIn/);
  assert.match(byKind,/data-cashflow-card="deposit_in"/);
  assert.match(byKind,/cashflowCategoryNote/);
  assert.match(byKind,/MYR 141500/,'hero receipts still exclude deposits in category mode');
  const channel=dataCenterPage(state,{...pageOpts,tab:'channel'});
  assert.match(channel,/data-chart="consumptionMix"/);
  assert.match(channel,/data-chart="stayTrend"/);
  assert.match(channel,/MYR 149249/);
  const sales=dataCenterPage(state,{...pageOpts,tab:'sales'});
  assert.match(sales,/data-kpi="salesBooked"/);
  assert.match(sales,/MYR 7000/);
  assert.match(sales,/&lt;script&gt;Later/);
  assert.match(sales,/&lt;ch&gt;/);
  assert.doesNotMatch(sales,/<script>Later/);
  assert.doesNotMatch(sales,/<ch>/);
  assert.match(sales,/data-open-stay="later"/);
  assert.match(sales,/data-finance-filter="query"/);
});

test('signed overview amounts use a leading minus and never invent a minus for zero',()=>{
  const format=n=>'RM'+((n/100).toFixed(2));
  assert.equal(signedOverviewMoney(format,0),'RM0.00');
  assert.equal(signedOverviewMoney(format,17939),'RM179.39');
  assert.equal(signedOverviewMoney(format,-17939),'-RM179.39');
  assert.equal(signedOverviewMoney(n=>'MYR '+n,-400),'-MYR 400');
});

test('an outflow-only day shows negative turnover and outflows, an empty receipt ring, and a 100% method slice',()=>{
  const state={orders:[{id:'r1',propertyId:'P',guest:'Guest',source:'airbnb',status:'checked_out',
    start:'2026-12-03',end:'2026-12-04',transactions:[{kind:'refund',method:'Airbnb代收',amount:17939,at:'2026-12-02T16:30:00Z'}]}],operationsHistory:[]};
  const r=cashflowOverview(state,{propertyId:'P',from:'2026-12-03',to:'2026-12-03'});
  assert.equal(r.receipts,0);
  assert.equal(r.outflows,17939);
  assert.equal(r.signedOutflows,-17939);
  assert.equal(r.turnover,-17939);
  assert.equal(r.methodBreakdown[0].method,'Airbnb代收');
  assert.equal(r.methodBreakdown[0].net,-17939);
  const html=dataCenterPage(state,{...pageOpts,from:'2026-12-03',to:'2026-12-03',today:'2026-12-03',tab:'cashflow'});
  assert.ok((html.match(/-MYR 17939/g)||[]).length>=2);
  assert.match(html,/data-cashflow-card="Airbnb代收"/);
  assert.match(html,/Airbnb代收/);
  assert.match(html,/data-chart="receiptMix"/);
  assert.match(html,/data-chart="outflowMix"/);
  assert.match(html,/100%/);
  const receipt=html.split('data-chart="receiptMix"')[1].split('data-chart="outflowMix"')[0];
  assert.match(receipt,/#c5d6ce/,'zero receipts keep the empty sage ring');
});
