import test from 'node:test';
import assert from 'node:assert/strict';
import {seed,apply} from '../src/demo-store.js';
import {planDefaultAmount,quoteRateStay} from '../src/rates.js';
test('房间设置 默认价格按星期：一…日 each have their own default, editing changes only the default plan',()=>{
 let s=apply(seed(),{propertyId:'TEST-KL',id:'rt-w',at:'2027-01-01T00:00:00Z',type:'room_type_save',productId:'room',gender:'any',names:{zh:'周价房',en:'Weekday room',ms:'Bilik'},maxGuests:2,defaultRate:10000,weekdayRates:[10000,10000,10000,10000,15000,18000,12000]});
 const type=s.roomTypes.find(t=>t.id==='rt-w'),plan=s.ratePlans.find(p=>p.code===type.defaultRatePlanCode);
 assert.equal(planDefaultAmount(plan,'2027-01-08'),15000,'Friday');assert.equal(planDefaultAmount(plan,'2027-01-10'),12000,'Sunday');
 const q=quoteRateStay(s,'TEST-KL',{ratePlanCode:plan.code,roomTypeId:'rt-w',start:'2027-01-08',end:'2027-01-11'});
 assert.deepEqual(q.nightlyRates.map(r=>r.amount),[15000,18000,12000]);
 s=apply(s,{propertyId:'TEST-KL',id:'rt-w2',at:'2027-01-02T00:00:00Z',type:'room_type_save',roomTypeId:'rt-w',productId:'room',gender:'any',names:{zh:'周价房',en:'Weekday room',ms:'Bilik'},maxGuests:2,weekdayRates:[9000,9000,9000,9000,9000,20000,20000]});
 assert.equal(planDefaultAmount(s.ratePlans.find(p=>p.code===plan.code),'2027-01-09'),20000);
 assert.throws(()=>apply(s,{propertyId:'TEST-KL',id:'rt-w3',at:'2027-01-02T00:00:00Z',type:'room_type_save',productId:'room',gender:'any',names:{zh:'坏',en:'Bad',ms:'Bad'},maxGuests:2,defaultRate:1,weekdayRates:[1,2]}),/catalog_input/);
});
