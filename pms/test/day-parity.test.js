import test from 'node:test';
import assert from 'node:assert/strict';
import {seed,apply,preview} from '../src/demo-store.js';
import {dailyStayPage,roomTypeSummary} from '../web/workspace-ui.js';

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
    for(const roomState of ['vacantClean','vacantDirty']){
      assert.doesNotMatch(draw(s,{lang,roomState}),/data-daily-unit="(TEST-KL-R[24]|combined)"/);
    }
    assert.match(draw(s,{lang,roomState:'vacantClean'}),/data-daily-unit="TEST-KL-R5"/);
  }
  assert.doesNotMatch(draw(s),/净房 · 空净|净房 · 在住 · 住净/);
  assert.deepEqual(s,before);
});
test('type summary separates unassigned occupancy from departures and linked units; cleaning filters are scoped',()=>{
 const state=fixture(),before=structuredClone(state);
 const html=roomTypeSummary({state,propertyId,date,plan:preview(state,propertyId),lang:'zh',t:k=>k,escape:String});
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
