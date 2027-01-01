// node verification/dom-stay-summary.mjs <path to jsdom/lib/api.js>
// Synthetic offline data. No remote requests, live bookings or desktop clipboard.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {apply,directoryEntries,seed} from '../src/demo-store.js';

const {JSDOM,VirtualConsole}=await import(pathToFileURL(resolve(process.argv[2])).href);
const propertyId='TEST-KL',day='2028-02-29',tomorrow='2028-03-01',end='2028-03-02';
const key='cohub-pms-demo-v1',roomTypeId='TEST-family';
const names={zh:'合成家庭房',en:'Test family room',ms:'Bilik keluarga ujian'};
let state=seed();
function send(type,id,fields){
  state=apply(state,{type,id,propertyId,date:day,at:day+'T01:00:00Z',actor:'TEST desk',...fields});
}
const family={names,productId:'room',gender:'any',maxGuests:6,defaultRate:12500};
send('room_type_save',roomTypeId,family);
for(const label of ['101','102','103','104','105','106']){
  send('physical_room_save','TEST-'+label,{roomTypeId,kind:'room',label,floor:'TEST level'});
}
const plan=state.roomTypes.find(t=>t.propertyId===propertyId&&t.id===roomTypeId).defaultRatePlanCode;
assert(plan);
const people=n=>Array.from({length:n},(_,i)=>({name:'TEST occupant '+i,gender:'any'}));
send('create_reservation','TEST-parent',{guest:'TEST family',mode:'reserve',bookingKind:'individual',autoAssign:false,
  source:'direct',stays:[
    {roomTypeId,productId:'room',gender:'any',resourceId:'TEST-101-unit-1',start:day,end,arrivalTime:'14:35',
      departureTime:'10:25',adults:2,children:1,infants:1,occupants:people(4),ratePlanCode:plan},
    {roomTypeId,productId:'room',gender:'any',start:tomorrow,end,arrivalTime:'16:10',departureTime:'11:50',
      adults:1,children:0,infants:0,occupants:people(1),nightly:8000}
  ]});
const [booked,manual]=state.reservations[0].stayIds;
send('assign','TEST-move',{orderId:booked,resourceId:'TEST-102-unit-1',fromDate:tomorrow,reason:'TEST booked move'});
// A separate stay checks out on the move date. Its remaining billed night
// belongs to 105, but its actual exit room is 106.
const early='TEST-early';
send('create',early,{guest:'TEST early',resourceId:'TEST-105-unit-1',roomTypeId,productId:'room',
  gender:'any',start:day,end,nightly:0});
send('assign','TEST-early-move',{orderId:early,resourceId:'TEST-106-unit-1',fromDate:tomorrow,reason:'TEST checkout move'});
send('checkin','TEST-early-in',{orderId:early});
send('checkout','TEST-early-out',{orderId:early,date:tomorrow,at:tomorrow+'T01:00:00Z',confirmed:true,earlyChoice:'keep'});
const departed=state.orders.find(o=>o.id===early);
assert.equal(departed.resourceId,'TEST-106-unit-1');
assert.equal(departed.roomSegments.at(-1).resourceId,'TEST-105-unit-1');
const expected=[
  {id:booked,period:day+' 14:35 → '+end+' 10:25',guests:[2,1,1],plan},
  {id:manual,period:tomorrow+' 16:10 → '+end+' 11:50',guests:[1,0,0],plan:'—'}
];
send('directory_entry_save','TEST-clock',{kind:'hourly',name:'TEST short stay',roomTypeId,minHours:1,maxHours:4,
  unitHours:1,baseAmount:4000,unitAmount:1500});
const hourlyId=directoryEntries(state,propertyId,'hourly')[0].entryId;
const hourly=[
  {id:'TEST-day',startTime:'10:00',period:day+' 10:00 → 12:00'},
  {id:'TEST-late',startTime:'22:00',period:day+' 22:00 → 24:00'}
];
for(const {id,startTime} of hourly){
  send('create_hourly',id,{guest:'TEST hourly',resourceId:'TEST-103-unit-1',hourlyId,usageDate:day,startTime,hours:2});
  assert.equal(state.orders.find(o=>o.id===id).end,tomorrow,'the internal inventory end remains exclusive');
}

// Force an out-of-scope match first to catch unscoped room label lookups.
state.roomTypes.unshift({...family,id:roomTypeId,propertyId:'TEST-PG',names:{en:'OTHER PROPERTY'}});
const errors=[],requests=[];
const {window}=new JSDOM(readFileSync(new URL('../web/index.html',import.meta.url),'utf8'),{
  url:'https://test.invalid/web/',runScripts:'outside-only',virtualConsole:new VirtualConsole().on('jsdomError',e=>errors.push(e))
});
window.HTMLDialogElement.prototype.showModal=function(){this.open=true;};
window.HTMLDialogElement.prototype.close=function(){this.open=false;};
Object.assign(globalThis,{window,document:window.document,localStorage:window.localStorage,FormData:window.FormData,
  innerWidth:1440,innerHeight:940});
const fixture=JSON.stringify(state),originalFetch=globalThis.fetch;
localStorage.setItem(key,fixture);
globalThis.fetch=async path=>{requests.push(path);assert.equal(path,'/api/mode');return new Response('',{status:404});};
const get=(selector,root=document)=>{const el=root.querySelector(selector);assert(el,'Missing '+selector);return el;};
const click=selector=>get(selector).click();
const set=(selector,value)=>{
  const el=get(selector);el.value=value;
  el.dispatchEvent(new window.Event('change',{bubbles:true}));
};
const text=(selector,root)=>get(selector,root).textContent.trim().replace(/\s+/g,' ');
const main='#utility-dialog[open] #utility-body',single='#detail-dialog[open] #detail-panel';
const openParent=()=>click('#content [data-open-reservation="TEST-parent"]');
function checkSummary(panel,lang,{id,period,guests,plan}){
  const root=get(panel);
  const card=get('[data-stay-summary="'+id+'"]',root);
  assert.equal(text('[data-stay-period]',card),period,lang+' period for '+id);
  assert.equal(text('[data-stay-type]',card),names[lang],lang+' room type for '+id);
  assert(!card.textContent.includes('OTHER PROPERTY'));
  if(guests){
    assert.equal(text('[data-stay-plan]',card),plan,lang+' booked plan for '+id);
    assert.deepEqual(text('[data-stay-guests]',card).match(/\d+/g)?.map(Number),guests,lang+' guest breakdown for '+id);
  }else{
    assert(!card.textContent.includes(tomorrow),'hourly inventory boundary must not appear as a departure');
  }
}
const checkin='#detail-dialog[open] [data-action="checkin"]';
function checkRoom(label){
  assert.equal(text(single+' .stay-card > strong'),label,'stay room');
  assert.equal(text(single+' [data-stay-more-review] tr:nth-child(2) td'),label,'room shown before acting');
}
function openRoom(id){
  openParent();
  click(main+' [data-open-stay="'+id+'"]');
}
const stored=id=>JSON.parse(localStorage.getItem(key)).orders.find(o=>o.id===id);
async function checkListRoom(date,label){
  set('#date',date);
  const row='[data-open-reservation="TEST-parent"]';
  const listing=()=>document.querySelector('#content '+row);
  assert.equal(listing().closest('tr').cells[3].textContent.split(' / ')[0],label,'orders list on '+date);
  set('#order-query',label);
  assert(listing(),'current room search');
  set('#order-query',label==='101'?'102':'101');
  assert(!listing(),'later or earlier room should not match current search');
  set('#order-query','');
  const id=n=>'TEST-'+n+'-unit-1';
  set('#list-room',id(label==='101'?'102':'101'));
  assert(!listing(),'other room segment was matched');
  set('#list-room',id(label));
  assert(listing(),'visible room not found');
  const oldURL=URL.createObjectURL,oldClick=window.HTMLAnchorElement.prototype.click;
  let body;
  try{
    URL.createObjectURL=blob=>{body=blob.text();return 'blob:test-segment';};
    window.HTMLAnchorElement.prototype.click=function(){assert.match(this.download,/^orders-.*\.csv$/);};
    click('[data-order-export]');
    const lines=(await body).split('\r\n').slice(1);
    assert.equal(lines.length,1);
    assert.equal(lines[0].split(',')[8],label,'export must match filter and displayed room');
  }finally{
    URL.createObjectURL=oldURL;
    window.HTMLAnchorElement.prototype.click=oldClick;
  }
  set('#list-room','all');
}
function checkMovedRoom(date,label){
  set('#date',date);
  openParent();
  const child=get(main+' [data-stay-summary="'+booked+'"]').closest('.stay-card');
  assert.equal(text('.panel-head strong',child),label,'parent room on '+date);
  const allocation=get(main+' [data-payment-stay="'+booked+'"]').closest('label');
  assert.equal(allocation.textContent.trim().split(' · ')[0],label,'payment room on '+date);
  click(main+' [data-open-stay="'+booked+'"]');
  checkRoom(label);
  assert.equal(get(single+' [data-room-segments]').children.length,2);
  const cancel=document.querySelector('#cancel-form [name=cancelRoom][value="'+booked+'"]');
  if(stored(booked).status==='confirmed'){
    assert(cancel);
    assert.equal(text('b',cancel.closest('.cancel-room')),label,'cancellation room on '+date);
  }
  click('#detail-close');
}
function checkAssignmentHint(lang){
  openRoom(manual);
  assert(!document.querySelector(checkin),'unassigned stay cannot check in');
  const hint='#detail-dialog[open] [data-assign-first]';
  assert.equal(text(hint),{zh:'先排房再入住',en:'Assign before check-in',ms:'Tetapkan bilik dahulu'}[lang]);
  click('#detail-tab-bill');
  click(hint);
  assert.equal(document.activeElement,get('#detail-resource'));
  assert.equal(get('#detail-resource').value,'','do not use a provisional allocation');
  assert.equal(text('#detail-error'),'');
  click('#detail-close');
}
try{
  await import('../web/app.js');
  for(let i=0;i<200&&!document.querySelector('[data-home-queue=created]');i++)await new Promise(done=>setTimeout(done,10));
  set('#date',day);
  click('#global-nav [data-view=orders]');
  for(const lang of ['zh','en','ms']){
    set('#language',lang);
    checkMovedRoom('2028-02-28','101');
    await checkListRoom(day,'101');
    await checkListRoom(tomorrow,'102');
    checkMovedRoom(day,'101');
    openRoom(booked);
    assert(text('#detail-resource option[data-room-option=current]').includes(
      {zh:'末段已排房',en:'Final assigned room',ms:'Bilik terakhir yang ditetapkan'}[lang]));
    click('#detail-close');
    checkMovedRoom(tomorrow,'102');
    click('#content [data-open-stay="'+early+'"]');
    checkRoom('106');
    assert(!document.querySelector(checkin+',[data-assign-first]'));
    click('#detail-close');
    checkAssignmentHint(lang);
    checkMovedRoom(end,'102');
    set('#date',day);
    for(const row of expected){
      openParent();
      assert.equal(get(main).querySelectorAll('[data-stay-summary]').length,2,'one summary per child stay');
      for(const child of expected)checkSummary(main,lang,child);
      click(main+' [data-open-stay="'+row.id+'"]');
      assert.equal(get(single).querySelectorAll('[data-stay-summary]').length,1);
      checkSummary(single,lang,row);
      click('#detail-close');
    }
    for(const row of hourly){
      click('#content [data-open-stay="'+row.id+'"]');
      checkSummary(single,lang,row);
      const invalidEditor=document.querySelector('#detail-dialog[open] #edit-form,#detail-dialog[open] .detail-footer [data-detail-go="details"]');
      assert.equal(text('[data-stay-more-review] [data-detail-go="details"]',get(single)),{zh:'住宿信息',en:'Stay details',ms:'Butiran penginapan'}[lang]);
      assert(!invalidEditor,'hourly editor present: '+invalidEditor?.outerHTML.slice(0,95));
      assert.equal(text('[data-stay-plan]',get(single)),'TEST short stay');
      assert(!get(single).querySelector('#allocation-state')?.textContent.includes(tomorrow),'no inventory boundary in hourly assignment');
      assert(text('#allocation-state',get(single)).includes(row.period),'picker agrees with room card');
      const policy=text('[data-hourly-stay]',get(single));
      assert.match(policy,lang==='zh'?/小时段/:lang==='ms'?/slot masa/:/time slot/);
      assert.doesNotMatch(policy,/whole day|整日|sepanjang hari/i);
      click('#detail-close');
    }
  }
  assert.equal(localStorage.getItem(key),fixture,'reading details cannot change bookings or amounts');

  const waitFor=async predicate=>{
    for(let i=0;i<100&&!predicate();i++)await new Promise(done=>setTimeout(done,10));
    assert(predicate());
  };
  openRoom(booked);
  click(checkin);
  await waitFor(()=>stored(booked).status==='checked_in'&&!document.querySelector(checkin));
  checkRoom('101');
  assert.deepEqual(stored(booked).roomSegments,state.orders.find(o=>o.id===booked).roomSegments);
  click('#detail-close');
  checkMovedRoom(tomorrow,'102');
  openRoom(manual);
  click('[data-assign-first]');
  set('#detail-resource','TEST-104-unit-1');
  click('#detail-assign');
  await waitFor(()=>!!document.querySelector(checkin));
  assert.equal(stored(manual).status,'confirmed','assigning must not check in');
  assert.equal(stored(manual).resourceId,'TEST-104-unit-1');
  checkRoom('104');
  click(checkin);
  await waitFor(()=>stored(manual).status==='checked_in'&&!document.querySelector(checkin));
  checkRoom('104');
  assert.deepEqual(requests,['/api/mode']);
  assert.deepEqual(errors.map(e=>e.message),[]);
  console.log('PASS stay summaries: segment rooms, assignment before check-in, early departure, parent and single cards, saved times, chosen/manual plans, occupants and 10–12 / 22–24 hourly stays in zh/en/ms');
}finally{
  globalThis.fetch=originalFetch;window.close();
}
