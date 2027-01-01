import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {Store} from '../server/store.js';
import {quoteRateStay} from '../src/rates.js';

const propertyId='TEST-KL',slug='test-quote',room=propertyId+'-legacy-room-any',bed=propertyId+'-legacy-bed-female';
const from='2029-01-03',middle='2029-01-04',to='2029-01-05',contact='test@example.invalid';
const selections=[{roomTypeId:room,rooms:2},{roomTypeId:bed,rooms:1}];
function setup(t,{unpriced=false}={}){
  const store=new Store(':memory:');t.after(()=>store.close());store.seedTestProperties();
  const admin=store.createUser({username:'test-owner',role:'admin',propertyIds:[propertyId],password:randomUUID()});
  const property=()=>store.db.prepare('SELECT revision,body FROM properties WHERE id=?').get(propertyId);
  const send=command=>store.command(admin,{key:randomUUID(),expectedRevision:property().revision,command:{propertyId,...command}});
  const rates=(extra=0)=>{
    const body=JSON.parse(property().body);
    body.roomTypes.find(t=>t.id===room).names.en='TEST Room';
    body.roomTypes.find(t=>t.id===bed).names.en='TEST Bed';
    body.ratePlans=[{propertyId,code:'BAR',name:'BAR',roomTypeIds:[room,bed]}];
    body.rateCells=[[room,10000,12000],[bed,4000,5000]].flatMap(([roomTypeId,a,b])=>
      unpriced&&roomTypeId===bed?[]:[from,middle].map((date,i)=>({propertyId,planCode:'BAR',roomTypeId,date,amount:(i?b:a)+extra})));
    store.db.prepare('UPDATE properties SET body=? WHERE id=?').run(JSON.stringify(body),propertyId);
  };
  rates();
  send({type:'site_save',slug,enabled:true,title:{en:'TEST'},roomTypeIds:[room,bed],planCodes:['BAR']});
  send({type:'directory_entry_save',kind:'promoCode',name:'EARLY10',discountType:'percent',value:10,maxUses:1,roomTypeIds:[],active:true});
  const ask=over=>store.submitBookingRequest({slug,from,to,guests:1,name:'TEST Quote',contact,note:'TEST internal',selections,promoCode:'early10',...over});
  const access=sent=>({slug,reference:sent.reference,contact});
  const raw=sent=>store.db.prepare('SELECT rooms,quoted_nightly,quoted_total FROM booking_requests WHERE id=?').get(sent.id);
  const desk=sent=>store.visibleBookingRequests(admin).find(r=>r.id===sent.id);
  const events=sent=>store.visibleBookingRequestEvents(admin).filter(e=>e.requestId===sent.id);
  const notices=sent=>store.notificationFeed(admin).items.filter(n=>n.requestId===sent.id);
  const accept=sent=>{
    const result=send({type:'booking_request_decision',requestId:sent.id,decision:'accept'});
    return store.read(admin).orders.filter(o=>o.reservationId===result.id);
  };
  return {store,admin,send,rates,ask,access,raw,desk,events,notices,accept};
}

test('single-type inquiries reserve beds in the requested gender section just like selection lines',t=>{
  const {store,send,ask,accept}=setup(t);
  const male=propertyId+'-legacy-bed-male';
  send({type:'rate_plan_save',name:'TEST beds',code:'BED',roomTypeIds:[male]});
  send({type:'rates_bulk_update',planCode:'BED',roomTypeIds:[male],ranges:[{from,to:middle}],weekdays:[1,2,3,4,5,6,7],amount:5000});
  send({type:'site_save',slug,enabled:true,title:{en:'TEST'},roomTypeIds:[bed,male],planCodes:['BAR','BED']});
  const free=()=>Object.fromEntries(store.publicAvailability({slug,from,to,guests:1}).roomTypes.map(r=>[r.id,r.available]));
  const expected=free();
  for(const [roomTypeId,gender,amount] of [[bed,'female',9000],[male,'male',10000]]){
    for(const selections of [undefined,[{roomTypeId,rooms:1}]]){
      const sent=ask({selections,roomTypeId,promoCode:undefined});
      assert.equal(sent.quotedTotal,amount);
      const [stay]=accept(sent);
      assert.equal(stay.roomTypeId,roomTypeId);
      assert.equal(stay.gender,gender);
      assert.equal(stay.occupants[0].gender,gender);
      assert.equal(stay.nightlyRates.reduce((sum,r)=>sum+r.amount,0),amount);
    }
    expected[roomTypeId]-=2;
    assert.deepEqual(free(),expected);
  }
});

test('mixed selections submit and notify once for the full discounted request, not the first line',t=>{
  const {store,ask,access,raw,desk,events,notices}=setup(t);
  const sent=ask(),history=events(sent),bell=notices(sent);
  assert.equal(bell.length,1);
  assert.deepEqual(history.map(e=>e.action).sort(),['promo','selection','submit']);
  const logged=JSON.parse(store.db.prepare("SELECT summary FROM booking_request_events WHERE request_id=? AND action='submit'").get(sent.id).summary);
  const notified=JSON.parse(store.db.prepare("SELECT summary FROM notifications WHERE json_extract(summary,'$.requestId')=?").get(sent.id).summary);
  for(const row of [logged,notified,bell[0],history.find(e=>e.action==='submit'),desk(sent),sent,store.lookupBookingRequest(access(sent))]){
    assert.equal(row.rooms,3);
    assert.equal(row.quotedTotal,47700);
  }
  assert.deepEqual({...raw(sent)},{rooms:3,quoted_nightly:null,quoted_total:47700});
  assert.equal(sent.quotedNightly,null,'there is no single per-room price for different room types');
  assert.equal(desk(sent).quotedNightly,null);
  assert.deepEqual(history.find(e=>e.action==='selection').selections,sent.selections);
  assert.equal(history.find(e=>e.action==='promo').discount,5300);
  assert.equal(store.promoUses(propertyId,'EARLY10'),1);
  assert.throws(()=>ask(),/promo_code/);
  assert.equal(store.db.prepare('SELECT COUNT(*) n FROM booking_requests').get().n,1);
});

test('guest lookup returns only the requested lines and their saved prices; acceptance honours them after repricing',t=>{
  const {store,rates,ask,access,accept}=setup(t);
  const sent=ask();rates(30000);
  assert.throws(()=>store.lookupBookingRequest({...access(sent),contact:'other@example.invalid'}),e=>e.status===404);
  const found=store.lookupBookingRequest(access(sent));
  assert.deepEqual(found.selections,[
    {roomType:{zh:'',en:'TEST Room',ms:''},rooms:2,nightly:[9000,10800],total:39600},
    {roomType:{zh:'',en:'TEST Bed',ms:''},rooms:1,nightly:[3600,4500],total:8100}
  ]);
  assert.doesNotMatch(JSON.stringify(found),/TEST Quote|example.invalid|TEST internal|EARLY10/);
  const stays=accept(sent);
  assert.deepEqual(stays.map(o=>[o.roomTypeId,...o.nightlyRates.map(r=>r.amount)]),
    [[room,9000,10800],[room,9000,10800],[bed,3600,4500]]);
  assert.ok(stays.every(o=>o.notes.includes('3 rooms requested')));
  assert.equal(stays.flatMap(o=>o.nightlyRates).reduce((sum,n)=>sum+n.amount,0),sent.quotedTotal);
  assert.equal(store.lookupBookingRequest(access(sent)).status,'accepted');
});

test('one selected room type keeps the legacy per-room discounted nightly price for several rooms',t=>{
  const {ask,desk,notices,events,raw,accept}=setup(t);
  const sent=ask({selections:selections.slice(0,1)});
  for(const result of [sent,desk(sent)]){
    assert.deepEqual(result.quotedNightly,[9000,10800]);
    assert.equal(result.quotedTotal,39600);
  }
  assert.deepEqual(JSON.parse(raw(sent).quoted_nightly),[9000,10800]);
  assert.equal(notices(sent)[0].quotedTotal,39600);
  assert.equal(events(sent).find(e=>e.action==='submit').quotedTotal,39600);
  assert.deepEqual(accept(sent).map(o=>o.nightlyRates.map(n=>n.amount)),[[9000,10800],[9000,10800]]);
});

test('a missing price in any selection keeps the quote unknown; the desk can still handle an unpriced request',t=>{
  const {store,ask,access,desk,notices,events,accept}=setup(t,{unpriced:true});
  assert.throws(()=>ask(),/promo_code/);
  assert.equal(store.promoUses(propertyId,'EARLY10'),0);
  const sent=ask({promoCode:''});
  for(const item of [sent,desk(sent),notices(sent)[0],events(sent).find(e=>e.action==='submit'),store.lookupBookingRequest(access(sent))]){
    assert.equal(item.quotedTotal,null);
    assert.equal(item.rooms,3);
  }
  assert.equal(sent.quotedNightly,null);
  assert.equal(sent.selections[1].nightly,null);
  const stays=accept(sent);
  assert.equal(stays.length,3);
  assert.equal(stays.find(o=>o.roomTypeId===bed).nightly,0);
  assert.deepEqual(stays.find(o=>o.roomTypeId===room).nightlyRates.map(n=>n.amount),[10000,12000]);
});

test('old first-line columns are ignored for display and withdrawal without rewriting the original quote',t=>{
  const {store,ask,access,raw,desk,events}=setup(t);
  const sent=ask();
  store.db.prepare('UPDATE booking_requests SET rooms=2,quoted_nightly=? WHERE id=?').run('[10000,12000]',sent.id);
  const original=raw(sent);
  assert.equal(desk(sent).rooms,3);
  assert.equal(desk(sent).quotedNightly,null);
  const withdrawn=store.withdrawBookingRequest(access(sent));
  assert.equal(withdrawn.withdrawn,true);
  const logged=JSON.parse(store.db.prepare("SELECT summary FROM booking_request_events WHERE request_id=? AND action='withdraw'").get(sent.id).summary);
  for(const result of [logged,withdrawn,events(sent).find(e=>e.action==='withdraw')]){
    assert.equal(result.rooms,3);
    assert.equal(result.quotedTotal,47700);
  }
  assert.deepEqual(raw(sent),original);
  assert.equal(store.promoUses(propertyId,'EARLY10'),0);
});

test('scope is checked for every requested type before storing the notice',t=>{
  const {store,send,ask}=setup(t);
  const desk=store.createUser({username:'test-limited',role:'operations',propertyIds:[propertyId],password:randomUUID()});
  const role=send({type:'role_save',name:'TEST limited',roomTypeIds:[room],actions:['create_reservation','booking_request_decision']});
  send({type:'member_save',username:desk.username,propertyRoles:{[propertyId]:role.id}});
  ask();
  assert.equal(store.notificationFeed(desk).items.length,0);
  assert.equal(store.db.prepare("SELECT COUNT(*) n FROM notifications WHERE user_id=? AND kind='booking_request'").get(desk.id).n,0);
  assert.equal(store.visibleBookingRequests(desk).length,0);
  assert.equal(store.visibleBookingRequestEvents(desk).length,0);
});

test('old first-line notices and events display the full saved quote without mutating append-only evidence',t=>{
  const {store,ask,events,notices,accept}=setup(t);
  // Simulate an old submission which logged a single line before storing
  // the selected lines. No updates to immutable notifications or events.
  const sent=ask({selections:undefined,rooms:2,roomTypeId:room,promoCode:''});
  const originals=()=>[
    store.db.prepare("SELECT summary FROM booking_request_events WHERE request_id=? AND action='submit'").get(sent.id).summary,
    store.db.prepare("SELECT summary FROM notifications WHERE json_extract(summary,'$.requestId')=?").get(sent.id).summary
  ];
  const before=originals();
  assert.ok(before.every(item=>JSON.parse(item).quotedTotal===44000));
  const lines=[{roomTypeId:room,rooms:2,nightly:[9000,10800],total:39600},{roomTypeId:bed,rooms:1,nightly:[3600,4500],total:8100}];
  store.db.prepare('UPDATE booking_requests SET selections=?,quoted_total=47700 WHERE id=?').run(JSON.stringify(lines),sent.id);
  for(const row of [notices(sent)[0],events(sent).find(e=>e.action==='submit')]){
    assert.equal(row.rooms,3);
    assert.equal(row.quotedTotal,47700);
  }
  assert.ok(accept(sent).every(o=>o.notes.includes('3 rooms requested')));
  assert.deepEqual(originals(),before);
});

test('a fully discounted selection totals zero, distinct from an unknown rate',t=>{
  const {store,ask,send,access,events,desk,notices,accept}=setup(t);
  send({type:'directory_entry_save',kind:'promoCode',name:'FREEALL',discountType:'amount',value:30000,roomTypeIds:[],active:true});
  const sent=ask({promoCode:'FREEALL'});
  for(const result of [sent,desk(sent),notices(sent)[0],events(sent).find(e=>e.action==='submit'),store.lookupBookingRequest(access(sent))]){
    assert.equal(result.quotedTotal,0);
  }
  assert.ok(accept(sent).every(o=>o.nightlyRates.every(n=>n.amount===0)));
});

test('a failed notification rolls back the selection, audit and promotion; retry can succeed once',t=>{
  const {store,ask}=setup(t);
  store.db.exec("CREATE TEMP TRIGGER fail_notice BEFORE INSERT ON notifications BEGIN SELECT RAISE(ABORT,'TEST storage failure'); END;");
  assert.throws(()=>ask(),/TEST storage failure/);
  for(const table of ['booking_requests','booking_request_events','notifications'])
    assert.equal(store.db.prepare('SELECT COUNT(*) n FROM '+table).get().n,0);
  assert.equal(store.promoUses(propertyId,'EARLY10'),0);
  store.db.exec('DROP TRIGGER fail_notice');
  assert.equal(ask().quotedTotal,47700);
  assert.equal(store.promoUses(propertyId,'EARLY10'),1);
});

function breakfastSite(t,planCodes=['BB']){
  const f=setup(t),{store,admin,send}=f;
  const planCode='BB',roomTypeIds=[room];
  const food=(active,entryId)=>send({type:'directory_entry_save',kind:'meal',name:'TEST private breakfast',
    unitAmount:1500,pricingMethod:'unit',active,entryId}).id;
  const mealId=food(true);
  send({type:'rate_plan_save',code:planCode,name:'TEST private plan',roomTypeIds});
  send({type:'rate_plan_update',planCode,name:'TEST private plan',roomTypeIds,inclusions:[{mealId,quantity:1,per:'guest'}]});
  send({type:'rates_bulk_update',planCode,roomTypeIds,amount:10000,ranges:[{from,to:middle}],weekdays:[1,2,3,4,5,6,7]});
  send({type:'site_save',slug,enabled:true,title:{en:'TEST'},roomTypeIds,planCodes});
  const page=()=>store.publicAvailability({slug,from,to,guests:1});
  const deskQuote=()=>quoteRateStay(store.read(admin),propertyId,{roomTypeId:room,ratePlanCode:planCode,start:from,end:to});
  const askOne=()=>f.ask({selections:[{roomTypeId:room,rooms:1}],promoCode:''});
  return {...f,page,deskQuote,askOne,mealId,toggle:active=>food(active,mealId)};
}

test('a disabled included meal invalidates only new public prices, not prior requests or physical inventory',t=>{
  const {page,deskQuote,toggle,askOne,accept,mealId,desk}=breakfastSite(t);
  const original=askOne(),published=page();
  assert.equal(original.quotedTotal,20000);
  assert.equal(published.roomTypes[0].total,20000);
  assert.ok(!JSON.stringify(published).includes(mealId));
  assert.doesNotMatch(JSON.stringify(published),/TEST private|inclusions|directoryHistory/i);
  toggle(false);
  assert.throws(deskQuote,/rate_meal_unavailable/);
  const current=page(),item=current.roomTypes[0];
  assert.equal(item.total,null);
  assert.equal(current.priceKnown,false);
  assert.equal(item.nightly,null);
  assert.equal(item.available,published.roomTypes[0].available);
  const pending=askOne();
  assert.equal(pending.status,'pending');
  assert.equal(pending.quotedTotal,null);
  assert.equal(desk(original).quotedTotal,20000);
  assert.deepEqual(accept(original)[0].nightlyRates.map(r=>r.amount),[10000,10000]);
  toggle(true);
  assert.equal(page().roomTypes[0].total,20000);
  assert.equal(desk(pending).quotedTotal,null);
});

test('public selection skips an unavailable breakfast plan, even if it is the cheapest or another property has its meal',t=>{
  const {store,page,toggle,mealId,send}=breakfastSite(t,['BB','BAR']);
  assert.equal(page().roomTypes[0].total,20000);
  toggle(false);
  const state=()=>JSON.parse(store.db.prepare('SELECT body FROM properties WHERE id=?').get(propertyId).body);
  const save=body=>store.db.prepare('UPDATE properties SET body=? WHERE id=?').run(JSON.stringify(body),propertyId);
  const disabled=state(),body=structuredClone(disabled);
  body.directoryHistory.push({propertyId:'TEST-PG',kind:'meal',entryId:mealId,active:true});
  save(body);
  assert.deepEqual(page().roomTypes[0].nightly,[10000,12000]);
  body.directoryHistory=body.directoryHistory.filter(d=>d.entryId!==mealId||d.propertyId!==propertyId);
  save(body);
  assert.equal(page().roomTypes[0].total,22000);
  save(disabled);
  toggle(true);
  assert.equal(page().roomTypes[0].total,20000);
  send({type:'rate_plan_archive',planCode:'BB'});
  assert.equal(page().roomTypes[0].total,22000);
  const missing=state();
  missing.ratePlans=[];
  save(missing);
  assert.equal(page().roomTypes[0].total,null,'retained dated cells cannot republish a deleted plan');
});
