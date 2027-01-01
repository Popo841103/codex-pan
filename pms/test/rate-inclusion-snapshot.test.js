import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {Store} from '../server/store.js';
import {apply,folio,mealEntitlements} from '../src/demo-store.js';
import {quoteRateStay} from '../src/rates.js';

const propertyId='TEST-KL',roomTypeId=propertyId+'-legacy-room-any';
const start='2028-02-29',second='2028-03-01',end='2028-03-02';
const planCode='BB',roomTypeIds=[roomTypeId];
const stay=(number=1,extra={})=>({
  productId:'room',roomTypeId,resourceId:propertyId+'-R'+number,gender:'any',source:'direct',
  start,end,adults:1,children:1,occupants:[{name:'TEST A',gender:'any'},{name:'TEST B',gender:'any'}],
  ratePlanCode:planCode,...extra
});
const booking=(stays=[stay()],mode='reserve')=>({
  guest:'TEST',source:'direct',bookingKind:'individual',mode,autoAssign:false,stays
});
const grants=s=>mealEntitlements(s,propertyId).filter(g=>g.planIncluded);
const amounts=s=>grants(s).map(g=>[g.usageDate,g.mealId,g.quantity]);
function fixture(t){
  const db=new Store(':memory:');
  t.after(()=>db.close());
  db.seedTestProperties();
  const admin=db.createUser({username:'test-rate-meal',password:randomUUID(),role:'admin',propertyIds:[propertyId,'TEST-PG']});
  const read=()=>db.read(admin);
  const request=(type,fields={})=>({key:randomUUID(),expectedRevision:read().revisions[propertyId],
    command:{type,propertyId,date:start,...fields}});
  const post=req=>db.command(admin,req);
  const send=(type,fields)=>post(request(type,fields));
  const food=(name,active=true,entryId)=>send('directory_entry_save',{
    kind:'meal',name,unitAmount:1500,pricingMethod:'unit',active,entryId
  }).id;
  send('business_date_init');
  const breakfast=food('TEST breakfast'),tea=food('TEST tea');
  const toggle=active=>food('TEST breakfast',active,breakfast);
  const one={mealId:breakfast,quantity:1,per:'guest'},two={mealId:tea,quantity:3,per:'room'};
  send('rate_plan_save',{code:planCode,name:'TEST plan',roomTypeIds});
  const update=inclusions=>send('rate_plan_update',{roomTypeIds,name:'TEST updated',planCode,inclusions});
  update([one,two]);
  send('rates_bulk_update',{roomTypeIds,planCode,amount:10000,
    ranges:[{from:start,to:start},{from:second,to:second}],weekdays:[1,2,3,4,5,6,7]});
  return {read,send,request,post,breakfast,tea,one,two,toggle,update};
}

test('server freezes included quantities and basis on each stay, even when the plan changes or is retired',t=>{
  const {read,send,breakfast,tea,one,two,update}=fixture(t);
  const quoted=quoteRateStay(read(),propertyId,stay());
  assert.deepEqual(quoted.planInclusions,[one,two]);
  send('create_reservation',booking([stay(1,{planInclusions:[],inclusions:[]})]));
  const original=read().orders[0];
  assert.deepEqual(original.planInclusions,[one,two]);
  assert.deepEqual(grants(read()),[]);
  update([{...two,quantity:1}]);
  send('rate_plan_archive',{planCode});
  send('checkin',{orderId:original.id,planInclusions:[]});
  assert.deepEqual(amounts(read()),[[start,breakfast,2],[start,tea,3],[second,breakfast,2],[second,tea,3]]);
  assert.deepEqual(folio(read().orders[0]),folio(original));
  assert.equal(folio(original).charge,20000);
});

test('an empty plan snapshot stays empty and manual rates cannot inject entitlements',t=>{
  const {read,send,one,update}=fixture(t);
  update([]);
  send('create_reservation',booking([stay(1,{planInclusions:[one]}),stay(2,{ratePlanCode:'',nightly:10000,planInclusions:[one]})]));
  assert.deepEqual(read().orders[0].planInclusions,[]);
  assert(!Object.hasOwn(read().orders[1],'planInclusions'));
  update([one]);
  for(const {id} of read().orders)send('checkin',{orderId:id});
  assert.deepEqual(grants(read()),[]);
});

test('a disabled item blocks booking and direct arrival atomically, including later rooms in a reservation',t=>{
  const {read,send,toggle}=fixture(t);
  toggle(false);
  const before=read();
  assert.throws(()=>quoteRateStay(before,propertyId,stay()),/rate_meal_unavailable/);
  for(const mode of ['reserve','checkin']){
    assert.throws(()=>send('create_reservation',booking([stay(1,{ratePlanCode:'',nightly:10000}),stay(2)],mode)),/rate_meal_unavailable/);
    assert.deepEqual(read(),before);
  }
});

test('retired meal lines may be retained exactly or removed, never added, duplicated or changed',t=>{
  const {read,toggle,one,two,update}=fixture(t);
  toggle(false);
  update([two,one]);
  const before=read();
  for(const next of [[one,one],[{...one,quantity:2}],[{...one,per:'room'}]]){
    assert.throws(()=>update(next),/rate_meal_unavailable/);
    assert.deepEqual(read(),before);
  }
  update([two]);
  assert.throws(()=>update([two,one]),/rate_meal_unavailable/);
  assert.throws(()=>update([{...one,mealId:'absent'}]),/rate_input/);
  toggle(true);
  update([one]);
});

test('withdrawn food blocks unissued check-in without partial grants and restoring it honours the original quote',t=>{
  const {read,send,post,request,one,two,toggle,update}=fixture(t);
  update([two,one]);
  send('create_reservation',booking());
  const orderId=read().orders[0].id;
  toggle(false);
  update([two]);
  const before=read();
  assert.throws(()=>send('checkin',{orderId}),/rate_meal_unavailable/);
  assert.deepEqual(read(),before);
  toggle(true);
  const req=request('checkin',{orderId}),first=post(req);
  assert.equal(grants(read()).length,4);
  const after=read();
  assert.deepEqual(post(req),{...first,replayed:true});
  assert.deepEqual(read(),after);
});

test('direct arrival issues each room and meal once even after receipt replay and undo/recheck',t=>{
  const {read,send,request,post}=fixture(t);
  const req=request('create_reservation',booking([stay(1),stay(2)],'checkin'));
  const result=post(req);
  const saved=read();
  assert.deepEqual(saved.orders.map(o=>o.status),['checked_in','checked_in']);
  assert.equal(new Set(grants(saved).map(g=>g.id)).size,8);
  for(const o of saved.orders)assert.equal(grants(saved).filter(g=>g.orderId===o.id).length,4);
  assert.deepEqual(post(req),{...result,replayed:true});
  const orderId=saved.orders[0].id;
  send('undo_checkin',{orderId,reason:'TEST'});
  send('checkin',{orderId});
  assert.deepEqual(grants(read()),grants(saved));
});

test('legacy stays without a snapshot still use their own property plan and reject inactive items',t=>{
  const {read,send,toggle}=fixture(t);
  send('create_reservation',booking());
  const legacy=read();
  delete legacy.orders[0].planInclusions;
  const checkin=s=>apply(s,{propertyId,type:'checkin',id:'test-legacy',orderId:s.orders[0].id,date:start,at:start+'T03:00:00Z'});
  assert.equal(grants(checkin(legacy)).length,4);
  toggle(false);
  legacy.directoryHistory=read().directoryHistory;
  assert.throws(()=>checkin(legacy),/rate_meal_unavailable/);
  assert.deepEqual(grants(legacy),[]);
});

const amend=(send,orderId,from,to)=>send('edit',{orderId,guest:'TEST',source:'direct',start:from,end:to,nightly:10000});
const redeem=(state,grant,id)=>apply(state,{type:'meal_redeem',propertyId,id,entitlementId:grant.id,
  date:grant.usageDate,at:grant.usageDate+'T01:00:00Z',quantity:1});

test('re-check-in fills only new nights from booked terms even after a plan change',t=>{
  const {read,send,update,one,two,breakfast,tea}=fixture(t);
  send('create_reservation',booking([stay()],'checkin'));
  const before=read(),orderId=before.orders[0].id;
  send('undo_checkin',{orderId,reason:'TEST'});
  update([{...one,quantity:4},two]);
  amend(send,orderId,start,'2028-03-03');
  send('checkin',{orderId});
  const after=read();
  assert.deepEqual(grants(after).slice(0,4),grants(before));
  assert.deepEqual(amounts(after).slice(4),[[end,breakfast,2],[end,tea,3]]);
  assert.equal(folio(after.orders[0]).charge,30000);
  send('undo_checkin',{orderId,reason:'TEST'});
  send('checkin',{orderId});
  assert.deepEqual(grants(read()),grants(after));
});

test('a shortened stay keeps its grant and redemption history but cannot redeem a removed night',t=>{
  const {read,send,breakfast}=fixture(t);
  send('create_reservation',booking([stay()],'checkin'));
  const orderId=read().orders[0].id;
  send('meal_grant',{orderId,mealId:breakfast,usageDate:second,quantity:1});
  const original=read(),plan=grants(original).find(g=>g.usageDate===second&&g.mealId===breakfast);
  const manual=mealEntitlements(original,propertyId).find(g=>!g.planIncluded);
  const used=redeem(original,plan,'partial');
  const shortened=apply(used,{type:'edit',id:'shorten',propertyId,orderId,guest:'TEST',source:'direct',start,end:second,
    date:start,at:second+'T01:01:00Z',nightly:10000});
  assert.deepEqual(shortened.operationsHistory,used.operationsHistory);
  assert.equal(grants(shortened).find(g=>g.id===plan.id).redeemed,1);
  assert.throws(()=>redeem(shortened,plan,'removed-night'),/input/);
  assert.equal(mealEntitlements(redeem(shortened,manual,'manual'),propertyId).find(g=>g.id===manual.id).redeemed,1);
});

test('moving arrival excludes earlier grants, then reinstating the same dates never reissues them',t=>{
  const {read,send}=fixture(t);
  send('create_reservation',booking([stay()],'checkin'));
  const saved=read(),orderId=saved.orders[0].id,first=grants(saved)[0];
  send('undo_checkin',{orderId,reason:'TEST'});
  amend(send,orderId,second,end);
  assert.throws(()=>redeem(read(),first,'before-start'),/input/);
  amend(send,orderId,start,end);
  send('checkin',{orderId});
  assert.deepEqual(grants(read()),grants(saved));
  assert.equal(grants(redeem(read(),first,'restored'))[0].redeemed,1);
});

test('withdrawn meals block only missing nights, without reissuing or altering earlier grants',t=>{
  const {read,send,toggle}=fixture(t);
  send('create_reservation',booking([stay()],'checkin'));
  const saved=read(),orderId=saved.orders[0].id;
  send('undo_checkin',{orderId,reason:'TEST'});
  toggle(false);
  send('checkin',{orderId});
  assert.deepEqual(grants(read()),grants(saved));
  send('undo_checkin',{orderId,reason:'TEST'});
  amend(send,orderId,start,'2028-03-03');
  const before=read();
  assert.throws(()=>send('checkin',{orderId}),/rate_meal_unavailable/);
  assert.deepEqual(read(),before);
});
