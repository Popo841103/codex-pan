import test from 'node:test';
import assert from 'node:assert/strict';
import {seed, apply, directoryEntries} from '../src/demo-store.js';
import {parityReport, parityCsv} from '../src/financial-reports.js';

const propertyId='TEST-KL', day='2027-02-01', next='2027-02-02', end='2027-02-03';
const first=propertyId+'-R1', second=propertyId+'-R2';
function fixture(){
  let state=seed(), n=0;
  const send=(type,fields={})=>{
    const id=fields.id||'event-'+(++n);
    state=apply(state,{id,propertyId,type,date:day,at:day+'T03:00:00Z',actor:'Test desk',...fields});
    return id;
  };
  send('business_date_init',{date:day});
  const stay=(id,resourceId,source='direct')=>send('create',{id,guest:'Test guest '+id,
    productId:'room',gender:'any',resourceId,roomTypeId:state.resources.find(r=>r.id===resourceId).roomTypeId,
    start:day,end,nightly:10000,source});
  stay('stay-a',first);
  const meal=(fields={})=>{
    send('directory_entry_save',{kind:'meal',name:'Breakfast',unitAmount:800,...fields});
    return state.directoryHistory.at(-1).entryId;
  };
  const mealId=meal();
  const grant=(fields={})=>send('meal_grant',{orderId:'stay-a',mealId,usageDate:day,quantity:3,...fields});
  const report=(kind,filters={})=>parityReport(state,{kind,propertyId,from:day,to:next,source:'all',...filters});
  return {send,stay,meal,mealId,grant,detail:q=>report('mealRedemption',q),
    summary:q=>report('mealSummary',q),get state(){return state;}};
}

test('meal desk uses the room on each usage day, including filters before aggregation',()=>{
  const f=fixture();
  const a=f.grant(), b=f.grant({usageDate:next,quantity:2});
  f.send('assign',{orderId:'stay-a',resourceId:second,fromDate:next,reason:'TEST move'});
  assert.deepEqual(f.detail().rows.map(r=>[r.id,r.usageDate,r.resourceId]),[[a,day,first],[b,next,second]]);
  assert.deepEqual(f.detail({resourceId:first}).rows.map(r=>r.id),[a]);
  assert.equal(f.summary({resourceId:second}).totals.quantity,2);
  assert.equal(f.summary({resourceId:first,from:next}).rows.length,0);
  assert.equal(f.detail({roomTypeId:'not-this-type'}).rows.length,0);
  const order=f.state.orders[0];
  order.inventoryStatus='boxed';
  assert.deepEqual(f.detail().rows.map(r=>r.resourceId),['','']);
  order.inventoryStatus='active';
  order.resourceId=null;
  assert.equal(f.detail({resourceId:first}).rows.length,0);
});

test('meal desk applies net redemption, status, channel and meal filters before totals',()=>{
  const f=fixture();
  f.stay('stay-b',second,'other');
  const a=f.grant(), b=f.grant({quantity:1}), c=f.grant({orderId:'stay-b',quantity:2});
  const tea=f.meal({name:'Tea'});
  f.grant({mealId:tea,quantity:5});
  f.send('meal_redeem',{entitlementId:a,quantity:1});
  f.send('meal_redeem',{entitlementId:b,quantity:1});
  const redemptionId=f.send('meal_redeem',{entitlementId:c,quantity:2});
  f.send('meal_reverse',{redemptionId,reason:'TEST reversal'});
  f.send('checkin',{orderId:'stay-a'});
  const before=structuredClone(f.state);
  assert.deepEqual(f.detail({mealId:f.mealId}).rows.map(r=>[r.id,r.redemption]),[[a,'partial'],[b,'full'],[c,'none']]);
  assert.deepEqual(f.summary({mealId:f.mealId,status:'checked_in'}).totals,{quantity:4,redeemed:2,remaining:2});
  assert.deepEqual(f.summary({mealId:f.mealId,redemption:'none'}).totals,{quantity:2,redeemed:0,remaining:2});
  assert.equal(f.detail({mealId:f.mealId,source:'other',redemption:'none'}).rows[0].id,c);
  assert.equal(f.summary({mealId:f.mealId,source:'direct',redemption:'none'}).rows.length,0);
  assert.deepEqual(f.summary({redemption:'partial'}).totals,{quantity:3,redeemed:1,remaining:2});
  assert.equal(f.detail({redemption:'full'}).rows[0].id,b);
  assert.deepEqual(f.state,before);
});

test('both meal views search the linked booking without exporting contacts or matching foreign records',()=>{
  const f=fixture();
  f.stay('stay-b',second);
  const a=f.grant();
  f.grant({orderId:'stay-b',quantity:7});
  Object.assign(f.state.orders[0],{reservationId:'Master-X',guest:'Synthetic Stay',channelOrderId:'External-X',
    phone:'000-12345',email:'sample@example.invalid',notes:'private-test'});
  f.state.reservations=[
    {propertyId,id:'Master-X',guest:'Synthetic Parent',stayIds:['stay-a']},
    {propertyId:'TEST-PG',id:'Master-X',guest:'Foreign Guest',stayIds:['stay-a']}
  ];
  for(const search of ['stay-a',' master-x ','EXTERNAL-X','synthetic parent','synthetic stay','000-12345','sample@example.invalid']){
    const detail=f.detail({search}), summary=f.summary({search});
    assert.deepEqual(detail.rows.map(r=>r.id),[a],search);
    assert.equal(summary.totals.quantity,3,search);
    for(const report of [detail,summary]){
      assert.doesNotMatch(JSON.stringify(report)+parityCsv(report),/synthetic|external-x|master-x|000-12345|example\.invalid|private-test/i);
    }
  }
  assert.equal(f.summary({search:'foreign guest'}).rows.length,0);
  assert.equal(f.detail({search:'private-test'}).rows.length,0);
  assert.equal(f.summary({search:'breakfast'}).totals.quantity,10);
});

test('summary keeps distinct grant snapshots without summing unit prices or repricing from the catalogue',()=>{
  const f=fixture();
  f.grant();
  f.grant({quantity:1});
  f.send('directory_entry_save',{kind:'mealCategory',name:'Morning'});
  const categoryId=directoryEntries(f.state,propertyId,'mealCategory')[0].entryId;
  const edit=fields=>f.meal({entryId:f.mealId,categoryId,...fields});
  edit({});
  f.grant();
  edit({pricingMethod:'person'});
  f.grant();
  edit({pricingMethod:'person',unitAmount:900});
  f.grant();
  edit({name:'New menu',unitAmount:1200});
  const report=f.summary();
  assert.deepEqual(report.rows.map(r=>[r.name,r.category,r.pricingMethod,r.unitAmount,r.quantity]),[
    ['Breakfast','','unit',800,4],['Breakfast','Morning','unit',800,3],
    ['Breakfast','Morning','person',800,3],['Breakfast','Morning','person',900,3]
  ]);
  assert.deepEqual(report.totals,{quantity:13,redeemed:0,remaining:13});
  assert.deepEqual(report.totals,f.detail().totals);
  assert.equal(f.summary({search:'New menu'}).rows.length,0);
});
