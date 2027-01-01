import test from 'node:test';import assert from 'node:assert/strict';import {rateCalendar} from '../web/rate-calendar.js';
import {quoteRateStay,previewRateBatch,changeRates,createRateDisplayReader} from '../src/rates.js';
test('calendar isolates properties, escapes plan labels and marks missing versus closed prices',()=>{const s={ratePlans:[{propertyId:'A',code:'X',name:'<script>',roomTypeIds:['R']},{propertyId:'B',code:'Y',name:'PRIVATE',roomTypeIds:['S']}],rateCells:[{propertyId:'A',planCode:'X',roomTypeId:'R',date:'2027-01-31',amount:10000,sale:'closed'}]};const h=rateCalendar(s,{propertyId:'A',start:'2027-01-31',days:2,currency:n=>'MYR '+n/100});assert(h.includes('2027-02-01'));assert(h.includes('&lt;script&gt;'));assert(!h.includes('PRIVATE'));assert(h.includes('MYR 100'));assert(h.includes('closed'));assert(h.includes('—'));});

test('invalid calendar dates fail instead of silently rolling to another month',()=>{assert.throws(()=>rateCalendar({},{propertyId:'A',start:'2027-02-30'}),/rate_dates/);assert.throws(()=>rateCalendar({},{propertyId:'A',start:'2027-01-01',days:1000}),/rate_dates/);});

test('archived plans are excluded from the active sales calendar',()=>{const html=rateCalendar({ratePlans:[{propertyId:'A',code:'OLD',name:'Archived plan',archived:true,roomTypeIds:['R']}],rateCells:[]},{propertyId:'A',start:'2027-01-01'});assert(!html.includes('Archived plan'));});

test('calendar follows the quoted weekday defaults, including zero, without inventing child prices',()=>{
 const state={
  roomTypes:[{propertyId:'A',id:'Q',names:{zh:'双人房',en:'Queen',ms:'Bilik queen'}}],
  ratePlans:[
   {propertyId:'A',code:'STD',kind:'independent',name:'Base',roomTypeIds:['Q'],weekdayAmounts:[0,2,3,4,5,6,700],defaultAmount:900},
   {propertyId:'A',code:'FALL',kind:'independent',name:'Single',roomTypeIds:['Q'],defaultAmount:350},
   {propertyId:'A',code:'DIS',kind:'derived',name:'Discount',parentCode:'STD',roomTypeIds:['Q']}
  ],
  rateCells:[{propertyId:'A',planCode:'STD',roomTypeId:'Q',date:'2027-02-02',amount:1700,sale:'closed',cta:true,minStay:3}]
 };
 const before=structuredClone(state);
 for(const [lang,label] of [['zh','双人房'],['en','Queen'],['ms','Bilik queen']]){
  const calls=[];
  const html=rateCalendar(state,{lang,propertyId:'A',start:'2027-01-31',days:3,currency:n=>'C'+n,availability:(id,d)=>{calls.push([id,d]);return 0;}});
  assert.deepEqual(calls,[['Q','2027-01-31'],['Q','2027-02-01'],['Q','2027-02-02']]);
  assert.ok(html.includes(label));
  assert.match(html,/>C700<[^]*>C0<[^]*>C1700</);
  assert.doesNotMatch(html,/>C900<|>C2</);
  assert.equal((html.match(/>C350</g)||[]).length,3);
  assert.equal((html.match(/data-rate-default/g)||[]).length,5);
  assert.equal((html.match(/data-rate-sold-out/g)||[]).length,9);
  assert.match(html,/data-rate-plan="DIS"[^]*STD/);
  assert.doesNotMatch(html.split('data-rate-plan="DIS"')[1],/>C\d+</);
  assert.match(html,/data-rate-view/);
  assert.match(html,/data-rate-restrictions hidden/);
 }
 assert.deepEqual(state,before);
});

test('active calendar excludes retired and out-of-scope types even when plan mappings survive',()=>{
 const state={
  roomTypes:[
   {propertyId:'B',id:'R',names:{en:'FOREIGN'}},
   {propertyId:'A',id:'R',names:{en:'Room <&>'}},
   {propertyId:'A',id:'S',names:{en:'RETIRED'},archived:true},
   {propertyId:'B',id:'O',names:{en:'OTHER'}}
  ],
  ratePlans:[{propertyId:'A',code:'STD',name:'Main',roomTypeIds:['R','S','O']}],
  rateCells:[{propertyId:'B',planCode:'STD',roomTypeId:'R',date:'2027-03-01',amount:999,sale:'closed'}]
 };
 const html=rateCalendar(state,{propertyId:'A',start:'2027-03-01',days:1,availability:id=>{assert.equal(id,'R');return 1;}});
 assert.match(html,/Room &lt;&amp;&gt;/);
 assert.doesNotMatch(html,/FOREIGN|RETIRED|OTHER|999/);
 assert.equal((html.match(/data-rate-cell=/g)||[]).length,1);
 assert.match(html,/—/);
});

test('the last rate also needs a representable following day for overnight availability',async()=>{
 const {validRateWindow}=await import('../web/rate-calendar.js');
 assert.equal(typeof validRateWindow,'function');
 assert.equal(validRateWindow('9999-12-17'),true);
 assert.equal(validRateWindow('9999-12-30',1),true);
 assert.equal(validRateWindow('2028-02-29',31),true);
 for(const [start,days] of [['9999-12-18',14],['9999-12-31',1],['10000-01-01',14],['2027-02-29',1],
    ['2028-02-29',0],['2028-02-29',32],['2028-02-29',1.5],['0000-01-01',1],[null,1]]){
  assert.equal(validRateWindow(start,days),false);
  assert.throws(()=>rateCalendar({},{propertyId:'P',start,days}),/rate_dates/);
 }
});

test('a duplicate price is flagged in all languages without falling back to the last or default price',()=>{
 const cell={propertyId:'P',roomTypeId:'TW',planCode:'T',date:'2028-02-29',amount:20200,sale:'closed',cta:true};
 const state={ratePlans:[{propertyId:'P',code:'T',name:'Standard',roomTypeIds:['TW'],defaultAmount:40400}],
  rateCells:[cell,{...cell,amount:20300,sale:'open'},{...cell,propertyId:'Q',amount:50500}]};
 const before=structuredClone(state);
 for(const [lang,message] of [['zh','价格重复，待核对'],['en','Duplicate rates — review needed'],['ms','Kadar berganda perlu disemak']]){
  const html=rateCalendar(state,{propertyId:'P',start:'2028-02-29',days:1,lang,availability:()=>2,
   currency:()=>assert.fail('ambiguous or fallback amount formatted')});
  assert.match(html,/data-rate-cell-conflict/);
  assert(html.includes(message));
  assert.match(html,/available 2/);
  assert.doesNotMatch(html,/data-rate-default|data-rate-sale|data-rate-restrictions|data-rate-sold-out/);
 }
 assert.deepEqual(before,state);
});

function fixture(plan={},row={}){
 const propertyId='A',roomTypeId='R',planCode='P';
 return {roomTypes:[{propertyId,id:roomTypeId}],ratePlans:[
  {propertyId,code:planCode,kind:'independent',roomTypeIds:[roomTypeId],defaultAmount:10000,...plan}],
  rateCells:[{propertyId,roomTypeId,planCode,date:'2028-03-01',amount:12000,...row}],rateChanges:[]};
}

test('an invalid day is flagged rather than advertised; valid length and arrival restrictions still display',()=>{
 for(const broken of [{sale:'typo'},{cta:'false'},{ctd:null},{minStay:6,maxStay:3},{amount:-1}]){
  const state=fixture({},broken);
  state.rateCells.push({...state.rateCells[0],date:'2028-03-02',amount:9500,sale:'open',minStay:3,maxStay:5,cta:true,ctd:false});
  const before=structuredClone(state);
  for(const [lang,label] of [['zh','待核对'],['en','review needed'],['ms','sila semak']]){
   const html=rateCalendar(state,{lang,propertyId:'A',start:'2028-03-01',days:2,availability:()=>3});
   const [bad,valid]=html.match(/<td data-rate-cell=[^]*?<\/td>/g);
   assert.match(bad,/data-rate-cell-invalid/);
   assert.ok(bad.includes(label));
   assert.match(bad,/available 3/);
   assert.doesNotMatch(bad,/12000|10000|data-rate-restrictions|data-rate-sale|data-rate-default/);
   assert.match(valid,/>9500<[^]*open[^]*3 \/ [^]*5[^]*CTA × · CTD ✓/);
  }
  assert.deepEqual(state,before);
 }
});

test('calendar and quote both reject unavailable parent, room, meal or policy without leaking a foreign price',()=>{
 for(const plan of [{kind:'derived',parentCode:'BASE'},{inclusions:[{mealId:'gone',quantity:1,per:'room'}]},
                     {cancellationPolicy:{kind:'incorrect'}},{}]){
  const state=fixture(plan);
  state.ratePlans.push({propertyId:'B',code:'BASE',kind:'independent',roomTypeIds:['R'],defaultAmount:77700});
  if(!Object.keys(plan).length)state.roomTypes.push({...state.roomTypes[0],archived:true});
  assert.throws(()=>quoteRateStay(state,'A',{ratePlanCode:'P',roomTypeId:'R',start:'2028-03-01',end:'2028-03-02'}),
   /rate_parent|rate_plan|rate_meal_unavailable|policy_input/);
  const html=rateCalendar(state,{propertyId:'A',start:'2028-03-01',days:1});
  assert.match(html,/data-rate-cell-invalid/);
  assert.doesNotMatch(html,/12000|77700|data-rate-restrictions/);
 }
});

test('a damaged cancellation policy keeps a confirmed closure visible without advertising a price',()=>{
 const state=fixture({cancellationPolicy:{kind:'partial',percent:-1}},{sale:'closed'});
 for(const lang of ['zh','en','ms']){
  const html=rateCalendar(state,{propertyId:'A',start:'2028-03-01',days:2,lang});
  assert.match(html,/data-rate-recorded-closed>closed/);
  assert.equal((html.match(/data-rate-recorded-closed/g)||[]).length,1);
  assert.doesNotMatch(html,/data-rate-sale/);
  assert.equal((html.match(/data-rate-policy-warning/g)||[]).length,2);
  assert.doesNotMatch(html,/12000|data-rate-restrictions|data-rate-cell-conflict/);
 }
});

test('other damaged terms cannot be presented as a confirmed closure alongside a policy warning',()=>{
 for(const [plan,cell] of [[{inclusions:[{mealId:'gone',quantity:1,per:'room'}]},{}],[{},{amount:-1}],[{},{cta:'bad'}]]){
  const state=fixture({...plan,cancellationPolicy:{kind:'incorrect'}},{sale:'closed',...cell});
  const value=createRateDisplayReader(state,'A')('P','R','2028-03-01');
  assert.equal(value.status,'invalid');
  assert.equal(value.sale,undefined);
  assert.equal(value.recordedClosed,undefined);
 }
});

test('an unavailable meal cannot hide an explicit closure or advertise the adjacent open day',()=>{
 const source=fixture({inclusions:[{mealId:'gone',quantity:1,per:'room'}]},{sale:'closed',minStay:2,ctd:true});
 source.rateCells.push({...source.rateCells[0],date:'2028-03-02',sale:'open'});
 const prior=structuredClone(source);
 for(const [lang,label] of [['zh','含餐'],['en','meal'],['ms','hidangan']]){
  const html=rateCalendar(source,{lang,propertyId:'A',start:'2028-03-01',days:2,availability:()=>3});
  const [closed,invalid]=html.match(/<td data-rate-cell=[^]*?<\/td>/g);
  assert.match(closed,/data-rate-sale/);
  assert.match(closed,/12000/);
  assert.match(closed,/CTD ×/);
  assert.match(closed,/data-rate-meal-warning/);
  assert.match(invalid,/data-rate-cell-invalid/);
  assert.match(invalid,/data-rate-meal-warning/);
  for(const cell of [closed,invalid])assert(cell.toLowerCase().includes(label));
  assert.doesNotMatch(invalid,/12000|10000|data-rate-restrictions|data-rate-sale|data-rate-default/);
 }
 assert.deepEqual(source,prior);
});

test('display reader distinguishes dated, default, missing, invalid and duplicate prices in its own window',()=>{
 const state=fixture({weekdayAmounts:[0,1,2,3,4,5,6]},{sale:'closed',ctd:true});
 state.ratePlans.push({...state.ratePlans[0],code:'NONE',weekdayAmounts:undefined,defaultAmount:undefined},
  {...state.ratePlans[0],code:'BAD',weekdayAmounts:[200]});
 const row=state.rateCells[0];
 state.rateCells.push({...row,propertyId:'B'},...['2028-03-02','2028-03-02','2028-03-03'].map(date=>({...row,date})));
 const read=createRateDisplayReader(state,'A',r=>r.date<'2028-03-03');
 assert.deepEqual(read('P','R','2028-03-01'),{status:'dated',amount:12000,sale:'closed',ctd:true,cta:false,minStay:0,maxStay:0});
 assert.deepEqual(read('P','R','2028-03-02'),{status:'conflict'});
 assert.deepEqual(read('P','R','2028-03-03'),{status:'default',amount:4,sale:'open',ctd:false,cta:false,minStay:0,maxStay:0});
 assert.deepEqual(read('NONE','R','2028-03-01'),{status:'missing'});
 assert.deepEqual(read('BAD','R','2028-03-01'),{status:'invalid'});
});

test('batch changes cannot silently normalize malformed restrictions or calculate from an invalid base',()=>{
 const command={propertyId:'A',planCode:'P',roomTypeIds:['R'],amount:200,ranges:[{from:'2028-03-01',to:'2028-03-01'}],
  weekdays:[1,2,3,4,5,6,7],type:'rates_bulk_update'};
 for(const [broken,operation,repair] of [
  [{amount:-1},{priceMode:'delta'},{}],[{amount:100000001},{priceMode:'percent',amount:-5000},{}],
  [{sale:''},{sale:'unchanged'},{sale:'open'}],[{ctd:null},{},{ctd:false}],
  [{minStay:-2},{},{minStay:0}],[{maxStay:'3'},{},{maxStay:3}]
 ]){
  const state=fixture({},broken),before=structuredClone(state);
  assert.throws(()=>previewRateBatch(state,{...command,...operation}),/rate_input/);
  assert.throws(()=>changeRates(state,{...command,...operation}),/rate_input/);
  assert.deepEqual(state,before);
  const [fixed]=previewRateBatch(state,{...command,...repair});
  assert.equal(fixed.after.amount,200);
  assert.deepEqual(fixed.before,before.rateCells[0]);
  assert.deepEqual(state,before);
 }
});

test('malformed plan mappings do not expose prices, authorize batches or break unrelated calendar rows',()=>{
 const cmd={propertyId:'A',planCode:'P',roomTypeIds:['R'],amount:8000,ranges:[{from:'2028-03-01',to:'2028-03-01'}],
  weekdays:[1,2,3,4,5,6,7],type:'rates_bulk_update'};
 for(const roomTypeIds of ['ROOM',null,{}]){
  const state=fixture({roomTypeIds});
  const good={...state.ratePlans[0],code:'GOOD',roomTypeIds:['R'],defaultAmount:12345};
  state.ratePlans.push(good);
  const before=structuredClone(state);
  assert.throws(()=>previewRateBatch(state,cmd),/rate_plan/);
  const html=rateCalendar(state,{propertyId:'A',start:'2028-03-01',days:1});
  assert.doesNotMatch(html,/data-rate-plan="P"|12000/);
  assert.match(html,/data-rate-plan="GOOD"[^]*12345/);
  assert.deepEqual(state,before);
 }
});
test('a first fixed price does not record a fallback for a rejected weekday schedule',()=>{
 const state=fixture({weekdayAmounts:[0,1,2,3,4,5,null]});
 const command={propertyId:'A',planCode:'P',roomTypeIds:['R'],amount:12345,ranges:[{from:'2028-03-02',to:'2028-03-02'}],
  weekdays:[1,2,3,4,5,6,7],type:'rates_bulk_update'};
 const [change]=previewRateBatch(state,command);
 assert.equal(change.before,null);
 assert.equal(change.defaultBefore,undefined);
 assert.equal(change.after.amount,12345);
 state.roomTypes.push({...state.roomTypes[0],archived:true});
 assert.throws(()=>previewRateBatch(state,command),/rate_plan/);
});

test('a same-price correction repairs only explicit null rules, including linked days, before quoting',()=>{
 const days=['2031-01-01','2034-02-02'],type='rates_bulk_update',propertyId='A',roomTypeId='R';
 const bulk={type,propertyId,planCode:'P',roomTypeIds:[roomTypeId],amount:10000,
   ranges:days.map(date=>({from:date,to:date})),weekdays:[1,2,3,4,5,6,7]};
 const stay={roomTypeId,ratePlanCode:'D',start:days[0],end:'2031-01-02'};
 for(const [key,value] of Object.entries({sale:'open',minStay:0,maxStay:0,cta:false,ctd:false})){
   const s=fixture();
   changeRates(s,{propertyId,type:'rate_plan_save',code:'D',name:'Linked',roomTypeIds:[roomTypeId],
     parentCode:'P',adjustmentMode:'delta',adjustment:1000});
   changeRates(s,bulk);
   const cell=date=>s.rateCells.find(r=>r.planCode==='D'&&r.date===date);
   cell(days[0])[key]=null;
   delete cell(days[1])[key];
   const snapshot=structuredClone(s),fix={...bulk,[key]:value};
   assert.throws(()=>quoteRateStay(s,propertyId,stay),/rate_input/);
   const changes=previewRateBatch(s,fix);
   assert.deepEqual(changes.map(r=>[r.after.planCode,r.after.date]),[['P',days[0]],['P',days[1]],['D',days[0]]],key);
   assert.equal(changes[2].before[key],null);
   assert.deepEqual(s,snapshot);
   changeRates(s,fix);
   assert.equal(cell(days[0])[key],value);
   assert(!Object.hasOwn(cell(days[1]),key));
   assert.equal(quoteRateStay(s,propertyId,stay).nightly,11000);
   assert.deepEqual(s.rateChanges.slice(0,snapshot.rateChanges.length),snapshot.rateChanges);
   assert.equal(previewRateBatch(s,fix).length,2);
 }
});

test('a derived plan cannot turn a malformed parent into an advertised price',()=>{
 for(const broken of [{amount:-1},{sale:'unknown'},{cta:1},{minStay:3,maxStay:1}]){
  const state=fixture({},broken),before=structuredClone(state);
  assert.throws(()=>changeRates(state,{propertyId:'A',type:'rate_plan_save',code:'D',name:'Derived',roomTypeIds:['R'],
   parentCode:'P',adjustmentMode:'delta',adjustment:100}),/rate_input/);
  assert.deepEqual(state,before);
 }
});
