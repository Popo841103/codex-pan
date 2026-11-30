import test from 'node:test';
import assert from 'node:assert/strict';
import {seed,apply,folio,taxSettings,tourismTaxStatus} from '../src/demo-store.js';
const propertyId='TEST-KL';let seq=0;
const send=(s,type,extra={})=>apply(s,{propertyId,id:'tx-'+(++seq),at:'2027-04-02T03:00:'+String(seq).padStart(2,'0')+'Z',date:'2027-04-02',type,...extra});
const stay=(s,id,resourceId,country,extra={})=>send(s,'create',{id,guest:'Synthetic '+id,productId:'room',gender:'any',resourceId,start:'2027-04-02',end:'2027-04-05',nightly:10000,country,...extra});
test('旅游税：外国客人按每间每晚代收，马来西亚客人免收，平台已代收的不重复收，可按原因豁免',()=>{
 let s=send(seed(),'business_date_init',{date:'2027-04-02'});
 assert.equal(taxSettings(s,propertyId).tourism.enabled,false);
 s=send(s,'display_preferences_save',{preferences:{taxes:{tourism:{enabled:true,amount:1000,exemptCountries:['MY'],platformCollected:['agoda']}}}});
 s=stay(s,'sg','TEST-KL-R1','SG');s=send(s,'checkin',{orderId:'sg',date:'2027-04-02'});
 let o=s.orders.find(x=>x.id==='sg');assert.equal(folio(o).charge,30000+3000);assert.equal(o.extraCharges[0].taxType,'tourism');
 s=stay(s,'my','TEST-KL-R2','MY');s=send(s,'checkin',{orderId:'my',date:'2027-04-02'});
 assert.equal(folio(s.orders.find(x=>x.id==='my')).charge,30000);assert.equal(tourismTaxStatus(s,s.orders.find(x=>x.id==='my')),'exempt');
 s=send(s,'tourism_tax_set',{orderId:'sg',exempt:true,reason:'MyPR 持有人'});
 o=s.orders.find(x=>x.id==='sg');assert.equal(folio(o).charge,30000);assert.equal(tourismTaxStatus(s,o),'exempt');
 s=send(s,'tourism_tax_set',{orderId:'sg',exempt:false});assert.equal(folio(s.orders.find(x=>x.id==='sg')).charge,33000);
 assert.throws(()=>send(s,'display_preferences_save',{preferences:{taxes:{sst:{enabled:true,rateBp:800,mode:'bad',registrationNo:''}}}}),/input/);
});
test('旅游税：开启后没有国籍不能入住',()=>{
 let s=send(seed(),'business_date_init',{date:'2027-04-02'});
 s=send(s,'display_preferences_save',{preferences:{taxes:{tourism:{enabled:true,amount:1000,exemptCountries:['MY'],platformCollected:[]}}}});
 s=stay(s,'nocountry','TEST-KL-R1','');
 assert.throws(()=>send(s,'checkin',{orderId:'nocountry',date:'2027-04-02'}),/tourism_country/);
});
