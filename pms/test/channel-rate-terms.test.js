import test from 'node:test';
import assert from 'node:assert/strict';
import * as rates from '../src/rates.js';

const id='TEST-KL',type='STD',code='BAR',date='2028-02-28';
function fixture(){
 const plan={propertyId:id,kind:'independent',code,roomTypeIds:[type],
   defaultAmount:11000,weekdayAmounts:[12000,13000,14000,15000,16000,17000,0]};
 const cell={propertyId:id,planCode:code,roomTypeId:type,date,amount:18050};
 const room={propertyId:id,id:type};
 const state={roomTypes:[room,{...room,propertyId:'TEST-PG'}],ratePlans:[plan,{...plan,propertyId:'TEST-PG'}],
   rateCells:[{...cell,propertyId:'TEST-PG',amount:1},{...cell,roomTypeId:'Other',amount:2},cell]};
 const read=(day=date)=>rates.channelDayTerms(state,id,code,type,day);
 return {plan,room,cell,state,read};
}
const open=amount=>({amount,sale:'open',minStay:0,maxStay:0,cta:false,ctd:false});
const errors=(fn,code)=>assert.throws(fn,{message:code});

test('channel terms match the quote for explicit, zero, leap day and seven weekday defaults',()=>{
 const {state,read,plan}=fixture();
 const before=structuredClone(state);
 const quoted=rates.quoteRateStay(state,id,{roomTypeId:type,ratePlanCode:code,start:'2028-02-27',end:'2028-03-07'});
 const range=rates.createChannelDayReader(state,id,code);
 for(const {date:day,amount} of quoted.nightlyRates){
   assert.deepEqual(read(day),open(amount));
   assert.deepEqual(range(type,day),open(amount));
 }
 assert.equal(read().amount,18050);
 assert.equal(read('2028-02-27').amount,0);
 assert.equal(read('2028-02-29').amount,13000);
 assert.deepEqual(state,before);
 delete plan.weekdayAmounts;
 assert.equal(read('2028-02-29').amount,11000);
});

test('closed, zero minimum and arrival/departure restrictions are not collapsed into a failed one-night quote',()=>{
 const {plan,cell,read}=fixture();
 plan.minStay=8;
 Object.assign(cell,{sale:'closed',minStay:0,maxStay:5,cta:true,ctd:true,amount:0});
 assert.deepEqual(read(),{amount:0,sale:'closed',minStay:0,maxStay:5,cta:true,ctd:true});
 assert.equal(read('2028-02-29').minStay,0);
 cell.minStay=3;cell.sale='open';
 assert.equal(read().minStay,3);
 assert.equal(read().cta,true);
});

test('room or plan absent, detached, ambiguous or retired in this property cannot quote another property',()=>{
 for(const mutate of [f=>f.plan.archived=true,f=>f.room.archived=true,f=>f.plan.roomTypeIds=['Other'],
   f=>f.state.ratePlans.shift(),f=>f.state.roomTypes.shift(),f=>f.state.ratePlans.push({...f.plan}),
   f=>f.state.roomTypes.push({...f.room}),f=>f.plan.roomTypeIds=type]){
   const f=fixture();mutate(f);errors(f.read,'rate_plan');
   errors(()=>rates.quoteRateStay(f.state,id,{roomTypeId:type,ratePlanCode:code,start:date,end:'2028-02-29'}),'rate_plan');
 }
 const {read,plan}=fixture();
 errors(()=>read('2027-02-29'),'rate_dates');
 delete plan.defaultAmount;delete plan.weekdayAmounts;
 errors(()=>read('2028-02-29'),'rate_missing');
});

test('damaged amounts, duplicate cells, malformed weeks and inconsistent local restrictions cannot fall back to an open rate',()=>{
 for(const row of [{amount:null},{amount:-1},{amount:10.7},{amount:100000001},{amount:'20'},
   {sale:'maybe'},{maxStay:2,minStay:3},{minStay:-1},{maxStay:367},{cta:'false'},{ctd:0}]){
   const {read,cell}=fixture();Object.assign(cell,row);errors(read,'rate_input');
 }
 const {state,plan,cell,read}=fixture();
 state.rateCells.push({...cell,amount:12});errors(read,'rate_input');
 for(const week of [[10000],[1,null,3,4,5,6,7],[1,-1,3,4,5,6,7]]){
   plan.weekdayAmounts=week;errors(()=>read('2028-02-29'),'rate_input');
 }
});

test('desk quotes refuse the same invalid prices and sales limits as a channel preview',()=>{
 const desk=f=>rates.quoteRateStay(f.state,id,{roomTypeId:type,ratePlanCode:code,start:date,end:'2028-02-29'});
 for(const invalid of [{sale:'unknown'},{amount:-1},{amount:'120'},{amount:null},{amount:100000001},{amount:0.1},
     {minStay:-1},{maxStay:367},{minStay:2,maxStay:1},{cta:0},{ctd:'false'}]){
   const f=fixture();Object.assign(f.cell,invalid);
   const before=structuredClone(f.state);
   errors(()=>desk(f),'rate_input');
   errors(f.read,'rate_input');
   assert.deepEqual(f.state,before);
 }
 const f=fixture();
 f.plan.weekdayAmounts=[1,null,3,4,5,6,7];
 assert.equal(desk(f).nightly,18050,'an explicit day does not need a default for departure');
 f.state.rateCells=[];
 errors(()=>desk(f),'rate_input');
 delete f.plan.weekdayAmounts;
 f.plan.defaultAmount=-1;
 errors(()=>desk(f),'rate_input');
 f.plan.defaultAmount=0;
 assert.equal(desk(f).nightly,0);
});

test('an invalid departure rule cannot silently allow a departure, and checkout never adds a charge',()=>{
 const f=fixture();
 const desk=()=>rates.quoteRateStay(f.state,id,{roomTypeId:type,ratePlanCode:code,start:date,end:'2028-02-29'});
 const departure={...f.cell,date:'2028-02-29',amount:99900,cta:true,sale:'closed',ctd:0};
 f.state.rateCells.push(departure);
 errors(desk,'rate_input');
 departure.ctd=false;
 assert.deepEqual(desk().nightlyRates,[{date,amount:18050}]);
 departure.ctd=true;
 errors(desk,'rate_departure');
});

test('a detached parent cannot leave an orphaned dated rate available on the desk',()=>{
 for(const damage of [f=>f.plan.archived=true,f=>f.plan.roomTypeIds=[],f=>f.plan.kind='derived',f=>f.state.ratePlans.shift()]){
   const f=fixture();
   rates.changeRates(f.state,{propertyId:id,type:'rate_plan_save',name:'Child',code:'DIS',roomTypeIds:[type],
     parentCode:code,adjustmentMode:'percent',adjustment:-1000});
   const desk=()=>rates.quoteRateStay(f.state,id,{roomTypeId:type,ratePlanCode:'DIS',start:date,end:'2028-02-29'});
   assert.equal(desk().nightly,16245);
   damage(f);
   errors(desk,'rate_parent');
   errors(()=>rates.channelDayTerms(f.state,id,'DIS',type,date),'rate_parent');
 }
});

test('channel readers reuse the current meal and cancellation validation of the desk',()=>{
 const {state,plan,read}=fixture();
 plan.inclusions=[{mealId:'test-meal',quantity:1,per:'room'}];
 const meal={propertyId:id,kind:'meal',entryId:'test-meal',active:true,name:'Test meal'};
 state.directoryHistory=[{...meal,propertyId:'TEST-PG'}];
 errors(read,'rate_meal_unavailable');
 state.directoryHistory.push(meal);assert.deepEqual(read(),open(18050));
 state.directoryHistory.push({...meal,active:false});errors(read,'rate_meal_unavailable');
 state.directoryHistory.push(meal);plan.cancellationPolicy={kind:'partial',percent:-1};errors(read,'policy_input');
});

test('an unavailable meal preserves only validated explicit closures in the desk and trial, in either reading order',()=>{
 for(const active of [false,undefined]){
  const {state,cell,plan,read}=fixture();
  plan.inclusions=[{mealId:'M',quantity:1,per:'room'}];
  if(active===false)state.directoryHistory=[{propertyId:id,entryId:'M',kind:'meal',active}];
  Object.assign(cell,{sale:'closed',ctd:true,minStay:2});
  state.rateCells.push({...cell,sale:'open',date:'2028-02-29'});
  const original=structuredClone(state),reason='rate_meal_unavailable';
  for(const days of [[date,'2028-02-29',date],['2028-02-29',date,'2028-02-29']]){
   const display=rates.createRateDisplayReader(state,id);
   const trial=rates.createChannelDayReader(state,id,code,{previewClosures:true});
   for(const day of days){
    if(day===date){
     const expected={...open(18050),sale:'closed',ctd:true,minStay:2,reason};
     assert.deepEqual(display(code,type,day),{status:'dated',...expected});
     assert.deepEqual(trial(type,day),expected);
    }else{
     assert.deepEqual(display(code,type,day),{status:'invalid',reason});
     errors(()=>trial(type,day),reason);
    }
    errors(()=>read(day),reason);
   }
  }
  assert.deepEqual(state,original);
 }
});

test('unavailable meals cannot bypass a price conflict, bad limits, invalid policy or a broken mapping on a closed day',()=>{
 for(const [damage,error] of [
  [f=>f.state.rateCells.push({...f.cell}),'rate_input'],
  [f=>f.cell.amount=-1,'rate_input'],
  [f=>f.cell.cta='true','rate_input'],
  [f=>Object.assign(f.cell,{minStay:4,maxStay:1}),'rate_input'],
  [f=>f.plan.cancellationPolicy={kind:'bad'},'policy_input'],
  [f=>f.room.archived=true,'rate_plan'],
  [f=>Object.assign(f.plan,{kind:'derived',parentCode:'NONE'}),'rate_parent']
 ]){
  const f=fixture();
  f.plan.inclusions=[{mealId:'M',quantity:1,per:'guest'}];
  f.cell.sale='closed';
  damage(f);
  const trial=rates.createChannelDayReader(f.state,id,code,{previewClosures:true});
  errors(()=>trial(type,date),error);
  const shown=rates.createRateDisplayReader(f.state,id)(code,type,date);
  assert(['conflict','invalid'].includes(shown.status));
  assert.equal(shown.sale,undefined);
 }
});

test('derived plan only exposes its own published cells with a valid local parent and no implicit parent default',()=>{
 const {state,plan}=fixture();
 const child={propertyId:id,type:'rate_plan_save',name:'Child',code:'DIS',roomTypeIds:[type],parentCode:code,adjustmentMode:'percent',adjustment:-1000};
 rates.changeRates(state,child);
 const read=(d=date)=>rates.channelDayTerms(state,id,child.code,type,d);
 assert.equal(read().amount,16245);
 errors(()=>read('2028-02-29'),'rate_missing');
 rates.changeRates(state,{type:'rates_bulk_update',propertyId:id,roomTypeIds:[type],planCode:code,
   ranges:[{from:date,to:date}],weekdays:[1],amount:13025,minStay:2,sale:'closed',ctd:true});
 assert.deepEqual(read(),{...open(11723),sale:'closed',minStay:2,ctd:true});
 plan.archived=true;errors(read,'rate_parent');
 plan.archived=false;plan.roomTypeIds=[];errors(read,'rate_parent');
});
