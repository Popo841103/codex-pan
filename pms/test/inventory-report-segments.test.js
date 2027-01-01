import test from 'node:test';
import assert from 'node:assert/strict';
import {apply,preview,seed} from '../src/demo-store.js';
import {dashboard} from '../src/dashboard.js';
import {createDailyAvailabilityReader} from '../src/rate-availability.js';
import {nightInventory,parityReport,parityCsv,occupancyIcal,previewIcal} from '../src/financial-reports.js';

const propertyId='TEST-KL',first='2028-02-27',second='2028-02-28',third='2028-02-29',end='2028-03-01';
const room=propertyId+'-legacy-room-any',female=propertyId+'-legacy-bed-female',any=propertyId+'-legacy-bed-any';
const unit=n=>propertyId+'-R'+n,bed=n=>propertyId+'-B'+n;
function fixture(){
  let state=seed(),id=0;
  function send(type,fields={}){
    state=apply(state,{type,id:'fixture-'+(++id),propertyId,date:first,at:first+'T03:00:00Z',actor:'TEST',...fields});
  }
  function book(id,resourceId,extra={}){
    send('create',{id,resourceId,roomTypeId:room,productId:'room',gender:'any',guest:'TEST '+id,
      start:first,end,nightly:10000,source:'direct',...extra});
  }
  function move(orderId,resourceId,fromDate){
    send('assign',{orderId,resourceId,fromDate,reason:'TEST segment'});
  }
  return {send,book,move,get state(){return state;}};
}
function report(state,kind,roomTypeId,from,to,extra={}){
  return parityReport(state,{kind,propertyId,roomTypeId,from,to,businessDate:first,...extra});
}
function daily(state,date,roomTypeId=room,extra={}){
  const row=report(state,'dailyInventory',roomTypeId,date,date,extra).rows[0];
  assert.deepEqual(row,report(state,'futureInventory',roomTypeId,date,date,extra).rows[0]);
  return row;
}

test('the property business date keeps an overdue room held from departure through today without moving the report window',()=>{
  const f=fixture();
  f.book('late',unit(1),{end:second});
  f.send('checkin',{orderId:'late'});
  f.send('business_date_init',{date:end});
  const single=f.state,scoped={...single,businessDate:first,businessDates:{[propertyId]:end,'TEST-PG':first}};
  for(const state of [single,scoped]){
    const before=structuredClone(state);
    const rows=report(state,'futureInventory',room,second,end).rows;
    assert.deepEqual(rows.map(r=>[r.date,r.occupied,r.available]),[[second,1,9],[third,1,9],[end,1,9]]);
    const read=createDailyAvailabilityReader(state,propertyId,first);
    for(const row of rows){
      assert.deepEqual(daily(state,row.date),row);
      assert.equal(read(room,row.date),9);
    }
    assert.deepEqual(state,before);
  }
  // A different property's clock, or a stale single-property field, must never supply this property's date.
  for(const businessDates of [{'TEST-PG':end},{[propertyId]:null,'TEST-PG':end}]){
    const state={...single,businessDates};
    assert.equal(daily(state,third).available,10);
    assert.equal(createDailyAvailabilityReader(state,propertyId,first)(room,third),10);
    assert.equal(daily(state,third,room,{businessDate:second}).available,9);
  }
  f.send('payment',{orderId:'late',kind:'payment',method:'cash',amount:10000,date:end});
  f.send('checkout',{orderId:'late',date:end});
  assert.equal(f.state.orders[0].status,'checked_out');
  assert(!f.state.orders[0].folioClosed);
  assert.equal(daily(f.state,end).available,10,'the actual checkout releases the room even before folio closure');
});

test('overdue holds use the effective room on each date and count a colliding fixed arrival only once',()=>{
  const f=fixture();
  f.book('late',unit(1),{end:third});
  f.move('late',unit(2),second);
  f.send('checkin',{orderId:'late'});
  f.book('early',unit(2),{end:second});
  f.book('next',unit(2),{start:third,end:'2028-03-02',source:'booking'});
  f.move('next',unit(3),end);
  f.send('business_date_init',{date:'2028-03-02'});
  const rows=report(f.state,'futureInventory',room,first,end,{businessDate:'2028-03-02',source:'direct'}).rows;
  assert.deepEqual(rows.map(r=>[r.date,r.occupied,r.channelOccupied,r.available]),[
    [first,2,2,8],[second,1,1,9],[third,1,1,9],[end,2,1,8]
  ]);
});

test('anonymous late departures close linked inventory for every missed day only once, without revealing hidden stays',()=>{
  const f=fixture();
  f.state.businessDates={[propertyId]:end};
  const hidden={propertyId,start:first,end:second,inHouse:true,atoms:[unit(1),unit(2)]};
  f.state.sharedOccupancy=[hidden,{...hidden,start:second,end:third,inHouse:false,atoms:[unit(1)]},
    {...hidden,propertyId:'TEST-PG',atoms:[unit(3)]},{...hidden,inHouse:false,atoms:[unit(4)]}];
  const before=structuredClone(f.state);
  for(const date of [second,third,end]){
    const row=daily(f.state,date,room,{businessDate:end});
    assert.deepEqual([row.occupied,row.linkedClosed,row.sellable,row.available],[0,2,8,8]);
    assert.deepEqual(daily(f.state,date),row);
  }
  assert.deepEqual(f.state,before);
});

for(const type of ['room','bed']){
  test('planned '+type+' moves retain day-specific units for arrivals, counts and channel filters',()=>{
    const f=fixture(),get=type==='bed'?bed:unit;
    const roomTypeId=type==='bed'?female:room,gender=type==='bed'?'female':'any';
    const options={roomTypeId,productId:type,gender};
    f.book('A',get(1),options);
    f.book('B',get(2),{...options,end:second});
    f.book('C',get(3),{...options,end:third,source:'booking'});
    const original=daily(f.state,first,roomTypeId);
    f.move('A',get(2),second);
    f.move('A',get(3),third);
    const before=structuredClone(f.state);
    assert.deepEqual(daily(f.state,first,roomTypeId),original);
    const capacity=type==='bed'?12:10;
    for(const [date,sold,booked] of [[first,3,1],[second,2,1],[third,1,0]]){
      const row=daily(f.state,date,roomTypeId,{source:'direct'});
      assert.equal(row.occupied,dashboard(f.state,propertyId,date).today[type].sold);
      assert.deepEqual([row.occupied,row.staying,row.channelOccupied,row.available],[sold,sold,sold-booked,capacity-sold]);
      assert.equal(daily(f.state,date,roomTypeId,{source:'booking'}).channelOccupied,booked);
    }
    const matrix=report(f.state,'futureInventory',roomTypeId,first,third,{layout:'matrix'});
    const row=matrix.rows.find(r=>r.metric==='occupied');
    assert.deepEqual([row[first],row[second],row[third]],[3,2,1]);
    assert.equal(parityCsv(matrix).split('\r\n').length,matrix.rows.length+1);
    assert.deepEqual(f.state,before);
  });
}

test('legacy assignments resolve the local room type without repairing orders or using another property',()=>{
  const f=fixture();
  f.book('old',unit(1),{roomTypeId:undefined});
  f.book('old bed',bed(1),{roomTypeId:undefined,gender:'female',productId:'bed'});
  f.move('old',unit(2),second);
  f.state.resources.unshift({...f.state.resources.find(r=>r.id===unit(1)),propertyId:'TEST-PG',roomTypeId:female,atoms:['TEST-PG-other']});
  f.state.orders.unshift({...f.state.orders[0],propertyId:'TEST-PG',id:'TEST-PG-order',resourceId:'TEST-PG-R1'});
  const before=structuredClone(f.state);
  for(const type of [room,female]){
    const row=daily(f.state,first,type);
    assert.deepEqual([row.arriving,row.occupied,row.channelOccupied,row.unassigned],[1,1,1,0]);
    assert.equal(daily(f.state,end,type).departing,1);
  }
  assert.deepEqual(f.state,before);
});

test('completed legacy stays still depart once without occupying active inventory or changing billed history',()=>{
  const f=fixture();
  f.book('A',unit(1),{roomTypeId:undefined});
  f.move('A',unit(2),second);
  f.send('checkin',{orderId:'A'});
  f.send('payment',{orderId:'A',kind:'payment',method:'cash',amount:30000});
  f.send('checkout',{orderId:'A',date:end});
  const row=daily(f.state,end);
  assert.deepEqual([row.departing,row.occupied,row.staying,row.available],[1,0,0,10]);
  assert.equal(daily(f.state,first).occupied,0);
  assert.equal(dashboard(f.state,propertyId,first).today.room.sold,1);
});

test('changing suites switches linked closures only on the effective day, including their bed components',()=>{
  const f=fixture();
  f.send('room_type_save',{id:'suites',names:{en:'TEST Suite'},productId:'suite',gender:'any',maxGuests:6});
  for(const [id,roomIds] of [['suite1',[unit(1),unit(2)]],['suite2',[propertyId+'-D5']]]){
    f.send('suite_save',{id,label:id,roomTypeId:'suites',roomIds});
  }
  f.book('A','suite1',{productId:'suite',roomTypeId:'suites'});
  f.move('A','suite2',second);
  const before=structuredClone(f.state);
  for(const [date,rooms,beds] of [[first,2,0],[second,0,6],[third,0,6]]){
    const desk=dashboard(f.state,propertyId,date).today;
    assert.deepEqual([desk.room.sold,desk.bed.sold],[rooms,beds]);
    for(const [type,size,linked] of [[room,10,rooms],[any,6,beds]]){
      const row=daily(f.state,date,type);
      assert.deepEqual([row.occupied,row.linkedClosed,row.sellable,row.available],[0,linked,size-linked,size-linked]);
    }
    const n=nightInventory(f.state,propertyId,date);
    assert.deepEqual([n.insideSuite.room,n.insideSuite.bed],[rooms,beds]);
    assert.equal(daily(f.state,date,'suites').occupied,1);
  }
  assert.deepEqual(f.state,before);
});

test('unassigned restorations ignore stale segments, stay unassigned and do not close a linked suite',()=>{
  const f=fixture();
  f.send('room_type_save',{id:'suites',names:{en:'TEST Suite'},productId:'suite',gender:'any',maxGuests:4});
  f.send('suite_save',{id:'pair',label:'TEST pair',roomTypeId:'suites',roomIds:[unit(1),unit(2)]});
  f.book('A',unit(1));
  f.move('A',unit(2),second);
  const segments=structuredClone(f.state.orders[0].roomSegments);
  f.send('box_stays',{orderIds:['A'],reason:'TEST box'});
  assert.equal(daily(f.state,first).boxed,1);
  assert.equal(daily(f.state,first).occupied,0);
  f.send('restore_stays',{orderIds:['A'],reason:'TEST restore',autoAssign:false});
  f.state.orders[0].roomSegments=segments;
  const before=structuredClone(f.state);
  assert(preview(f.state,propertyId).find(row=>row.demandId==='A'));
  const row=daily(f.state,first);
  assert.deepEqual([row.unassigned,row.occupied,row.available],[1,1,9]);
  const pair=daily(f.state,first,'suites');
  assert.deepEqual([pair.sellable,pair.linkedClosed,pair.available],[1,0,1]);
  const n=nightInventory(f.state,propertyId,first);
  assert.deepEqual([n.sold.room,n.unassigned.room],[0,1]);
  assert.deepEqual(f.state,before);
});
const file=(state,resourceId,from=first,to=end)=>occupancyIcal(state,{propertyId,resourceId,from,to});
const event=(start,end)=>({start,end,summary:'Unavailable'});

test('anonymous local calendar keeps a single-stay UID and exports only effective segments of a return move',()=>{
  const f=fixture();
  f.book('stay-private',unit(1));
  assert.match(file(f.state,unit(1)),/UID:occupancy-d6f3a897b04a5000@jovian.invalid/);
  f.move('stay-private',unit(2),second);
  f.move('stay-private',unit(1),third);
  const before=structuredClone(f.state);
  const original=file(f.state,unit(1)),moved=file(f.state,unit(2));
  assert.deepEqual(previewIcal(original),[event(first,second),event(third,end)]);
  assert.deepEqual(previewIcal(moved),[event(second,third)]);
  assert.deepEqual(previewIcal(file(f.state,unit(1),second,second)),[]);
  assert.deepEqual(previewIcal(file(f.state,unit(2),first,first)),[]);
  assert.deepEqual(previewIcal(file(f.state,unit(1),second,third)),[event(third,end)]);
  assert.equal(file(f.state,unit(1)),original);
  assert.doesNotMatch(original+moved,/stay-private|TEST|guest|segment/i);
  assert.throws(()=>file(f.state,'TEST-PG-R1'),/scope/);
  assert.deepEqual(f.state,before);
});

test('suite components are exported for the matching dates only, including shared closures and unresolved stays',()=>{
  const f=fixture();
  f.send('room_type_save',{id:'suites',names:{en:'TEST Suite'},productId:'suite',gender:'any',maxGuests:6});
  for(const [id,roomIds] of [['suite1',[unit(1),unit(2)]],['suite2',[propertyId+'-D5']]]){
    f.send('suite_save',{id,label:id,roomTypeId:'suites',roomIds});
  }
  f.book('A','suite1',{productId:'suite',roomTypeId:'suites'});
  f.move('A','suite2',second);
  f.send('block',{resourceId:unit(1),start:third,end,blockType:'maintenance',reason:'TEST repair'});
  assert.deepEqual(previewIcal(file(f.state,unit(1))),[event(first,second),event(third,end)]);
  assert.deepEqual(previewIcal(file(f.state,bed(25))),[event(second,end)]);
  f.send('box_stays',{orderIds:['A'],reason:'TEST box'});
  assert.deepEqual(previewIcal(file(f.state,unit(2))),[]);
  f.send('restore_stays',{orderIds:['A'],reason:'TEST restore',autoAssign:false});
  assert.throws(()=>file(f.state,unit(1)),/ical_unresolved/);
});
