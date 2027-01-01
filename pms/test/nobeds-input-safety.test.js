import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeNobedsBooking,nobedsSyncCommand} from '../src/nobeds-orders.js';

const propertyId='TEST-KL',roomTypeId='TEST-KL-room',roomMap={'101':roomTypeId};
const state={roomTypes:[{propertyId,id:roomTypeId,productId:'room'}]};
const base={
  order_id:12,room_id:101,checkin:'2028-02-28T15:00:00',checkout:'2028-03-01T12:00:00',
  status:'confirmed',total:150.01,prepay:50,referral:'Booking.com',referral_order_id:'TEST-12'
};
const sync=(changes,s=state)=>nobedsSyncCommand(s,propertyId,{...base,...changes},roomMap,'synthetic-run');
function blocked(changes,code,s=state){
  const detail={externalId:'12:1',code};
  const message=JSON.stringify(changes);
  assert.deepEqual(normalizeNobedsBooking(s,propertyId,{...base,...changes},roomMap),
    {stays:[],problems:[detail]},message);
  const result=sync(changes,s);
  assert.equal(result.command,null,message);
  assert.deepEqual(result.problems,[detail],message);
  return result;
}

test('reject invalid calendar days, invalid timestamps, reverse dates and unsupported stay lengths before allocation',()=>{
  for(const checkin of ['2027-02-29','2028-02-30','2028-00-03','2028-13-01','2028-02-28oops',
    '2028-02-28T25:30:00','2028-02-28T15:60:00','2028-02-28 15:00:00bad',['2028-02-28'],null]){
    blocked({checkin},'dates');
  }
  for(const checkout of ['2028-02-27','2028-02-28','2028-02-28T23:59:59','2028-03-32','2029-03-01']){
    blocked({checkout},'dates');
  }
  const full=sync({checkin:'2028-01-01',checkout:'2029-01-01'});
  assert.equal(full.command.stays[0].nightlyRates.length,366);
});

test('keep calendar dates and first-night remainder, including the leap night and an explicit offset',()=>{
  const result=sync({checkin:'2028-02-28T23:00:00-05:00',checkout:'2028-03-01 12:00:00.000',
    total:null,price:' 150.01 ',prepay:'50.01'});
  assert.deepEqual(result.problems,[]);
  const [stay]=result.command.stays;
  assert.deepEqual(stay.nightlyRates,[{date:'2028-02-28',amount:7501},{date:'2028-02-29',amount:7500}]);
  assert.equal(stay.paid,5001);
});

test('absent totals cannot create a free stay, but a supplied zero takes priority over price',()=>{
  for(const total of [undefined,null,'','  '])blocked({total,price:undefined},'amount_missing');
  for(const total of [0,'0',' 0.00 ']){
    const result=sync({total,price:120,prepay:0});
    assert.deepEqual(result.problems,[]);
    assert.deepEqual(result.command.stays[0].nightlyRates.map(r=>r.amount),[0,0]);
  }
});

test('do not coerce malformed total, fallback price or prepayment to numbers',()=>{
  for(const value of ['TEST-not-money','0x10','1e2','-1',-1,'0.001',true,false,[],[5],{},NaN,Infinity,Number.MAX_VALUE]){
    blocked({total:value,price:150},'amount');
    blocked({total:null,price:value},'amount');
    blocked({prepay:value},'amount');
  }
  blocked({total:2000000.01},'amount');
  blocked({total:1500000,prepay:1000000.01},'amount');
  const boundary=sync({total:2000000,prepay:1000000}).command.stays[0];
  assert.deepEqual(boundary.nightlyRates.map(n=>n.amount),[100000000,100000000]);
  assert.equal(boundary.paid,100000000);
});

test('a missing prepayment cannot clear receipts on a previous mirror, but unrelated receipts do not interfere',()=>{
  const old={id:'nb-12-1',propertyId,external:{provider:'nobeds',id:'12:1',orderNum:'12'},
    transactions:[{kind:'payment',external:true,amount:5000}]};
  const existing={...state,orders:[old]},before=structuredClone(existing);
  for(const prepay of [null,undefined,'',' '])blocked({prepay},'amount_missing',existing);
  assert.deepEqual(existing,before);
  const others={...state,orders:[{...old,propertyId:'TEST-PG'},{...old,external:{...old.external,provider:'smartorder'}},
    {...old,external:{...old.external,id:'13:1',orderNum:'13'}},{...old,transactions:[{kind:'payment',amount:5000}]}]};
  assert.equal(sync({prepay:undefined},others).command.stays[0].paid,0);
  assert.equal(sync({prepay:0},existing).command.stays[0].paid,0);
});

test('an unpriced duplicate retains its cancellation and date warnings without becoming a new booking',()=>{
  const old={id:'so-1',propertyId,external:{provider:'smartorder'},source:'booking',channelOrderId:'TEST-12',
    status:'confirmed',roomTypeId,start:'2028-02-28',end:'2028-03-02',nightly:9000};
  const result=blocked({total:undefined,canceled:true},'amount_missing',{...state,orders:[old]});
  assert.deepEqual(result.duplicates,[{externalId:'12:1',existing:'so-1'}]);
  assert.deepEqual(result.reviews,[{orderId:12,fields:['cancel','dates']}]);
  const explicit=sync({total:0,canceled:true},{...state,orders:[old]});
  assert.equal(explicit.command,null);
  assert.deepEqual(explicit.reviews,[{orderId:12,fields:['cancel','dates','price']}]);
  assert.equal(sync({canceled:true}).command.stays[0].status,'cancelled');
});

test('excess prepayment is isolated for review, not silently reduced to the room total',()=>{
  blocked({total:20,prepay:40},'amount_excess');
  const old={id:'so-excess',propertyId,external:{provider:'smartorder'},source:'booking',channelOrderId:'TEST-12',
    status:'confirmed',roomTypeId,start:'2028-02-28',end:'2028-03-01',nightly:9000};
  const result=blocked({total:20,prepay:40},'amount_excess',{...state,orders:[old]});
  assert.deepEqual(result.reviews,[{orderId:12,fields:['price']}]);
  assert.equal(sync({total:20,prepay:20}).command.stays[0].paid,2000);
});

test('a cancelled local booking must not be silently recreated on a matching reference',()=>{
  const old={id:'released',propertyId,source:'booking',channelOrderId:'TEST-12',status:'cancelled',roomTypeId,
    start:'2028-02-28',end:'2028-03-01',external:{provider:'smartorder',released:true}};
  const result=sync({}, {...state,orders:[old]});
  assert.equal(result.command,null);
  assert.deepEqual(result.reviews,[{orderId:12,fields:['status']}]);
  assert.equal(sync({}, {...state,orders:[{...old,propertyId:'TEST-PG'}]}).command.stays.length,1);
});
