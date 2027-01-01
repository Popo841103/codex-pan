import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { apply, seed, folio, preview, assignmentChoices } from '../src/demo-store.js';
import { Store } from '../server/store.js';

const propertyId='TEST-KL',r1='TEST-KL-R1',r2='TEST-KL-R2',r3='TEST-KL-R3';
const previous='2028-02-27',arrival='2028-02-28',move='2028-02-29',end='2028-03-01';
const send=(s,type,fields={})=>apply(s,{type,propertyId,id:randomUUID(),date:arrival,at:arrival+'T01:00:00Z',...fields});
const stay=(id,resourceId,start,until,more={})=>({id,guest:'Synthetic '+id,productId:'room',gender:'any',
  resourceId,start,end:until,nightly:10000,...more});
const book=(s,first=r1,second=r2,more={})=>{
  s=send(s,'create',stay('arrival',first,arrival,end,more));
  return send(s,'assign',{orderId:'arrival',resourceId:second,fromDate:move,reason:'Synthetic future room'});
};
const check=(s,date=arrival)=>send(s,'checkin',{orderId:'arrival',date});
const dirtyRule=s=>send(s,'display_preferences_save',{preferences:{frontDeskRules:{blockDirtyCheckin:true}}});
const occupied=(s,id,until=arrival,other={})=>{
  s=send(s,'create',stay('prior',id,previous,until,other));
  return send(s,'checkin',{orderId:'prior',date:previous});
};

test('night audit uses the occupied room on the actual arrival day without rewriting the next segment',()=>{
  const s=send(book(occupied(seed(),r2,move)),'business_date_init');
  const original=s.orders.find(o=>o.id==='arrival');
  const after=send(s,'night_audit_handle_all');
  const active=after.orders.find(o=>o.id==='arrival');
  assert.equal(active.status,'checked_in');
  assert.equal(active.resourceId,r2);
  assert.deepEqual(active.roomSegments,original.roomSegments);
  assert.deepEqual(folio(active),folio(original));
  assert.deepEqual(active.transactions,original.transactions);
  assert.deepEqual(preview(after,propertyId),preview(s,propertyId));
  assert.deepEqual(after.audit[0].handledAuditOrders,[{orderId:'arrival',before:'confirmed',after:'checked_in',resourceId:r1}]);
});

test('night audit uses the KL calendar day for the active segment while retaining the open business day',()=>{
  const s=send(book(seed()),'business_date_init');
  const before=send(s,'night_audit_handle_all',{at:arrival+'T15:59:59Z'});
  const after=send(s,'night_audit_handle_all',{at:arrival+'T16:00:00Z'});
  assert.equal(before.audit[0].handledAuditOrders[0].resourceId,r1);
  assert.equal(after.audit[0].handledAuditOrders[0].resourceId,r2);
  assert.equal(after.businessDate,arrival);
  const busy=send(book(occupied(seed(),r2,move)),'business_date_init');
  const skipped=send(busy,'night_audit_handle_all',{at:arrival+'T16:00:00Z'});
  assert.deepEqual(skipped.audit[0].handledAuditOrders,[{orderId:'arrival',skipped:'inventory'}]);
  assert.deepEqual(skipped.orders,busy.orders);
});

test('night audit cannot pick another property’s stay or dirty its room when local IDs repeat',()=>{
  const s=send(book(occupied(seed(),r1)),'business_date_init');
  const outside=s.resources.find(r=>r.propertyId==='TEST-PG'&&r.productId==='room');
  s.resources.unshift({...outside,id:r1});
  const foreign=s.orders.map(o=>({...o,propertyId:'TEST-PG',resourceId:r1,roomSegments:[]}));
  s.orders.unshift(...foreign);
  const after=send(s,'night_audit_handle_all');
  assert.deepEqual(after.orders.filter(o=>o.propertyId==='TEST-PG'),foreign);
  assert.deepEqual(after.resources.filter(r=>r.propertyId==='TEST-PG'),s.resources.filter(r=>r.propertyId==='TEST-PG'));
  assert.deepEqual(after.orders.filter(o=>o.propertyId===propertyId).map(o=>o.status),['checked_out','checked_in']);
  assert.equal(after.resources.find(r=>r.propertyId===propertyId&&r.id===r1).cleaning,'dirty');
});

test('overdue guest in the arrival room blocks check-in even after a future room was assigned',()=>{
  const s=book(occupied(seed(),r1)),before=structuredClone(s);
  assert.throws(()=>check(s),/occupied/);
  assert.deepEqual(s,before);
});

test('arrival and occupied resources stay scoped to the property even with reused IDs',()=>{
  const s=book(occupied(seed(),r1));
  const foreign=s.resources.find(r=>r.propertyId==='TEST-PG'&&r.productId==='room');
  s.resources.unshift({...foreign,id:r1});
  assert.throws(()=>check(s),/occupied/);
  const invalid=book(seed());
  invalid.orders[0].roomSegments[0].resourceId=foreign.id;
  assert.throws(()=>check(invalid),/scope/);
});

test('only today’s room is tested for dirty-room check-in, with the property rule respected',()=>{
  const dirty=id=>send(book(seed()),'bulk_clean',{resourceIds:[id],cleaning:'dirty'});
  const first=dirty(r1);
  assert.throws(()=>check(dirtyRule(first)),/dirty_room/);
  assert.equal(check(first).orders[0].status,'checked_in');
  const later=dirtyRule(dirty(r2));
  assert.equal(check(later).orders[0].status,'checked_in');
  assert.throws(()=>check(later,move),/dirty_room/);
});

test('bulk housekeeping follows the current occupied segment in any selection order',()=>{
  const s=check(book(seed())),before=structuredClone(s);
  const bulk=(date,resourceIds)=>send(s,'bulk_clean',{date,at:date+'T02:00:00Z',resourceIds,cleaning:'dirty'});
  for(const [date,current,vacated] of [[arrival,r1,r2],[move,r2,r1]]){
    assert.throws(()=>send(s,'clean',{date,resourceId:current}),/occupied/);
    for(const ids of [[current],[current,r3],[r3,current]]){
      assert.throws(()=>bulk(date,ids),/occupied/);
      assert.deepEqual(s,before);
    }
    const changed=bulk(date,[vacated,r3]);
    for(const id of [vacated,r3])assert.equal(changed.resources.find(r=>r.id===id).cleaning,'dirty');
    assert.deepEqual(changed.orders,before.orders);
  }
});
test('a future room in use today does not block arrival or change the booked segments or charges',()=>{
  const s=book(occupied(seed(),r2,move)),before=s.orders.find(o=>o.id==='arrival');
  const after=check(s),o=after.orders.find(o=>o.id==='arrival');
  assert.equal(o.status,'checked_in');
  assert.equal(after.audit[0].resourceId,r1);
  assert.equal(o.resourceId,r2);
  assert.deepEqual(o.roomSegments,before.roomSegments);
  assert.deepEqual(folio(o),folio(before));
  assert.deepEqual(preview(after,propertyId),preview(s,propertyId));
});

test('late check-in checks the middle segment, not the first or the last',()=>{
  let s=book(occupied(seed(),r2,move),r1,r2,{end:'2028-03-02'});
  s=send(s,'assign',{orderId:'arrival',resourceId:r3,fromDate:end,reason:'Third segment'});
  assert.throws(()=>check(s,move),/occupied/);
  assert.equal(check(s,end).audit[0].resourceId,r3);
});

test('a whole dorm still occupied by an overdue guest blocks the first bed, not another dorm',()=>{
  let s=send(seed(),'room_type_save',{id:'whole-type',productId:'suite',gender:'female',maxGuests:6,
    names:{zh:'测试',en:'Synthetic dorm',ms:'Ujian'}});
  s=send(s,'suite_save',{id:'whole',roomTypeId:'whole-type',label:'Synthetic D1',roomIds:['TEST-KL-D1']});
  const prior={productId:'suite',roomTypeId:'whole-type',gender:'female'};
  const before=s;
  s=occupied(before,'whole',arrival,prior);
  const bed={productId:'bed',gender:'female'},first='TEST-KL-B1',next='TEST-KL-B7';
  assert.throws(()=>check(book(s,first,next,bed)),/occupied/);
  // A later segment reserved before the missed checkout cannot block
  // check-in to a different dorm. A new move into the occupied dorm must fail.
  const arranged=occupied(book(before,next,first,bed),'whole',arrival,prior);
  assert.equal(check(arranged).audit[0].resourceId,next);
  assert.throws(()=>book(s,next,first,bed),/continuous allocation|occupied/);
});

// The operator can look at the original booking dates while a different
// guest has since moved to R1 and failed to check out. Both guests would
// otherwise be checked in to R1 on the stored inventory day.
function movedSinceViewed(earlierRoom){
  let s=send(seed(),'create',stay('prior',earlierRoom,previous,arrival));
  s=send(s,'create',stay('moved',r2,arrival,end));
  s=send(s,'assign',{orderId:'moved',resourceId:r1,fromDate:move,reason:'TEST moved'});
  s=send(s,'checkin',{orderId:'moved'});
  return send(s,'business_date_init',{date:end});
}

test('checking in from an earlier date still checks the room now occupied by another guest',()=>{
  const s=movedSinceViewed(r1),before=structuredClone(s);
  assert.throws(()=>send(s,'checkin',{date:previous,orderId:'prior'}),/occupied/);
  assert.deepEqual(s,before);
  const free=movedSinceViewed(r3);
  assert.equal(send(free,'checkin',{date:previous,orderId:'prior'}).orders[0].status,'checked_in');
});

test('an in-house move from an earlier view cannot displace another current occupant',()=>{
  const s=send(movedSinceViewed(r3),'checkin',{date:previous,orderId:'prior'});
  const before=structuredClone(s);
  const choices=assignmentChoices(s,propertyId,'prior',previous,previous).choices;
  assert.equal(choices.find(r=>r.id===r1).reason,'occupied');
  assert.throws(()=>send(s,'assign',{date:previous,orderId:'prior',resourceId:r1}),/occupied/);
  assert.deepEqual(s,before);
});

test('maintenance and cleaning from an earlier view cannot mark a currently occupied room',()=>{
  const s=movedSinceViewed(r3),before=structuredClone(s);
  for(const type of ['clean','bulk_clean','block','bulk_block']){
    const args={date:previous,resourceId:r1,resourceIds:[r1],start:end,end:'2028-03-02',cleaning:'dirty',reason:'TEST'};
    assert.throws(()=>send(s,type,args),/occupied/,type);
    assert.deepEqual(s,before);
  }
});

test('SQLite check-in conflict preserves the prior revision, room allocations and audit',t=>{
  const store=new Store(':memory:');
  t.after(()=>store.close());
  store.seedTestProperties();
  const admin=store.createUser({username:'synthetic-desk',password:'x'.repeat(14),role:'admin',propertyIds:[propertyId]});
  const run=(type,fields)=>store.command(admin,{key:randomUUID(),expectedRevision:store.read(admin).revisions[propertyId],
    command:{type,propertyId,date:arrival,...fields}});
  const prior=run('create',stay('prior',r1,previous,arrival));
  // The second arrival was reserved while the outgoing stay was on time.
  // Once overdue, new sales fail early but this existing booking must still
  // reach the independent check-in guard below.
  const next=run('create',stay('arrival',r1,arrival,end));
  run('checkin',{orderId:prior.id,date:previous});
  const snapshot=store.read(admin);
  assert.throws(()=>run('create',stay('later',r1,end,'2028-03-02')),e=>e.status===409&&e.message==='inventory_conflict');
  assert.deepEqual(store.read(admin),snapshot);
  run('assign',{orderId:next.id,resourceId:r2,fromDate:move,reason:'Synthetic future room'});
  const before=store.read(admin);
  assert.throws(()=>run('checkin',{orderId:next.id}),e=>e.message==='occupied'&&e.status===400);
  const after=store.read(admin);
  for(const key of ['orders','resources','revisions','audit'])assert.deepEqual(after[key],before[key]);
});
