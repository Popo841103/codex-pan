import test from 'node:test';
import assert from 'node:assert/strict';
import {matchRoom,syncCommand} from '../src/smartorder-sync.js';
import {seed,apply,preview,inHouseConflicts} from '../src/demo-store.js';

const propertyId='TEST-ROOMS';
const type=(id,zh,en,ms,extra={})=>({id,propertyId,productId:'room',gender:'any',names:{zh,en,ms},...extra});
const unit=(id,label,roomTypeId,extra={})=>({propertyId,id,label,roomTypeId,productId:'room',gender:'any',atoms:[id],...extra});
const fixture=()=>({
  roomTypes:[
    type('queen','大床（园景）','Queen (Garden)','Bilik Ratu (Taman)'),
    type('twin','双床','Twin','Bilik Kembar'),
    type('foreign','外店','Foreign Type','Bilik Lain',{propertyId:'OTHER'}),
    type('retired','停用','Retired','Bilik Lama',{archived:true})
  ],
  resources:[
    unit('q','101','queen'),unit('t','102','twin'),unit('q2','101 (A)','queen'),
    unit('x','101','foreign',{propertyId:'OTHER'}),unit('y','103','foreign',{propertyId:'OTHER'}),
    unit('closed','104','queen',{archived:true}),unit('past','105','retired')
  ]
});
const stay=(roomSerialNum,roomTypeName,roomOrderNum=1)=>({roomOrderNum,roomSerialNum,roomTypeName,status:40,
  checkInTime:'2029-01-01 15:00:00',checkOutTime:'2029-01-02 12:00:00',roomTotalAmount:120});
const result=(state,...accomOrderInfos)=>syncCommand(state,propertyId,{orderNum:'TEST-1',accomOrderInfos},'test');
const reject=(state,row,code)=>{
  const {command,problems}=result(state,row);
  assert.equal(command,null);
  assert.deepEqual(problems.map(p=>p.code),[code]);
};

test('three-language exact type matches without a room remain unassigned; a full room label resolves only in this property',()=>{
  const state=fixture();
  for(const name of ['大床（园景）',' QUEEN (Garden) ',' bilik   RATU (Taman) ']){
    const {command,problems}=result(state,stay('',name));
    assert.deepEqual(problems,[]);
    assert.equal(command.stays[0].roomTypeId,'queen');
    assert.equal(command.stays[0].resourceId,null);
  }
  assert.equal(matchRoom(state,propertyId,stay(' 101 (a) ','Bilik Ratu (Taman)')).resource.id,'q2');
  assert.equal(matchRoom(state,propertyId,stay(101)).resource.id,'q');
  reject(state,stay('101 (B)','Queen (Garden)'),'unknown_room');
  reject(state,stay('','Queen'),'room_type');
});

test('a known serial cannot override contradictory Malay, foreign, retired or differently qualified names',()=>{
  const state=fixture(),before=structuredClone(state);
  reject(state,stay('101','Bilik Kembar'),'ambiguous_room');
  for(const other of ['Bilik Lain','Retired','Queen (Lake)','大床（山景）','Queen'])
    reject(state,stay('101',other),'room_type');
  reject(state,stay('103','Queen (Garden)'),'unknown_room');
  reject(state,stay('104','Bilik Ratu (Taman)'),'unknown_room');
  reject(state,stay('105','Retired'),'room_type');
  const batch=result(state,stay('101','Queen (Garden)'),stay('102','Bilik Ratu (Taman)',2));
  assert.equal(batch.command,null);
  assert.deepEqual(batch.problems.map(p=>p.externalId),['TEST-1:2']);
  assert.deepEqual(state,before);
});

test('repeated aliases of one type are safe; distinct types sharing an alias need a unique serial',()=>{
  const state=fixture();
  state.roomTypes[0].names.ms='Queen (Garden)';
  assert.equal(matchRoom(state,propertyId,stay(null,'Queen (Garden)')).roomType.id,'queen');
  state.roomTypes[1].names.ms='QUEEN  (Garden)';
  for(const list of [state.roomTypes,state.roomTypes.slice().reverse()]){
    const snapshot={...state,roomTypes:list};
    reject(snapshot,stay(null,'Queen (Garden)'),'ambiguous_room');
    assert.equal(matchRoom(snapshot,propertyId,stay('101','Queen (Garden)')).resource.id,'q');
  }
  state.resources.push(unit('duplicate',' 101 ','twin'));
  reject(state,stay('101','大床（园景）'),'ambiguous_room');
});

test('only legacy unnamed types allow a unique serial to stand in for an unmapped source name',()=>{
  const state=seed(),row=stay('r01','Synthetic Type');
  assert.equal(matchRoom(state,'TEST-KL',row).resource.id,'TEST-KL-R1');
  const local=state.roomTypes.find(t=>t.id==='TEST-KL-legacy-room-any');
  local.names.ms='Bilik Tempatan';
  assert.equal(matchRoom(state,'TEST-KL',row).roomType,null);
  assert.equal(matchRoom(state,'TEST-KL',stay('R01')).roomType.id,local.id);
});

test('invalid structured identifiers never become labels via implicit string conversion',()=>{
  const state=fixture();
  reject(state,stay(['101'],'Queen (Garden)'),'unknown_room');
  reject(state,stay([],'Queen (Garden)'),'unknown_room');
  reject(state,stay('101',['Queen (Garden)']),'room_type');
  reject(state,stay(null,['Twin']),'room_type');
});

test('a full bed label is required and identical names in another property never assign a different unit',()=>{
  const state=fixture();
  state.roomTypes.push(type('b','女生床位','Bed (women)','Katil (wanita)',{productId:'bed',gender:'female'}),
    type('elsewhere','女生床位','Bed (women)','Katil (wanita)',{propertyId:'OTHER'}));
  state.resources.push(unit('b1','B · 01','b',{productId:'bed',gender:'female'}),
    unit('b2','B · 02','b',{productId:'bed',gender:'female'}),
    unit('z','B · 01','elsewhere',{propertyId:'OTHER'}));
  reject(state,stay('B','Katil (wanita)'),'unknown_room');
  const {command}=result(state,stay('B · 01','Katil (wanita)'),stay(null,'Katil (wanita)',2));
  assert.deepEqual(command.stays.map(r=>[r.resourceId,r.roomTypeId,r.productId,r.gender]),
    [['b1','b','bed','female'],[null,'b','bed','female']]);
});

test('a name or serial resolving to duplicate local IDs cannot be linked to a different catalogue row',()=>{
  const state=fixture();
  state.resources.push(unit('q','999','twin'));
  reject(state,stay('999','Twin'),'ambiguous_room');
  state.roomTypes.push(type('queen','重复','Duplicate','Sama'));
  reject(state,stay(null,'Duplicate'),'ambiguous_room');
  reject(state,stay('101 (A)','Queen (Garden)'),'ambiguous_room');
});

const kl='TEST-KL',today='2029-01-02',at='2029-01-01T16:10:00Z';
const arrival=(serial,over={})=>({...stay(serial),status:70,checkInTime:today+' 15:00:00',
  checkOutTime:'2029-01-03 12:00:00',...over});
const previous=serial=>({...stay(serial),status:70});
function mirror(state,orderNum,rooms,site=kl,extra={}){
  const {command,problems}=syncCommand(state,site,{orderNum,channelName:'Booking.com',channelOrderNums:[orderNum],
    totalPaidAmount:120,accomOrderInfos:rooms,...extra},'TEST');
  assert.deepEqual(problems,[]);
  return apply(state,{...command,id:'sync-'+orderNum,at});
}
function blocked(state,orderNum,rooms){
  const before=structuredClone(state);
  assert.throws(()=>mirror(state,orderNum,rooms),/external_in_house/);
  assert.deepEqual(state,before,'failed arrival changed existing rooms, receipts or audit');
}
test('mirror arrival waits for actual departure on adjacent dates, for both creation and promotion',()=>{
  const occupied=mirror(seed(),'OLD',[previous('R01')]);
  const booked=mirror(occupied,'NEW',[arrival('R01',{status:40})]);
  assert.equal(preview(booked,kl).length,2);
  blocked(occupied,'NEW',[arrival('R01')]);
  blocked(booked,'NEW',[arrival('R01')]);
  const departed=mirror(booked,'OLD',[{...previous('R01'),status:80}]);
  const arrived=mirror(departed,'NEW',[arrival('R01')]);
  assert.deepEqual(arrived.orders.map(o=>o.status),['checked_out','checked_in']);
  assert.deepEqual(arrived.orders.map(o=>o.transactions),booked.orders.map(o=>o.transactions));
  assert.throws(()=>mirror(arrived,'NEW',[arrival('R01')]),/external_unchanged/);
});
test('conflicting arrivals in the same mirror parent never write a sibling, in either room order',()=>{
  const rows=[previous('R01'),arrival('R01',{roomOrderNum:2})];
  blocked(seed(),'PAIR',rows);
  blocked(seed(),'PAIR',rows.slice().reverse());
  const initial=mirror(seed(),'PAIR',rows.map(r=>({...r,status:40})));
  blocked(initial,'PAIR',rows);
});
test('the current KL night of a split stay governs occupied rooms, not the final assigned room',()=>{
  const split=arrival('R01',{status:40,checkInTime:'2029-01-01 15:00:00',checkOutTime:'2029-01-04 12:00:00'});
  let state=mirror(seed(),'MOVES',[split]);
  const orderId=state.orders[0].id;
  for(const [fromDate,n] of [[today,2],['2029-01-03',3]]){
    state=apply(state,{type:'assign',propertyId:kl,id:'move-'+n,resourceId:kl+'-R'+n,
      orderId,at,fromDate,reason:'TEST move',date:'2029-01-01'});
  }
  state=apply(state,{type:'checkin',propertyId:kl,id:'in',orderId,date:'2029-01-01',at:'2029-01-01T07:00:00Z'});
  assert.equal(state.orders[0].resourceId,kl+'-R3');
  blocked(state,'NEW',[arrival('R02')]);
  for(const room of ['R01','R03'])assert.equal(preview(mirror(state,'NEW',[arrival(room)]),kl).length,4);
});
test('a whole dorm shares real occupancy with each bed; an unrelated bed and other property are independent',()=>{
  let state=apply(seed(),{propertyId:kl,id:'whole',type:'room_type_save',productId:'suite',gender:'female',
    names:{en:'TEST whole dorm'},maxGuests:6,at});
  state=apply(state,{propertyId:kl,id:'unit',type:'suite_save',roomTypeId:'whole',roomIds:[kl+'-D1'],label:'TEST whole',at});
  const one=mirror(state,'BED',[previous('D1 · B1')]);
  blocked(one,'WHOLE',[arrival('TEST whole')]);
  blocked(mirror(state,'WHOLE',[previous('TEST whole')]),'BED',[arrival('D1 · B1')]);
  assert.equal(preview(mirror(one,'OTHER',[arrival('D1 · B2')]),kl).length,2);
  const pg='TEST-PG';
  // Atom IDs, not only visible room labels, can be local to one property.
  one.resources.find(r=>r.id===pg+'-B1').atoms=[kl+'-B1'];
  const separate=mirror(one,'ELSEWHERE',[arrival('D1 · B1')],pg);
  assert.deepEqual(separate.orders.map(o=>o.propertyId),[kl,pg]);
});
test('room-type-only and boxed stays cannot enter in-house status on a provisional assignment',()=>{
  const base=seed();
  base.roomTypes.find(t=>t.id===kl+'-legacy-room-any').names.en='Twin';
  const floating=arrival('',{roomTypeName:'Twin'});
  blocked(base,'LOOSE',[floating]);
  const booked=mirror(base,'LOOSE',[{...floating,status:40}]);
  assert.equal(booked.orders[0].resourceId,null);
  blocked(booked,'LOOSE',[floating]);
  const held=mirror(base,'BOX',[arrival('R01',{status:40})]);
  const boxed=apply(held,{type:'box_stays',propertyId:kl,id:'box',at,date:today,
    orderIds:[held.orders[0].id],reason:'TEST'});
  blocked(boxed,'BOX',[arrival('R01')]);
});
test('unassigned legacy in-house records are preserved without breaking unrelated front desk check-ins',()=>{
  const state=mirror(seed(),'OLD',[previous('R01')]);
  state.orders[0].resourceId=null;
  const before=structuredClone(state.orders[0]);
  const booked=mirror(state,'OTHER',[arrival('R02',{status:40})]);
  const next=apply(booked,{propertyId:kl,id:'in',type:'checkin',at,date:today,orderId:booked.orders[1].id});
  assert.equal(next.orders[1].status,'checked_in');
  assert.deepEqual(next.orders[0],before);
  blocked(next,'OLD',[previous('R02')]);
  const repaired=mirror(next,'OLD',[previous('R01')]);
  assert.equal(repaired.orders[0].resourceId,kl+'-R1');
  assert.deepEqual(repaired.orders[0].transactions,before.transactions);
});
test('a read-only in-house review identifies all conflicting siblings and unresolved holds without editing history',()=>{
  const state=mirror(seed(),'OLD',[previous('R01')]);
  const copy=(id,over={})=>({...state.orders[0],id,...over});
  state.orders.push(copy('second'),copy('third'),copy('missing',{resourceId:null}),
    copy('unknown',{resourceId:'gone'}),copy('held',{inventoryStatus:'boxed',resourceId:kl+'-R2'}),
    copy('free',{resourceId:kl+'-R2'}),copy('departed',{status:'checked_out'}),copy('foreign',{propertyId:'TEST-PG'}));
  const before=structuredClone(state);
  assert.deepEqual(inHouseConflicts(state,kl,today),new Set([state.orders[0].id,'second','third','missing','unknown','held']));
  assert.deepEqual(state,before);
  const next=mirror(state,'OTHER',[arrival('R03')]);
  assert.deepEqual(next.orders.slice(0,-1),before.orders);
});
