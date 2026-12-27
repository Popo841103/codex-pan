import test from 'node:test';
import assert from 'node:assert/strict';
import {apply,seed} from '../src/demo-store.js';
import {dashboard} from '../src/dashboard.js';

const propertyId='TEST-KL';
const today='2028-03-03';
function stay(id,start,end,options={}){
  const state=apply(seed(),{type:'create',id,propertyId,date:today,at:'2028-03-02T16:05:00Z',
    guest:'TEST',productId:'room',gender:'any',source:'direct',start,end,nightly:1000});
  return {...state.orders[0],createdBusinessDate:today,...options};
}

test('seven prior business dates include overlapping nights across leap day, excluding the departure boundary and today',()=>{
  const state=seed();
  state.orders=[
    stay('before','2028-02-20','2028-02-25',{source:'booking'}),
    stay('overlap','2028-02-24','2028-02-26',{source:'agoda',status:'checked_out'}),
    stay('leap','2028-02-29','2028-03-01',{source:'agoda'}),
    stay('last','2028-03-02','2028-03-05',{source:'airbnb',status:'checked_in'}),
    stay('today','2028-03-03','2028-03-04',{source:'booking',createdBusinessDate:'2028-03-01'}),
    stay('future','2028-03-04','2028-03-05',{source:'booking',createdAt:'2028-03-01T00:00:00Z'})
  ];
  const {sources}=dashboard(state,propertyId,today);
  assert.deepEqual(sources,[
    {source:'agoda',count:2,percentage:2/3*100},
    {source:'airbnb',count:1,percentage:1/3*100}
  ]);
});

test('only eligible stays count, using one channel per parent in the selected property',()=>{
  const state=seed();
  state.reservations=[
    {id:'group',propertyId:'TEST-PG',source:'agoda'},
    {id:'group',propertyId,source:'booking'},
    {id:'elsewhere',propertyId:'TEST-PG',source:'agoda'}
  ];
  const item=(id,extra)=>stay(id,'2028-02-28','2028-03-02',extra);
  state.orders=[
    item('cancelled',{reservationId:'group',status:'cancelled'}),
    item('a',{reservationId:'group',source:'airbnb'}),
    item('b',{reservationId:'group'}),
    item('c',{reservationId:'elsewhere',source:'airbnb'}),
    item('boxed',{inventoryStatus:'boxed'}),
    item('void',{status:'cancelled'}),
    item('outside',{propertyId:'TEST-PG',source:'agoda'})
  ];
  const before=structuredClone(state);
  assert.deepEqual(dashboard(state,propertyId,today).sources,[
    {source:'booking',count:1,percentage:50},
    {source:'airbnb',count:1,percentage:50}
  ]);
  assert.deepEqual(state,before);
});

test('no eligible bookings produce no synthetic channel or non-finite percentages',()=>{
  const state=seed();
  state.orders=[stay('held','2028-02-28','2028-03-02',{inventoryStatus:'boxed'}),
    stay('cancelled','2028-03-01','2028-03-02',{status:'cancelled'})];
  assert.deepEqual(dashboard(state,propertyId,today).sources,[]);
});
