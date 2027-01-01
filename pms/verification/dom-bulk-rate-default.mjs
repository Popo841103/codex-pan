// node verification/dom-bulk-rate-default.mjs <path to jsdom/lib/api.js>
// Synthetic state only. Compare calendar and bulk quotes with the actual saved nights.
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {seed,apply} from '../src/demo-store.js';
import {createComposer,reservationWords} from '../web/reservation-ui.js';
const {JSDOM,VirtualConsole}=await import(pathToFileURL(resolve(process.argv[2])).href);
const propertyId='TEST-KL',day='2027-03-06',sunday='2027-03-07',monday='2027-03-08',end='2027-03-09';
const context={propertyId,date:day,at:day+'T00:15:00Z'};
const initial=seed();
const room=initial.roomTypes.find(t=>t.propertyId===propertyId&&t.productId==='room');
const bed=initial.roomTypes.find(t=>t.propertyId===propertyId&&t.productId==='bed');
const unit=type=>initial.resources.find(r=>r.propertyId===propertyId&&r.roomTypeId===type.id&&!r.archived).id;
room.defaultRatePlanCode='';
bed.defaultRatePlanCode='BED';
initial.ratePlans=[{propertyId,roomTypeIds:[bed.id],kind:'independent',name:'TEST bed',code:'BED',
 defaultAmount:3100,weekdayAmounts:[1000,1100,1200,1300,1500,1600,1400]}];
// Two overlapping ranges, Saturday and Monday only. Sunday keeps its weekday default.
const batch={...context,type:'rates_bulk_update',planCode:'BED',roomTypeIds:[bed.id],amount:1575,
 weekdays:[6,1],ranges:[{from:day,to:sunday},{from:sunday,to:monday}]};
const priced=apply(initial,{...batch,id:'TEST-RATE'});
assert.deepEqual(priced.rateChanges.map(c=>c.after.date),[day,monday]);
const blocked=apply(priced,{...batch,id:'TEST-STOP',sale:'closed'});
// A second desk sets the first default while the reservation form is open.
// Use genuine commands and separate snapshots, as a shared refresh does.
const unbound=structuredClone(priced);
delete unbound.roomTypes.find(t=>t.id===room.id).defaultRatePlanCode;
const bound=apply(unbound,{...context,id:'TEST-BIND',type:'room_type_save',roomTypeId:room.id,
 productId:room.productId,gender:room.gender,maxGuests:room.maxGuests,names:{en:'TEST room'},defaultRate:20000});
const planCode=bound.roomTypes.find(t=>t.id===room.id).defaultRatePlanCode;
assert(planCode);
const changeRoom={...batch,planCode,roomTypeIds:[room.id],amount:22000};
const closedRoom=apply(bound,{...changeRoom,id:'TEST-ROOM-CLOSE',sale:'closed'});
const raisedRoom=apply(bound,{...changeRoom,id:'TEST-ROOM-RAISE'});
const meal={...context,type:'directory_entry_save',kind:'meal',name:'TEST breakfast',unitAmount:900};
const mealPlan=apply(priced,{...meal,id:'TEST-MEAL'});
const mealId=mealPlan.directoryHistory.at(-1).entryId;
mealPlan.ratePlans[0].inclusions=[{mealId,quantity:1,per:'room'}];
const stoppedMeal=apply(mealPlan,{...meal,id:'TEST-STOP-MEAL',entryId:mealId,active:false});
const failures=[];
for(const lang of ['zh','en','ms']){
 const errors=[],dom=new JSDOM('<body></body>',{virtualConsole:new VirtualConsole().on('jsdomError',e=>errors.push(e.message))});
 globalThis.window=dom.window;globalThis.document=window.document;
 window.HTMLDialogElement.prototype.showModal=function(){this.open=true;};
 window.HTMLDialogElement.prototype.close=function(){this.open=false;};
 let state,saved;
 const t=k=>reservationWords[lang][k]??k;
 const composer=createComposer({getState:()=>state,getProperty:()=>propertyId,getLanguage:()=>lang,
  t,businessDate:()=>day,can:()=>true,sources:['direct'],currency:n=>(n/100).toFixed(2),
  commit:async command=>{saved=apply(state,{...context,...command,id:'TEST-BOOK'});},onSaved:()=>{}});
 const get=selector=>{const node=document.querySelector(selector);assert(node,selector);return node;};
 const button=name=>get('[data-command="'+name+'"]');
 const change=(selector,value)=>{
  const field=get(selector);
  assert(!field.matches(':disabled')&&!field.readOnly,selector);
  field.value=value;
  assert.equal(field.value,value,selector);
  for(const type of ['input','change'])field.dispatchEvent(new window.Event(type,{bubbles:true}));
 };
 async function check(label,source,fn){
  state=structuredClone(source);saved=null;
  try{await fn();assert.deepEqual(state,source);}
  catch(e){failures.push(lang+' '+label+' '+e.message);}
  finally{composer.close();}
 }
 function open(type){
  composer.open({day,end,resourceId:unit(type)});
  change('[data-field=guestFirst]','TEST');
 }
 function select(mode,type=bed){
  open(room);
  change('[data-field=nightly]','70');
  return pick(mode,type);
 }
 function pick(mode,type){
  button('toggle-bulk').click();
  const multi=mode==='multiple';
  if(multi)button('bulk-multiple').click();
  else if(get('[data-bulk=type]').value!==type.id)change('[data-bulk=type]',type.id);
  const field=k=>multi?'[data-bulk-type="'+type.id+'"] [data-bulk-field="'+k+'"]':'[data-bulk="'+k+'"]';
  change(field('quantity'),'1');
  return field;
 }
 function checkBedRange(field){
  const manual=get(field('nightly')),range=manual.closest('fieldset').querySelector('[data-bulk-plan]');
  assert(manual.hidden&&manual.disabled);
  assert(!range.hidden);
  assert.equal(range.textContent,'14.00 – 15.75');
  assert(get('[data-bulk-total]').textContent.includes('45.50'));
 }
 async function reserve(expected,bulk=true){
  if(bulk){
   assert(!button('bulk-stage').disabled,'expected a valid selection');
   button('bulk-stage').click();
   assert.equal(document.querySelectorAll('[data-row]').length,2);
  }
  const total=(bulk?21000:0)+expected.reduce((sum,value)=>sum+value,0);
  assert(get('#reservation-total').textContent.includes((total/100).toFixed(2)),'incorrect draft total');
  get('#reservation-form button[value=reserve]').click();await Promise.resolve();
  assert(saved,get('#reservation-error').textContent);
  assert.equal(saved.orders.length,bulk?2:1);
  if(bulk){
   assert.equal(saved.orders[0].resourceId,unit(room));
   assert.deepEqual(saved.orders[0].nightlyRates.map(r=>r.amount),[7000,7000,7000]);
  }
  const stay=saved.orders.at(-1);
  assert.deepEqual(stay.nightlyRates.map(r=>[r.date,r.amount]),[day,sunday,monday].map((d,i)=>[d,expected[i]]));
  return stay;
 }
 try{
  for(const how of ['new','calendar','switch-to-manual','switch-type']){
   await check(how+' requires a deliberate manual rate',priced,async()=>{
    if(how==='new'){composer.open({day,end});change('[data-field=guestFirst]','TEST');}
    else if(how==='calendar')open(room);
    else {
     open(bed);
     if(how==='switch-to-manual')change('[data-field=ratePlanCode]','');
     else change('[data-field=roomTypeId]',room.id);
    }
    const manual=get('[data-field=nightly]');
    assert.equal(manual.value,'');
    assert(!manual.readOnly&&manual.required);
    assert(get('#reservation-total').textContent.includes(t('bulkPriceRequired')));
    get('#reservation-form button[value=reserve]').click();await Promise.resolve();
    assert.equal(saved,null);
    change('[data-field=nightly]','0');
    await reserve([0,0,0],false);
   });
  }
  await check('calendar',priced,async()=>{
   open(bed);
   const stay=await reserve([1575,1400,1575],false);
   assert.equal(stay.resourceId,unit(bed));assert.equal(stay.ratePlanCode,'BED');
  });
  await check('switch from a room to a bed',priced,async()=>{
   const field=select('single',room);
   change(field('nightly'),'156');
   change('[data-bulk=type]',bed.id);
   assert.equal(get(field('ratePlanCode')).value,'BED','room rate carried over to a bed');
   checkBedRange(field);
   const stay=await reserve([1575,1400,1575]);
   assert.equal(stay.roomTypeId,bed.id);assert.equal(stay.ratePlanCode,'BED');
  });
  for(const mode of ['single','multiple']){
   for(const reopen of [false,true])await check(mode+(reopen?' reopen':' first open')+' after binding',reopen?closedRoom:bound,async()=>{
    const fresh=state;
    state=structuredClone(unbound);
    open(room);change('[data-field=nightly]','70');
    if(reopen){
     const prior=pick(mode,room);
     change(prior('nightly'),'133');
     button('bulk-cancel').click();
    }
    state=fresh;
    const field=pick(mode,room);
    assert.equal(get(field('ratePlanCode')).value,planCode,'new room plan missing from picker');
    assert.equal(get(field('nightly')).value,'','cancelled price reused');
    if(reopen){
     assert(get('[data-bulk-total]').textContent.includes(t('rate_closed')));
     assert(button('bulk-stage').disabled&&button('bulk-assign').disabled);
     assert.equal(saved,null);
    }else{
     assert(get('[data-bulk-total]').textContent.includes('600.00'));
     assert.equal((await reserve([20000,20000,20000])).ratePlanCode,planCode);
    }
   });
   await check(mode+' preserve manual entry across binding',bound,async()=>{
    const fresh=state;
    state=structuredClone(unbound);
    const field=select(mode,room);
    change(field('nightly'),'133');
    state=fresh;
    change('[data-row="0"] [data-field=adults]','1');
    assert.equal(get(field('ratePlanCode')).value,'');
    assert.equal(get(field('nightly')).value,'133');
    assert(!(await reserve([13300,13300,13300])).ratePlanCode);
   });
   await check(mode+' review new amount on active default',raisedRoom,async()=>{
    const fresh=state;
    state=structuredClone(unbound);
    open(room);change('[data-field=nightly]','70');
    state=structuredClone(bound);
    // Redraw before opening so this part also tests an already bound picker.
    change('[data-row="0"] [data-field=adults]','1');
    const field=pick(mode,room);
    assert.equal(get(field('ratePlanCode')).value,planCode);
    assert(get('[data-bulk-total]').textContent.includes('600.00'));
    state=fresh;
    button('bulk-stage').click();
    assert.equal(document.querySelectorAll('[data-row]').length,1);
    assert.equal(get('#reservation-error').textContent,t('bulkRequote'));
    assert(get('[data-bulk-total]').textContent.includes('640.00'));
    assert.equal(saved,null);
    assert.equal((await reserve([22000,20000,22000])).ratePlanCode,planCode);
   });
   await check(mode+' default',priced,async()=>{
    const field=select(mode);
    assert.equal(get(field('ratePlanCode')).value,'BED','missing default bed plan');
    checkBedRange(field);
    const stay=await reserve([1575,1400,1575]);
    assert.equal(stay.roomTypeId,bed.id);assert.equal(stay.ratePlanCode,'BED');
   });
   await check(mode+' no plan',priced,async()=>{
    const field=select(mode,room);
    assert.equal(get(field('ratePlanCode')).value,'');
    assert(button('bulk-stage').disabled&&button('bulk-assign').disabled,'untouched manual rate silently accepted');
    assert.equal(get(field('nightly')).value,'');
    assert.equal(get('[data-bulk-total]').textContent,t('bulkPriceRequired'));
    change(field('nightly'),'0');
    const stay=await reserve([0,0,0]);
    assert.equal(stay.roomTypeId,room.id);
   });
   for(const amount of ['0','19.75'])await check(mode+' manual '+amount,priced,async()=>{
    const field=select(mode);
    change(field('ratePlanCode'),'');
    assert(button('bulk-stage').disabled);
    change(field('nightly'),amount);
    change(field('ratePlanCode'),'BED');change(field('ratePlanCode'),'');
    assert.equal(get(field('nightly')).value,amount);
    const stay=await reserve(Array(3).fill(Number(amount)*100));
    assert(!stay.ratePlanCode);assert.equal(stay.roomTypeId,bed.id);
   });
   for(const [reason,fixture] of [['rate_closed',blocked],['rate_meal_unavailable',stoppedMeal]]){
    await check(mode+' '+reason,fixture,()=>{
     const field=select(mode);
     assert(button('bulk-stage').disabled&&button('bulk-assign').disabled,'unavailable plan silently accepted');
     assert.equal(get(field('ratePlanCode')).value,'BED');
     assert(get('[data-bulk-total]').textContent.includes(t(reason)));
     button('bulk-stage').click();
     assert.equal(document.querySelectorAll('[data-row]').length,1);
     assert.equal(saved,null);
    });
   }
  }
  assert.deepEqual(errors,[]);
 }finally{dom.window.close();}
}
assert.deepEqual(failures,[]);
console.log('PASS zh/en/ms: calendar, single and mixed bulk, weekend default, manual zero, closed sale, inactive meal and desk refresh before and during selection.');
