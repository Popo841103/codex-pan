import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { Store } from '../server/store.js';
import { createRateDisplayReader, previewRateBatch, quoteRateStay } from '../src/rates.js';

const propertyId='TEST-KL', from='2028-02-28', middle='2028-02-29', to='2028-03-01';
const query={slug:'quote-test',from,to,guests:1};
function setup(t,planCodes=['A']){
  const store=new Store(':memory:');
  t.after(()=>store.close());
  store.seedTestProperties();
  const admin=store.createUser({username:'synthetic-admin',password:'x'.repeat(14),role:'admin',propertyIds:[propertyId]});
  const snapshot=()=>store.db.prepare('SELECT revision,body FROM properties WHERE id=?').get(propertyId);
  const body=()=>JSON.parse(snapshot().body);
  const roomTypeId=body().roomTypes[0].id,roomTypeIds=[roomTypeId];
  const send=command=>store.command({id:admin.id},{key:randomUUID(),expectedRevision:snapshot().revision,command:{propertyId,...command}});
  for(const code of planCodes)send({type:'rate_plan_save',code,name:code,roomTypeIds});
  send({type:'site_save',enabled:true,slug:query.slug,title:{en:'Synthetic'},roomTypeIds,planCodes});
  const rate=(planCode,start,end,amount,changes={})=>send({type:'rates_bulk_update',planCode,roomTypeIds,
    ranges:[{from:start,to:end}],weekdays:[1,2,3,4,5,6,7],amount,...changes});
  const front=ratePlanCode=>quoteRateStay(body(),propertyId,{ratePlanCode,roomTypeId,start:from,end:to});
  const page=()=>store.publicAvailability(query);
  const ask=(extra={})=>store.submitBookingRequest({...query,roomTypeId,name:'Synthetic',contact:'test@example.invalid',...extra});
  return {store,roomTypeId,rate,front,page,ask,send,body,desk:()=>store.read(admin)};
}

test('a completed audit closes public dates for quotes and stale requests, without repricing pending inquiries',t=>{
  const {store,roomTypeId,send,rate,page,ask,body}=setup(t);
  const bed=body().roomTypes.find(r=>r.productId==='bed').id;
  rate('A',from,middle,10000);
  send({type:'rate_plan_save',code:'BED',name:'Bed',roomTypeIds:[bed]});
  send({type:'rates_bulk_update',planCode:'BED',roomTypeIds:[bed],ranges:[{from,to:middle}],
    weekdays:[1,2,3,4,5,6,7],amount:4000});
  send({type:'site_save',slug:query.slug,enabled:true,title:{en:'Synthetic'},roomTypeIds:[roomTypeId,bed],planCodes:['A','BED']});
  send({type:'directory_entry_save',kind:'promoCode',name:'TEST10',discountType:'percent',
    value:10,maxUses:1,roomTypeIds:[],active:true});
  send({type:'business_date_init',date:from});
  const selections=[{roomTypeId,rooms:1},{roomTypeId:bed,rooms:1}];
  assert.equal(page().roomTypes.find(t=>t.id===roomTypeId).total,20000);
  const prior=ask({selections});
  assert.equal(prior.quotedTotal,28000);
  const lookup=()=>store.findBookingRequest({slug:query.slug,reference:prior.reference,contact:'test@example.invalid'});
  const original=lookup();
  send({type:'night_audit'});
  assert.equal(body().businessDate,middle);
  const writes=()=>store.db.prepare('SELECT total_changes() n').get().n;
  const before=writes();
  const audited={status:400,message:'audited'};
  assert.throws(page,audited);
  assert.throws(()=>store.publicAvailability({...query,from:'2028-02-27'}),audited);
  assert.throws(()=>ask({auditOverride:true}),audited);
  assert.throws(()=>ask({selections,promoCode:'TEST10'}),audited);
  assert.equal(writes(),before,'no request, event, promo use or notification may be written');
  assert.deepEqual(lookup(),original);
  assert.equal(store.promoUses(propertyId,'TEST10'),0);
  assert.throws(()=>send({type:'booking_request_decision',requestId:prior.id,decision:'accept'}),audited);
  assert.deepEqual(lookup(),original);
  assert.equal(body().orders.length,0);
  // The first open date is still bookable, including the leap day.
  const open=store.publicAvailability({...query,from:middle});
  assert.equal(open.roomTypes.find(t=>t.id===roomTypeId).total,10000);
  const next=ask({from:middle,selections,promoCode:'TEST10'});
  assert.equal(next.quotedTotal,12600);
  send({type:'booking_request_decision',requestId:next.id,decision:'accept'});
  assert.deepEqual(body().orders.map(o=>o.nightlyRates),[[{date:middle,amount:9000}],[{date:middle,amount:3600}]]);
});

test('public date checks require a local or legacy audit record, not a calendar clock or another property',t=>{
  const {store,rate,page,send,body}=setup(t);
  rate('A',from,middle,10000);
  const past=store.publicAvailability({...query,from:'2001-01-01',to:'2001-01-02'});
  assert.equal(past.nights,1);
  send({type:'business_date_init',date:middle});
  assert.equal(page().priceKnown,true);
  const fixture=body();
  const save=()=>store.db.prepare('UPDATE properties SET body=? WHERE id=?').run(JSON.stringify(fixture),propertyId);
  fixture.nightAudits=[{propertyId:'TEST-PG',businessDate:from}];
  save();
  assert.equal(page().priceKnown,true);
  delete fixture.nightAudits[0].propertyId;
  save();
  assert.throws(page,{status:400,message:'audited'});
});

const tagsOf=site=>Object.fromEntries(site.roomTypes.map(row=>[row.id,row.quoteTag]));
const quoteChanged={status:400,message:'quote_changed'};

test('a tagged inquiry compares each night, property page, dates and occupancy, never client amounts',t=>{
  const {store,rate,page,ask,send,body,roomTypeId}=setup(t);
  rate('A',from,to,9000);
  const quoteTags=tagsOf(page());
  assert.match(quoteTags[roomTypeId],/^[a-f0-9]{64}$/);
  for(const invalid of [null,[],{},{[roomTypeId]:'0'.repeat(64)}])
    assert.throws(()=>ask({quoteTags:invalid}),quoteChanged);
  assert.throws(()=>ask({quoteTags,guests:2}),quoteChanged);
  assert.throws(()=>ask({quoteTags,from:middle,to:'2028-03-02'}),quoteChanged);
  rate('A',from,from,5000);
  rate('A',middle,middle,13000);
  assert.equal(page().roomTypes[0].total,18000);
  assert.throws(()=>ask({quoteTags}),quoteChanged,'equal totals can have different nightly prices');
  const fresh=tagsOf(page());
  const saved=ask({quoteTags:fresh,quotedTotal:1,quotedNightly:[1,0]});
  assert.equal(saved.quotedTotal,18000);
  rate('A',from,middle,19000);
  send({type:'booking_request_decision',requestId:saved.id,decision:'accept'});
  assert.deepEqual(body().orders[0].nightlyRates,[{date:from,amount:5000},{date:middle,amount:13000}]);
  const current=tagsOf(page());
  send({type:'site_save',enabled:true,slug:'new-quote',title:{en:'Synthetic'},roomTypeIds:[roomTypeId],planCodes:['A']});
  assert.throws(()=>ask({slug:'new-quote',quoteTags:current}),quoteChanged);
  assert.equal(store.db.prepare('SELECT COUNT(*) n FROM booking_requests').get().n,1);
});

test('tagged inquiries detect an unpriced stay becoming priced and a price disappearing on stop sell',t=>{
  const {rate,page,ask}=setup(t);
  const empty=tagsOf(page());
  assert.equal(ask({quoteTags:empty}).quotedTotal,null);
  rate('A',from,middle,9000);
  assert.throws(()=>ask({quoteTags:empty}),quoteChanged);
  const priced=tagsOf(page());
  rate('A',middle,middle,9000,{sale:'closed'});
  assert.equal(page().roomTypes[0].total,null);
  assert.throws(()=>ask({quoteTags:priced}),quoteChanged);
  assert.equal(ask().quotedTotal,null,'legacy untagged inquiries still work');
});

test('only selected room types need matching quote tags and a mismatch consumes no promotion',t=>{
  const {store,roomTypeId,send,rate,page,ask,body}=setup(t);
  const bed=body().roomTypes.find(r=>r.productId==='bed').id;
  rate('A',from,middle,9000);
  send({type:'rate_plan_save',code:'BED',name:'Bed',roomTypeIds:[bed]});
  const bedRate=amount=>send({type:'rates_bulk_update',planCode:'BED',roomTypeIds:[bed],ranges:[{from,to:middle}],
    weekdays:[1,2,3,4,5,6,7],amount});
  bedRate(4300);
  send({type:'site_save',slug:query.slug,enabled:true,title:{en:'Synthetic'},roomTypeIds:[roomTypeId,bed],planCodes:['A','BED']});
  send({type:'directory_entry_save',kind:'promoCode',name:'TEST10',discountType:'percent',
    value:10,maxUses:1,roomTypeIds:[],active:true});
  const selections=[{roomTypeId,rooms:1},{roomTypeId:bed,rooms:1}];
  const quoteTags=tagsOf(page());
  const roomOnly={[roomTypeId]:quoteTags[roomTypeId]};
  assert.throws(()=>ask({selections,quoteTags:roomOnly}),quoteChanged);
  bedRate(5000);
  const writes=()=>store.db.prepare('SELECT total_changes() n').get().n;
  const before=writes();
  assert.throws(()=>ask({selections,quoteTags,promoCode:'TEST10'}),quoteChanged);
  assert.equal(writes(),before);
  assert.equal(store.promoUses(propertyId,'TEST10'),0);
  assert.equal(ask({quoteTags}).quotedTotal,18000,'unselected bed price changed');
  assert.equal(ask({quoteTags:roomOnly}).quotedTotal,18000);
  assert.equal(ask({selections,quoteTags:tagsOf(page()),promoCode:'TEST10'}).quotedTotal,25200);
  assert.equal(store.promoUses(propertyId,'TEST10'),1);
});

test('an unchanged price is still stale when the final available room was taken',t=>{
  const {rate,page,ask,send}=setup(t);
  rate('A',from,middle,9000);
  const quoteTags=tagsOf(page());
  for(const rooms of [8,2]){
    const request=ask({quoteTags,rooms});
    send({type:'booking_request_decision',requestId:request.id,decision:'accept'});
  }
  assert.equal(page().roomTypes[0].available,0);
  assert.throws(()=>ask({quoteTags}),quoteChanged);
  assert.throws(()=>ask({quoteTags:tagsOf(page())}),quoteChanged);
  assert.equal(ask().quotedTotal,18000,'legacy single-room inquiries stay compatible');
});

test('site refuses an over-limit stay before recording the inquiry or consuming a promo',t=>{
  const {store,roomTypeId,rate,page,ask,send,body}=setup(t);
  rate('A',from,middle,50000001);
  const promo=(name,value)=>send({type:'directory_entry_save',kind:'promoCode',name,
    discountType:'amount',value,maxUses:1,roomTypeIds:[],active:true});
  promo('TEST01',1);
  promo('TEST02',2);
  const count=table=>store.db.prepare('SELECT COUNT(*) n FROM '+table).get().n;
  const snapshot=()=>[count('booking_requests'),count('booking_request_events'),store.promoUses(propertyId,'TEST01'),body()];
  const before=snapshot();
  assert.throws(()=>ask(),{message:'amount'});
  assert.throws(()=>ask({selections:[{roomTypeId,rooms:2}],promoCode:'TEST01'}),{message:'amount'});
  assert.deepEqual(snapshot(),before);
  const row=page().roomTypes[0];
  assert.equal(row.overStayLimit,true);
  assert.equal(row.total,null);
  assert.equal(row.nightly,null);
  assert.equal(row.nightlyFrom,null);
  assert.equal(page().priceKnown,false);
  const ok=ask({selections:[{roomTypeId,rooms:2}],promoCode:'TEST02'});
  assert.equal(ok.quotedTotal,200000000);
  send({type:'booking_request_decision',requestId:ok.id,decision:'accept'});
  assert.deepEqual(body().orders.map(o=>o.nightlyRates.map(n=>n.amount)),[[49999999,50000001],[49999999,50000001]]);
  assert.equal(store.promoUses(propertyId,'TEST02'),1);
});

test('an over-limit stay with a valid promo must still match the original nights',t=>{
  const {store,rate,page,ask,send}=setup(t);
  rate('A',from,middle,50000001);
  send({type:'directory_entry_save',kind:'promoCode',name:'TEST03',discountType:'amount',
    value:10,maxUses:1,roomTypeIds:[],active:true});
  const quoteTags=tagsOf(page());
  rate('A',from,middle,50000002);
  assert.equal(page().roomTypes[0].nightly,null);
  assert.throws(()=>ask({quoteTags,promoCode:'TEST03'}),quoteChanged);
  assert.equal(store.promoUses(propertyId,'TEST03'),0);
  assert.equal(ask({quoteTags:tagsOf(page()),promoCode:'TEST03'}).quotedTotal,99999994);
});

test('site caps the total per stay, never per request across multiple rooms',t=>{
  const {rate,ask,page}=setup(t);
  rate('A',from,middle,50000000);
  assert.equal(page().roomTypes[0].total,100000000);
  assert.equal(ask({rooms:2}).quotedTotal,200000000);
});

for(const [day,change,error] of [
  [from,{cta:true},'rate_arrival'],[to,{ctd:true},'rate_departure'],
  [from,{minStay:3},'rate_length'],[from,{maxStay:1},'rate_length'],[middle,{sale:'closed'},'rate_closed']
]){
  test('public price and desk agree on '+JSON.stringify(change),t=>{
    const {rate,front,page}=setup(t);
    rate('A',from,middle,10000);
    rate('A',day,day,10000,change);
    assert.throws(()=>front('A'),e=>e.message===error);
    const {priceKnown,roomTypes:[row]}=page();
    assert.equal(row.available,10,'rate restrictions do not change physical availability');
    assert.equal(priceKnown,false);
    assert.equal(row.total,null);
    assert.equal(row.nightly,null);
    assert.equal(row.nightlyFrom,null);
  });
}

test('public quotes use arrival restrictions only on arrival and CTD only on departure',t=>{
  const {rate,front,page}=setup(t);
  rate('A',from,from,0,{minStay:2,maxStay:2,ctd:true});
  rate('A',middle,middle,12000,{minStay:3,cta:true,ctd:true});
  rate('A',to,to,20000,{sale:'closed',cta:true});
  const {roomTypes:[row]}=page();
  assert.deepEqual(row.nightly,front('A').nightlyRates.map(r=>r.amount));
  assert.deepEqual(row.nightly,[0,12000]);
  assert.equal(row.total,12000);
  assert.equal(row.nightlyFrom,0);
});

test('only explicitly dated public prices qualify, including plans stored before property IDs',t=>{
  const {store,body,rate,front,page}=setup(t);
  rate('A',from,from,12000);
  const state=body(),plan=state.ratePlans.find(p=>p.code==='A');
  const save=()=>store.db.prepare('UPDATE properties SET body=? WHERE id=?').run(JSON.stringify(state),propertyId);
  Object.assign(plan,{defaultAmount:11000,weekdayAmounts:Array(7).fill(10000)});
  save();
  assert.deepEqual(front('A').nightlyRates.map(n=>n.amount),[12000,10000]);
  assert.equal(page().priceKnown,false,'a desk default does not publish a missing night');
  const first=state.rateCells.find(c=>c.planCode==='A'&&c.date===from);
  state.rateCells.push({...first,date:middle,amount:15000});
  plan.propertyId='TEST-PG';
  save();
  assert.equal(page().priceKnown,false,'a foreign plan cannot use local cells with the same code');
  delete plan.propertyId;
  save();
  assert.equal(page().roomTypes[0].total,27000,'a legacy plan in this property can still be quoted');
});

test('desk can manage a legacy plan still sold on this site, without claiming plans from another property',t=>{
  const {store,body,rate,roomTypeId,page,send,desk}=setup(t);
  rate('A',from,middle,10000);
  const state=body(),plan=state.ratePlans.find(p=>p.code==='A');
  delete plan.propertyId;
  state.ratePlans.push({...plan,code:'FOREIGN',propertyId:'TEST-PG'},{...plan,code:'INVALID',propertyId:null});
  store.db.prepare('UPDATE properties SET body=? WHERE id=?').run(JSON.stringify(state),propertyId);
  const raw=()=>store.db.prepare('SELECT body,revision FROM properties WHERE id=?').get(propertyId);
  const before=raw();
  assert.equal(page().roomTypes[0].total,20000);
  const current=desk();
  assert.deepEqual(current.ratePlans.map(p=>[p.code,p.propertyId]),[['A',propertyId]]);
  const quote=s=>quoteRateStay(s,propertyId,{ratePlanCode:'A',roomTypeId,start:from,end:to});
  assert.deepEqual(quote(current).nightlyRates.map(n=>n.amount),[10000,10000]);
  assert.throws(()=>send({type:'rate_plan_save',code:'A',name:'Duplicate',roomTypeIds:[roomTypeId]}),/rate_input/);
  assert.deepEqual(raw(),before,'read and duplicate rejection must not rewrite the stored catalog');
  rate('A',middle,middle,10000,{sale:'closed'});
  assert.equal(page().priceKnown,false);
  assert.throws(()=>quote(desk()),/rate_closed/);
  assert.equal(body().ratePlans.length,3);
  assert.deepEqual(body().ratePlans.slice(1),state.ratePlans.slice(1));
});

test('invalid legacy cancellation terms suppress new public quotes just as on the calendar and desk',t=>{
  const {store,body,roomTypeId,rate,front,page,ask}=setup(t,['D']);
  rate('D',from,middle,12000);
  const prior=ask();
  assert.equal(prior.quotedTotal,24000);
  const state=body();
  state.ratePlans.find(p=>p.code==='D').cancellationPolicy={kind:'incorrect'};
  store.db.prepare('UPDATE properties SET body=? WHERE id=?').run(JSON.stringify(state),propertyId);
  assert.equal(createRateDisplayReader(state,propertyId)('D',roomTypeId,from).status,'invalid');
  assert.throws(()=>front('D'),e=>e.message==='policy_input');
  const availability=page(),row=availability.roomTypes[0],pending=ask();
  assert.equal(row.available,10);
  assert.equal(row.total,null);
  assert.equal(row.nightly,null);
  assert.equal(row.nightlyFrom,null);
  assert.equal(availability.priceKnown,false);
  assert.equal(pending.status,'pending');
  assert.equal(pending.quotedTotal,null);
  assert.equal(pending.quotedNightly,null);
  assert.doesNotMatch(JSON.stringify([availability,pending]),/cancellationPolicy|incorrect|policy_input/);
  assert.equal(store.db.prepare('SELECT quoted_total FROM booking_requests WHERE id=?').get(prior.id).quoted_total,24000);
});

for(const broken of ['B','D'])test('multi-date opening is atomic when '+(broken==='B'?'the direct':'a linked')+' plan has invalid legacy cancellation terms',t=>{
  const {store,body,roomTypeId,send,rate}=setup(t,['A','B']);
  const roomTypeIds=[roomTypeId];
  send({type:'rate_plan_save',code:'D',name:'Derived',parentCode:'B',roomTypeIds,adjustmentMode:'percent',adjustment:1000});
  rate('B',from,to,10000);
  const state=body(),past=structuredClone(state.rateChanges);
  state.ratePlans.find(p=>p.code===broken).cancellationPolicy={kind:'partial',percent:-1};
  store.db.prepare('UPDATE properties SET body=? WHERE id=?').run(JSON.stringify(state),propertyId);
  const command={type:'rates_bulk_update',ranges:[{from,to:from},{from:to,to}],weekdays:[1,2,3,4,5,6,7],
    targets:['A','B'].map(planCode=>({planCode,roomTypeId,amount:12000}))};
  send({...command,sale:'closed'});
  send({...command,priceMode:'delta',targets:command.targets.map(r=>({...r,amount:100})),sale:'unchanged'});
  const before=body(),opening={...command,sale:'open'};
  assert.deepEqual(before.rateChanges.slice(0,past.length),past);
  const selected=s=>s.rateCells.filter(c=>['A','B','D'].includes(c.planCode)&&[from,to].includes(c.date));
  assert.equal(selected(before).length,6);
  assert.ok(selected(before).every(c=>c.sale==='closed'&&c.amount===(c.planCode==='D'?13310:12100)));
  const snapshot=()=>store.db.prepare('SELECT revision,body FROM properties WHERE id=?').get(propertyId);
  const saved=snapshot();
  assert.throws(()=>previewRateBatch(before,{...opening,propertyId}),/policy_input/);
  assert.deepEqual(before,body());
  assert.throws(()=>send(opening),/policy_input/);
  assert.deepEqual(snapshot(),saved);
  assert.deepEqual(createRateDisplayReader(before,propertyId)(broken,roomTypeId,from),{status:'invalid',reason:'policy_input',recordedClosed:true});
  send({...opening,targets:opening.targets.slice(0,1)});
  assert.ok(selected(body()).every(c=>c.sale===(c.planCode==='A'?'open':'closed')));
  send({type:'rate_plan_update',planCode:broken,name:broken,roomTypeIds,cancellationPolicy:{kind:'free'}});
  send(opening);
  const repaired=body();
  assert.ok(selected(repaired).every(c=>c.sale==='open'));
  assert.deepEqual(repaired.rateCells.filter(c=>c.date===middle),before.rateCells.filter(c=>c.date===middle));
  assert.deepEqual(repaired.rateChanges.slice(0,before.rateChanges.length),before.rateChanges);
  assert.equal(quoteRateStay(repaired,propertyId,{ratePlanCode:'D',roomTypeId,start:from,end:middle}).nightly,13200);
});

test('an invalid cheaper plan cannot undercut the eligible local plan or expose policy terms',t=>{
  const {store,body,roomTypeId,rate,front,page,ask,send}=setup(t,['D','A','X','Y']);
  for(const [code,price] of [['D',12000],['A',18000],['X',10000],['Y',9000]])rate(code,from,middle,price);
  send({type:'rate_plan_archive',planCode:'X'});
  const state=body();
  state.ratePlans.find(p=>p.code==='Y').propertyId='TEST-PG';
  state.ratePlans.find(p=>p.code==='D').cancellationPolicy={kind:'partial',percent:10001};
  state.ratePlans.find(p=>p.code==='A').cancellationPolicy={kind:'nonrefundable'};
  store.db.prepare('UPDATE properties SET body=? WHERE id=?').run(JSON.stringify(state),propertyId);
  const availability=page(),row=availability.roomTypes[0];
  assert.equal(availability.priceKnown,true);
  assert.deepEqual(row.nightly,front('A').nightlyRates.map(n=>n.amount));
  assert.equal(row.total,36000);
  const request=ask({selections:[{roomTypeId,rooms:2}]});
  assert.equal(request.quotedTotal,72000);
  assert.deepEqual(request.selections[0].nightly,[18000,18000]);
  assert.doesNotMatch(JSON.stringify([availability,request]),/cancellationPolicy|nonrefundable|partial|policy_input/);
});

test('a published stay needs one complete plan and never splices different nightly minima',t=>{
  const {rate,page,ask,roomTypeId}=setup(t,['A','B','C']);
  rate('A',from,from,1000);
  rate('B',middle,middle,2000);
  assert.equal(page().priceKnown,false,'two incomplete plans do not make a price');
  rate('C',from,middle,500,{cta:true});
  assert.equal(page().priceKnown,false,'a complete but restricted plan cannot fill gaps');
  rate('A',middle,middle,9000);
  rate('B',from,from,6000);
  const {roomTypes:[row]}=page();
  assert.deepEqual(row.nightly,[6000,2000]);
  assert.equal(row.total,8000);
  assert.equal(row.nightlyFrom,2000);
  const submitted=ask({selections:[{roomTypeId,rooms:2}]});
  assert.equal(submitted.quotedTotal,16000);
  assert.deepEqual(submitted.selections[0].nightly,[6000,2000]);
});

test('a changed restriction leaves prior quotes intact and new unpriced requests pending',t=>{
  const {rate,ask,send,body,roomTypeId}=setup(t);
  rate('A',from,middle,10000);
  const original=ask();
  assert.equal(original.quotedTotal,20000);
  rate('A',to,to,10000,{ctd:true});
  const pending=ask();
  assert.equal(pending.status,'pending');
  assert.equal(pending.quotedTotal,null);
  assert.equal(pending.quotedNightly,null);
  const multi=ask({selections:[{roomTypeId,rooms:2}]});
  assert.equal(multi.quotedTotal,null);
  assert.equal(multi.selections[0].nightly,null);
  assert.equal(body().orders.length,0);
  send({type:'booking_request_decision',requestId:original.id,decision:'accept'});
  assert.deepEqual(body().orders[0].nightlyRates.map(n=>n.amount),[10000,10000]);
});
