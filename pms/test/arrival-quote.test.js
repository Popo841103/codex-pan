import test from 'node:test';
import assert from 'node:assert/strict';
import * as desk from '../src/demo-store.js';

const propertyId='TEST-KL',date='2028-02-28',end='2028-03-01',actor='TEST-desk';
const cmd=(type,props={})=>({type,id:'TEST-'+type,propertyId,actor,date,at:date+'T02:00:00Z',...props});
const initial=()=>desk.apply(desk.apply(desk.seed(),cmd('business_date_init')),cmd('display_preferences_save',{
  preferences:{taxes:{tourism:{enabled:true,amount:1025,exemptCountries:['MY'],platformCollected:['agoda']}}}
}));
function create(s,country,mode='checkin',source='direct'){
  const room=s.resources.find(r=>r.id===propertyId+'-R1');
  const stay={productId:room.productId,roomTypeId:room.roomTypeId,start:date,end,gender:'any',nightly:6000,
    occupants:[{name:'TEST',gender:'any'}]};
  return desk.apply(s,cmd('create_reservation',{guest:'TEST',bookingKind:'individual',autoAssign:true,
    country,mode,source,stays:[stay,{...stay,end:'2028-02-29'}]}));
}
test('direct arrival retains the submitting clerk on each assigned room and posted charge',()=>{
  const s=create(initial(),'SG');
  assert.deepEqual(s.orders.map(o=>desk.folio(o).charge).sort((a,b)=>a-b),[7025,14050]);
  assert.equal(s.orders.length,2);
  for(const o of s.orders){
    const [line]=o.extraCharges;
    assert.equal(line.actor,actor);
    assert.equal(line.businessDate,date);
    assert.equal(line.taxType,'tourism');
    assert.equal(line.unitAmount,1025);
    assert.equal(line.quantity,desk.folio(o).nights);
  }
  const items=s.audit.filter(x=>['checkin','assign'].includes(x.type));
  assert.equal(items.length,4);
  assert(items.every(x=>x.actor===actor));
});
test('configured exemption uses exact country codes and their directory labels without changing the supplied contact',()=>{
  for(const country of ['MY','my',' My ','Malaysia','马来西亚']){
    const s=create(initial(),country);
    for(const o of s.orders){
      assert.equal(o.country,country);
      assert.equal(desk.folio(o).charge,desk.folio(o).nights*6000,country);
      assert.equal(desk.tourismTaxStatus(s,o),'exempt');
    }
  }
  const other=initial();
  other.properties.find(p=>p.id===propertyId).displayPreferences.taxes.tourism.exemptCountries=['SG'];
  assert.equal(desk.tourismTaxStatus(other,{propertyId,country:'Singapore'}),'exempt');
  assert.equal(desk.tourismTaxStatus(other,{propertyId,country:'Malaysia'}),'hotel');
  assert.equal(desk.tourismTaxStatus(other,{propertyId,country:'MY'}),'hotel');
});
test('arrival preview matches subsequent posting and is not an advance charge or a second collection',()=>{
  const s=initial(),before=structuredClone(s);
  for(const [country,source,status,amount] of [['SG','direct','hotel',2050],['MY','direct','exempt',0],['SG','agoda','platform',0]]){
    const held=create(s,country,'reserve',source);
    const o=held.orders.find(o=>o.end===end);
    const frozen=structuredClone(held);
    const quote=desk.arrivalTaxQuote(held,o);
    assert.equal(quote.status,status);
    assert.equal(quote.amount,amount);
    assert.deepEqual(held,frozen);
    assert.equal(desk.folio(o).charge,12000);
    const saved=desk.apply(held,cmd('checkin',{orderId:o.id}));
    const arrived=saved.orders.find(r=>r.id===o.id);
    assert.equal(desk.folio(arrived).charge,12000+amount);
    assert.equal(desk.arrivalTaxQuote(saved,arrived).amount,0);
  }
  const missing=create(s,'','reserve').orders[0];
  assert.equal(desk.arrivalTaxQuote(s,missing).status,'unknown');
  assert.throws(()=>create(s,''),/tourism_country/);
  assert.equal(desk.arrivalTaxQuote(s,{...missing,hourly:{}}).amount,0);
  assert.equal(desk.arrivalTaxQuote(s,{...missing,tourismTaxExempt:{reason:'TEST'}}).amount,0);
  assert.deepEqual(s,before);
});
