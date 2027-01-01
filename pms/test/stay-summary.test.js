import test from 'node:test';
import assert from 'node:assert/strict';
import {renderStaySummary} from '../web/order-columns.js';

const base={id:'a',propertyId:'A',resourceId:'r1',roomTypeId:'t1',start:'2027-01-04',end:'2027-01-06',
  arrivalTime:'16:30',departureTime:'11:45',adults:2,children:1,infants:0,ratePlanCode:'WK'};
const options={propertyId:'A',lang:'en',resources:[],roomTypes:[
  {id:'t1',propertyId:'B',names:{en:'Hidden room'}},
  {id:'t1',propertyId:'A',names:{en:'Loft & Suite'},defaultRatePlanCode:'NEW'}],
  ratePlans:[{code:'WK',propertyId:'B',name:'Hidden plan'},{code:'WK',propertyId:'A',name:'Weekend & spring'},
    {code:'NEW',propertyId:'A',name:'New default'}]};
test('the same read-only summary shows booked times, composition and scoped plan without defaulting old orders',()=>{
  const before=structuredClone({base,options});
  const html=renderStaySummary(base,options);
  for(const text of ['2027-01-04 16:30 → 2027-01-06 11:45','Loft &amp; Suite','Weekend &amp; spring','WK','Adults 2','Children 1','Infants 0'])assert.ok(html.includes(text),text);
  assert.doesNotMatch(html,/Hidden|New default/);
  assert.equal(renderStaySummary({...base,propertyId:'B'},options),'');
  const legacy=renderStaySummary({...base,arrivalTime:undefined,departureTime:undefined,ratePlanCode:undefined},options);
  assert.match(legacy,/2027-01-04 → 2027-01-06/);
  assert.match(legacy,/data-stay-plan>—</);
  assert.doesNotMatch(legacy,/New default|15:00|12:00/);
  assert.deepEqual({base,options},before);
});
test('hourly details use the saved period including 24:00, never the inventory boundary or an overnight plan',()=>{
  const o={...base,end:'2027-01-05',hourly:{usageDate:base.start,startTime:'22:00',endTime:'24:00',hours:2,name:'Late <test>'}};
  for(const lang of ['zh','en','ms']){
    const html=renderStaySummary(o,{...options,lang});
    assert.match(html,/2027-01-04 22:00 → 24:00/);
    assert.match(html,/Late &lt;test&gt;/);
    assert.doesNotMatch(html,/2027-01-05|Weekend|WK|<test>|undefined/);
  }
});
test('unnamed legacy room types use a scoped product and gender, never a different store name',()=>{
  const legacy={...options,t:k=>({room:'Room',any:'Any'}[k]||k),
    roomTypes:[options.roomTypes[0],{id:'t1',legacy:true,propertyId:'A',names:{en:''}}]};
  const html=renderStaySummary({...base,productId:'room',gender:'any'},legacy);
  assert.match(html,/data-stay-type>Room · Any</);
  assert.doesNotMatch(html,/Hidden/);
});

test('a retired rate plan preserves its recorded code and only escaped markup can reach a card',()=>{
  const html=renderStaySummary({...base,id:'x"><i>',ratePlanCode:'retired <x>'},options);
  assert.match(html,/retired &lt;x&gt;/);
  assert.doesNotMatch(html,/<i>|<x>|Hidden|New default/);
});
