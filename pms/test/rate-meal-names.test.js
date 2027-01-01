import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {Store} from '../server/store.js';
import {apply,folio,mealEntitlements} from '../src/demo-store.js';
import {quoteRateStay,previewRateBatch,createRateDisplayReader} from '../src/rates.js';

const propertyId='TEST-KL',roomTypeId=propertyId+'-legacy-room-any',planCode='BB';
const start='2029-03-15',end='2029-03-16';
const stay=(n,over={})=>({productId:'room',roomTypeId,resourceId:propertyId+'-R'+n,
  gender:'any',start,end,adults:1,occupants:[{name:'TEST',gender:'any'}],ratePlanCode:planCode,...over});
function setup(t){
  const store=new Store(':memory:');t.after(()=>store.close());store.seedTestProperties();
  const admin=store.createUser({username:'test-meal-name',password:randomUUID(),role:'admin',propertyIds:[propertyId]});
  const read=()=>store.read(admin);
  const send=(type,fields={})=>store.command(admin,{key:randomUUID(),expectedRevision:read().revisions[propertyId],
    command:{type,propertyId,date:start,...fields}});
  const food=(name,entryId)=>send('directory_entry_save',{kind:'meal',entryId,name,unitAmount:1000,pricingMethod:'unit',active:true}).id;
  const configure=inclusions=>send('rate_plan_update',{planCode,name:'TEST plan',roomTypeIds:[roomTypeId],inclusions});
  const book=(stays,mode='reserve')=>send('create_reservation',{guest:'TEST',source:'direct',bookingKind:'individual',mode,
    autoAssign:false,stays,planMealNames:{other:'client value'}});
  send('business_date_init');
  const breakfast=food('TEST breakfast'),unused=food('TEST other meal');
  send('rate_plan_save',{code:planCode,name:'TEST plan',roomTypeIds:[roomTypeId]});
  configure([{mealId:breakfast,quantity:1,per:'guest'}]);
  send('rates_bulk_update',{roomTypeIds:[roomTypeId],planCode,amount:12300,
    ranges:[{from:start,to:start}],weekdays:[1,2,3,4,5,6,7]});
  return {read,send,book,food,configure,breakfast,unused};
}

test('the server snapshots only the included meal names and later edits affect only new bookings',t=>{
  const {read,send,book,food,breakfast,unused}=setup(t);
  const forged={planMealNames:{[breakfast]:'fake',[unused]:'injected'}};
  book([stay(1,forged)]);
  const first=read().orders[0];
  assert.deepEqual(first.planMealNames,{[breakfast]:'TEST breakfast'});
  food('TEST brunch',breakfast);
  book([stay(2,forged)],'checkin');
  const [old,current]=read().orders;
  assert.deepEqual(old.planMealNames,{[breakfast]:'TEST breakfast'});
  assert.deepEqual(current.planMealNames,{[breakfast]:'TEST brunch'});
  assert.deepEqual(old.planInclusions,current.planInclusions);
  assert.equal(current.status,'checked_in');
  assert.deepEqual(folio(old),folio(first));
  send('checkin',{orderId:old.id,planMealNames:forged.planMealNames});
  food('TEST renamed again',breakfast);
  const grants=mealEntitlements(read(),propertyId).filter(g=>g.planIncluded);
  assert.equal(grants.find(g=>g.orderId===old.id).name,'TEST breakfast');
  assert.equal(grants.find(g=>g.orderId===current.id).name,'TEST brunch');
});

test('the quote uses the latest local meal name, ignores other properties and excludes unrelated catalogue fields',t=>{
  const {read,food,breakfast}=setup(t);
  food('TEST updated',breakfast);
  const state=read();
  state.directoryHistory.push({propertyId:'TEST-PG',kind:'meal',entryId:breakfast,name:'TEST foreign',active:true});
  const quote=quoteRateStay(state,propertyId,stay(1,{planMealNames:{[breakfast]:'fake'}}));
  assert.deepEqual(quote.planMealNames,{[breakfast]:'TEST updated'});
  assert.deepEqual(quote.planInclusions,[{mealId:breakfast,quantity:1,per:'guest'}]);
});

test('no meal names can be injected through an empty plan or manual rate; legacy stays still check in',t=>{
  const {read,book,configure,breakfast}=setup(t);
  book([stay(1)]);
  const legacy=read();
  delete legacy.orders[0].planMealNames;
  const checked=apply(legacy,{propertyId,type:'checkin',id:'test-old',orderId:legacy.orders[0].id,date:start,at:start+'T03:00:00Z'});
  assert.equal(checked.orders[0].status,'checked_in');
  assert.ok(!Object.hasOwn(checked.orders[0],'planMealNames'));
  configure([]);
  const fromClient={planMealNames:{[breakfast]:'fake'}};
  book([stay(2,fromClient),stay(3,{...fromClient,ratePlanCode:'',nightly:12300})]);
  const [,empty,manual]=read().orders;
  assert.deepEqual(empty.planMealNames,{});
  assert.ok(!Object.hasOwn(manual,'planMealNames'));
});

for(const linked of [false,true])test('explicit reopening rejects an inactive meal on the '+(linked?'linked':'direct')+' plan without blocking closure or repricing',t=>{
 const {read,send,breakfast,configure,food}=setup(t);
 const code=linked?'CHILD':planCode;
 const roomTypeIds=[roomTypeId];
 if(linked){
  configure([]);
  send('rate_plan_save',{code,name:'TEST child',parentCode:planCode,adjustmentMode:'delta',adjustment:100,roomTypeIds});
  send('rate_plan_update',{planCode:code,name:'TEST child',roomTypeIds,inclusions:[{mealId:breakfast,quantity:1,per:'guest'}]});
 }
 send('directory_entry_save',{entryId:breakfast,kind:'meal',name:'TEST breakfast',unitAmount:1000,pricingMethod:'unit',active:false});
 const terms={roomTypeIds,planCode,amount:12300,ranges:[{from:start,to:start},{from:'2029-03-18',to:'2029-03-18'}],weekdays:[1,2,3,4,5,6,7]};
 const opening={...terms,sale:'open'};
 const before=read();
 assert.throws(()=>previewRateBatch(before,{...opening,propertyId}),/rate_meal_unavailable/);
 assert.throws(()=>send('rates_bulk_update',opening),/rate_meal_unavailable/);
 for(const k of ['rateChanges','rateCells','orders','revisions'])assert.deepEqual(read()[k],before[k]);
 send('rates_bulk_update',terms);
 send('rates_bulk_update',{...terms,priceMode:'percent',amount:500});
 const changed=read(),rows=changed.rateCells.filter(c=>c.planCode===code);
 assert.deepEqual(rows.map(c=>c.amount),linked?[13015,13015]:[12915,12915]);
 assert.equal(createRateDisplayReader(changed,propertyId)(code,roomTypeId,start).reason,'rate_meal_unavailable');
 assert.throws(()=>quoteRateStay(changed,propertyId,stay(1,{ratePlanCode:code})),/rate_meal_unavailable/);
 send('rates_bulk_update',{...terms,sale:'closed'});
 assert.ok(read().rateCells.every(c=>c.sale==='closed'));
 const display=createRateDisplayReader(read(),propertyId);
 for(const range of terms.ranges){
  const closed=display(code,roomTypeId,range.from);
  assert.deepEqual([closed.status,closed.sale,closed.reason],['dated','closed','rate_meal_unavailable']);
 }
 assert.throws(()=>send('rates_bulk_update',opening),/rate_meal_unavailable/);
 food('TEST breakfast',breakfast);
 send('rates_bulk_update',opening);
 assert.equal(quoteRateStay(read(),propertyId,stay(1,{ratePlanCode:code})).nightly,linked?12400:12300);
});
