import test from 'node:test';
import assert from 'node:assert/strict';
import {preview,seed} from '../src/demo-store.js';
import {InventoryConflict} from '../src/inventory.js';
import {reservationTimes} from '../src/reservations.js';
import {rateAvailability,createDailyAvailabilityReader,createChannelAvailabilityReader} from '../src/rate-availability.js';

const propertyId='TEST-KL',type=propertyId+'-legacy-bed-female',whole='TEST-whole';
const prior='2028-02-28',day='2028-02-29',next='2028-03-01',end='2028-03-02';
const bed=n=>propertyId+'-B'+n;
const stay=(id,resourceId,fields={})=>({
  propertyId,id,productId:'bed',roomTypeId:type,resourceId,gender:'female',
  status:'confirmed',start:day,end:next,...fields
});
const query=(s,roomTypeId=type,until)=>rateAvailability(s,propertyId,roomTypeId,day,day,until);

test('a 12-bed calendar with three fixed stays never probes more than the nine remaining beds',t=>{
  const state=seed(),dates=[prior,day,next];
  state.orders=[1,2,3].map(n=>stay('fixed-'+n,bed(n),{start:prior,end}));
  const before=structuredClone(state);
  // Observe the size of planner inputs, not elapsed time. Slow machines have
  // the same correctness requirement. Delegate every clone to the real function.
  const clone=globalThis.structuredClone,attempts=[];
  t.mock.method(globalThis,'structuredClone',(value,...args)=>{
    if(value?.orders?.length>3)attempts.push(value.orders.length-3);
    return clone(value,...args);
  });
  const ms=[];
  for(const date of dates){
    const start=performance.now();
    assert.equal(rateAvailability(state,propertyId,type,date,day),9);
    ms.push((performance.now()-start).toFixed(2));
  }
  t.diagnostic('three synthetic daily queries in ms: '+ms.join(', '));
  assert.deepEqual(state,before);
  assert.equal(attempts.filter(n=>n===9).length,dates.length,'the shared planner must verify every result');
  assert(!attempts.some(n=>n>9),'an impossible probe forces the planner to try permutations: '+attempts);
});

// Two pairs of beds, each also sold as a whole. Use the full planner to
// establish an independent count for every candidate size on this small grid.
function fixture(orders=[],blocks=[],shared=[]){
  const s=seed();
  const beds=s.resources.filter(r=>[1,2,7,8].map(bed).includes(r.id));
  s.resources=beds.concat([1,2].map(n=>({
    propertyId,id:'whole-'+n,roomTypeId:whole,productId:'suite',gender:'female',
    atoms:beds.filter(b=>b.roomId===propertyId+'-D'+n).flatMap(b=>b.atoms)
  })));
  s.roomTypes.push({propertyId,id:whole,productId:'suite',gender:'female'});
  s.orders=orders;s.blocks=blocks;s.sharedOccupancy=shared;
  return s;
}
function fullSearch(s,roomTypeId,until){
  const productId=roomTypeId===type?'bed':'suite';
  let best=0;
  for(let n=1;n<=s.resources.filter(r=>r.roomTypeId===roomTypeId).length;n++){
    const probes=Array.from({length:n},(_,i)=>stay('probe-'+i,null,{
      productId,roomTypeId,end:until??next,...(until?reservationTimes():{})
    }));
    try{preview({...s,orders:s.orders.concat(probes)},propertyId);best=n;}
    catch(e){if(!(e instanceof InventoryConflict))throw e;}
  }
  return best;
}

test('bounded daily and continuous counts match exhaustive plans with holds, moves, suites and floating groups',()=>{
  const segment=[{start:prior,end:day,resourceId:bed(1)},{start:day,end:next,resourceId:bed(7)}];
  const shared={propertyId,start:day,end:next,atoms:[bed(1)]};
  const paired=[stay('anchor',bed(1),{group:'together'}),stay('partner',null,{group:'together'})];
  const cases=[
    fixture(),
    fixture([stay('move',bed(7),{start:prior,roomSegments:segment})]),
    fixture([stay('float',null,{start:prior,roomSegments:segment})]),
    fixture([stay('whole','whole-1',{roomTypeId:whole,productId:'suite'})]),
    fixture([stay('float-suite',null,{roomTypeId:whole,productId:'suite'})]),
    fixture(paired),
    fixture(paired,[{...shared,atoms:[bed(2)]}]),
    fixture([stay('hour',bed(2),{hourly:{inventoryPolicy:'hour_slots',usageDate:day,startTime:'08:00',endTime:'10:00'}})]),
    fixture([stay('prior',bed(7),{start:prior,end:day,departureTime:'15:01'}),
      stay('later',bed(8),{start:next,end,arrivalTime:'11:59'})]),
    fixture([stay('boxed',bed(1),{inventoryStatus:'boxed'}),stay('gone',bed(7),{status:'cancelled'}),
      stay('out',bed(8),{status:'checked_out'})]),
    fixture([], [{...shared,atoms:[bed(7)]}], [shared,{...shared,propertyId:'TEST-PG',atoms:[bed(2)]}]),
    fixture([stay('later',bed(8),{start:next,end})],[],[{...shared,start:prior,end:day,departureTime:'16:00'}])
  ];
  for(const [index,state] of cases.entries()){
    const before=structuredClone(state);
    const daily=createDailyAvailabilityReader(state,propertyId,day);
    for(const target of [type,whole])for(const until of [undefined,next,end]){
      if(until===undefined)assert.equal(daily(target,day),query(state,target),'daily fallback '+index);
      assert.equal(query(state,target,until),fullSearch(state,target,until),[index,target,until].join(' / '));
    }
    assert.deepEqual(state,before);
  }
  assert.equal(query(cases[6]),0,'a same-room group cannot use two separate dorms');
  assert.equal(query(cases[8]),4,'untimed calendar probes keep the date boundary');
  assert.equal(query(cases[8],type,next),2,'timed probes must still check both handoffs');
});

test('a daily reader validates one resort snapshot and keeps timed channel handoffs separate',t=>{
  const room={propertyId,productId:'room',gender:'any'};
  const roomTypes=['east','west'].map(id=>({...room,id}));
  const resources=Array.from({length:24},(_,i)=>({...room,id:'r'+i,atoms:['a'+i],roomId:'r'+i,roomTypeId:i%2?'east':'west'}));
  const orders=resources.slice(0,8).map((r,i)=>({...room,id:'stay-'+i,resourceId:r.id,roomTypeId:r.roomTypeId,
    start:prior,end:day,departureTime:'18:00',status:'confirmed'}));
  const state={roomTypes,resources,orders,blocks:[{propertyId,start:day,end:next,atoms:['a9']}]};
  const dates=[prior,day,next];
  const expected=dates.map(d=>roomTypes.map(r=>rateAvailability(state,propertyId,r.id,d,day)));
  assert.deepEqual(expected,[[8,8],[11,12],[12,12]]);
  assert.equal(createChannelAvailabilityReader(state,propertyId,day)('east',day),7);
  const clone=globalThis.structuredClone;
  let attempts=0;
  t.mock.method(globalThis,'structuredClone',(x,...args)=>{
    if(x?.orders)attempts++;
    return clone(x,...args);
  });
  const read=createDailyAvailabilityReader(state,propertyId,day);
  for(let i=0;i<2;i++)assert.deepEqual(dates.map(d=>roomTypes.map(r=>read(r.id,d))),expected);
  assert(attempts<=2,'calendar must not clone or re-plan the entire property for each cell');
  state.blocks.push({propertyId,start:day,end:next,atoms:['a10']});
  assert.equal(read('west',next),12);
  assert.equal(read('west',day),12);
  assert.equal(createDailyAvailabilityReader(state,propertyId,day)('west',day),11);
  assert.throws(()=>read('east','2028-02-30'),/rate_dates/);
  assert.throws(()=>read('missing',day),/scope/);
  assert.equal(read('east','9999-12-31'),rateAvailability(state,propertyId,'east','9999-12-31',day));
  const boxed={...state,orders:[{...orders[0],start:day,end:next,status:'checked_in',inventoryStatus:'boxed'}]};
  assert.equal(createDailyAvailabilityReader(boxed,propertyId,day)('west',day),rateAvailability(boxed,propertyId,'west',day,day));
  const restricted={...state,sharedAvailability:[{propertyId,roomTypeId:'west',start:day,end:next,counts:[{since:prior,free:2}]}]};
  assert.equal(createDailyAvailabilityReader(restricted,propertyId,day)('west',day),2);
  state.orders[0].status='checked_in';
  assert.equal(createDailyAvailabilityReader(state,propertyId,day)('west',day),10,'hold late departures');
});

test('an unassigned room may use either alternative in the calendar without promising both to a channel',()=>{
  const room={propertyId,productId:'room',gender:'any'};
  const roomTypes=['east','west'].map(id=>({...room,id}));
  const resources=roomTypes.map(r=>({...room,id:r.id,roomId:r.id,atoms:[r.id],roomTypeId:r.id}));
  const state={resources,roomTypes,orders:[{...room,id:'unassigned',start:day,end:next,status:'confirmed'}],blocks:[]};
  const daily=createDailyAvailabilityReader(state,propertyId,day);
  for(const r of roomTypes){
    assert.equal(daily(r.id,day),1);
    assert.throws(()=>createChannelAvailabilityReader(state,propertyId,day)(r.id,day),/shared_demand/);
  }
});
