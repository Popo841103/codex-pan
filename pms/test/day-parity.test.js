import test from 'node:test';
import assert from 'node:assert/strict';
import {seed,apply,preview} from '../src/demo-store.js';
import {dailyStayPage,roomTypeSummary} from '../web/workspace-ui.js';
import {calendarInventory,createDailyAvailabilityReader} from '../src/rate-availability.js';

const propertyId='TEST-KL',date='2027-03-02';
const draw=(state,options={})=>dailyStayPage({state,propertyId,date,lang:'zh',escape:v=>String(v??'').replaceAll('<','&lt;').replaceAll('>','&gt;'),...options});
function fixture(){
  let s=seed();
  const send=command=>{s=apply(s,{propertyId,date,at:date+'T03:00:00Z',...command});};
  const stay=(id,resourceId,start,end,source='direct')=>send({type:'create',id,productId:'room',gender:'any',resourceId,start,end,source,guest:'TEST '+id,nightly:10000});
  send({type:'display_preferences_save',preferences:{groups:[{id:'north',name:'TEST North',roomIds:['TEST-KL-R1','TEST-KL-R2']}]}});
  stay('arrive','TEST-KL-R1',date,'2027-03-03','booking');
  stay('depart','TEST-KL-R2','2027-03-01',date);
  stay('present','TEST-KL-R3','2027-03-01','2027-03-03');
  stay('overdue','TEST-KL-R4','2027-02-28','2027-03-01');
  stay('released','TEST-KL-R5','2027-03-01',date);
  stay('unassigned',null,date,'2027-03-03');
  stay('later',null,'2027-04-01','2027-04-02');
  stay('box','TEST-KL-R7',date,'2027-03-03');
  stay('cancel','TEST-KL-R8',date,'2027-03-03');
  send({type:'box_stays',orderIds:['box'],reason:'TEST box'});
  send({type:'cancel',orderId:'cancel',reason:'TEST cancel',finalCharge:0});
  send({type:'block',id:'closure',resourceId:'TEST-KL-R9',start:date,end:'2027-03-03',blockType:'out_of_service',reason:'TEST repair'});
  for(const o of s.orders){
    if(['depart','present','overdue'].includes(o.id))o.status='checked_in';
    if(o.id==='released')o.status='checked_out';
  }
  s.resources.find(r=>r.id==='TEST-KL-R1').cleaning='dirty';
  s.orders.push({...s.orders[0],propertyId:'TEST-PG',guest:'OUTSIDE PROPERTY'});
  return s;
}
const rowIds=html=>Array.from(html.matchAll(/data-open-stay="([^"]+)"/g),m=>m[1]);
const cardIds=html=>Array.from(html.matchAll(/data-daily-unit="([^"]+)"/g),m=>m[1]);
test('daily Vacant combines empty clean and dirty cards without reopening a hold, pending departure or shared space',()=>{
  const state=fixture(),options={roomType:'TEST-KL-legacy-room-any'};
  state.resources.find(r=>r.id==='TEST-KL-R5').cleaning='dirty';
  const before=structuredClone(state);
  const vacant=cardIds(draw(state,{...options,roomState:'vacant'}));
  const separate=['vacantClean','vacantDirty'].flatMap(roomState=>cardIds(draw(state,{...options,roomState})));
  assert.deepEqual(new Set(vacant),new Set(separate));
  assert(vacant.includes('TEST-KL-R5'));
  assert(!vacant.some(id=>['TEST-KL-R1','TEST-KL-R2','TEST-KL-R3','TEST-KL-R4','TEST-KL-R9'].includes(id)));
  assert.deepEqual(state,before);
});
test('daily balance filters match each stay, even when a departure and an arrival share one room',()=>{
  const state=fixture(),find=id=>state.orders.find(o=>o.propertyId===propertyId&&o.id===id);
  const pay=amount=>({kind:'payment',amount});
  find('released').transactions=[pay(17000),{kind:'refund',amount:2000}];
  find('arrive').transactions=[{kind:'deposit_in',amount:20000}];
  find('depart').arMoves=[{amount:10000}];
  find('present').transactions=[pay(18000)];
  find('present').folioTransfers=[{amount:2000}];
  for(const id of ['box','cancel'])find(id).transactions=[pay(25000)];
  const arrival={...find('arrive'),id:'new',resourceId:'TEST-KL-R5',guest:'TEST new',transactions:[pay(10000)]};
  state.orders.push(arrival);
  const before=structuredClone(state);
  for(const [lang,vacant,outstanding,credit] of [['zh','空房','欠费','盈余'],['en','Vacant','Outstanding','Overpaid'],['ms','Kosong','Belum dibayar penuh','Terlebih bayar']]){
    const unpaid=draw(state,{lang,roomState:'unpaid'}),overpaid=draw(state,{lang,roomState:'overpaid'});
    for(const label of [vacant,outstanding,credit])assert(unpaid.includes('>'+label+'</option>'));
    assert.deepEqual(rowIds(unpaid),['arrive','unassigned']);
    assert.deepEqual(cardIds(unpaid),['TEST-KL-R1']);
    assert.match(unpaid,/TEST overdue/);
    assert.doesNotMatch(unpaid,/OUTSIDE PROPERTY|TEST new/);
    assert.deepEqual(rowIds(overpaid),['released']);
    assert.deepEqual(cardIds(overpaid),['TEST-KL-R5']);
    assert.doesNotMatch(overpaid,/TEST new|TEST overdue|TEST box|TEST cancel|OUTSIDE PROPERTY/);
    assert.deepEqual(cardIds(draw(state,{lang,roomState:'overpaid',source:'booking'})),[]);
    assert.deepEqual(rowIds(draw(state,{lang,roomState:'unpaid',queue:'unassigned'})),['unassigned']);
    assert.deepEqual(cardIds(draw(state,{lang,roomState:'unpaid',queue:'unassigned'})),[]);
  }
  assert.deepEqual(state,before);
  arrival.transactions.push({kind:'refund',amount:1});
  assert.deepEqual(rowIds(draw(state,{roomState:'unpaid',query:'R05'})),['new']);
  assert.deepEqual(rowIds(draw(state,{roomState:'overpaid',query:'R05'})),['released']);
});
test('daily cards never show unprocessed departures or overdue rooms as vacant, including shared suites',()=>{
  let s=fixture();
  s.orders=s.orders.filter(o=>o.id!=='unassigned');
  s=apply(s,{propertyId,date,type:'room_type_save',id:'bundle',productId:'suite',gender:'any',names:{zh:'组合房',en:'Bundle',ms:'Pakej'},maxGuests:4});
  s=apply(s,{propertyId,type:'suite_save',id:'combined',roomTypeId:'bundle',roomIds:['TEST-KL-R2','TEST-KL-R4'],label:'TEST suite'});
  s.resources.find(r=>r.id==='TEST-KL-R4').cleaning='dirty';
  const before=structuredClone(s);
  for(const lang of ['zh','en','ms']){
    const html=draw(s,{lang});
    assert.match(html,/data-daily-unit="TEST-KL-R2" data-daily-flags="clean dueOut"/);
    assert.match(html,/data-daily-unit="TEST-KL-R4" data-daily-flags="dirty overdue"/);
    assert.match(html,/data-daily-unit="combined" data-daily-flags="[^"]*shared/);
    for(const roomState of ['vacant','vacantClean','vacantDirty']){
      assert.doesNotMatch(draw(s,{lang,roomState}),/data-daily-unit="(TEST-KL-R[24]|combined)"/);
    }
    assert.match(draw(s,{lang,roomState:'vacantClean'}),/data-daily-unit="TEST-KL-R5"/);
  }
  assert.doesNotMatch(draw(s),/净房 · 空净|净房 · 在住 · 住净/);
  assert.deepEqual(s,before);
});
test('the type summary and calendar include a missed checkout and move provisional demand off overdue rooms',()=>{
  const state=fixture();
  state.businessDates={[propertyId]:date,'TEST-PG':'2027-02-28'};
  const before=structuredClone(state);
  const plan=calendarInventory(state,propertyId,date,'2027-03-04','2027-02-28');
  const late=plan.filter(p=>p.overdue&&p.start===date);
  assert.deepEqual(late.flatMap(p=>p.atoms).sort(),['TEST-KL-R2','TEST-KL-R4']);
  assert(!late.some(p=>p.demandId||p.guest||p.resourceId));
  const provisional=plan.find(p=>p.demandId==='unassigned');
  assert(!late.some(p=>p.atoms.some(a=>provisional.atoms.includes(a))));
  const type=propertyId+'-legacy-room-any';
  const free=createDailyAvailabilityReader(state,propertyId,'2027-02-28')(type,date);
  assert.equal(free,4);
  for(const lang of ['zh','en','ms']){
    const html=roomTypeSummary({state,propertyId,date,plan,lang,t:k=>k,escape:String});
    const row=html.match(/data-summary-type="TEST-KL-legacy-room-any">(.+?)<\/tr>/)[1];
    assert.deepEqual(Array.from(row.matchAll(/<td>(\d+)<\/td>/g),m=>+m[1]),[10,free,3,1,2,0,0,1,9,1]);
  }
  assert.deepEqual(state,before);
});

test('type summary separates unassigned occupancy from departures and linked units; cleaning filters are scoped',()=>{
 const state=fixture(),before=structuredClone(state);
 // With the property clock before both departures the original counts
 // still apply, even when viewing a later day.
 const earlier={...state,businessDates:{[propertyId]:'2027-02-28'}};
 const plan=calendarInventory(earlier,propertyId,date,'2027-03-03',date);
 const html=roomTypeSummary({state:earlier,propertyId,date,plan,lang:'zh',t:k=>k,escape:String});
 const row=html.match(/data-summary-type="TEST-KL-legacy-room-any">(.+?)<\/tr>/)[1];
 assert.deepEqual(Array.from(row.matchAll(/<td>(\d+)<\/td>/g),m=>+m[1]),[10,6,2,1,2,0,0,1,9,1]);
 assert.doesNotMatch(html,/TEST-PG|TEST box|OUTSIDE PROPERTY/);
 assert.match(draw(state,{roomState:'out_of_service'}),/data-daily-unit="TEST-KL-R9"/);
 assert.doesNotMatch(draw(state,{roomState:'maintenance'}),/data-daily-unit="TEST-KL-R9"/);
 assert.deepEqual(rowIds(draw(state,{roomState:'occupiedClean'})),['present']);
 assert.deepEqual(rowIds(draw(state,{roomType:'TEST-KL-legacy-room-any',queue:'unassigned'})),['unassigned']);
 assert.deepEqual(state,before);
});
test('single day keeps the departure boundary, active queues and overdue section isolated from cancelled and boxed stays',()=>{
  const state=fixture(),before=structuredClone(state);
  const html=draw(state);
  assert.deepEqual(rowIds(html),['arrive','depart','present','released','unassigned']);
  assert.match(html,/TEST overdue/);
  assert.doesNotMatch(html,/TEST box|TEST cancel|TEST later|OUTSIDE PROPERTY/);
  for(const [queue,ids] of Object.entries({arrivals:['arrive','unassigned'],departures:['depart'],arrived:['present'],unassigned:['unassigned']})){
    assert.deepEqual(rowIds(draw(state,{queue})),ids,queue);
  }
  assert.deepEqual(rowIds(draw(state,{status:'checked_out'})),['released']);
  assert.deepEqual(rowIds(draw(state,{roomGroup:'north',source:'booking',roomState:'dirty',query:'r01'})),['arrive']);
  assert.deepEqual(state,before);
});

test('single day uses shared atoms for blocks, separates physical room groups from bed assignments and never offers stock',()=>{
  const s=fixture();
  const send=command=>apply(s,{propertyId,date,at:date+'T03:00:00Z',...command});
  const type=send({type:'room_type_save',id:'bundle',productId:'suite',gender:'any',names:{zh:'组合房',en:'Bundle',ms:'Pakej'},maxGuests:4});
  const state=apply(type,{propertyId,type:'suite_save',id:'combined',roomTypeId:'bundle',roomIds:['TEST-KL-R9','TEST-KL-R10'],label:'TEST suite'});
  const bed=state.resources.find(r=>r.propertyId===propertyId&&r.productId==='bed');
  state.properties.find(p=>p.id===propertyId).displayPreferences.groups.push({id:'beds',name:'<bed group>',roomIds:[bed.roomId]});
  for(const lang of ['zh','en','ms']){
    const blocked=draw(state,{lang,roomState:'blocked'});
    assert.match(blocked,/data-daily-unit="TEST-KL-R9"/);
    assert.match(blocked,/data-daily-unit="combined"/);
    assert.doesNotMatch(blocked,/data-daily-unit="TEST-KL-R10"/);
    const beds=draw(state,{lang,roomGroup:'beds',roomType:bed.roomTypeId});
    assert(beds.includes('data-daily-unit="'+bed.id+'"'));
    assert(!beds.includes('<bed group>'));
    assert.doesNotMatch(beds,/data-daily-unit="TEST-KL-R1"|undefined|data-cell=/);
  }
  assert.deepEqual(draw(state,{plan:preview(state,propertyId)}),draw(state));
});
