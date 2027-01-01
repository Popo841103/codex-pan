import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {Store} from '../server/store.js';

const propertyId='TEST-PG',slug='test-continuous-pg',first='TEST-PG-R1',second='TEST-PG-R2';
const prior='2028-02-28',from='2028-02-29',middle='2028-03-01',to='2028-03-02';
function setup(t){
  const store=new Store(':memory:');
  t.after(()=>store.close());
  store.seedTestProperties();
  const admin=store.createUser({username:'TEST-continuous',password:randomUUID(),role:'admin',propertyIds:[propertyId,'TEST-KL']});
  const read=()=>store.read(admin);
  const send=(type,fields={})=>store.command(admin,{key:randomUUID(),expectedRevision:read().revisions[fields.propertyId||propertyId],
    command:{type,propertyId,date:prior,...fields}});
  const roomTypeId=read().resources.find(r=>r.id===first).roomTypeId;
  const book=(resourceId,start,end,extra={})=>send('create',{guest:'TEST continuous',productId:'room',
    roomTypeId,resourceId,start,end,nightly:8000,gender:'any',...extra});
  function publish(ids=[roomTypeId],pid=propertyId,site=slug){
    const args={propertyId:pid,roomTypeIds:ids};
    send('rate_plan_save',{...args,code:'BAR',name:'TEST'});
    send('rates_bulk_update',{...args,planCode:'BAR',ranges:[{from,to:middle}],weekdays:[1,2,3,4,5,6,7],amount:8000});
    send('site_save',{...args,enabled:true,slug:site,title:{en:'TEST'},planCodes:['BAR']});
  }
  const quote=(id=roomTypeId,start=from,end=to,site=slug)=>store.publicAvailability({slug:site,from:start,to:end,guests:1})
    .roomTypes.find(r=>r.id===id);
  return {store,read,send,book,publish,quote,roomTypeId};
}

test('a room and its whole suite cannot be requested together or consume a promotion',t=>{
  const {store,read,send,publish,quote,roomTypeId}=setup(t);
  const suite=send('room_type_save',{names:{en:'TEST whole'},productId:'suite',gender:'any',maxGuests:2}).id;
  send('suite_save',{roomTypeId:suite,roomIds:[first,second],label:'TEST R1 + R2'});
  publish([roomTypeId,suite]);
  send('directory_entry_save',{kind:'promoCode',name:'EARLY10',discountType:'percent',value:10,maxUses:1,roomTypeIds:[],active:true});
  const room={roomTypeId,rooms:1},whole={roomTypeId:suite,rooms:1};
  const ask=selections=>store.submitBookingRequest({slug,from,to,guests:1,name:'TEST',contact:'test@example.invalid',promoCode:'EARLY10',selections});
  assert.deepEqual([quote().available,quote(suite).available],[2,1]);
  const before=read();
  for(const lines of [[room,whole],[whole,room]]){
    assert.throws(()=>ask(lines),e=>e.status===400&&e.message==='room_count');
    assert.equal(store.promoUses(propertyId,'EARLY10'),0);
    assert.deepEqual(read(),before);
  }
  const request=ask([whole]);
  assert.equal(request.quotedTotal,14400);
  assert.equal(store.promoUses(propertyId,'EARLY10'),1);
  assert.equal(quote().available,2);
  send('booking_request_decision',{decision:'accept',requestId:request.id});
  assert.equal(quote().available,0);
});

test('a feasible mixed request leaves stock untouched and acceptance rechecks a new conflict',t=>{
  const {store,read,send,book,publish,quote,roomTypeId}=setup(t);
  const suite=send('room_type_save',{names:{en:'TEST suite'},productId:'suite',gender:'any',maxGuests:2}).id;
  send('suite_save',{roomTypeId:suite,roomIds:[first],label:'TEST R1'});
  publish([roomTypeId,suite]);
  const selections=[{roomTypeId,rooms:1},{roomTypeId:suite,rooms:1}];
  const ask=()=>store.submitBookingRequest({slug,from,to,guests:1,name:'TEST',contact:'test@example.invalid',selections});
  const request=ask();
  assert.equal(request.quotedTotal,32000);
  assert.deepEqual([quote().available,quote(suite).available],[2,1]);
  assert.equal(read().orders.length,0);
  book(second,middle,to);
  assert.deepEqual([quote().available,quote(suite).available],[1,1]);
  const before=read();
  assert.throws(ask,e=>e.status===400&&e.message==='room_count');
  assert.throws(()=>send('booking_request_decision',{requestId:request.id,decision:'accept'}),/inventory_conflict/);
  assert.deepEqual(read(),before);
});

for(const legacy of [true,false])test('an overdue room at acceptance keeps the '+(legacy?'single':'selection')+' inquiry pending without a partial stay',t=>{
  const {store,read,send,book,publish,quote,roomTypeId}=setup(t);
  publish();
  const request=store.submitBookingRequest({slug,from,to,guests:1,name:'TEST',contact:'test@example.invalid',
    ...(legacy?{roomTypeId}:{selections:[{roomTypeId,rooms:1}]})});
  const old=book(first,prior,from);
  send('checkin',{orderId:old.id});
  send('business_date_init',{date:from});
  const other=book(second,from,to);
  assert.equal(quote().available,0);
  const before=read();
  const accept=()=>send('booking_request_decision',{decision:'accept',requestId:request.id});
  assert.throws(accept,e=>e.status===409&&e.message==='inventory_conflict');
  assert.deepEqual(read(),before);
  send('cancel',{orderId:other.id,finalCharge:0,reason:'TEST free an unrelated room'});
  assert.equal(quote().available,1);
  assert.equal(accept().requestStatus,'accepted');
  assert.equal(quote().available,0);
  assert.equal(read().orders.find(o=>o.id===old.id).status,'checked_in');
});

test('public overnight quote observes the same arrival and departure defaults as accepting the request',t=>{
  const {publish,read,send,quote,roomTypeId}=setup(t);
  publish();
  function reserve(resourceId,start,end,clocks){
    send('create_reservation',{mode:'reserve',bookingKind:'individual',autoAssign:false,guest:'TEST timing',
      stays:[{roomTypeId,resourceId,start,end,productId:'room',gender:'any',adults:1,
        occupants:[{name:'TEST',gender:'any'}],...clocks}]});
  }
  reserve(first,prior,from,{departureTime:'15:01'});
  assert.equal(quote().available,1);
  reserve(second,to,'2028-03-03',{arrivalTime:'11:59'});
  const before=read();
  assert.equal(quote().available,0);
  assert.throws(()=>reserve(null,from,to,{}),/inventory_conflict/);
  assert.deepEqual(read(),before);
});

test('public stock requires one continuous room even when both individual nights have stock',t=>{
  const {book,publish,read,quote,roomTypeId}=setup(t);
  publish();
  book(first,from,middle);
  book(second,middle,to);
  const before=read();
  assert.equal(quote(roomTypeId,from,middle).available,1);
  assert.equal(quote(roomTypeId,middle,to).available,1);
  const result=quote();
  assert.deepEqual(result.nightly,[8000,8000]);
  assert.equal(result.total,16000);
  assert.equal(result.unknown,false);
  assert.equal(result.available,0);
  assert.throws(()=>book(null,from,to),e=>e.status===409&&e.message==='inventory_conflict');
  assert.deepEqual(read(),before);
});

test('two distinct suite options lose continuous availability when their component rooms alternate',t=>{
  const {send,book,publish,read,quote,roomTypeId}=setup(t);
  const suite=send('room_type_save',{names:{en:'TEST suite'},productId:'suite',gender:'any',maxGuests:2}).id;
  for(const room of [first,second])send('suite_save',{roomTypeId:suite,roomIds:[room],label:'TEST suite '+room});
  publish([roomTypeId,suite]);
  const other='TEST-KL',otherType=read().resources.find(r=>r.id==='TEST-KL-R1').roomTypeId;
  publish([otherType],other,'test-continuous-kl');
  book(first,from,middle);
  assert.equal(quote(suite).available,1);
  book(second,middle,to);
  assert.equal(quote(suite).available,0);
  assert.equal(quote(otherType,from,to,'test-continuous-kl').available,10);
});

test('a planned move occupies both rooms over a range without transferring the new guest',t=>{
  const {send,book,publish,quote}=setup(t);
  publish();
  const stay=book(first,from,to);
  assert.equal(quote().available,1);
  send('assign',{orderId:stay.id,resourceId:second,fromDate:middle,reason:'TEST move'});
  assert.equal(quote().available,0);
});

test('provisional placements can move for a continuous stay without saving a room assignment',t=>{
  const {book,publish,quote,read}=setup(t);
  publish();
  book(null,from,middle);
  book(second,middle,to);
  const before=read();
  assert.equal(quote().available,1);
  assert.deepEqual(read(),before);
  assert.equal(read().orders.find(o=>o.start===from).resourceId,null);
  book(null,from,to);
  assert.equal(quote().available,0);
});

test('late departure is protected on each uncovered night and not counted twice beside a fixed stay',t=>{
  const {send,book,publish,quote,roomTypeId}=setup(t);
  const old=book(first,prior,from);
  send('checkin',{orderId:old.id});
  // The next fixed arrival must predate the missed checkout. Once overdue,
  // a fresh booking may no longer reserve the occupied room.
  book(first,from,middle);
  send('business_date_init',{date:from});
  publish();
  assert.throws(()=>book(first,middle,to),e=>e.status===409&&e.message==='inventory_conflict');
  assert.equal(quote().available,1);
  assert.equal(quote(roomTypeId,middle,to).available,1);
  book(second,middle,to);
  assert.equal(quote().available,0);
});
