import test from 'node:test';
import assert from 'node:assert/strict';
import {apply,seed} from '../src/demo-store.js';
import {bulkTypePreview,createStayDraft} from '../web/reservation-ui.js';

const kl='TEST-KL',pg='TEST-PG';
const room=kl+'-legacy-room-any',pgRoom=pg+'-legacy-room-any';
const female=kl+'-legacy-bed-female',male=kl+'-legacy-bed-male',suite='TEST-F-SUITE';
const start='2028-02-28',middle='2028-02-29',end='2028-03-01',after='2028-03-02';

function fixture(){
  let state=seed(),sequence=0;
  const send=(type,fields)=>{state=apply(state,{id:'TEST-event-'+(++sequence),propertyId:kl,type,date:start,at:start+'T03:00:00Z',...fields});};
  function row(typeId,resourceId,day=start,until=end){
    const type=state.roomTypes.find(t=>t.id===typeId);
    const resource=state.resources.find(r=>r.id===resourceId);
    if(resourceId)assert.ok(resource);
    return createStayDraft({day,end:until,type,resource});
  }
  function book(id,unit,from=start,to=end,propertyId=kl){
    send('create',{id,propertyId,guest:'TEST '+id,productId:'room',roomTypeId:propertyId+'-legacy-room-any',
      gender:'any',resourceId:unit,start:from,end:to,nightly:9500});
  }
  function addSuite(){
    send('room_type_save',{id:suite,names:{en:'TEST female dorm'},productId:'suite',gender:'female',maxGuests:6});
    send('suite_save',{id:'TEST-D1',roomTypeId:suite,roomIds:[kl+'-D1'],label:'TEST D1'});
  }
  return {get state(){return state;},send,book,row,addSuite};
}

test('bulk preview needs one continuous unit across all nights, with half-open checkout boundaries',()=>{
  const f=fixture();
  f.book('first',pg+'-R1',start,middle,pg);
  f.book('second',pg+'-R2',middle,end,pg);
  const preview=(from,to)=>bulkTypePreview(f.state,pg,[],from,to).get(pgRoom);
  assert.equal(preview(start,middle),1);
  assert.equal(preview(middle,end),1);
  assert.equal(preview(start,end),0);
  assert.equal(preview(end,after),2);
  assert.throws(()=>bulkTypePreview(f.state,pg,[f.row(pgRoom)],start,end));
  assert.equal(bulkTypePreview(f.state,pg,[f.row(pgRoom,pg+'-R1',middle,end)],start,end).get(pgRoom),0);
});

test('bulk preview jointly fits the original unassigned draft and a later fixed selection without assigning or mutating them',()=>{
  const f=fixture();
  const original=f.row(pgRoom),fixed=f.row(pgRoom,pg+'-R1');
  const rows=[original,fixed],before=structuredClone([f.state,rows]);
  assert.equal(bulkTypePreview(f.state,pg,[original],start,end).get(pgRoom),1);
  assert.equal(bulkTypePreview(f.state,pg,rows,start,end).get(pgRoom),0);
  assert.throws(()=>bulkTypePreview(f.state,pg,[...rows,f.row(pgRoom)],start,end));
  assert.throws(()=>bulkTypePreview(f.state,pg,[fixed,{...fixed}],start,end));
  assert.deepEqual([f.state,rows],before);
});

test('an existing unassigned stay can be replanned alongside a fixed draft, but still consumes stock',()=>{
  const f=fixture();
  f.book('unassigned',null,start,end,pg);
  const fixed=f.row(pgRoom,pg+'-R1');
  assert.equal(bulkTypePreview(f.state,pg,[],start,end).get(pgRoom),1);
  assert.equal(bulkTypePreview(f.state,pg,[fixed],start,end).get(pgRoom),0);
  assert.throws(()=>bulkTypePreview(f.state,pg,[fixed,f.row(pgRoom)],start,end));
  assert.equal(f.state.orders[0].resourceId,null);
});

test('bulk preview deducts all draft types, physical blocks and anonymous occupancy, ignoring released stays and other properties',()=>{
  const f=fixture();
  f.book('taken',kl+'-R1');
  f.book('cancelled',kl+'-R9');
  f.send('cancel',{orderId:'cancelled',finalCharge:0,reason:'TEST cancellation'});
  f.book('boxed',kl+'-R10');
  f.send('box_stays',{orderIds:['boxed'],reason:'TEST release'});
  f.book('other',pg+'-R1',start,end,pg);
  f.send('block',{resourceId:kl+'-R2',start,end:middle,blockType:'maintenance',reason:'TEST maintenance'});
  f.state.sharedOccupancy=[
    {propertyId:kl,start:middle,end,atoms:[kl+'-R3',kl+'-B1']},
    {propertyId:pg,start,end,atoms:[pg+'-R2']}
  ];
  const rows=[f.row(room,kl+'-R4'),f.row(room),f.row(room),f.row(male)];
  const before=structuredClone([f.state,rows]);
  const left=bulkTypePreview(f.state,kl,rows,start,end);
  assert.ok(left instanceof Map);
  assert.equal(left.get(room),4);
  assert.equal(left.get(female),11);
  assert.equal(left.get(male),11);
  assert.ok(!left.has(pgRoom));
  assert.throws(()=>bulkTypePreview(f.state,kl,[f.row(female,kl+'-B1')],start,end));
  assert.deepEqual([f.state,rows],before);
});

test('a whole dorm and its beds are alternatives, and an unassigned bed can move to another dorm in the same trial',()=>{
  const f=fixture();
  f.addSuite();
  const dorm=f.row(suite,'TEST-D1'),bed=f.row(female,kl+'-B1');
  const free=bulkTypePreview(f.state,kl,[],start,end);
  assert.equal(free.get(suite),1);assert.equal(free.get(female),12);
  const byBed=bulkTypePreview(f.state,kl,[bed],start,end);
  assert.equal(byBed.get(suite),0);assert.equal(byBed.get(female),11);
  const combined=bulkTypePreview(f.state,kl,[f.row(female),dorm],start,end);
  assert.equal(combined.get(suite),0);assert.equal(combined.get(female),5);assert.equal(combined.get(male),12);
  assert.throws(()=>bulkTypePreview(f.state,kl,[dorm,bed],start,end));
  f.state.resources.find(r=>r.id===kl+'-B1').archived=true;
  const retired=bulkTypePreview(f.state,kl,[],start,end);
  assert.equal(retired.get(female),11);
  assert.equal(retired.get(suite)??0,0);
});

test('bulk preview honors dated moves, guest group constraints and scoped anonymous room-type holds',()=>{
  const f=fixture();
  f.book('moving',kl+'-R1');
  f.send('assign',{orderId:'moving',resourceId:kl+'-R2',fromDate:middle,reason:'TEST move'});
  assert.equal(bulkTypePreview(f.state,kl,[],start,end).get(room),8);
  const backfill=[f.row(room,kl+'-R2',start,middle),f.row(room,kl+'-R1',middle,end)];
  assert.equal(bulkTypePreview(f.state,kl,backfill,start,end).get(room),8);
  const split=[1,7].map(n=>({...f.row(female,kl+'-B'+n),group:'TEST together'}));
  assert.throws(()=>bulkTypePreview(f.state,kl,split,start,end));
  const scoped={...f.state,resources:f.state.resources.filter(r=>r.roomTypeId===room),
    roomTypes:f.state.roomTypes.filter(t=>t.id===room),sharedOccupancy:[{propertyId:kl,start,end,atoms:[kl+'-R3']}]};
  assert.deepEqual([...bulkTypePreview(scoped,kl,[],start,end)],[[room,7]]);
  assert.throws(()=>bulkTypePreview(scoped,kl,[f.row(female)],start,end));
});

test('bulk availability and the proposed allocation both honor exact same-day turnover minutes',()=>{
  const f=fixture();
  f.book('leaving',pg+'-R1',start,middle,pg);
  f.book('arriving',pg+'-R2',end,after,pg);
  f.state.orders.find(o=>o.id==='leaving').departureTime='12:01';
  f.state.orders.find(o=>o.id==='arriving').arrivalTime='11:59';
  const query=(arrivalTime,departureTime,rows=[])=>bulkTypePreview(f.state,pg,rows,middle,end,{arrivalTime,departureTime}).get(pgRoom);
  assert.equal(query('12:00','12:00'),0);
  assert.equal(query('12:01','12:00'),1);
  assert.equal(query('12:00','11:59'),1);
  assert.equal(query('12:01','11:59'),2);
  const r={...f.row(pgRoom,undefined,middle,end),arrivalTime:'12:00',departureTime:'12:00'};
  const before=structuredClone(f.state);
  assert.throws(()=>query('12:01','11:59',[r]),/continuous allocation/);
  assert.equal(query('12:01','11:59',[{...r,arrivalTime:'12:01'}]),1);
  assert.deepEqual(f.state,before);
});

test('bulk counts use the outer clocks of a moved stay, anonymous holds, and actual hourly arrivals only',()=>{
  const f=fixture();
  f.book('moving',kl+'-R1');
  f.send('assign',{orderId:'moving',resourceId:kl+'-R2',fromDate:middle,reason:'TEST'});
  f.state.orders[0].departureTime='16:01';
  f.state.sharedOccupancy=[{propertyId:kl,start:middle,end,atoms:[kl+'-R3'],departureTime:'15:01'}];
  const left=(from,to,arrivalTime)=>bulkTypePreview(f.state,kl,[],from,to,{arrivalTime}).get(room);
  assert.equal(left(middle,end,'15:00'),8,'former room is free at the segment boundary');
  assert.equal(left(end,after,'15:00'),8);
  assert.equal(left(end,after,'15:01'),9);
  assert.equal(left(end,after,'16:01'),10);
  const h=fixture();
  h.book('hourly',pg+'-R1',middle,end,pg);
  h.state.orders[0].hourly={inventoryPolicy:'hour_slots',usageDate:middle,startTime:'10:00',endTime:'11:00'};
  const available=departureTime=>bulkTypePreview(h.state,pg,[],start,middle,{departureTime}).get(pgRoom);
  assert.equal(available('10:00'),2);
  assert.equal(available('10:01'),1);
  const early={...h.row(pgRoom,pg+'-R1',start,middle),departureTime:'10:01'};
  assert.throws(()=>bulkTypePreview(h.state,pg,[early],start,middle),/continuous allocation/);
  assert.equal(bulkTypePreview(h.state,pg,[],end,after,{arrivalTime:'00:00'}).get(pgRoom),2);
});

test('multiple batches of the same draft retain their own arrival and departure clocks',()=>{
  const f=fixture();
  const first={...f.row(pgRoom,pg+'-R1',start,middle),departureTime:'16:01'};
  const second={...f.row(pgRoom,pg+'-R1',middle,end),arrivalTime:'16:00'};
  assert.equal(bulkTypePreview(f.state,pg,[first],middle,end,second).get(pgRoom),1);
  assert.throws(()=>bulkTypePreview(f.state,pg,[first,second],middle,end),/continuous allocation/);
  const exact={...second,arrivalTime:'16:01'};
  assert.equal(bulkTypePreview(f.state,pg,[first,exact],middle,end).get(pgRoom),1);
});

test('bulk preview propagates the planner search limit instead of returning a false zero',()=>{
  const f=fixture();
  f.state.resources=f.state.resources.filter(r=>r.roomTypeId===room).slice(0,8);
  const candidates=Array.from({length:9},()=>f.row(room));
  assert.throws(()=>bulkTypePreview(f.state,kl,candidates,start,end));
});
