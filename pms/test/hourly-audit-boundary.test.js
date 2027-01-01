import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {apply,seed,nightAuditExceptions,folio} from '../src/demo-store.js';
import {Store} from '../server/store.js';

const propertyId='TEST-KL',resourceId='TEST-KL-R1',date='2028-02-29',tomorrow='2028-03-01';
const plan=s=>({kind:'hourly',name:'TEST hours',roomTypeId:s.resources.find(r=>r.id===resourceId).roomTypeId,
  minHours:1,maxHours:4,unitHours:1,baseAmount:4000,unitAmount:1500});
const booking=(hourlyId,startTime='10:00')=>({guest:'TEST hourly',hourlyId,resourceId,usageDate:date,startTime,hours:2});
const send=(s,type,fields={})=>apply(s,{propertyId,type,id:randomUUID(),at:date+'T04:00:00Z',actor:'TEST',...fields});
function hourly(startTime){
  let state=send(seed(),'business_date_init',{date});
  const hourlyId=randomUUID();
  state=send(state,'directory_entry_save',{...plan(state),id:hourlyId});
  return send(state,'create_hourly',booking(hourlyId,startTime));
}

test('hourly departure is required on the usage day and becomes advisory after Handle All without closing the folio',()=>{
  let state=hourly();
  const orderId=state.orders[0].id;
  state=send(state,'checkin',{orderId,date});
  for(const [kind,amount] of [['payment',3000],['deposit_in',1000]])
    state=send(state,'payment',{orderId,kind,method:'cash',amount});
  const before=state.orders[0];
  assert.equal(before.end,tomorrow);
  assert.deepEqual(nightAuditExceptions(state,date),[
    {kind:'overdue_checkout',severity:'required',orderId,guest:before.guest,date}
  ]);
  assert.throws(()=>send(state,'night_audit',{mode:'auto'}),/night_audit_exceptions/);
  state=send(state,'night_audit_handle_all');
  const after=state.orders[0];
  assert.equal(after.status,'checked_out');
  assert.equal(after.end,tomorrow);
  assert(!after.folioClosed);
  assert.deepEqual(after.transactions,before.transactions);
  assert.deepEqual(folio(after),folio(before));
  const closed=send(state,'night_audit',{mode:'auto'});
  assert.equal(closed.businessDate,tomorrow);
  assert.equal(closed.nightAudits[0].blocking,0);
  assert.deepEqual(closed.nightAudits[0].exceptions,[
    {kind:'unsettled_history',severity:'advisory',orderId,guest:before.guest,date}
  ]);
});

test('Handle All compares hourly no-shows to the Malaysian operation day, including a slot ending at 24:00',()=>{
  const state=hourly('22:00'),stay=state.orders[0];
  assert.equal(stay.hourly.endTime,'24:00');
  for(const [instant,expected] of [['15:59:59','checked_in'],['16:00:00','checked_out']]){
    const result=send(state,'night_audit_handle_all',{at:date+'T'+instant+'Z'});
    assert.equal(result.businessDate,date);
    assert.deepEqual(result.orders[0],{...stay,status:expected});
    assert.equal(result.audit[0].handledAuditOrders[0].after,expected);
  }
});

test('a closed hourly date blocks checkout reversal in the shared service and override cannot bypass settlement',t=>{
  const store=new Store(':memory:');
  t.after(()=>store.close());
  store.seedTestProperties();
  const user=role=>store.createUser({username:'TEST-boundary-'+role,password:randomUUID(),role,propertyIds:[propertyId]});
  const admin=user('admin'),ops=user('operations');
  const read=()=>store.read(admin);
  const perform=(type,fields={},actor=admin,key=randomUUID())=>store.command(actor,{key,
    expectedRevision:read().revisions[propertyId],command:{type,propertyId,...fields}});
  perform('business_date_init',{date});
  const hourlyId=perform('directory_entry_save',plan(read())).id;
  const orderId=perform('create_hourly',booking(hourlyId)).id;
  perform('checkin',{orderId,date});
  perform('payment',{orderId,method:'cash',kind:'payment',amount:5500});
  perform('checkout',{orderId,date});
  const key=randomUUID();
  perform('undo_checkout',{orderId},ops,key);
  assert.equal(read().orders[0].status,'checked_in');
  perform('checkout',{orderId,date});
  perform('night_audit');
  const audited=read();
  assert.equal(audited.businessDates[propertyId],tomorrow);
  assert.equal(audited.orders[0].end,tomorrow);
  assert.throws(()=>perform('undo_checkout',{orderId},ops),/audited/);
  assert.throws(()=>perform('undo_checkout',{orderId}),/audited/);
  assert.throws(()=>perform('undo_checkout',{orderId,auditOverride:true},ops),/forbidden/);
  assert.equal(perform('undo_checkout',{orderId},ops,key).replayed,true);
  assert.deepEqual(read().revisions,audited.revisions);
  assert.deepEqual(read().orders,audited.orders);
  perform('undo_checkout',{orderId,auditOverride:true});
  assert.equal(read().orders[0].status,'checked_in');
  assert.deepEqual(read().orders[0].transactions,audited.orders[0].transactions);
  perform('checkout',{orderId,date});
  perform('settle',{orderId});
  assert.throws(()=>perform('undo_checkout',{orderId,auditOverride:true}),/bill_state/);
  assert.equal(read().orders[0].folioClosed,true);
});
