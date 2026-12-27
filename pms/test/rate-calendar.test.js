import test from 'node:test';import assert from 'node:assert/strict';import {rateCalendar} from '../web/rate-calendar.js';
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
