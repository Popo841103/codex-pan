import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {apply,corporateBalance,directoryEntries,folio,seed,shiftSummary} from '../src/demo-store.js';
import {cashflowReport,parityReport} from '../src/financial-reports.js';
import {buildImport} from '../src/import-center.js';
import {Store} from '../server/store.js';

const propertyId='TEST-KL', start='2027-03-01', orderId='TEST-stay';
const stay={guest:'TEST cashier',productId:'room',gender:'any',resourceId:'TEST-KL-R1',start,end:'2027-03-02',nightly:10000};
const command=(type,id,fields)=>({type,id,propertyId,at:'2027-03-01T02:00:00Z',date:start,actor:'TEST cashier',...fields});
const initial=()=>apply(apply(seed(),command('business_date_init','init',{date:start})),command('create',orderId,stay));
const cash={kind:'payment',method:'cash',amount:3525};
const card={kind:'payment',method:'card',amount:1975};
const payment=(lines,fields={})=>command('payment','TEST-cashier',{orderId,lines,...fields});
const failed=(state,cmd,reason)=>{
  const before=structuredClone(state);
  assert.throws(()=>apply(state,cmd),reason);
  assert.deepEqual(state,before,'a failed line must not mutate the original folio, audit or balances');
};
function checkAudit(audit,rows,batchId){
  assert.equal(audit.id,batchId);
  assert.equal(audit.type,'payment');
  assert.equal(audit.cashierBatchId,batchId);
  assert.ok(rows.every(row=>row.cashierBatchId===batchId));
  assert.deepEqual(audit.lines,rows.map(({id,kind,amount,method,billId})=>
    ({id,kind,amount,method,...(billId?{billId}:{})})),
    'only posting ids, kinds, amounts, methods and applicable bill ids belong in the audit');
  for(const field of ['guest','reference','note','corporateId','methodName'])assert.ok(!Object.hasOwn(audit,field));
}

test('cashier: single payment keeps its original transaction id and no batch marker',()=>{
  const state=apply(initial(),command('payment','single',{orderId,...cash}));
  const [row]=state.orders[0].transactions;
  assert.equal(row.id,'single');
  assert.equal(row.cashierBatchId,undefined);
  assert.equal(folio(state.orders[0]).paid,3525);
});

test('cashier: one action records distinct tenders without becoming a multi-stay payment',()=>{
  const before=initial();
  const cmd=payment([cash,card],{reference:'R1',note:'TEST two methods'});
  const after=apply(before,cmd), order=after.orders[0], rows=order.transactions;
  assert.equal(before.orders[0].transactions.length,0);
  assert.equal(after.audit.length,before.audit.length+1);
  checkAudit(after.audit[0],rows,cmd.id);
  assert.deepEqual(rows.map(r=>[r.kind,r.method,r.amount]),[['payment','cash',3525],['payment','card',1975]]);
  assert.equal(new Set(rows.map(r=>r.id)).size,2);
  for(const row of rows){
    assert.ok(row.id);
    assert.equal(row.cashierBatchId,cmd.id);
    assert.equal(row.batchId,undefined);
    assert.deepEqual([row.at,row.actor,row.businessDate,row.reference,row.note],[cmd.at,cmd.actor,start,cmd.reference,cmd.note]);
  }
  assert.deepEqual(folio(order),{nights:1,charge:10000,paid:5500,due:4500,deposit:0});
});

test('cashier: refunds use the updated balance per line and never borrow from deposits',()=>{
  const state=initial();
  const deposit={kind:'deposit_in',method:'cash',amount:500};
  const release={kind:'deposit_out',method:'cash',amount:300};
  const refund={kind:'refund',method:'card',amount:2000};
  failed(state,payment([cash,release]),/refund/);
  failed(state,payment([cash,deposit,release,release]),/refund/);
  failed(state,payment([cash,deposit,refund,refund]),/refund/);
  const after=apply(state,payment([cash,deposit,release,refund]));
  assert.deepEqual(folio(after.orders[0]),{nights:1,charge:10000,paid:1525,due:8475,deposit:200});
});

test('cashier: same-time lines count once each across the shift and Malaysian transaction day',()=>{
  const cmd=payment([cash,card,{...cash,kind:'deposit_in',amount:500},{...cash,kind:'deposit_out',amount:100},
    {...cash,kind:'refund',amount:250}],{at:'2027-03-01T16:00:00Z'});
  const state=apply(initial(),cmd);
  const q={propertyId,from:'2027-03-02',to:'2027-03-02'};
  assert.equal(cashflowReport(state,{propertyId,from:start,to:start}).rows.length,0);
  const cashflow=cashflowReport(state,q), detail=parityReport(state,{...q,kind:'transactionDetail'});
  assert.deepEqual(cashflow.counts,{payment:2,refund:1,deposit_in:1,deposit_out:1});
  assert.equal(cashflow.totals.netAccommodation,5250);
  assert.equal(cashflow.totals.netDeposit,400);
  assert.equal(detail.rows.length,5);
  assert.deepEqual(new Set(detail.rows.map(r=>r.id)),new Set(state.orders[0].transactions.map(r=>r.id)));
  assert.ok(detail.rows.every(r=>r.businessDate===start&&r.localDate===q.from));
  assert.ok(cashflow.rows.every(r=>r.cashierBatchId===cmd.id));
  const shift=shiftSummary(state,{propertyId,operator:cmd.actor,from:cmd.at,to:'2027-03-01T16:00:01Z'});
  assert.deepEqual([shift.count,shift.net,shift.depositNet,shift.cashExpectedTotal],[5,5250,400,3275]);
});

test('cashier: split-bill restrictions apply per line, deposits stay outside the bill',()=>{
  let state=apply(initial(),command('settle_split','split',{orderId,bills:[
    {label:'A',charge:5500,paid:0},{label:'B',charge:4500,paid:0}
  ]}));
  const [a,b]=state.orders[0].splitBills;
  failed(state,payment([cash,card]),/bill_state/);
  failed(state,payment([cash,{...card,kind:'refund',amount:3526}],{billId:a.id}),/refund/);
  state=apply(state,payment([cash,{...cash,kind:'deposit_in',amount:300},card],{billId:a.id}));
  const order=state.orders[0];
  checkAudit(state.audit[0],order.transactions,'TEST-cashier');
  assert.deepEqual(order.transactions.map(t=>t.billId),[a.id,undefined,a.id]);
  assert.deepEqual(order.splitBills.map(x=>x.paid),[5500,0]);
  assert.equal(folio(order).deposit,300);
  failed(state,payment([cash,{...card,kind:'refund',amount:3526}],{id:'refund-b',billId:b.id}),/refund/);
  const settle=command('settle_bill','settled-a',{orderId,billId:a.id});
  failed(state,settle,/balance/);
  const released=apply(state,command('payment','release',{orderId,kind:'deposit_out',method:'cash',amount:300}));
  const closed=apply(released,settle);
  failed(closed,payment([{...cash,kind:'deposit_in'},card],{id:'closed-a',billId:a.id}),/bill_state/);
  const paid=apply(closed,payment([cash,{...card,amount:975}],{id:'b-paid',billId:b.id}));
  const final=apply(paid,command('settle_bill','settled-b',{orderId,billId:b.id}));
  failed(final,payment([cash,card],{id:'closed-folio',billId:b.id}),/folio_closed/);
});

test('cashier: mixed command shapes and per-line changes of identity or scope are rejected',()=>{
  const state=initial();
  for(const lines of [[],null,{},[cash,null],[cash,[]],[cash,{...card,method:''}]]){
    failed(state,payment(lines),/input|amount/);
  }
  failed(state,payment([cash,card],cash),/input|amount/);
  failed(state,payment([cash,card],{propertyId:'TEST-PG'}),/scope/);
  for(const key of ['type','lines','orderId','billId','propertyId','id','actor','at','businessDate','batchId','cashierBatchId','auditOverride']){
    failed(state,payment([cash,{...card,[key]:'TEST-override'}]),/input|amount/);
  }
});

test('cashier: the multi-line command accepts two to one hundred lines only',()=>{
  const state=initial();
  const lines=Array.from({length:100},()=>({...cash,amount:1}));
  failed(state,payment([cash]),/input/);
  failed(state,payment([...lines,cash]),/input/);
  const saved=apply(state,payment(lines)), rows=saved.orders[0].transactions;
  assert.equal(new Set(rows.map(row=>row.id)).size,100);
  assert.equal(folio(saved.orders[0]).paid,100);
  checkAudit(saved.audit[0],rows,'TEST-cashier');
});

test('cashier: booking imports keep their single paid amount and cannot embed a cashier batch',()=>{
  const state=apply(seed(),command('business_date_init','init',{date:start}));
  const importId='IMP-CASHIER-01';
  const built=buildImport(state,propertyId,'bookings',[
    ['guest','room','arrival','departure','paid','payment method'],
    ['TEST import','R01',start,stay.end,'55.00','cash']
  ],importId);
  assert.deepEqual(built.errors,[]);
  const batch=command('import_batch','import',{importId,kind:'bookings',fileName:'TEST.csv',part:1,parts:1,rows:built.items});
  const saved=apply(state,batch), [entry]=saved.orders[0].transactions;
  assert.equal(saved.orders[0].transactions.length,1);
  assert.deepEqual([entry.amount,entry.method,entry.reference,entry.cashierBatchId],[5500,'cash','import',undefined]);
  const changed=structuredClone(batch);
  const commands=changed.rows[0].commands, i=commands.findIndex(c=>c.type==='payment');
  const {type,id,orderId}=commands[i];
  commands[i]={type,id,orderId,lines:[cash,card]};
  failed(state,changed,/input/);
});

test('cashier: each named method and foreign currency keeps its posting-time validation',()=>{
  let state=apply(initial(),command('directory_entry_save','sgd',{kind:'cashierCurrency',name:'SGD',rateMicro:3456789,active:true}));
  state=apply(state,command('directory_entry_save','named',{kind:'paymentMethod',name:'TEST card',base:'card',active:true}));
  const methodId=directoryEntries(state,propertyId,'paymentMethod')[0].entryId;
  const foreign={...card,methodId,currency:'SGD',foreignAmount:1000,amount:3457};
  failed(state,payment([cash,{...foreign,amount:3456}]),/amount/);
  failed(state,payment([cash,{...foreign,method:'cash'}]),/input/);
  const row=apply(state,payment([cash,foreign])).orders[0].transactions[1];
  assert.deepEqual([row.methodId,row.methodName,row.currency,row.foreignAmount,row.rateMicro,row.amount],
    [methodId,'TEST card','SGD',1000,3456789,3457]);
});

test('cashier: two corporate lines cannot spend the same stored balance twice',()=>{
  let state=apply(initial(),command('directory_entry_save','customer',{kind:'corporate',name:'TEST account',corpType:'agency',code:'0001'}));
  const corporateId=directoryEntries(state,propertyId,'corporate')[0].entryId;
  state=apply(state,command('corporate_topup','top-up',{corporateId,amount:5500,method:'bank'}));
  const debit={...cash,method:'corporate',corporateId};
  failed(state,payment([debit,debit]),/corporate_balance/);
  assert.equal(corporateBalance(state,propertyId,corporateId),5500);
  const result=apply(state,payment([debit,{...debit,amount:1975}]));
  assert.equal(corporateBalance(result,propertyId,corporateId),0);
  assert.equal(folio(result.orders[0]).paid,5500);
});

function setup(t){
  const store=new Store(':memory:');
  t.after(()=>store.close());
  store.seedTestProperties();
  const make=role=>store.createUser({username:'TEST-cashier-'+role,password:randomUUID(),role,propertyIds:[propertyId]});
  const admin=make('admin');
  const send=(type,fields)=>store.command(admin,{key:randomUUID(),expectedRevision:store.read(admin).revisions[propertyId],command:{type,propertyId,...fields}});
  const id=send('create',stay).id;
  return {store,admin,make,send,id};
}

test('cashier SQLite: failure leaves no receipt, success increments once, replays cannot duplicate or alter lines',t=>{
  const {store,admin,make,id}=setup(t);
  const finance=make('finance'), viewer=make('viewer');
  const before=store.read(admin);
  const req={key:randomUUID(),expectedRevision:before.revisions[propertyId],
    command:payment([cash,card],{orderId:id,note:'TEST private note',reference:'TEST private reference'})};
  assert.throws(()=>store.command(viewer,req),/forbidden/);
  assert.throws(()=>store.command(finance,{...req,command:payment([cash,{...card,kind:'deposit_out'}],{orderId:id})}),/refund/);
  const rejected=store.read(admin);
  assert.deepEqual(rejected.revisions,before.revisions);
  assert.deepEqual(rejected.audit,before.audit);
  assert.deepEqual(rejected.orders,before.orders);
  const saved=store.command(finance,req);
  assert.equal(saved.revision,req.expectedRevision+1);
  assert.notEqual(saved.id,req.command.id);
  assert.deepEqual(store.command(finance,req),{...saved,replayed:true});
  assert.throws(()=>store.command(finance,{...req,command:{...req.command,lines:[cash,cash]}}),/idempotency_mismatch/);
  assert.throws(()=>store.command(finance,{...req,key:randomUUID()}),/stale_revision/);
  const after=store.read(admin), rows=after.orders[0].transactions;
  assert.equal(after.revisions[propertyId],saved.revision);
  assert.equal(after.audit.length,before.audit.length+1);
  assert.equal(rows.length,2);
  checkAudit(after.audit.find(a=>a.id===saved.id),rows,saved.id);
  assert.equal(new Set(rows.map(x=>x.id)).size,2);
  for(const row of rows){
    assert.equal(row.cashierBatchId,saved.id);
    assert.equal(row.actor,finance.username);
    assert.notEqual(row.at,req.command.at);
    assert.equal(row.at,rows[0].at);
  }
});

test('cashier SQLite: room-scoped cashiers cannot use a corporate line inside a mixed tender',t=>{
  const {store,admin,make,send,id}=setup(t);
  const limited=make('viewer');
  const room=store.read(admin).resources.find(r=>r.id===stay.resourceId);
  const role=send('role_save',{name:'TEST room cashier',actions:['payment'],roomTypeIds:[room.roomTypeId]});
  send('member_save',{username:limited.username,propertyRoles:{[propertyId]:role.id}});
  const corporateId=send('directory_entry_save',{kind:'corporate',name:'TEST account',corpType:'agency',code:'0001'}).id;
  send('corporate_topup',{corporateId,amount:5500,method:'bank'});
  const before=store.read(admin);
  const req={key:randomUUID(),expectedRevision:before.revisions[propertyId],
    command:payment([cash,{...card,method:'corporate',corporateId}],{orderId:id})};
  assert.throws(()=>store.command(limited,req),{status:403,message:'room_type_scope'});
  const rejected=store.read(admin);
  assert.deepEqual(rejected.orders,before.orders);
  assert.equal(corporateBalance(rejected,propertyId,corporateId),5500);
  const saved=store.command(limited,{...req,command:payment([cash,card],{orderId:id})});
  assert.equal(saved.revision,before.revisions[propertyId]+1);
});
