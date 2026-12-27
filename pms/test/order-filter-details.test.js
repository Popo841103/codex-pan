import test from 'node:test';
import assert from 'node:assert/strict';
import {filterOrders} from '../src/order-filters.js';

const propertyId='TEST-MY',day='2028-02-29',next='2028-03-01';
function fixture(){
 const stay=(id,fields={})=>({id,propertyId,guest:'Synthetic',start:day,end:next,nightly:1500,
  status:'confirmed',source:'direct',createdBy:'front',roomTypeId:'requested',transactions:[],...fields});
 return {
  resources:[
   {id:'unit',propertyId:'TEST-OTHER',label:'Wrong-777',roomTypeId:'other'},
   {id:'unit',propertyId,label:'Room-B09',roomTypeId:'actual'},
   {id:'old',propertyId,label:'Archive-303',roomTypeId:'past',archived:true},
   {id:'hold',propertyId,label:'Internal-100',roomTypeId:'other'}
  ],
  roomTypes:['requested','actual','past'].map(id=>({id,propertyId})),
  orders:[
   stay('current',{resourceId:'unit',channelOrderId:'ch-ref',transactions:[{kind:'payment',amount:1500}]}),
   stay('clock',{resourceId:'unit',hourly:{usageDate:day},createdBy:'manager',
    status:'checked_in',transactions:[{kind:'payment',amount:1700}]}),
   stay('future',{resourceId:null,roomSegments:[{resourceId:'hold',start:day,end:next}]}),
   stay('box',{resourceId:null,inventoryStatus:'boxed',inventoryHistory:[{fromResourceId:'hold'}]}),
   stay('old-stay',{resourceId:'old',status:'checked_out',createdBy:undefined}),
   stay('external',{propertyId:'TEST-OTHER',resourceId:'unit',createdBy:'manager'})
  ]
 };
}
const matches=(state,filters,date=day)=>filterOrders(state,propertyId,date,filters).map(o=>o.id);

test('room lookup matches the assigned unit in this property and does not infer holds or past box assignments',()=>{
 const state=fixture(),before=structuredClone(state);
 assert.deepEqual(matches(state,{query:' room-b0 '}),['current','clock']);
 assert.deepEqual(matches(state,{query:'Wrong-777'}),[]);
 assert.deepEqual(matches(state,{query:'internal-100'}),[]);
 assert.deepEqual(matches(state,{resourceId:'hold'}),[]);
 assert.deepEqual(matches(state,{resourceId:'unit',query:'ch-ref'}),['current']);
 assert.deepEqual(matches(state,{tab:'deletedResource',query:'Archive-303',resourceId:'old'}),['old-stay']);
 assert.deepEqual(state,before);
});

test('room type uses the actual room or the requested type of an unassigned stay',()=>{
 const state=fixture();
 assert.deepEqual(matches(state,{roomType:'actual'}),['current','clock']);
 assert.deepEqual(matches(state,{roomType:'requested'}),['future','box']);
 assert.deepEqual(matches(state,{tab:'unassigned',roomType:'requested'}),['future']);
 assert.deepEqual(matches(state,{roomType:'other'}),[]);
 assert.deepEqual(matches(state,{roomType:'past',status:'checked_out'}),['old-stay']);
});

test('stay type and creator intersect with cash, exception and hourly departure-date filters',()=>{
 const state=fixture();
 assert.deepEqual(matches(state,{stayType:'normal'}),['current','future','box','old-stay']);
 assert.deepEqual(matches(state,{creator:'front'}),['current','future','box']);
 assert.deepEqual(matches(state,{creator:'manager',stayType:'hourly',cash:'refund',dateType:'end',from:day,to:day}),['clock']);
 assert.deepEqual(matches(state,{creator:'manager',stayType:'hourly',dateType:'end',from:next}),[]);
 assert.deepEqual(matches(state,{creator:'front',stayType:'hourly'}),[]);
 assert.deepEqual(matches(state,{resourceId:'unit',stayType:'normal',cash:'settled'}),['current']);
 assert.deepEqual(matches(state,{tab:'exceptions',exception:'late-departure',creator:'manager',stayType:'hourly'},next),['clock']);
 assert.deepEqual(matches(state,{tab:'boxed',creator:'front',from:next}),['box']);
 assert.deepEqual(matches(state,{creator:'all',stayType:'all',roomType:'all',resourceId:'all'}),matches(state,{}));
});
