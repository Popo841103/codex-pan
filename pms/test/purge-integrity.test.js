// Only synthetic property state, including an in-memory SQLite transaction.
import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {Store} from '../server/store.js';
import {apply,seed,folio} from '../src/demo-store.js';

const propertyId='TEST-KL',date='2028-05-01',end='2028-05-02';
const room={productId:'room',roomTypeId:'TEST-KL-legacy-room-any',gender:'any',start:date,end,source:'direct',nightly:1000};
const cleanup={type:'purge_test_orders',propertyId,prefix:'test'};
let seq=0;
function send(s,type,fields={}){
  return apply(s,{id:'test-action-'+(++seq),propertyId,at:date+'T03:00:00Z',date,type,...fields});
}
function base(overrides={}){
  const s=send(seed(),'create',{...room,id:'plain',guest:'TEST plain'});
  return send(s,'create',{...room,id:'protected',guest:'TEST protected',...overrides});
}
function refuse(s,error){
  const before=structuredClone(s);
  assert.throws(()=>apply(s,cleanup),{message:error});
  assert.deepEqual(s,before,'no writes to any matching or unrelated record');
}

test('shared purge aborts without a receipt, revision, audit or inventory change when one candidate has a receipt or returned deposit',()=>{
  const store=new Store(':memory:');
  try{
    store.seedTestProperties();
    const user=store.createUser({username:'test-cleanup',password:randomUUID(),role:'admin',propertyIds:[propertyId]});
    const read=()=>store.read(user);
    const command=(payload,key=randomUUID())=>store.command(user,{key,expectedRevision:read().revisions[propertyId],command:{propertyId,...payload}});
    command({type:'create',...room,guest:'TEST plain'});
    const {id:orderId}=command({type:'create',...room,guest:'TEST paid',resourceId:propertyId+'-R1'});
    for(const kind of ['deposit_in','deposit_out','payment','refund']){
      command({type:'payment',orderId,kind,method:'cash',amount:800});
      const before=read(),key=randomUUID(),claims=store.db.prepare('SELECT count(*) n FROM claims').get().n;
      assert.throws(()=>command(cleanup,key),e=>e.status===400&&e.message==='purge_transactions');
      assert.deepEqual(read(),before);
      assert.equal(store.db.prepare('SELECT count(*) n FROM claims').get().n,claims);
      assert.equal(store.db.prepare('SELECT count(*) n FROM receipts WHERE request_key=?').get(key).n,0);
    }
    assert.equal(folio(read().orders.find(o=>o.id===orderId)).deposit,0);
    assert.equal(folio(read().orders.find(o=>o.id===orderId)).paid,0);
  }finally{store.close();}
});

test('settling a zero folio, reopening it, splitting and unsplitting remain protected',()=>{
  const orderId='protected';
  let s=send(base({nightly:0}),'settle',{orderId});
  refuse(s,'purge_folio');
  s=send(s,'reopen_folio',{orderId,reason:'TEST'});
  refuse(s,'purge_folio');
  s=send(base(),'settle_split',{orderId,bills:[{label:'A',charge:500,paid:0},{label:'B',charge:500,paid:0}]});
  refuse(s,'purge_folio');
  refuse(send(s,'settle_unsplit',{orderId,reason:'TEST'}),'purge_folio');
});

test('check-in and check-out protect a zero-rate stay, including after a status reversal',()=>{
  const orderId='protected';
  const s=send(base({nightly:0,resourceId:propertyId+'-R1'}),'checkin',{orderId});
  refuse(s,'purge_stay');
  refuse(send(s,'checkout',{orderId,date:end}),'purge_stay');
  refuse(send(s,'undo_checkin',{orderId}),'purge_stay');
});

test('issued or voided invoices, charges, cancellation fees and commission cannot be erased',()=>{
  let s=base();
  const orderId='protected';
  s.properties.find(p=>p.id===propertyId).displayPreferences={invoicing:{enabled:true,sellerName:'TEST'}};
  const issued=send(s,'invoice_issue',{orderId,id:'TEST-invoice'});
  refuse(issued,'purge_invoice');
  refuse(send(issued,'invoice_void',{invoiceId:'TEST-invoice',reason:'TEST'}),'purge_invoice');
  refuse(send(s,'cancel',{orderId,reason:'TEST',finalCharge:100}),'purge_charges');
  refuse(send(s,'commission_save',{orderId,amount:10,reference:'TEST',settled:false}),'purge_charges');
  for(const kind of ['charge','discount']){
    const charged=base();charged.orders[1].extraCharges=[{kind,name:'TEST',quantity:1,unitAmount:50,businessDate:date}];
    refuse(charged,'purge_charges');
  }
});

test('external mirrors, released imports, channel and booking engine links survive cleanup',()=>{
  for(const fields of [{external:{provider:'smartorder'}},{external:{provider:'nobeds',released:true}},{channelOrderId:'TEST-OTA'},{collection:'channel'},{source:'booking'},{source:'bookingengine'}]){
    const s=base();Object.assign(s.orders[1],fields);refuse(s,'purge_external');
  }
});

test('transfer and AR guards retain their errors even after a reversal, including ledger references',()=>{
  for(const field of ['folioTransfers','arMoves']){
    const s=base();s.orders[1][field]=[{amount:100},{amount:-100}];
    refuse(s,field==='arMoves'?'ar_state':'bill_state');
  }
  const s=base();s.arItems=[{propertyId,orderId:'protected',open:0,reversedBy:'TEST'}];
  refuse(s,'ar_state');
  const period=base();period.commissionPeriods=[{propertyId,month:'2028-05',entries:[{orderId:'protected'}]}];
  refuse(period,'commission_period');
});

function group(){
  const stay={...room,occupants:[{name:'TEST',gender:'any'}]};
  return send(seed(),'create_reservation',{id:'parent',guest:'TEST group',mode:'reserve',bookingKind:'individual',autoAssign:false,source:'direct',stays:[stay,stay]});
}
test('an entire parent must match before any stay can be removed, including inconsistent links',()=>{
  const s=group(),orderId=s.reservations[0].stayIds[1];
  refuse(send(s,'edit',{...room,orderId,guest:'Other synthetic'}),'purge_group');
  const missing=structuredClone(s);missing.reservations[0].stayIds.pop();refuse(missing,'purge_group');
  const paid=send(s,'payment',{orderId,kind:'payment',method:'cash',amount:100});
  refuse(paid,'purge_transactions');
  const clean=apply(s,cleanup);
  assert.equal(clean.orders.length,0);
  assert.equal(clean.reservations.length,0);
});

test('unrelated parent, other property history and unmatched protected stays do not block ordinary cleanup',()=>{
  const s=send(base({guest:'Protected other'}),'payment',{orderId:'protected',kind:'payment',method:'cash',amount:100});
  s.reservations.push({propertyId,id:'empty',stayIds:[]});
  s.operationsHistory=[{propertyId:'TEST-PG',type:'invoice_issue',orderId:'plain'}];
  const next=apply(s,cleanup);
  assert.deepEqual(next.reservations,s.reservations);
  assert.deepEqual(next.orders,s.orders.filter(o=>o.id==='protected'));
});

test('a protected match outside the first 50 preview rows blocks deletion in both views',async()=>{
  const {dataMaintenancePage}=await import('../web/workspace-ui.js');
  const state=base();
  state.orders=Array.from({length:51},(_,i)=>({...state.orders[0],id:'row'+i,guest:'TEST row '+i}));
  state.operationsHistory=[{type:'invoice_issue',propertyId,orderId:'row50'}];
  const html=dataMaintenancePage({state,propertyId,t:k=>k,can:()=>true,escape:x=>String(x)});
  assert.doesNotMatch(html,/TEST row 50/);
  assert.match(html,/data-cleanup-warning>cleanupBlocked purge_invoice/);
  assert.match(html,/data-cleanup-run disabled/);
  assert.match(html,/cleanupWillDelete<\/strong> 0/);
  refuse(state,'purge_invoice');
});

test('the same legacy order ID at another property never participates in matching or removal',()=>{
  const s=base(),other={...s.orders[0],propertyId:'TEST-PG',roomTypeId:'TEST-PG-legacy-room-any',transactions:[{kind:'payment',amount:500}]};
  s.orders.push(other);
  assert.deepEqual(apply(s,cleanup).orders,[other]);
});
