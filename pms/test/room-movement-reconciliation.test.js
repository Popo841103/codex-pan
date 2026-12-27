import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {Store} from '../server/store.js';
import {apply,seed} from '../src/demo-store.js';
import {roomMovementLog} from '../src/financial-reports.js';
import {financialWords,roomMovementPage} from '../web/financial-ui.js';

const q={propertyId:'P',from:'2027-01-11',to:'2027-01-11'};
const at='2027-01-10T16:00:00.000Z'; // midnight in Kuala Lumpur
const event=(type,details)=>({propertyId:'P',actor:'desk',type,at,orderId:'stay',...details});
const fixture=audit=>({
  orders:[
    {propertyId:'OTHER',id:'stay',guest:'OTHER-GUEST',source:'direct'},
    {propertyId:'P',id:'stay',guest:'TEST',source:'direct',finalCharge:9000},
    {propertyId:'P',id:'next',guest:'TEST 2',source:'other'}
  ],
  resources:[
    {propertyId:'OTHER',id:'A',label:'OTHER-ROOM',roomTypeId:'other'},
    {propertyId:'P',id:'A',label:'101',roomTypeId:'first'},
    {propertyId:'P',id:'B',label:'102',roomTypeId:'second'}
  ],
  roomTypes:[
    {propertyId:'OTHER',id:'first',names:{en:'OTHER-TYPE'}},
    {propertyId:'P',id:'first',names:{en:'Test first'}},
    {propertyId:'P',id:'second',names:{en:'Test second'}}
  ],audit
});

test('reversals preserve recorded dates, states, charges and the original cancellation penalty',()=>{
  const confirmed={status:'confirmed',charge:7800,start:'2027-01-11',end:'2027-01-12'};
  const cancelled={...confirmed,status:'cancelled',charge:500,finalCharge:500};
  const inside={...confirmed,status:'checked_in'};
  const change=(type,before,after)=>event(type,{stayChange:{before,after}});
  const state=fixture([
    change('undo_checkout',{...confirmed,status:'checked_out'},inside),
    change('undo_checkin',inside,confirmed),
    change('cancel',confirmed,cancelled),
    change('restore_cancel',cancelled,confirmed),
    change('cancel',confirmed,{status:'cancelled'}),
    event('undo_checkout',{at:'2027-01-10T15:59:59.999Z'})
  ]);
  const report=roomMovementLog(state,q);
  assert.deepEqual(report.counts,{undo_checkout:1,undo_checkin:1,cancel:2,restore_cancel:1});
  const restored=report.rows.find(r=>r.movement==='restore_cancel');
  assert.deepEqual([restored.beforeStatus,restored.afterStatus,restored.beforeCharge,restored.afterCharge,restored.afterStart],
    ['cancelled','confirmed',500,7800,'2027-01-11']);
  assert.deepEqual(report.rows.filter(r=>r.movement==='cancel').map(r=>r.penalty),[500,null]);
});

test('box batches join by stay id, preserve reason, count each stay once and filter by source',()=>{
  const before=[{id:'stay',resourceId:'A',inventoryStatus:'reserved'},{id:'next',resourceId:'B',inventoryStatus:'reserved'}];
  const after=[{id:'next',resourceId:null,inventoryStatus:'boxed'},{id:'stay',resourceId:null,inventoryStatus:'boxed'}];
  const batch={orderId:null,stayIds:['stay','next']};
  const state=fixture([
    event('box_stays',{...batch,inventoryChange:{before,after,reason:'TEST box'}}),
    event('restore_stays',{...batch,inventoryChange:{before:after,after:before,reason:'TEST restore'}})
  ]);
  const copy=structuredClone(state);
  assert.deepEqual(roomMovementLog(state,q).counts,{boxed:2,restored:2});
  const {rows}=roomMovementLog(state,{...q,source:'direct'});
  assert.deepEqual(rows.map(r=>[r.orderId,r.beforeRoom,r.afterRoom,r.beforeStatus,r.afterStatus,r.reason]),[
    ['stay','101',null,'reserved','boxed','TEST box'],['stay',null,'101','boxed','reserved','TEST restore']
  ]);
  assert.ok(rows.every(r=>r.beforeCharge===null&&r.afterCharge===null));
  assert.deepEqual(state,copy);
});

test('only explicit drag markers classify a drag and combined filters use the same property and filtered counts',()=>{
  const stayChange={before:{resourceId:'A'},after:{resourceId:'B'}};
  const state=fixture([
    event('assign',{fields:['dragDate','resourceId'],stayChange}),
    event('assign',{actor:'manager',stayChange}),
    event('assign',{stayChange:{before:{resourceId:null},after:{resourceId:'B'}}}),
    event('assign',{actor:'external',propertyId:'OTHER',stayChange}),
    event('create',{orderId:'missing'})
  ]);
  const report=roomMovementLog(state,{...q,source:'direct'});
  assert.deepEqual(report.counts,{drag_room:1,room_change:1,assign:1});
  assert.deepEqual(report.operators,['desk','manager']);
  const filtered=roomMovementLog(state,{...q,operator:'desk',beforeRoomType:'first',afterRoomType:'second'});
  assert.deepEqual(filtered.counts,{drag_room:1});
  assert.equal(filtered.rows[0].guest,'TEST');
  assert.equal(filtered.rows[0].beforeRoom,'101');
  assert.deepEqual(roomMovementLog(state,{...q,movement:'assign'}).counts,{assign:1});
  assert.equal(roomMovementLog(state,{...q,afterRoomType:'first'}).rows.length,0);
});

test('movement page renders localized, scoped history, escapes audit text and omits links for missing stays',()=>{
  const state=fixture([event('assign',{fields:['dragDate'],stayChange:{before:{resourceId:'A'},after:{resourceId:'B'},reason:'<test>'}}),
    event('box_stays',{orderId:null}),event('restore_cancel',{orderId:'missing'})]);
  for(const [lang,drag] of [['zh','拖动换房'],['en','Drag to change room'],['ms','Seret untuk tukar bilik']]){
    const html=roomMovementPage(state,{...q,lang,t:key=>financialWords[lang][key]||key,currency:String});
    assert.match(html,new RegExp(drag));
    for(const field of ['movement','operator','beforeRoomType','afterRoomType'])assert.ok(html.includes('data-finance-filter="'+field+'"'));
    assert.match(html,/data-movement-kind="drag_room"/);
    assert.match(html,/Test first/);
    assert.match(html,/&lt;test&gt;/);
    assert.doesNotMatch(html,/OTHER-|<test>|data-open-stay="(?:missing)?"/);
    assert.equal(html.match(/data-open-stay=/g).length,1);
  }
});

test('shared summaries cannot reveal a hidden stay or a room outside the visible catalog',()=>{
  const state=fixture([
    event('cancel',{revision:4,orderId:'outside',stayChange:{after:{finalCharge:3000},reason:'OUTSIDE'}}),
    event('assign',{revision:5,stayChange:{before:{resourceId:'hidden'},after:{resourceId:'A'}}})
  ]);
  const {rows}=roomMovementLog(state,q);
  assert.equal(rows.length,1);
  assert.equal(rows[0].beforeRoom,null);
  assert.equal(rows[0].afterRoom,'101');
});

test('actual in-house moves and early checkouts report the audit snapshots, not the latest folio',()=>{
  const propertyId='TEST-KL',orderId='synthetic',date='2027-04-02';
  let state=seed();
  const send=(type,details)=>{state=apply(state,{id:randomUUID(),propertyId,type,date,at:'2027-04-02T03:00:00Z',...details});};
  send('create',{id:orderId,guest:'TEST',productId:'room',gender:'any',resourceId:'TEST-KL-R1',
    start:'2027-04-01',end:'2027-04-03',nightly:10000});
  send('checkin',{orderId,date:'2027-04-01'});
  send('assign',{orderId,resourceId:'TEST-KL-R2'});
  send('payment',{orderId,amount:10000,kind:'payment',method:'cash'});
  send('checkout',{orderId,confirmed:true,earlyChoice:'recompute'});
  const {rows,counts}=roomMovementLog(state,{propertyId,from:date,to:date});
  assert.deepEqual(counts,{create:1,checkin:1,in_house_room_change:1,early_departure:1});
  const moved=rows.find(r=>r.movement==='in_house_room_change');
  assert.deepEqual([moved.beforeRoom,moved.afterRoom,moved.afterCharge],['R01','R02',20000]);
  const early=rows.find(r=>r.movement==='early_departure');
  assert.deepEqual([early.beforeEnd,early.afterEnd,early.beforeCharge,early.afterCharge],['2027-04-03',date,20000,10000]);
});

test('in-memory SQLite read preserves drag proof and box batch identities without counting replays',()=>{
  const store=new Store(':memory:');
  try{
    store.seedTestProperties();
    const propertyId='TEST-KL',start='2027-04-01';
    const user=store.createUser({username:'test-movement',password:randomUUID(),role:'admin',propertyIds:[propertyId]});
    let revision=0;
    const send=(type,details)=>store.command(user,{key:randomUUID(),expectedRevision:revision++,command:{propertyId,type,...details}});
    const orderId=send('create',{guest:'TEST',productId:'room',gender:'any',resourceId:'TEST-KL-R1',start,end:'2027-04-03',nightly:10000}).id;
    send('assign',{orderId,resourceId:'TEST-KL-R2',dragDate:start});
    const box={key:randomUUID(),expectedRevision:revision++,command:{propertyId,type:'box_stays',orderIds:[orderId],reason:'TEST box'}};
    store.command(user,box);
    assert.equal(store.command(user,box).replayed,true);
    send('restore_stays',{orderIds:[orderId],reason:'TEST restore',autoAssign:false});
    const state=store.read(user);
    const {rows,counts}=roomMovementLog(state,{propertyId,from:'2000-01-01',to:'2100-01-01'});
    assert.deepEqual(counts,{create:1,drag_room:1,boxed:1,restored:1});
    assert.ok(rows.every(r=>r.orderId===orderId&&r.actor==='test-movement'));
    assert.equal(rows.find(r=>r.movement==='boxed').beforeRoom,'R02');
    assert.equal(rows.find(r=>r.movement==='restored').afterRoom,null);
  }finally{store.close();}
});
