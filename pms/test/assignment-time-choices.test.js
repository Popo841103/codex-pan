import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {apply, assignmentChoices, directoryEntries, inHouseConflicts, preview, seed} from '../src/demo-store.js';
import {InventoryConflict} from '../src/inventory.js';
import {Store} from '../server/store.js';

const propertyId='TEST-KL', other='TEST-PG', first='2028-03-01', mid='2028-03-02', last='2028-03-03', edge='2028-03-04', after='2028-03-05';
const room=n=>propertyId+'-R'+n;
const send=(s,type,fields={})=>apply(s,{propertyId,id:randomUUID(),date:first,at:first+'T00:00:00Z',actor:'TEST',type,...fields});
const fixture=()=>send(seed(),'business_date_init');
function reserve(s,n,start,end,options={}){
  const r=s.resources.find(r=>r.id===room(n));
  return send(s,'create_reservation',{guest:'TEST',mode:'reserve',bookingKind:'individual',autoAssign:false,
    stays:[{productId:'room',roomTypeId:r.roomTypeId,resourceId:r.id,start,end,gender:'any',adults:1,
      occupants:[{name:'TEST',gender:'any'}],arrivalTime:'12:00',departureTime:'12:00',...options}]});
}
function check(s,id,n,reason,from){
  const before=structuredClone(s),o=s.orders.find(x=>x.id===id);
  const result=assignmentChoices(s,propertyId,id,from||o.start,first);
  assert.deepEqual(s,before);
  assert.equal(result.issue,'');
  assert.equal(result.choices.some(x=>x.id.startsWith(other)),false);
  const resourceId=typeof n==='number'?room(n):n;
  assert.equal(result.choices.find(x=>x.id===resourceId)?.reason,reason);
  const submit=()=>send(s,'assign',{orderId:id,resourceId,...(from?{fromDate:from,reason:'TEST'}:{})});
  if(reason==='occupied')assert.throws(submit,InventoryConflict);
  else assert.equal(submit().orders.find(x=>x.id===id).resourceId,resourceId);
}

test('picker checks the previous departure minute before placing an unassigned arrival',()=>{
  let s=reserve(fixture(),1,first,edge,{departureTime:'12:01'});
  s=reserve(s,2,first,edge);
  s=reserve(s,3,edge,after,{resourceId:null});
  check(s,s.orders.at(-1).id,1,'occupied');
  check(s,s.orders.at(-1).id,2,'');
});

test('picker checks a later arrival before moving the tail and allows provisional arrivals to move aside',()=>{
  let s=reserve(fixture(),1,edge,after,{arrivalTime:'11:59'});
  s=reserve(s,2,edge,after);
  s=reserve(s,3,first,edge);
  const id=s.orders.at(-1).id;
  check(s,id,1,'occupied',mid);
  check(s,id,2,'',mid);
  s=reserve(s,4,edge,after,{arrivalTime:'11:59',resourceId:null});
  const floating=preview(s,propertyId).find(x=>x.demandId===s.orders.at(-1).id);
  check(s,id,floating.resourceId,'',mid);
});

test('consecutive moves keep real arrival and departure checks only at the outer edges',()=>{
  let s=reserve(fixture(),1,first,edge,{departureTime:'12:01'});
  const id=s.orders[0].id;
  s=send(s,'assign',{orderId:id,resourceId:room(2),fromDate:mid,reason:'TEST'});
  s=send(s,'assign',{orderId:id,resourceId:room(3),fromDate:last,reason:'TEST'});
  s=reserve(s,4,edge,after);
  check(s,s.orders.at(-1).id,3,'occupied');
  check(s,s.orders.at(-1).id,2,'');
  s=reserve(s,5,mid,last,{arrivalTime:'08:00',departureTime:'19:00'});
  check(s,s.orders.at(-1).id,1,'');
  check(s,s.orders.at(-1).id,3,'');
  check(s,id,5,'',last);
});

test('hourly picker checks the previous overnight departure and keeps exact slot boundaries free',()=>{
  let s=reserve(fixture(),1,first,edge);
  const roomTypeId=s.resources.find(r=>r.id===room(1)).roomTypeId;
  s=send(s,'directory_entry_save',{kind:'hourly',name:'TEST',roomTypeId,
    minHours:1,maxHours:4,unitHours:1,baseAmount:1000,unitAmount:500});
  const hourlyId=directoryEntries(s,propertyId,'hourly')[0].entryId;
  const timed=(state,n,startTime)=>send(state,'create_hourly',{guest:'TEST',resourceId:room(n),hourlyId,usageDate:edge,startTime,hours:2});
  const early=timed(s,2,'11:00');
  check(early,early.orders.at(-1).id,1,'occupied');
  const exact=timed(timed(timed(s,3,'10:00'),4,'11:00'),2,'12:00');
  check(exact,exact.orders.at(-1).id,1,'');
  check(exact,exact.orders.at(-1).id,3,'');
  check(exact,exact.orders.at(-1).id,4,'occupied');
});

test('adjacent timed shared occupancy stays property-scoped and legacy day boundaries are preserved',()=>{
  let s=send(fixture(),'create',{guest:'TEST',productId:'room',gender:'any',resourceId:room(3),start:first,end:edge});
  s=reserve(s,4,edge,after);
  const slot={start:first,end:edge,departureTime:'12:01'};
  s.sharedOccupancy=[{...slot,propertyId,atoms:[room(1)]},{...slot,propertyId:other,atoms:[room(2)]}];
  const id=s.orders.at(-1).id;
  check(s,id,1,'occupied');
  check(s,id,2,'');
  check(s,id,3,'');
});

test('restricted SQLite view includes only real handoff clocks, no hidden suite or other-property booking data',t=>{
  const db=new Store(':memory:');
  t.after(()=>db.close());
  db.seedTestProperties();
  const admin=db.createUser({username:'TEST-admin',password:randomUUID(),role:'admin',propertyIds:[propertyId,other]});
  const staff=db.createUser({username:'TEST-desk',password:randomUUID(),role:'viewer',propertyIds:[propertyId]});
  const execute=(type,data={},actor=admin)=>{
    const site=data.propertyId||propertyId;
    return db.command(actor,{key:randomUUID(),expectedRevision:db.read(actor).revisions[site],command:{type,propertyId:site,date:first,...data}});
  };
  const roomTypeId=propertyId+'-legacy-room-any';
  const role=execute('role_save',{name:'TEST rooms',actions:['assign','create','edit'],roomTypeIds:[roomTypeId]});
  execute('member_save',{username:staff.username,propertyRoles:{[propertyId]:role.id}});
  const foreign=execute('create',{propertyId:other,resourceId:other+'-R1',guest:'TEST-foreign',phone:'601111110099',
    productId:'room',gender:'any',start:first,end:after,nightly:10000});
  const suite=execute('room_type_save',{names:{en:'TEST-hidden-suite'},productId:'suite',gender:'any',maxGuests:4});
  const units=[[1,2],[3,4]].map((numbers,i)=>execute('suite_save',{roomTypeId:suite.id,
    label:'TEST-hidden-unit-'+i,roomIds:numbers.map(room)}).id);
  function book(resourceId,start,end,hidden=false){
    const occupant=hidden?'TEST-hidden-occupant':'TEST';
    const parent=execute('create_reservation',{bookingKind:'individual',mode:'reserve',autoAssign:false,
      guest:hidden?'TEST-hidden-guest':'TEST',...(hidden?{phone:'601111110088',email:'private@example.test',
        notes:'TEST-private-note',channelOrderId:'TEST-hidden-reference'}:{}),
      stays:[{resourceId,productId:hidden?'suite':'room',roomTypeId:hidden?suite.id:roomTypeId,
        gender:'any',occupants:[{name:occupant,gender:'any'}],adults:1,start,end,nightly:10000,
        arrivalTime:hidden?'11:59':'12:00',departureTime:hidden?'12:01':'12:00'}]});
    return db.read(admin).reservations.find(r=>r.id===parent.id).stayIds[0];
  }
  const hidden=book(units[0],mid,edge,true);
  execute('assign',{orderId:hidden,resourceId:units[1],fromDate:last,reason:'TEST-hidden-move'});
  const prior=book(room(5),first,mid),next=book(room(6),edge,after),between=book(room(7),mid,last);
  const before=db.read(admin),restricted=db.read(staff);
  const original=before.orders.find(o=>o.id===hidden);
  assert.equal(original.phone,'601111110088');
  assert.equal(original.occupants[0].name,'TEST-hidden-occupant');
  assert.deepEqual(restricted.orders.map(o=>o.id).sort(),[prior,next,between].sort());
  const visible=JSON.stringify(restricted);
  for(const privateValue of [other,foreign.id,'TEST-foreign','601111110099',hidden,original.reservationId,
    ...units,suite.id,'TEST-hidden','601111110088','private@example.test','TEST-private-note']){
    assert.equal(visible.includes(privateValue),false,'scoped response disclosed data outside room or property scope');
  }
  assert.deepEqual(restricted.sharedOccupancy.sort((a,b)=>a.start.localeCompare(b.start)),[
    {propertyId,start:mid,end:last,atoms:[room(1),room(2)],arrivalTime:'11:59'},
    {propertyId,start:last,end:edge,atoms:[room(3),room(4)],departureTime:'12:01'}
  ]);
  for(const [id,target] of [[prior,1],[next,3]]){
    check(restricted,id,target,'occupied');
    assert.throws(()=>execute('assign',{orderId:id,resourceId:room(target)},staff),
      e=>e.status===409&&e.message==='inventory_conflict');
  }
  check(restricted,between,3,'');
  assert.deepEqual(db.read(admin),before);
  execute('assign',{orderId:between,resourceId:room(3)},staff);
  assert.equal(db.read(staff).orders.find(o=>o.id===between).resourceId,room(3));
  assert.deepEqual(db.read(admin).orders.find(o=>o.id===hidden),original);
});

// Arrange the next arrival before the older guest fails to check out. The
// older guest moved from R4 to R1, so only the last room remains occupied.
function overdueAtDesk(s){
  const arrival='2028-02-28',move='2028-02-29',orderId=randomUUID();
  const time={date:arrival,at:arrival+'T06:00:00Z'};
  s=send(s,'create',{...time,id:orderId,guest:'TEST late',productId:'room',gender:'any',
    resourceId:room(4),start:arrival,end:first,nightly:8000});
  s=send(s,'assign',{...time,orderId,resourceId:room(1),fromDate:move,reason:'TEST move'});
  s=send(s,'checkin',{...time,orderId});
  return send(s,'business_date_init');
}
const lateConflict=error=>error instanceof InventoryConflict||error.message==='occupied';

test('assignment picker excludes the overdue final room and releases the earlier segment',()=>{
  const s=overdueAtDesk(reserve(seed(),3,first,edge,{resourceId:null}));
  const id=s.orders[0].id,before=structuredClone(s);
  check(s,id,2,'');
  check(s,id,4,'');
  const result=assignmentChoices(s,propertyId,id,first,first);
  assert.equal(result.issue,'');
  assert.equal(result.choices.find(r=>r.id===room(1)).reason,'occupied');
  assert.deepEqual(s,before);
});

test('manual assignment cannot place an unassigned future arrival in the overdue room',()=>{
  const s=overdueAtDesk(reserve(seed(),3,mid,edge,{resourceId:null}));
  const orderId=s.orders[0].id,before=structuredClone(s);
  assert.throws(()=>send(s,'assign',{orderId,resourceId:room(1)}),lateConflict);
  assert.deepEqual(s,before);
});

test('same-arrival-date drag accepts a vacant room but not the overdue room',()=>{
  const s=overdueAtDesk(reserve(seed(),3,first,edge)),before=structuredClone(s);
  const drag=n=>send(s,'assign',{orderId:s.orders[0].id,resourceId:room(n),dragDate:first});
  const moved=drag(2);
  assert.equal(moved.orders[0].resourceId,room(2));
  assert.deepEqual(moved.orders[1],before.orders[1]);
  assert.deepEqual(moved.blocks,before.blocks);
  assert.throws(()=>drag(1),lateConflict);
  assert.deepEqual(s,before);
});

test('a scoped picker and command respect an anonymous late guest only in this property',()=>{
  const s=reserve(fixture(),3,first,edge),orderId=s.orders[0].id;
  s.sharedOccupancy=[{propertyId,start:'2028-02-29',end:first,inHouse:true,atoms:[room(1)]},
    {propertyId:other,start:'2028-02-29',end:first,inHouse:true,atoms:[room(2)]}];
  check(s,orderId,2,'');
  const result=assignmentChoices(s,propertyId,orderId,first,first);
  assert.equal(result.choices.find(r=>r.id===room(1)).reason,'occupied');
  assert.throws(()=>send(s,'assign',{orderId,resourceId:room(1)}),lateConflict);
});

test('changing the tail of a preassigned stay preserves its old R1 segment but cannot extend occupation into R1',()=>{
  let s=reserve(seed(),1,first,edge);
  const orderId=s.orders[0].id;
  s=send(s,'assign',{orderId,resourceId:room(2),fromDate:mid,reason:'TEST existing plan'});
  s=overdueAtDesk(s);
  const before=structuredClone(s);
  const move=n=>send(s,'assign',{orderId,resourceId:room(n),fromDate:last,reason:'TEST new tail'});
  const result=assignmentChoices(s,propertyId,orderId,last,first);
  assert.equal(result.issue,'');
  assert.equal(result.choices.find(r=>r.id===room(3)).reason,'');
  const moved=move(3);
  assert.deepEqual(moved.orders[0].roomSegments,[
    {start:first,end:mid,resourceId:room(1)},
    {start:mid,end:last,resourceId:room(2)},
    {start:last,end:edge,resourceId:room(3)}
  ]);
  assert.deepEqual(moved.orders[1],before.orders[1]);
  assert.deepEqual(moved.blocks,before.blocks);
  assert.equal(result.choices.find(r=>r.id===room(1)).reason,'occupied');
  assert.throws(()=>move(1),lateConflict);
  assert.deepEqual(s,before);
});

test('a departure still in the future permits a later arrival at the exact handoff',()=>{
  let s=reserve(fixture(),1,first,mid);
  s=send(s,'checkin',{orderId:s.orders[0].id});
  s=reserve(s,3,mid,edge);
  const orderId=s.orders[1].id;
  check(s,orderId,1,'');
  const moved=send(s,'assign',{orderId,resourceId:room(1),dragDate:mid});
  assert.equal(moved.orders[1].resourceId,room(1));
  assert.deepEqual(moved.orders[0],s.orders[0]);
});

// Checkout records the exit room (R2). Reopening on the earlier segment
// must also respect R1, even if the selected work date has since changed.
function departedWithLateGuest(n,clock){
  const prior='2028-02-29';
  let s=reserve(seed(),1,first,last);
  const orderId=s.orders[0].id;
  s=send(s,'assign',{orderId,resourceId:room(2),fromDate:mid,reason:'TEST split'});
  s=reserve(s,n,prior,first);
  s=send(s,'business_date_init',{date:clock});
  s=send(s,'checkin',{orderId});
  s=send(s,'checkout',{orderId,date:last,at:last+'T04:00:00Z'});
  s=send(s,'checkin',{orderId:s.orders[1].id,date:prior,at:prior+'T06:00:00Z'});
  assert.equal(s.orders[0].resourceId,room(2));
  assert.equal(s.orders[0].status,'checked_out');
  assert.equal(s.orders[1].status,'checked_in');
  return s;
}

for(const [name,n,clock,date] of [
  ['operation-day room',1,last,first],
  ['inventory-day room',1,first,last],
  ['exit room even while both clocks are on the first segment',2,first,first]
])test('undo checkout checks the '+name+' on a prearranged move',()=>{
  const s=departedWithLateGuest(n,clock),before=structuredClone(s);
  assert.throws(()=>send(s,'undo_checkout',{orderId:s.orders[0].id,date}),/occupied/);
  assert.deepEqual(s,before);
});

test('undo checkout keeps both room segments when the late guest is in a different room',()=>{
  const s=departedWithLateGuest(3,first),before=structuredClone(s);
  const next=send(s,'undo_checkout',{orderId:s.orders[0].id,date:last});
  assert.equal(next.orders[0].status,'checked_in');
  assert.deepEqual(next.orders[0].roomSegments,before.orders[0].roomSegments);
  assert.deepEqual(next.orders[1],before.orders[1]);
  assert.deepEqual(s,before);
});

// At 00:15 KL the work date and the open business day are still March 1.
// R2 is the first segment, R3 the exit room, and R1 the actual March 2 room.
function afterLocalMidnight(guestRoom,action){
  const prior='2028-02-29';
  let s=reserve(seed(),guestRoom,prior,first);
  s=reserve(s,2,first,edge);
  const [older,arrival]=s.orders,orderId=arrival.id;
  s=send(s,'assign',{orderId,resourceId:room(1),fromDate:mid,reason:'TEST middle'});
  s=send(s,'assign',{orderId,resourceId:room(3),fromDate:last,reason:'TEST exit'});
  s=send(s,'checkin',{orderId:older.id,date:prior,at:prior+'T06:00:00Z'});
  s=send(s,'business_date_init');
  if(action==='undo_checkout'){
    s=send(s,'checkin',{orderId});
    s=send(s,'checkout',{orderId,date:edge,at:first+'T15:00:00Z'});
  }
  assert.equal(s.businessDate,first);
  assert.equal(inHouseConflicts(s,propertyId,mid).size,0);
  return {s,open:()=>send(s,action,{orderId,date:first,at:first+'T16:15:00Z'})};
}

for(const action of ['checkin','undo_checkout']){
  test(action+' cannot put two guests in the same KL night segment while the work date lags',()=>{
    const {s,open}=afterLocalMidnight(1,action),before=structuredClone(s);
    assert.throws(open,/occupied/);
    assert.deepEqual(s,before);
  });
}

test('a different occupied room permits arrival and reopening after KL midnight',()=>{
  for(const action of ['checkin','undo_checkout']){
    const {s,open}=afterLocalMidnight(4,action),next=open();
    assert.deepEqual(next.orders.map(o=>o.status),['checked_in','checked_in']);
    assert.equal(inHouseConflicts(next,propertyId,mid).size,0);
    assert.equal(next.businessDate,first);
    assert.deepEqual(next.orders[1].roomSegments,s.orders[1].roomSegments);
  }
});
