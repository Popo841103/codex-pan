import test from 'node:test';
import assert from 'node:assert/strict';
import {seed,apply} from '../src/demo-store.js';
import * as rates from '../src/rate-availability.js';

const propertyId='TEST-KL',regular='TEST-KL-legacy-room-any',elsewhere='TEST-PG-legacy-room-any';
const check=(state,map,expected)=>{
  const before=structuredClone(state);
  assert.deepEqual(rates.channelInventoryConflicts(state,propertyId,Object.freeze(map)),new Set(expected));
  assert.deepEqual(state,before);
};

function rooms(){
  let state=seed();
  const send=(type,id,fields)=>{
    state=apply(state,{type,id,propertyId,at:'2028-02-10T00:00:00Z',...fields});
  };
  for(const [id,productId] of [['bunks','bed'],['whole','suite'],['paired','suite'],['empty','room']]){
    send('room_type_save',id,{productId,gender:'any',maxGuests:productId==='bed'?1:4,names:{en:id}});
  }
  send('physical_room_save','dorm',{kind:'dorm',label:'Test dorm',roomTypeId:'bunks',floor:'1',bedLabels:['A','B']});
  const roomId=id=>state.resources.find(r=>r.id===id).roomId;
  send('suite_save','whole-dorm',{label:'Whole dorm',roomTypeId:'whole',roomIds:[roomId('dorm-unit-1')]});
  send('suite_save','mixed',{label:'Mixed unit',roomTypeId:'paired',roomIds:[roomId('dorm-unit-2'),roomId('TEST-KL-R2')]});
  return state;
}

test('all aliases of a local type are flagged, including an unstocked type; foreign and unknown types are excluded',()=>{
  check(rooms(),{101:regular,102:regular,103:regular,201:'empty',202:'empty',301:elsewhere,302:elsewhere,303:'absent',304:'absent'},
    ['101','102','103','201','202']);
});

test('bed, whole room and overlapping suites identify every rental sharing the same inventory',()=>{
  const state=rooms();
  const date='2028-02-11';
  assert.equal(rates.rateAvailability(state,propertyId,'bunks',date,date),2);
  check(state,{7:'whole',8:'paired',9:'bunks',10:regular,11:'whole',12:'TEST-KL-legacy-bed-female'},['7','8','9','10','11']);
  check(state,{7:'bunks',9:'whole'},['7','9']);
  check(state,{7:'paired',9:regular},['7','9']);
  check(state,{7:'paired',9:'whole'},['7','9']);
  assert.equal(rates.rateAvailability(state,propertyId,'bunks',date,date),2);
});

test('only mapped sale units count; unmapped suites, archived units and suites with a retired child are ignored',()=>{
  const state=rooms();
  check(state,{7:'bunks',9:regular},[]);
  check(state,{7:'paired'},[]);
  const retired=apply(state,{type:'resource_archive',id:'retire',propertyId,resourceId:'dorm-unit-1',archived:true,at:'2028-02-11T00:00:00Z'});
  check(retired,{7:'bunks',8:'whole',9:'paired',10:regular},[]);
  state.roomTypes.find(t=>t.id==='whole').archived=true;
  check(state,{7:'whole',8:'whole',9:'bunks'},[]);
});

test('room labels do not define inventory and neither repeated atoms within one rental nor foreign units create a conflict',()=>{
  const state=rooms();
  const mixed=state.resources.find(r=>r.id==='mixed');
  mixed.roomTypeId='whole';
  const foreign=state.resources.find(r=>r.propertyId==='TEST-PG');
  foreign.atoms=[...mixed.atoms];
  foreign.roomTypeId=regular;
  state.resources.find(r=>r.id==='TEST-KL-B1').label=mixed.label;
  check(state,{2:'whole',7:'TEST-KL-legacy-bed-female'},[]);
  check(state,{2:'whole',4:'bunks',9:'TEST-KL-legacy-bed-female'},['2','4']);
});

test('cross-property reuse of type IDs and atom names stays isolated under legacy catalog upgrades',()=>{
  const state={resources:[
    {propertyId,id:'local',productId:'room',roomId:'local-room',atoms:['unit-A']},
    {propertyId,id:'bed',productId:'bed',roomId:'local-dorm',atoms:['unit-B']},
    {propertyId:'TEST-PG',id:'foreign',productId:'bed',roomTypeId:'TEST-KL-legacy-bed-any',roomId:'remote-room',atoms:['unit-A']}
  ]};
  check(state,{11:regular,12:'TEST-KL-legacy-bed-any'},[]);
  check(state,{11:regular,12:regular},['11','12']);
});

const day='2028-02-10';
const checkReader=(state,types,dates,businessDate=day)=>{
  const before=structuredClone(state);
  const read=rates.createChannelAvailabilityReader(state,propertyId,businessDate);
  for(const date of dates)for(const type of types){
    const tomorrow=new Date(Date.parse(date)+86400000).toISOString().slice(0,10);
    const expected=rates.rateAvailability(state,propertyId,type,date,businessDate,tomorrow);
    assert.equal(read(type,date),expected,date+' '+type);
    assert.equal(read(type,date),expected);
  }
  assert.deepEqual(state,before);
  return read;
};

function simpleRooms(){
  const state=seed();
  state.resources=state.resources.filter(r=>r.productId==='room');
  state.resources.find(r=>r.id==='TEST-KL-R5').archived=true;
  state.blocks.push({propertyId,atoms:['TEST-KL-R2','TEST-KL-R3'],start:day,end:'2028-02-12'});
  state.orders.push({propertyId,id:'assigned',productId:'room',status:'confirmed',start:'2028-02-11',end:'2028-02-13',
    roomTypeId:regular,resourceId:'TEST-KL-R1',gender:'any',arrivalTime:'08:00',departureTime:'19:30'});
  return state;
}

function choiceRooms(){
  const roomTypes=['A','B','C'].map(id=>({id,propertyId,productId:'room',gender:'any'}));
  const resources=roomTypes.map(({id})=>({id,roomId:id,roomTypeId:id,propertyId,productId:'room',gender:'any',atoms:[id]}));
  return {roomTypes,resources,blocks:[],orders:[]};
}
const assigned={propertyId,id:'one',productId:'room',gender:'any',status:'confirmed',roomTypeId:'A',
  resourceId:'A',start:day,end:'2028-02-11',arrivalTime:'15:00',departureTime:'12:00'};

test('channel probes respect both clock edges without changing untimed calendar counts',()=>{
  for(const complex of [false,true]){
    const state=choiceRooms();
    state.orders.push({...assigned,departureTime:'20:30'}, {...assigned,id:'two',resourceId:'B',roomTypeId:'B',
      start:'2028-02-12',end:'2028-02-13',arrivalTime:'09:00'});
    if(complex)state.orders[0].resourceId=null;
    const read=rates.createChannelAvailabilityReader(state,propertyId,day);
    for(const type of ['A','B']){
      assert.equal(rates.rateAvailability(state,propertyId,type,'2028-02-11',day),1);
      assert.equal(read(type,'2028-02-11'),0);
      assert.equal(read(type,'2028-02-11',0),0);
    }
    assert.equal(read('C','2028-02-11'),1);
    state.orders[0].departureTime='15:00';
    state.orders[1].arrivalTime='12:00';
    const next=rates.createChannelAvailabilityReader(state,propertyId,day);
    for(const type of ['A','B'])assert.equal(next(type,'2028-02-11'),1);
  }
});

test('channel minimum stay requires the same room across nights and rejects unsupported durations',()=>{
  const state=choiceRooms();
  state.resources[1].roomTypeId='A';
  state.orders.push(assigned,{...assigned,id:'two',resourceId:'B',start:'2028-02-11',end:'2028-02-12'});
  const read=rates.createChannelAvailabilityReader(state,propertyId,day);
  assert.equal(read('A',day),1);
  assert.equal(read('A','2028-02-11'),1);
  assert.equal(read('A',day,2),0);
  assert.equal(read('A',day,1),1);
  assert.equal(read('C',day,31),1);
  for(const n of [-1,1.5,32,'2',NaN])assert.throws(()=>read('C',day,n),/rate_dates/);
  const shared=rooms();
  shared.orders.push({...assigned,productId:'suite',roomTypeId:'whole',resourceId:'whole-dorm',start:'2028-02-11',end:'2028-02-12'});
  const readBeds=rates.createChannelAvailabilityReader(shared,propertyId,day);
  assert.equal(readBeds('bunks',day),2);
  assert.equal(readBeds('bunks',day,2),0);
});

test('untyped floating demand cannot independently leave both mapped rooms available; other dates and types are unaffected',()=>{
  const state=choiceRooms();
  state.resources[2].gender=state.roomTypes[2].gender='female';
  state.orders.push({...assigned,roomTypeId:null,resourceId:null,start:'2028-02-11',end:'2028-02-12'});
  const before=structuredClone(state);
  const read=rates.createChannelAvailabilityReader(state,propertyId,day,{11:'A',12:'B',13:'C'});
  for(const type of ['A','B']){
    assert.equal(read(type,day),1);
    assert.throws(()=>read(type,day,2),/shared_demand/);
    assert.throws(()=>read(type,'2028-02-11'),/shared_demand/);
    assert.equal(read(type,'2028-02-12'),1);
  }
  assert.equal(read('C',day,2),1);
  assert.equal(rates.createChannelAvailabilityReader(state,propertyId,day,{11:'A',13:'C'})('A',day,2),1);
  assert.deepEqual(state,before);
  state.orders[0].resourceId='B';
  assert.equal(rates.createChannelAvailabilityReader(state,propertyId,day)('A',day,2),1);
});

test('an unmapped suite with two provisional alternatives can tie up distinct mapped component rooms',()=>{
  const state=choiceRooms();
  state.roomTypes.push({id:'pool',propertyId,productId:'suite',gender:'any'});
  for(const atom of ['A','B'])state.resources.push({id:'suite'+atom,propertyId,productId:'suite',roomTypeId:'pool',gender:'any',atoms:[atom]});
  state.orders.push({...assigned,productId:'suite',roomTypeId:'pool',resourceId:null});
  const read=rates.createChannelAvailabilityReader(state,propertyId,day,{11:'A',12:'B',13:'C'});
  for(const type of ['A','B'])assert.throws(()=>read(type,day),/shared_demand/);
  assert.equal(read('C',day),1);
  state.orders[0].inventoryStatus='boxed';
  assert.equal(rates.createChannelAvailabilityReader(state,propertyId,day)('B',day),1);
});

test('an earlier floating stay does not link disjoint demand after its departure',()=>{
  const state=choiceRooms();
  for(const type of ['A','B']){
    state.resources.push({...state.resources.find(r=>r.id===type),id:type+'2',roomId:type+'2',atoms:[type+'2']});
    state.orders.push({...assigned,id:'new'+type,roomTypeId:type,resourceId:null});
  }
  state.orders.push({...assigned,id:'old',resourceId:null,roomTypeId:null,start:'2028-02-09',end:day});
  const read=rates.createChannelAvailabilityReader(state,propertyId,day,{11:'A',12:'B'});
  for(const type of ['A','B'])assert.equal(read(type,day),1);
});

test('daily reader agrees for independent rooms, holds, inclusive arrival, exclusive departure, validation and a new snapshot',()=>{
  const state=simpleRooms();
  state.orders.push({...state.orders[0],id:'cancelled',status:'cancelled'},{...state.orders[0],id:'boxed',inventoryStatus:'boxed'});
  const read=checkReader(state,[regular],['2028-02-09',day,'2028-02-11','2028-02-12','2028-02-13']);
  assert.equal(read(regular,'2028-02-11'),6);
  assert.equal(rates.rateAvailability(state,propertyId,regular,day,day),7);
  assert.equal(read(regular,day),6);
  assert.equal(rates.rateAvailability(state,propertyId,regular,'2028-02-13',day),9);
  assert.equal(read(regular,'2028-02-13'),8);
  assert.throws(()=>read(elsewhere,day),/scope/);
  assert.throws(()=>read(regular,'2028-02-30'),/rate_dates/);
  assert.throws(()=>rates.createChannelAvailabilityReader(state,propertyId,'wrong')(regular,day),/rate_dates/);
  state.blocks.length=0;
  assert.equal(rates.createChannelAvailabilityReader(state,propertyId,day)(regular,'2028-02-11'),8);
});

test('daily reader keeps original planner semantics for shared suites, scoped counts and provisional demand',()=>{
  const state=rooms();
  state.orders.push({id:'PENDING',propertyId,status:'confirmed',start:day,end:'2028-02-12',productId:'suite',roomTypeId:'paired',gender:'any',resourceId:null});
  checkReader(state,['whole','bunks',regular,'paired'],[day,'2028-02-12']);
  state.sharedAvailability=[{propertyId,roomTypeId:regular,start:day,end:'2028-02-12',
    counts:[{since:'2028-01-01',free:2},{since:day,free:1}]}];
  // checkReader above compares timed stays. A daily projection is only
  // authoritative for the untimed reader, even for a single night.
  for(const projected of [state,{sharedAvailability:state.sharedAvailability}]){
    const prior=structuredClone(projected);
    for(const [businessDate,count] of [[day,1],['2028-02-09',2]]){
      const daily=rates.createDailyAvailabilityReader(projected,propertyId,businessDate);
      assert.equal(rates.rateAvailability(projected,propertyId,regular,day,businessDate),count);
      assert.equal(daily(regular,day),count);
      assert.equal(daily(regular,day),count);
      const timed=rates.createChannelAvailabilityReader(projected,propertyId,businessDate);
      for(const nights of [0,1,2])assert.throws(()=>timed(regular,day,nights),/scope/);
      for(const end of ['2028-02-11','2028-02-12'])assert.throws(
        ()=>rates.rateAvailability(projected,propertyId,regular,day,businessDate,end),/scope/);
    }
    assert.deepEqual(projected,prior);
  }
});

test('daily reader defers overdue, segmented, unassigned, limited-visibility and invalid occupancy to the planner',()=>{
  for(const change of [
    s=>{s.orders[0].status='checked_in';},
    s=>{s.orders[0].roomSegments=[{start:'2028-02-11',end:'2028-02-12',resourceId:'TEST-KL-R4'},
      {start:'2028-02-12',end:'2028-02-13',resourceId:'TEST-KL-R1'}];},
    s=>{s.orders[0].resourceId=null;},
    s=>{s.orders[0].id='rate-preview-0';},
    s=>{s.orders[0].resourceId='TEST-KL-R2';},
    s=>{s.sharedOccupancy=[{propertyId,atoms:['TEST-KL-R6'],start:day,end:'2028-02-11',inHouse:true}];}
  ]){
    const state=simpleRooms();change(state);
    checkReader(state,[regular],[day,'2028-02-11','2028-02-13','2028-02-14'],'2028-02-13');
  }
});

test('300 independent rooms with audit history match the daily planner for all 12 types and seven dates',t=>{
  const state={
    roomTypes:Array.from({length:12},(_,i)=>({id:'t'+i,propertyId,productId:'room',gender:'any'})),
    resources:Array.from({length:300},(_,i)=>({id:'u'+i,propertyId,roomTypeId:'t'+(i%12),roomId:'r'+i,
      atoms:['A'+i],gender:'any',productId:'room'})),
    orders:Array.from({length:36},(_,i)=>({id:'S'+i,propertyId,roomTypeId:'t'+(i%12),resourceId:'u'+i,
      gender:'any',productId:'room',status:'confirmed',start:day,end:'2028-02-'+(11+i%5)})),
    blocks:[{propertyId,atoms:['A51','A59'],start:'2028-02-12',end:'2028-02-17'}],
    audit:Array.from({length:2500},(_,i)=>({id:i,memo:'x'.repeat(200)}))
  };
  const dates=Array.from({length:7},(_,i)=>'2028-02-'+(10+i));
  const run=read=>dates.flatMap(date=>state.roomTypes.map(type=>read(type.id,date)));
  const start=performance.now();
  const expected=run((type,date)=>rates.rateAvailability(state,propertyId,type,date,day));
  const middle=performance.now();
  const actual=run(rates.createChannelAvailabilityReader(state,propertyId,day));
  const end=performance.now();
  assert.deepEqual(actual,expected);
  assert.equal(actual.length,84);
  t.diagnostic('84 synthetic queries, milliseconds (original / reader including setup): '+(middle-start).toFixed(2)+' / '+(end-middle).toFixed(2));
});
