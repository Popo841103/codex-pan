import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {Store} from '../server/store.js';
import {folio} from '../src/demo-store.js';

const propertyId='TEST-KL',date='2028-02-28',end='2028-02-29';
function setup(t,{country='SG',businessDate=date}={}){
  const store=new Store(':memory:');
  t.after(()=>store.close());
  store.seedTestProperties();
  const user=(username,role='operations')=>store.createUser({username,password:randomUUID(),role,propertyIds:[propertyId]});
  const admin=user('TEST-admin','admin'),desk=user('TEST-desk');
  const read=()=>store.read(admin),stay=()=>read().orders[0];
  const request=(type,fields)=>({key:randomUUID(),expectedRevision:read().revisions[propertyId],command:{type,propertyId,date,...fields}});
  const send=(type,fields,who=admin)=>store.command(who,request(type,fields));
  send('business_date_init',{date:businessDate});
  send('display_preferences_save',{preferences:{taxes:{tourism:{enabled:true,amount:1000,exemptCountries:['MY'],platformCollected:[]}}}});
  const orderId=send('create',{guest:'TEST synthetic',resourceId:'TEST-KL-R1',productId:'room',
    gender:'any',start:date,end,nightly:10000,country},desk).id;
  const tender=(amount,kind='payment')=>({orderId,kind,method:'cash',amount});
  const split=(charge,paid=0)=>send('settle_split',{orderId,bills:[
    {label:'A',charge:charge-5000,paid:paid/2},{label:'B',charge:5000,paid:paid/2}
  ]});
  const tax=exempt=>send('tourism_tax_set',{orderId,exempt,reason:'TEST exemption'});
  const blocked=action=>{
    const before=read();
    assert.throws(action,/folio_closed|bill_state|ar_state/);
    const after=read();
    for(const key of ['orders','arItems','arEvents','audit','revisions'])assert.deepEqual(after[key],before[key]);
  };
  return {store,user,desk,read,stay,orderId,send,request,tender,split,tax,blocked};
}

test('two desks, lost response, move, tax correction and deposit release conserve the original receipt',t=>{
  const {store,user,desk,stay,orderId,send,request,tender,tax}=setup(t);
  const other=user('TEST-second');
  const original=request('payment',tender(10000)),concurrent=request('payment',tender(10000));
  const received=store.command(desk,original);
  assert.throws(()=>store.command(other,concurrent),/stale_revision/);
  send('payment',tender(3000,'deposit_in'),other);
  send('checkin',{orderId},desk);
  assert.equal(folio(stay()).due,1000);
  send('assign',{orderId,resourceId:'TEST-KL-R2'},other);
  assert.deepEqual(store.command(desk,original),{...received,replayed:true});
  assert.equal(stay().transactions[0].id,received.id);
  tax(true);
  assert.equal(folio(stay()).due,0);
  tax(false);
  tax(false);
  assert.equal(stay().extraCharges.filter(x=>x.taxType==='tourism').length,1);
  send('payment',tender(1000),desk);
  assert.throws(()=>send('settle',{orderId},other),/balance/);
  const release=request('payment',tender(3000,'deposit_out'));
  const returned=store.command(other,release);
  assert.deepEqual(store.command(other,release),{...returned,replayed:true});
  assert.throws(()=>send('payment',tender(3000,'deposit_out'),desk),/refund/);
  send('settle',{orderId},other);
  send('checkout',{orderId,date:end},desk);
  const o=stay();
  assert.equal(o.resourceId,'TEST-KL-R2');
  assert.equal(o.status,'checked_out');
  assert.equal(o.folioClosed,true);
  assert.deepEqual(o.transactions.map(x=>[x.kind,x.amount]),[['payment',10000],['deposit_in',3000],['payment',1000],['deposit_out',3000]]);
  assert.deepEqual(folio(o),{nights:1,charge:11000,paid:11000,due:0,deposit:0});
});

for(const mode of ['settled','split']){
  test('check-in cannot add a charge to a '+mode+' prepaid folio',t=>{
    const {send,desk,orderId,tender,split,blocked}=setup(t);
    send('payment',tender(10000),desk);
    if(mode==='split')split(10000,10000);
    else send('settle',{orderId});
    blocked(()=>send('checkin',{orderId},desk));
  });
  test('exempt arrival with a '+mode+' prepaid folio still checks in without new charges',t=>{
    const {send,desk,stay,orderId,tender,split}=setup(t,{country:'MY'});
    send('payment',tender(10000),desk);
    if(mode==='split')split(10000,10000);
    else send('settle',{orderId});
    send('checkin',{orderId},desk);
    assert.equal(stay().status,'checked_in');
    assert.equal(folio(stay()).due,0);
    assert.equal(folio(stay()).charge,10000);
  });
}

test('a manual exemption reversal cannot add a new charge behind an in-house split',t=>{
  const {send,desk,orderId,split,tax,blocked}=setup(t);
  tax(true);
  send('checkin',{orderId},desk);
  split(10000);
  blocked(()=>tax(false));
});

test('a manual exemption cannot reduce a split total after one bill has been posted to AR',t=>{
  const {send,desk,stay,orderId,split,tax,blocked}=setup(t,{businessDate:end});
  send('checkin',{orderId},desk);
  split(11000);
  const accountId=send('ar_account_save',{name:'TEST company'}).id;
  send('ar_post',{orderId,accountId,billId:stay().splitBills[0].id,dueDate:end});
  assert.equal(folio(stay()).transferred,6000);
  assert.equal(folio(stay()).due,5000);
  blocked(()=>tax(true));
});
