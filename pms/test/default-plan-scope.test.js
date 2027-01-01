import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {apply,seed} from '../src/demo-store.js';
import {quoteRateStay} from '../src/rates.js';
import {Store} from '../server/store.js';
import {catalogPage} from '../web/catalog-ui.js';

const propertyId='TEST-KL',date='2028-02-29';
const edit={type:'room_type_save',productId:'room',gender:'any',names:{en:'TEST Alpine'},maxGuests:2};
const other=propertyId+'-legacy-room-any';
const initial={...edit,defaultRate:9075,weekdayRates:[9075,9150,9200,9300,9400,9500,9600]};
const send=(s,c)=>apply(s,{propertyId,id:randomUUID(),date,at:date+'T08:00:00Z',...c});
const rebind=(planCode,roomTypeIds)=>({type:'rate_plan_update',name:'TEST WK',roomTypeIds,planCode});
const first=()=>send(seed(),{...initial,id:'alpine'});
const roomTypeId='alpine',planCode='D1';
const display=(s,language)=>catalogPage(s,propertyId,language,x=>x,()=>true,'types');
test('first weekday prices can be added after room setup without taking over another rate plan',()=>{
  const unpriced=send(seed(),{...edit,id:roomTypeId});
  const renamed=send(unpriced,{...edit,roomTypeId,names:{en:'TEST Unpriced'}});
  assert.equal(renamed.roomTypes.find(r=>r.id===roomTypeId).defaultRatePlanCode,undefined);
  assert.deepEqual(renamed.ratePlans,unpriced.ratePlans);
  const catalog=send(renamed,{type:'rate_plan_save',name:'TEST Separate plan',code:'D1',roomTypeIds:[roomTypeId,other]});
  const prior=send(catalog,{type:'rates_bulk_update',planCode:'D1',roomTypeIds:[roomTypeId],
    ranges:[{from:date,to:date}],weekdays:[2],amount:2345});
  const week=[0,8600,8750,9000,9200,13000,10200];
  const priced=send(prior,{...edit,roomTypeId,defaultRate:0,weekdayRates:week});
  const type=priced.roomTypes.find(r=>r.id===roomTypeId);
  assert.equal(type.defaultRatePlanCode,'D2');
  assert.deepEqual(priced.ratePlans.slice(0,-1),prior.ratePlans);
  assert.deepEqual(priced.ratePlans.at(-1),{propertyId,code:'D2',name:'TEST Alpine · Default',
    roomTypeIds:[roomTypeId],kind:'independent',defaultAmount:0,weekdayAmounts:week,cancellationPolicy:{kind:'manual'}});
  for(const key of ['rateCells','rateChanges','orders','resources'])assert.deepEqual(priced[key],prior[key]);
  const quote=quoteRateStay(priced,propertyId,{roomTypeId,ratePlanCode:'D2',start:'2028-02-28',end:'2028-03-02'});
  assert.deepEqual(quote.nightlyRates.map(r=>r.amount),[0,8600,8750]);
  const revised=send(priced,{...initial,roomTypeId});
  assert.equal(revised.ratePlans.length,priced.ratePlans.length);
  assert.deepEqual(revised.ratePlans.at(-1).weekdayAmounts,initial.weekdayRates);
});
test('backfilling a default requires valid prices and an active room type with no previous default mapping',()=>{
  const unpriced=send(seed(),{...edit,id:roomTypeId});
  for(const fields of [{defaultRate:-1},{defaultRate:0,weekdayRates:[0]},{defaultRate:null},{weekdayRates:[1,2,3,4,5,6,-1]}])
    assert.throws(()=>send(unpriced,{...edit,roomTypeId,...fields}),/catalog_input/);
  for(const fields of [{archived:true},{defaultRatePlanCode:'GONE'}]){
    const unavailable=structuredClone(unpriced);
    Object.assign(unavailable.roomTypes.find(r=>r.id===roomTypeId),fields);
    assert.throws(()=>send(unavailable,{...initial,roomTypeId}),/rate_plan/);
  }
  assert.deepEqual(unpriced.ratePlans,[]);
  const zero=send(unpriced,{...edit,roomTypeId,defaultRate:0});
  assert.equal(zero.ratePlans.at(-1).defaultAmount,0);
  assert.deepEqual(zero.ratePlans.at(-1).roomTypeIds,[roomTypeId]);
});
test('a scoped first default binds once to the original room type and preserves booked rates and receipts',t=>{
  const store=new Store(':memory:');t.after(()=>store.close());store.seedTestProperties();
  const make=role=>store.createUser({username:'TEST-first-'+role,password:randomUUID(),role,propertyIds:[propertyId]});
  const admin=make('admin'),staff=make('viewer'),read=()=>store.read(admin);
  const request=command=>({key:randomUUID(),expectedRevision:read().revisions[propertyId],command:{propertyId,date,...command}});
  const post=command=>store.command(admin,request(command));
  const hidden=post({...edit,names:{en:'TEST Hidden'}}).id;
  const role=post({type:'role_save',name:'TEST own type',actions:['room_type_save'],roomTypeIds:[other]});
  post({type:'member_save',username:staff.username,propertyRoles:{[propertyId]:role.id}});
  const booking=post({type:'create',productId:'room',gender:'any',roomTypeId:other,resourceId:'TEST-KL-R1',
    guest:'TEST price unchanged',start:date,end:'2028-03-01',nightly:12345});
  post({type:'payment',orderId:booking.id,amount:2200,kind:'payment',method:'cash'});
  const before=read();
  assert.throws(()=>store.command(staff,request({...initial,roomTypeId:hidden})),/room_type_scope/);
  assert.deepEqual(read(),before);
  const save=request({...initial,roomTypeId:other});
  const saved=store.command(staff,save);
  const after=read();
  assert.deepEqual(after.ratePlans.at(-1).roomTypeIds,[other]);
  assert.equal(after.roomTypes.find(r=>r.id===other).defaultRatePlanCode,after.ratePlans.at(-1).code);
  assert.deepEqual(after.orders,before.orders);
  assert.deepEqual(after.resources,before.resources);
  assert.equal(after.revisions[propertyId],before.revisions[propertyId]+1);
  assert.deepEqual(store.command(staff,save),{...saved,replayed:true});
  assert.deepEqual(read(),after);
});
for(const [label,cmd] of [['archived',{type:'rate_plan_archive',planCode}],['remapped',rebind(planCode,[other])]]){
  test(label+' default plans cannot change another room price via a room type save',()=>{
    const s=send(first(),cmd),before=structuredClone(s);
    for(const fields of [{defaultRate:4900},{weekdayRates:Array(7).fill(7000)}])
      assert.throws(()=>send(s,{...edit,roomTypeId,...fields}),/rate_plan/);
    assert.deepEqual(s,before);
    const renamed=send(s,{...edit,roomTypeId,names:{en:'TEST Alpine 2'}});
    assert.deepEqual(renamed.ratePlans,before.ratePlans);
    assert.equal(renamed.roomTypes.find(r=>r.id===roomTypeId).names.en,'TEST Alpine 2');
  });
}
test('room settings show exact weekday prices, never detached or archived defaults, in all languages',()=>{
  const s=first(),retired=send(s,{type:'rate_plan_archive',planCode});
  const detached=send(s,rebind(planCode,[other]));
  const restored=send(detached,rebind(planCode,[roomTypeId]));
  for(const language of ['zh','en','ms']){
    for(const active of [s,restored]){
      const html=display(active,language);
      assert(html.includes('90.75')&&html.includes('91.50'));
    }
    for(const inactive of [retired,detached]){
      assert(!display(inactive,language).includes('class="wk"'));
    }
  }
});
test('limited room-type editors cannot adjust a default plan shared with an invisible room type',t=>{
  const store=new Store(':memory:');t.after(()=>store.close());store.seedTestProperties();
  const make=role=>store.createUser({username:'TEST-scope-'+role,password:randomUUID(),role,propertyIds:[propertyId]});
  const admin=make('admin'),user=make('viewer');
  const read=()=>store.read(admin);
  const post=(command,actor=admin)=>store.command(actor,{key:randomUUID(),expectedRevision:read().revisions[propertyId],command:{propertyId,date,...command}});
  const id=post(initial).id;
  const code=read().roomTypes.find(r=>r.id===id).defaultRatePlanCode;
  post(rebind(code,[id,other]));
  const role=post({type:'role_save',name:'TEST type editor',actions:['room_type_save'],roomTypeIds:[id]});
  post({type:'member_save',username:user.username,propertyRoles:{[propertyId]:role.id}});
  const partial=store.read(user).ratePlans.find(p=>p.code===code);
  assert.equal(partial.partialScope,true);
  const before=read();
  assert.throws(()=>post({...edit,roomTypeId:id,defaultRate:1,weekdayRates:Array(7).fill(1)},user),/room_type_scope/);
  const after=read();
  for(const key of ['ratePlans','rateChanges','roomTypes','revisions','audit'])assert.deepEqual(after[key],before[key]);
  post({...edit,roomTypeId:id,names:{en:'TEST room renamed'}},user);
  assert.deepEqual(read().ratePlans,before.ratePlans);
});
