import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {seed,apply,preview} from '../src/demo-store.js';
import {rateAvailability} from '../src/rate-availability.js';
import {Store} from '../server/store.js';
import {bulkTypePreview} from '../web/reservation-ui.js';

const propertyId='TEST-KL',prior='2028-02-28',day='2028-02-29',tomorrow='2028-03-01',end='2028-03-02';
const room='TEST-KL-legacy-room-any',bed='TEST-KL-legacy-bed-female',r1='TEST-KL-R1',r2='TEST-KL-R2';
const send=(s,type,fields={})=>apply(s,{type,propertyId,id:randomUUID(),date:prior,at:prior+'T08:00:00Z',...fields});
const reservation=(start,until,resourceId,extra={})=>({
  guest:'TEST rate availability',productId:'room',roomTypeId:room,gender:'any',resourceId,start,end:until,nightly:8000,...extra
});
function inHouse(s=seed(),resourceId=r1,extra={}){
  const id=randomUUID();
  s=send(s,'create',{...reservation(prior,day,resourceId,extra),id});
  return send(s,'checkin',{orderId:id});
}
const free=(state,type=room,date=day,businessDate=day)=>rateAvailability(state,propertyId,type,date,businessDate);

test('an overdue room and its next fixed arrival consume one physical room, not all rooms and beds',()=>{
  const s=send(inHouse(),'create',reservation(day,tomorrow,r1)),before=structuredClone(s);
  assert.equal(free(s),9);
  assert.equal(free(s,bed),12);
  assert.equal(bulkTypePreview(s,propertyId,[],day,tomorrow).get(room),9);
  assert.equal(free(s,room,tomorrow),9,'after the next booking ends the overdue room is still held');
  assert.equal(free(s,room,tomorrow,prior),10,'overdue status depends on the business date');
  const next=send(s,'create',reservation(day,tomorrow,r2));
  assert.equal(free(next),8);
  assert.throws(()=>send(next,'checkin',{orderId:next.orders[1].id,date:day}),/occupied/);
  assert.deepEqual(s,before);
});

test('a fixed segment covers only its own dates and a provisional stay still needs a separate room',()=>{
  let s=send(inHouse(),'create',reservation(day,end,r1));
  s=send(s,'assign',{orderId:s.orders[1].id,resourceId:r2,fromDate:tomorrow,reason:'TEST future move'});
  assert.equal(free(s),9);
  assert.equal(free(s,room,tomorrow),8);
  const floating=send(inHouse(),'create',reservation(day,tomorrow,null));
  assert.equal(preview(floating,propertyId).find(r=>r.demandId===floating.orders[1].id).resourceId,r1);
  assert.equal(free(floating),8,'provisional R1 must be reallocated away from the overdue guest');
});

test('an exhausted provisional room type cannot mark independent beds sold out',()=>{
  let s=inHouse();
  for(let i=0;i<10;i++)s=send(s,'create',reservation(day,tomorrow,null));
  const before=structuredClone(s);
  assert.equal(free(s),0);
  assert.equal(free(s,bed),12);
  assert.deepEqual(s,before);
});

test('a pending suite must still move off an overdue room before offering its alternative room',()=>{
  const suite='TEST-linked-suite',unit='TEST-separate-room';
  let s=seed();
  for(const [id,productId] of [[suite,'suite'],[unit,'room']])
    s=send(s,'room_type_save',{id,productId,gender:'any',maxGuests:2,names:{en:id}});
  s=send(s,'physical_room_save',{id:'TEST-X',kind:'room',roomTypeId:unit,label:'TEST X',floor:''});
  for(const roomId of [r1,'TEST-X-space'])
    s=send(s,'suite_save',{roomTypeId:suite,roomIds:[roomId],label:'TEST suite '+roomId});
  s=send(inHouse(s),'create',reservation(day,tomorrow,null,{productId:'suite',roomTypeId:suite}));
  assert.equal(free(s,unit),0);
  assert.equal(free(s),9);
  assert.equal(free(s,bed),12);
});

test('overdue dorm with a new bed booking keeps every other bed of that dorm unavailable',()=>{
  const suite='TEST-whole-type',unit='TEST-whole';
  let s=send(seed(),'room_type_save',{id:suite,productId:'suite',gender:'female',maxGuests:6,names:{en:'TEST Whole'}});
  s=send(s,'suite_save',{id:unit,roomTypeId:suite,roomIds:['TEST-KL-D1'],label:'TEST D1 whole'});
  s=send(s,'clean',{resourceId:unit});
  s=inHouse(s,unit,{roomTypeId:suite,productId:'suite',gender:'female'});
  s=send(s,'create',reservation(day,tomorrow,'TEST-KL-B1',{roomTypeId:bed,productId:'bed',gender:'female'}));
  assert.equal(free(s,bed),6);
  assert.equal(free(s,suite),0);
  assert.equal(free(s),10);
});

test('hourly occupancy and ordinary room closures remain unavailable for an overnight sale',()=>{
  let s=send(seed(),'directory_entry_save',{kind:'hourly',id:'H',name:'TEST hour',roomTypeId:room,
    minHours:1,maxHours:4,unitHours:1,baseAmount:3200,unitAmount:1000});
  s=send(s,'create_hourly',{guest:'TEST hour',hourlyId:'H',resourceId:r1,usageDate:day,startTime:'08:00',hours:2});
  s=send(s,'block',{resourceId:r2,start:day,end:tomorrow,reason:'TEST maintenance'});
  s=inHouse(s);
  assert.equal(free(s),8);
  assert.equal(free(s,room,tomorrow),9);
  assert.equal(s.blocks.length,1);
  assert.throws(()=>send(s,'create',reservation(day,tomorrow,r2)));
});

test('a hidden in-house occupation does not empty a visible room type or expose hidden inventory',()=>{
  const s=send(seed(),'create',reservation(day,tomorrow,r1));
  s.sharedOccupancy=[{propertyId,atoms:[r1,r2],inHouse:true,start:prior,end:day},
    {propertyId:'TEST-PG',atoms:['TEST-KL-R3'],inHouse:true,start:prior,end:day}];
  const before=structuredClone(s);
  assert.equal(free(s),8);
  assert.equal(free(s,room,tomorrow),8);
  assert.deepEqual(s,before);
});

test('public availability keeps explicit room prices and unaffected capacity without writing any state',t=>{
  const store=new Store(':memory:');t.after(()=>store.close());store.seedTestProperties();
  const admin=store.createUser({username:'TEST-rate-overdue',password:randomUUID(),role:'admin',propertyIds:[propertyId]});
  const read=()=>store.read(admin);
  const post=(type,fields={})=>store.command(admin,{key:randomUUID(),expectedRevision:read().revisions[propertyId],
    command:{type,propertyId,date:prior,...fields}});
  const old=post('create',reservation(prior,day,r1));
  post('checkin',{orderId:old.id});
  post('create',reservation(day,tomorrow,r1));
  post('business_date_init',{date:day});
  const roomTypeIds=[room,bed],slug='test-rate-overdue';
  post('rate_plan_save',{code:'BAR',name:'TEST',roomTypeIds});
  post('rates_bulk_update',{planCode:'BAR',roomTypeIds,ranges:[{from:day,to:day},{from:tomorrow,to:tomorrow}],
    weekdays:[1,2,3,4,5,6,7],priceMode:'fixed',amount:8025});
  post('site_save',{enabled:true,slug,title:{en:'TEST'},roomTypeIds,planCodes:['BAR']});
  const before=read(),page=store.publicAvailability({slug,from:day,to:end,guests:1});
  const unit=id=>page.roomTypes.find(r=>r.id===id);
  assert.equal(unit(room).available,9);
  assert.equal(unit(bed).available,12);
  assert.equal(unit(room).total,16050);
  assert.deepEqual(read(),before);
});

test('single-room desk command cannot bypass the current inventory day by selecting yesterday',t=>{
  const store=new Store(':memory:');t.after(()=>store.close());store.seedTestProperties();
  const admin=store.createUser({username:'TEST-late-create',password:randomUUID(),role:'admin',propertyIds:[propertyId]});
  const read=()=>store.read(admin);
  const post=(type,fields={})=>store.command(admin,{key:randomUUID(),expectedRevision:read().revisions[propertyId],
    command:{type,propertyId,date:prior,...fields}});
  const old=post('create',reservation(prior,day,r1));
  post('checkin',{orderId:old.id});
  post('business_date_init',{date:day});
  const before=read();
  assert.throws(()=>post('create',reservation(day,tomorrow,r1)),e=>e.status===409&&e.message==='inventory_conflict');
  assert.deepEqual(read(),before);
  post('create',reservation(day,tomorrow,r2));
  assert.equal(read().orders.length,2);
});

// The desk may be viewing a date other than the property's inventory date.
const deskStay=(resourceId=null)=>({
  ...reservation(day,tomorrow,resourceId),arrivalTime:'15:00',departureTime:'12:00',
  occupants:[{name:'TEST desk',gender:'any'}]
});
const trial=(s,rows=[],from=day,to=tomorrow)=>bulkTypePreview(s,propertyId,rows,from,to,
  {arrivalTime:'15:00',departureTime:'12:00'});
const reserve=(s,resourceId,autoAssign)=>send(s,'create_reservation',{
  date:day,at:day+'T07:00:00Z',guest:'TEST desk',bookingKind:'individual',source:'direct',
  mode:'reserve',autoAssign,stays:[deskStay(resourceId)]
});
function deskWithLateDeparture(keepR2=false){
  let s=inHouse();
  for(let n=keepR2?3:2;n<=10;n++)
    s=send(s,'block',{resourceId:propertyId+'-R'+n,start:day,end:tomorrow,reason:'TEST maintenance'});
  return send(s,'business_date_init',{date:day});
}

test('bulk counts use the property clock, not the requested stay or another property clock',()=>{
  const s=inHouse();
  s.businessDate=prior;
  s.businessDates={[propertyId]:day,'TEST-PG':prior};
  const before=structuredClone(s);
  assert.equal(trial(s).get(room),9);
  assert.equal(trial(s,[],tomorrow,end).get(room),9);
  assert.equal(trial({...s,businessDate:day,businessDates:{[propertyId]:prior,'TEST-PG':day}}).get(room),10);
  assert.deepEqual(s,before);
});

test('bulk counts honour anonymous overdue occupation across room types but not properties',()=>{
  const s=seed();
  s.businessDates={[propertyId]:day};
  s.sharedOccupancy=[{propertyId,atoms:[r1,r2],inHouse:true,start:prior,end:day},
    {propertyId:'TEST-PG',atoms:['TEST-KL-R3'],inHouse:true,start:prior,end:day}];
  const before=structuredClone(s);
  assert.equal(trial(s).get(room),8);
  assert.equal(trial(s).get(bed),12);
  assert.throws(()=>trial(s,[deskStay(r2)]),/continuous allocation|occupied/);
  assert.deepEqual(s,before);
});

test('a late guest and a pre-existing fixed arrival consume one room on their shared night',()=>{
  const s=send(send(inHouse(),'create',reservation(day,tomorrow,r1)),'business_date_init',{date:day});
  const before=structuredClone(s);
  assert.equal(trial(s).get(room),9);
  assert.equal(trial(s,[deskStay()]).get(room),8);
  assert.equal(trial(s,[],tomorrow,end).get(room),9);
  assert.deepEqual(s,before);
});

test('bulk selection cannot offer the last room while its guest is overdue',()=>{
  const s=deskWithLateDeparture(),before=structuredClone(s);
  assert.equal(free(s),0);
  assert.equal(trial(s).get(room),0);
  assert.throws(()=>trial(s,[deskStay()]),/continuous allocation|occupied/);
  assert.deepEqual(s,before);
});

test('a new fixed draft cannot mask the overdue room when an alternative is free',()=>{
  const s=deskWithLateDeparture(true),before=structuredClone(s);
  assert.throws(()=>trial(s,[deskStay(r1)]),/continuous allocation|occupied/);
  assert.equal(trial(s,[deskStay(r2)]).get(room),0);
  assert.deepEqual(s,before);
});

test('an overdue shortage among provisional rooms does not block an independent bed draft',()=>{
  let s=inHouse();
  for(let i=0;i<10;i++)s=send(s,'create',reservation(day,tomorrow,null));
  s=send(s,'business_date_init',{date:day});
  const before=structuredClone(s);
  const counts=trial(s,[{...deskStay(),productId:'bed',roomTypeId:bed,gender:'female'}]);
  assert.equal(counts.get(room),0);
  assert.equal(counts.get(bed),11);
  assert.deepEqual(s,before);
});

test('reserve refuses a fixed overdue room even when another room is free',()=>{
  const s=deskWithLateDeparture(true),before=structuredClone(s);
  assert.throws(()=>reserve(s,r1,false),/continuous allocation|occupied/);
  assert.deepEqual(s,before);
});

test('reserve with automatic assignment leaves the overdue guest in R1 and selects R2',()=>{
  const s=deskWithLateDeparture(true),before=structuredClone(s);
  const next=reserve(s,null,true);
  assert.deepEqual(next.orders.map(o=>[o.status,o.resourceId]),[['checked_in',r1],['confirmed',r2]]);
  assert.deepEqual(next.blocks,before.blocks,'trial holds must not become real closures');
  assert.deepEqual(s,before);
});

test('reserve without automatic assignment cannot oversell the last overdue room',()=>{
  const s=deskWithLateDeparture(),before=structuredClone(s);
  assert.throws(()=>reserve(s,null,false),/continuous allocation|occupied/);
  assert.deepEqual(s,before);
});

// The second property has exactly two rooms. Release tomorrow's reservation
// before the first guest becomes overdue, then attempt to reclaim its capacity.
function releasedBeforeOverstay(t,{cancel=false,batch=false}={}){
  const site='TEST-PG',first=site+'-R1',second=site+'-R2';
  const store=new Store(':memory:');t.after(()=>store.close());store.seedTestProperties();
  const user=store.createUser({username:'TEST-late-restore',password:randomUUID(),role:'admin',propertyIds:[site]});
  const read=()=>store.read(user);
  const post=(type,fields={})=>store.command(user,{key:randomUUID(),expectedRevision:read().revisions[site],
    command:{type,propertyId:site,date:prior,...fields}});
  const book=(id,start=day,until=tomorrow)=>post('create',reservation(start,until,id,{roomTypeId:site+'-legacy-room-any'})).id;
  const late=book(first,prior,day),target=book(first),ids=batch?[target,book(second)]:[target];
  post('checkin',{orderId:late});
  post('payment',{orderId:target,kind:'payment',method:'cash',amount:3100});
  post('payment',{orderId:target,kind:'deposit_in',method:'cash',amount:1400});
  if(cancel)post('cancel',{orderId:target,finalCharge:0,reason:'TEST cancel'});
  else post('box_stays',{orderIds:ids,reason:'TEST hold'});
  post('business_date_init',{date:day});
  const restore=(autoAssign,orderIds=ids)=>cancel?post('restore_cancel',{orderId:target,date:day}):
    post('restore_stays',{orderIds,reason:'TEST release',autoAssign,date:day});
  return {read,post,restore,late,target,first,second};
}

test('cancel restoration cannot reclaim an overdue room until checkout and keeps both payment and deposit',t=>{
  const {read,post,restore,late,target,first}=releasedBeforeOverstay(t,{cancel:true});
  const before=read(),stay=s=>s.orders.find(o=>o.id===target);
  assert.throws(()=>restore(),/inventory_conflict/);
  assert.deepEqual(read(),before,'the zero cancellation fee, receipts, revisions and audit remain unchanged');
  post('payment',{orderId:late,kind:'payment',method:'cash',amount:8000,date:day});
  post('checkout',{orderId:late,date:day});
  restore();
  const after=stay(read());
  assert.deepEqual([after.status,after.resourceId,after.finalCharge],['confirmed',first,undefined]);
  assert.deepEqual(after.transactions,stay(before).transactions);
});

test('automatic box restoration selects the free alternative without adding any actual blocks',t=>{
  const {read,restore,target,second}=releasedBeforeOverstay(t);
  const before=read();
  restore(true);
  const after=read(),stay=after.orders.find(o=>o.id===target);
  assert.deepEqual([stay.resourceId,stay.inventoryHistory.at(-1).toResourceId],[second,second]);
  assert.deepEqual(stay.transactions,before.orders.find(o=>o.id===target).transactions);
  assert.deepEqual(after.blocks,before.blocks);
});

for(const autoAssign of [false,true]){
  test('boxed batch rolls back when one of two rooms is overdue, autoAssign='+autoAssign,t=>{
    const {read,restore,target,second}=releasedBeforeOverstay(t,{batch:true});
    const before=read();
    assert.throws(()=>restore(autoAssign),/inventory_conflict/);
    assert.deepEqual(read(),before,'no partial restoration, inventory history, charge, receipt or revision change');
    restore(autoAssign,[target]);
    const after=read(),stay=after.orders.find(o=>o.id===target);
    assert.equal(after.orders.filter(o=>o.inventoryStatus==='boxed').length,1);
    assert.deepEqual([stay.inventoryStatus,stay.resourceId],['reserved',autoAssign?second:null]);
    assert.deepEqual(stay.transactions,before.orders.find(o=>o.id===target).transactions);
  });
}

test('undo checkout on the original departure date cannot ignore an overdue guest who since moved into that room',()=>{
  const first='2028-02-27',left='TEST-left',late='TEST-moved';
  let s=send(seed(),'create',{...reservation(first,prior,r1),id:left,date:first});
  s=send(s,'checkin',{orderId:left,date:first});
  s=send(s,'payment',{orderId:left,kind:'payment',method:'cash',amount:8000});
  s=send(s,'checkout',{orderId:left});
  s=send(s,'clean',{resourceId:r1});
  s=send(s,'create',{...reservation(prior,tomorrow,r2),id:late});
  s=send(s,'assign',{orderId:late,resourceId:r1,fromDate:day,reason:'TEST planned move'});
  s=send(s,'checkin',{orderId:late});
  s=send(s,'business_date_init',{date:tomorrow});
  const before=structuredClone(s);
  for(const date of [tomorrow,prior]){
    assert.throws(()=>send(s,'undo_checkout',{date,orderId:left}),/occupied/);
    assert.deepEqual(s,before);
  }
});

test('settlement cannot restore a paid boxed stay over an overdue guest and a maintenance closure',t=>{
  const {read,post,target,second}=releasedBeforeOverstay(t);
  post('payment',{orderId:target,date:day,kind:'payment',method:'cash',amount:4900});
  post('payment',{orderId:target,date:day,kind:'deposit_out',method:'cash',amount:1400});
  const block=post('block',{resourceId:second,start:day,end:tomorrow,reason:'TEST repair',date:day});
  const before=read(),settle=()=>post('settle',{orderId:target,date:day});
  assert.throws(settle,/inventory_conflict/);
  assert.deepEqual(read(),before,'no settlement, release or receipt changes when there is no sellable unit');
  post('unblock',{blockId:block.id,date:day});
  settle();
  const stay=read().orders.find(o=>o.id===target);
  assert.deepEqual([stay.inventoryStatus,stay.folioClosed],['reserved',true]);
  assert.deepEqual(stay.transactions,before.orders.find(o=>o.id===target).transactions);
});
