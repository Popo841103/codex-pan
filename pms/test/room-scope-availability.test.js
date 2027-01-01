import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {Store} from '../server/store.js';
import {preview,folio} from '../src/demo-store.js';
import {occupancyIcal,parityReport} from '../src/financial-reports.js';
import {dailyStayPage,roomBoardReport} from '../web/workspace-ui.js';
import {calendarInventory,createChannelAvailabilityReader,createDailyAvailabilityReader,rateAvailability} from '../src/rate-availability.js';
const propertyId='TEST-KL',roomTypeId='TEST-KL-legacy-room-any',start='2027-03-05',end='2027-03-06';
function example(t){
  const db=new Store(':memory:');t.after(()=>db.close());db.seedTestProperties();
  const admin=db.createUser({username:'scope-admin',password:randomUUID(),role:'admin',propertyIds:[propertyId]});
  const send=command=>db.command(admin,{key:randomUUID(),expectedRevision:db.read(admin).revisions[propertyId],command:{propertyId,...command}});
  const staff=db.createUser({username:'scope-staff',password:randomUUID(),role:'viewer',propertyIds:[propertyId]});
  const role=send({type:'role_save',name:'Rooms',actions:['create','edit'],roomTypeIds:[roomTypeId]});
  send({type:'member_save',username:staff.username,propertyRoles:{[propertyId]:role.id}});
  return {db,admin,staff,send};
}
test('the latest 500 visible audit events are selected after room-type scoping',t=>{
  const {db,staff,admin}=example(t);
  const add=db.db.prepare('INSERT INTO audit VALUES(?,?,?,?,?,?,?)');
  // Fixed-time, fully synthetic audit history. Alternating old and new scopes
  // verifies that visible activity is not displaced by unrelated events.
  for(let i=0;i<1002;i++){
    const resourceId=i<501?'TEST-KL-R1':'TEST-KL-B1';
    add.run('fixture-'+i,propertyId,admin.id,'clean',new Date(Date.UTC(2026,3,1,0,0,i)).toISOString(),i,JSON.stringify({resourceId}));
  }
  const full=db.read(admin).audit,limited=db.read(staff).audit;
  assert.equal(full.length,500);assert.equal(full[0].id,'fixture-1001');
  assert.equal(limited.length,500);
  assert.deepEqual(limited.map(a=>a.id),Array.from({length:500},(_,i)=>'fixture-'+(500-i)));
  assert.deepEqual(db.read(admin).audit,full);
});
test('an invisible suite still occupies its shared rooms without exposing the reservation',t=>{
  const {db,staff,admin,send}=example(t);
  const kind=send({type:'room_type_save',names:{en:'TEST SUITE'},productId:'suite',gender:'any',maxGuests:4});
  const suite=send({type:'suite_save',roomTypeId:kind.id,roomIds:['TEST-KL-R1','TEST-KL-R2'],label:'TEST paired suite'});
  const order=send({type:'create',productId:'suite',resourceId:suite.id,roomTypeId:kind.id,guest:'TEST hidden paired',gender:'any',start,end,nightly:25000});
  const before=db.read(admin),limited=db.read(staff);
  assert.equal(rateAvailability(limited,propertyId,roomTypeId,start,start),8);
  assert.equal(rateAvailability(limited,propertyId,roomTypeId,end,start),10);
  const {rows:[row]}=parityReport(limited,{kind:'dailyInventory',propertyId,roomTypeId,from:start,to:start,businessDate:start});
  assert.deepEqual([row.sellable,row.available,row.occupied,row.linkedClosed],[8,8,0,2]);
  const cards=dailyStayPage({state:limited,propertyId,date:start,roomState:'shared',lang:'en',escape:String});
  assert.equal((cards.match(/data-daily-unit=/g)||[]).length,2);
  assert.match(cards,/Shared space occupied/);assert.doesNotMatch(cards,/TEST hidden paired/);
  const ics=occupancyIcal(limited,{propertyId,resourceId:'TEST-KL-R1',from:start,to:end});
  assert.match(ics,/DTSTART;VALUE=DATE:20270305/);
  assert(!ics.includes(order.id));assert(!ics.includes('TEST hidden paired'));
  const held=preview(limited,propertyId);
  assert.deepEqual(held.flatMap(x=>x.atoms).sort(),['TEST-KL-R1','TEST-KL-R2']);
  assert(!JSON.stringify(held).includes(order.id));assert(!JSON.stringify(limited).includes('TEST hidden paired'));
  assert.equal(limited.orders.length,0);
  assert.deepEqual(db.read(admin),before);
  send({type:'cancel',orderId:order.id,reason:'TEST release',finalCharge:0});
  assert.equal(rateAvailability(db.read(staff),propertyId,roomTypeId,start,start),10);
});
test('unassigned or still in-house shared inventory does not become a fixed iCal booking or false vacancy',t=>{
  const {db,staff,admin,send}=example(t);
  const kind=send({type:'room_type_save',names:{en:'TEST SUITE'},productId:'suite',gender:'any',maxGuests:4});
  const suite=send({type:'suite_save',roomTypeId:kind.id,roomIds:['TEST-KL-R1','TEST-KL-R2'],label:'TEST paired suite'});
  const order=send({type:'create',productId:'suite',roomTypeId:kind.id,guest:'TEST hidden paired',gender:'any',start,end,nightly:25000});
  const calendar=()=>occupancyIcal(db.read(staff),{propertyId,resourceId:'TEST-KL-R1',from:start,to:end});
  assert.throws(calendar,/ical_unresolved/);
  send({type:'assign',orderId:order.id,resourceId:suite.id});
  send({type:'checkin',orderId:order.id,date:start});
  const state=db.read(staff);
  assert.equal(rateAvailability(db.read(admin),propertyId,roomTypeId,end,end),8);
  assert.equal(rateAvailability(state,propertyId,roomTypeId,end,end),8);
  assert.equal(rateAvailability(state,propertyId,roomTypeId,end,start),10);
  const {rows:[row]}=parityReport(state,{kind:'dailyInventory',propertyId,roomTypeId,from:end,to:end,businessDate:end});
  assert.deepEqual([row.sellable,row.available,row.linkedClosed],[8,8,2]);
  const cards=dailyStayPage({state,propertyId,date:end,roomState:'shared',lang:'en',escape:String});
  assert.equal((cards.match(/data-daily-unit=/g)||[]).length,2);
  assert.throws(calendar,/ical_unresolved/);
  send({type:'payment',orderId:order.id,kind:'payment',method:'cash',amount:25000});
  send({type:'checkout',orderId:order.id,date:end});
  assert.equal(rateAvailability(db.read(staff),propertyId,roomTypeId,end,end),10);
  assert.doesNotThrow(calendar);
});
test('limited viewers retain their own folio credit without sibling identifiers or notes',t=>{
  const {db,staff,admin,send}=example(t);
  send({type:'business_date_init',date:start});
  const units=['TEST-KL-R1','TEST-KL-B1'].map(id=>db.read(admin).resources.find(r=>r.id===id));
  const parent=send({type:'create_reservation',guest:'TEST shared',bookingKind:'individual',source:'direct',mode:'reserve',autoAssign:false,date:start,
    stays:units.map(r=>({productId:r.productId,roomTypeId:r.roomTypeId,gender:r.gender,start,end,nightly:1000,occupants:[{name:'TEST',gender:r.gender}]}))});
  const [room,bed]=db.read(admin).reservations.find(r=>r.id===parent.id).stayIds;
  send({type:'payment',orderId:bed,method:'cash',kind:'payment',amount:2000});
  send({type:'transfer_folio_credit',reservationId:parent.id,fromId:bed,toId:room,amount:450,reason:'TEST hidden reason'});
  const before=db.read(admin),limited=db.read(staff);
  assert.equal(folio(limited.orders[0]).due,550);
  assert.deepEqual(folio(limited.orders[0]),folio(before.orders.find(o=>o.id===room)));
  assert(!JSON.stringify(limited.orders).includes(bed));
  assert(!JSON.stringify(limited).includes('TEST hidden reason'));
  assert.deepEqual(db.read(admin),before);
});

function scopedSuites(t){
  const {db,staff,admin,send}=example(t);
  const suiteType=send({type:'room_type_save',names:{en:'TEST suite choices'},productId:'suite',gender:'any',maxGuests:4});
  const suites=[['TEST-KL-R1','TEST-KL-R2'],['TEST-KL-R3','TEST-KL-R4']].map((roomIds,i)=>{
    const {id}=send({type:'suite_save',roomTypeId:suiteType.id,roomIds,label:'TEST option '+i});
    return {id,roomIds};
  });
  // Scope the rooms of the planner's first candidate, regardless of generated UUIDs.
  const [first,alternate]=suites.sort((a,b)=>a.id.localeCompare(b.id));
  const visible=send({type:'room_type_save',names:{en:'TEST scoped rooms'},productId:'room',gender:'any',maxGuests:2});
  first.roomIds.forEach((resourceId,i)=>send({type:'resource_update',resourceId,roomTypeId:visible.id,label:'TEST scoped '+i}));
  const role=send({type:'role_save',name:'TEST scoped desk',actions:['create'],roomTypeIds:[visible.id]});
  send({type:'member_save',username:staff.username,propertyRoles:{[propertyId]:role.id}});
  const suite={type:'create',productId:'suite',roomTypeId:suiteType.id,gender:'any',start,end,nightly:25000};
  return {db,staff,admin,send,first,alternate,visible,suite};
}

test('a projected daily suite count cannot authorize a timed one-night stay or channel quote',t=>{
  const {db,staff,admin,send,first,visible,suite}=scopedSuites(t);
  send({...suite,guest:'TEST anonymous fixed',resourceId:first.id,start:'2027-03-04',end:start,departureTime:'18:00'});
  send({...suite,guest:'TEST anonymous pending',arrivalTime:'19:00'});
  const full=db.read(admin),limited=db.read(staff);
  assert.equal(limited.orders.length,0);
  assert(limited.sharedAvailability.some(r=>r.roomTypeId===visible.id&&r.start<=start&&start<r.end));
  for(const state of [full,limited]){
    assert.equal(createDailyAvailabilityReader(state,propertyId,start)(visible.id,start),2);
  }
  // A 15:00 arrival collides with the 18:00 departure, even if the pending
  // suite can move elsewhere. The anonymous daily count has no clock.
  const quote=state=>createChannelAvailabilityReader(state,propertyId,start,{17:visible.id})(visible.id,start);
  assert.equal(quote(full),0);
  assert.equal(rateAvailability(full,propertyId,visible.id,start,start,end),0);
  assert.throws(()=>quote(limited),/scope/);
  assert.throws(()=>rateAvailability(limited,propertyId,visible.id,start,start,end),/scope/);
  assert.deepEqual(db.read(admin),full);

  // Scoped staff can still ask the server about a specific room. The
  // timestamp check must run on full inventory, without revealing the suite.
  const attempt=arrivalTime=>db.command(staff,{key:randomUUID(),expectedRevision:full.revisions[propertyId],
    command:{propertyId,type:'create',start,end,arrivalTime,roomTypeId:visible.id,resourceId:first.roomIds[0],
      productId:'room',gender:'any',guest:'TEST desk booking',nightly:12550}});
  for(const time of ['15:00','17:59']){
    assert.throws(()=>attempt(time),/inventory_conflict/);
    assert.deepEqual(db.read(admin),full);
  }
  attempt('18:00');
  const after=db.read(staff);
  assert.equal(db.read(admin).orders.length,full.orders.length+1);
  assert.equal(after.orders.length,1);
  assert.equal(after.orders[0].arrivalTime,'18:00');
  assert.equal(after.orders[0].resourceId,first.roomIds[0]);
  assert(!JSON.stringify(after).includes('TEST anonymous'));
});

test('a hidden unassigned suite can move to a free alternate but must occupy scoped rooms when that alternate fills',t=>{
  const {db,staff,admin,send,alternate,visible,suite}=scopedSuites(t);
  const pending=send({...suite,guest:'TEST anonymous pending'});
  const counts=()=>{
    const full=db.read(admin),limited=db.read(staff);
    assert.equal(limited.orders.length,0);
    assert(!JSON.stringify(limited).includes('TEST anonymous'));
    assert(!JSON.stringify(limited).includes(pending.id));
    assert.equal(full.orders.find(o=>o.id===pending.id).resourceId,null);
    const rows=[full,limited].map(state=>parityReport(state,{kind:'dailyInventory',propertyId,roomTypeId:visible.id,from:start,to:start,businessDate:start}).rows[0]);
    assert.deepEqual(rows.map(r=>[r.sellable,r.linkedClosed]),[[2,0],[2,0]],'pending assignment affects availability, not confirmed linked closures');
    assert.equal(rateAvailability(limited,propertyId,visible.id,end,start),2);
    return rows.map(r=>r.available);
  };
  const free=counts();
  const fixed=send({...suite,guest:'TEST anonymous fixed',resourceId:alternate.id});
  const occupied=counts();
  send({type:'cancel',orderId:fixed.id,reason:'TEST release alternate',finalCharge:0});
  const reopened=counts();
  assert.deepEqual({free,occupied,reopened},{free:[2,2],occupied:[0,0],reopened:[2,2]});
  // An overdue check-out in the alternative changes the answer only once the
  // business day reaches the departure date, with no change to the stay dates.
  const previous='2027-03-04';
  const inHouse=send({...suite,guest:'TEST anonymous overdue',resourceId:alternate.id,start:previous,end:start});
  send({type:'checkin',orderId:inHouse.id,date:previous});
  for(const actor of [admin,staff]){
    const state=db.read(actor);
    assert.equal(rateAvailability(state,propertyId,visible.id,start,previous),2);
    assert.equal(rateAvailability(state,propertyId,visible.id,start,start),0);
  }
});

test('a hidden pending suite must consume the visible alternative tomorrow when its first choice is overdue',
  t=>checkPendingSuite(t,'single'));
test('a separate overfull room type must not hide the only feasible placement of a pending suite',
  t=>checkPendingSuite(t,'independent'));
test('two pending suites cannot expose a third suite as free when both preferred suites are overdue',
  t=>checkPendingSuite(t,'same-type'));

function checkPendingSuite(t,shortage){
  const {db,staff,admin,send}=example(t);
  const previous='2027-03-03',today='2027-03-04';
  const kind=send({type:'room_type_save',names:{en:'TEST private suites'},productId:'suite',gender:'any',maxGuests:4});
  const pairs=[['TEST-KL-R1','TEST-KL-R2'],['TEST-KL-R3','TEST-KL-R4']];
  if(shortage==='same-type')pairs.push(['TEST-KL-R5','TEST-KL-R6']);
  const suites=pairs.map((roomIds,i)=>{
    const {id}=send({type:'suite_save',roomTypeId:kind.id,roomIds,label:'TEST private suite '+i});
    return {id,roomIds};
  }).sort((a,b)=>a.id.localeCompare(b.id));
  // Only the rooms making up the last-choice suite are visible to this desk.
  const alternative=suites.pop(),[hidden,second]=suites;
  const visible=send({type:'room_type_save',names:{en:'TEST visible rooms'},productId:'room',gender:'any',maxGuests:2});
  alternative.roomIds.forEach((resourceId,i)=>send({type:'resource_update',resourceId,roomTypeId:visible.id,label:'TEST visible '+i}));
  const role=send({type:'role_save',name:'TEST visible desk',actions:['create'],roomTypeIds:[visible.id]});
  send({type:'member_save',username:staff.username,propertyRoles:{[propertyId]:role.id}});
  const suite={type:'create',productId:'suite',roomTypeId:kind.id,gender:'any',nightly:25000,date:previous};
  const pending=send({...suite,guest:'TEST private pending',start,end});
  const secrets=['TEST private',kind.id,alternative.id,...suites.flatMap(s=>[s.id,...s.roomIds])];
  let other,resourceId;
  if(shortage==='independent'){
    const type=send({type:'room_type_save',names:{en:'TEST private separate'},productId:'room',gender:'any',maxGuests:2});
    resourceId='TEST-KL-R5';
    send({type:'resource_update',resourceId,roomTypeId:type.id,label:'TEST private R5'});
    other={...suite,productId:'room',roomTypeId:type.id};
    secrets.push(type.id,resourceId);
  }else if(second){
    other=suite;
    resourceId=second.id;
  }
  const pendingIds=[pending.id];
  if(other)pendingIds.push(send({...other,guest:'TEST private other pending',start,end}).id);
  const late=send({...suite,guest:'TEST private overdue',resourceId:hidden.id,start:previous,end:today});
  send({type:'checkin',orderId:late.id,date:previous});
  secrets.push(...pendingIds,late.id);
  let otherLate;
  if(other){
    otherLate=send({...other,guest:'TEST private other overdue',resourceId,start:previous,end:today});
    send({type:'checkin',orderId:otherLate.id,date:previous});
    secrets.push(otherLate.id);
  }

  function check(expected,viewDate=today,limited=db.read(staff)){
    const full=db.read(admin);
    assert.equal(limited.orders.length,0);
    for(const value of secrets)assert(!JSON.stringify(limited).includes(value),'the scoped projection must remain anonymous');
    for(const id of pendingIds)assert.equal(full.orders.find(o=>o.id===id).resourceId,null);
    const channel=createChannelAvailabilityReader(full,propertyId,viewDate,{17:visible.id});
    assert.equal(channel(visible.id,start),expected);
    const counts=[full,limited].map(state=>{
      const calendar=calendarInventory(state,propertyId,start,end,viewDate);
      const rooms=state.resources.filter(r=>r.roomTypeId===visible.id);
      const free=rooms.filter(r=>!calendar.some(p=>p.start<=start&&p.end>start&&p.atoms.some(a=>r.atoms.includes(a))));
      const report=parityReport(state,{kind:'futureInventory',propertyId,roomTypeId:visible.id,from:start,to:start,businessDate:viewDate});
      const read=createDailyAvailabilityReader(state,propertyId,viewDate);
      assert.equal(read(visible.id,end),2,'the pending stay does not occupy its departure night');
      return [read(visible.id,start),report.rows[0].available,free.length];
    });
    assert.deepEqual(counts,[[expected,expected,expected],[expected,expected,expected]],'rate, report and calendar agree across scopes');
    assert.deepEqual(db.read(admin),full,'projection does not assign the pending stay or persist holds');
  }
  // Before the clock is configured, changing the desk date must change
  // the anonymous placement without requiring a new server snapshot.
  const snapshot=db.read(staff),before=structuredClone(snapshot);
  check(2,previous,snapshot);
  check(0,today,snapshot);
  check(2,previous,snapshot);
  const cards=dailyStayPage({state:snapshot,propertyId,date:start,roomState:'shared',lang:'en',escape:String});
  assert.equal((cards.match(/data-daily-unit=/g)||[]).length,2);
  for(const state of [snapshot,db.read(admin)]){
    const board=roomBoardReport({state,propertyId,from:start,to:end,roomTypeId:visible.id});
    assert.deepEqual(board.rows.map(r=>[r.date,r.occupancy,r.guest,r.orderId]),[
      [start,'shared','',''],[start,'shared','',''],[end,'vacant','',''],[end,'vacant','','']
    ],'room board hides pending guest data and respects the departure boundary');
  }
  const calendarFile=()=>occupancyIcal(snapshot,{propertyId,resourceId:alternative.roomIds[0],from:start,to:start});
  assert.throws(calendarFile,/ical_unresolved/,'a possible provisional placement cannot be exported as a vacant room');
  assert.deepEqual(snapshot,before);
  send({type:'business_date_init',date:today});
  check(0);
  function release(orderId){
    send({type:'payment',orderId,kind:'payment',method:'cash',amount:25000,date:today});
    send({type:'checkout',orderId,date:today});
  }
  if(otherLate){
    release(otherLate.id);
    check(0); // Still need the visible suite until the first overdue guest leaves.
  }
  release(late.id);
  check(2);
}
