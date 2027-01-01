import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';
import {Store} from '../server/store.js';
import {runSmartOrderSync} from '../server/smartorder-sync.js';
import {folio} from '../src/demo-store.js';

const propertyId='TEST-KL',start='2028-03-01',end='2028-03-04';
function setup(t){
  const store=new Store(':memory:');
  t.after(()=>store.close());
  store.seedTestProperties();
  const username='TEST-integrity',user=store.createUser({username,password:randomUUID(),role:'admin',propertyIds:[propertyId]});
  const current=()=>store.db.prepare('SELECT revision,body FROM properties WHERE id=?').get(propertyId);
  const snapshot=()=>[current(),...['claims','receipts','audit'].map(table=>store.db.prepare('SELECT COUNT(*) AS n FROM '+table).get().n)];
  const write=(type,fields={})=>store.command(user,{key:randomUUID(),expectedRevision:current().revision,
    command:{propertyId,type,...fields}});
  write('business_date_init',{date:start});
  const room={roomOrderNum:'A',roomSerialNum:'R01',checkInTime:start+' 15:00:00',checkOutTime:end+' 12:00:00',
    status:40,roomTotalAmount:300};
  const detail={orderNum:'TEST-1',hotelNum:'1',totalPaidAmount:100,currency:'MYR',accomOrderInfos:[room]};
  const scan=(dryRun=false)=>runSmartOrderSync({store,username,propertyId,hotelNum:'1',since:start,until:'2028-03-31',
    now:Date.parse(start+'T00:00:00Z'),dryRun,client:{
      orderNums:async({history})=>history?[]:[detail.orderNum],detail:async()=>structuredClone(detail)
    }});
  const order=(key='A')=>JSON.parse(current().body).orders.find(o=>o.external?.id===detail.orderNum+':'+key);
  const rejectedRefresh=async()=>{
    const before=snapshot();
    const trial=await scan(true);
    assert.equal(trial.review.consistent,false);
    assert.deepEqual(snapshot(),before);
    const result=await scan();
    assert.ok(isDeepStrictEqual(snapshot(),before),'a rejected sync must preserve orders, payments, revision and write records');
    assert.equal(result.created+result.updated,0);
    assert.ok(result.errors.length+result.problems.length,'a rejected sync must surface the conflict');
  };
  return {room,detail,scan,order,write,rejectedRefresh,snapshot};
}

test('a missing checked-out sibling cannot cause the parent payment to be allocated a second time',async t=>{
  const h=setup(t);
  h.room.status=80;
  const other={...h.room,roomOrderNum:'B',roomSerialNum:'R02',status:40};
  h.detail.accomOrderInfos.push(other);
  assert.equal((await h.scan()).created,2);
  assert.deepEqual([folio(h.order()).paid,folio(h.order('B')).paid],[10000,0]);
  h.detail.accomOrderInfos=[other];
  await h.rejectedRefresh();
  assert.deepEqual([folio(h.order()).paid,folio(h.order('B')).paid],[10000,0]);
});

test('a revised in-house arrival cannot free a room already occupied on the original first night',async t=>{
  const h=setup(t);
  assert.equal((await h.scan()).created,1);
  h.write('checkin',{orderId:h.order().id,date:start});
  h.room.status=70;
  h.room.checkInTime='2028-03-02 15:00:00';
  await h.rejectedRefresh();
  assert.equal(h.order().status,'checked_in');
  assert.equal(h.order().start,start);
  assert.throws(()=>h.write('create',{resourceId:'TEST-KL-R1',productId:'room',guest:'TEST',gender:'any',
    start,end:'2028-03-02',nightly:10000}),e=>e.status===409&&e.message==='inventory_conflict');
});

test('a mirror rate change cannot put a closed split folio out of balance with its bills',async t=>{
  const h=setup(t);
  h.detail.totalPaidAmount=300;
  assert.equal((await h.scan()).created,1);
  const orderId=h.order().id;
  h.write('settle_split',{orderId,bills:['A','B'].map(label=>({label,charge:15000,paid:15000}))});
  for(const bill of h.order().splitBills)h.write('settle_bill',{orderId,billId:bill.id});
  assert.equal(h.order().folioClosed,true);
  h.room.roomTotalAmount=450;
  await h.rejectedRefresh();
  const stay=h.order();
  assert.equal(folio(stay).due,0);
  assert.equal(stay.splitBills.reduce((total,b)=>total+b.charge,0),folio(stay).charge);
});

test('a cancellation after arrival records only the conflict, retaining dates, charges and paid receipts',async t=>{
  const h=setup(t);
  assert.equal((await h.scan()).created,1);
  h.write('checkin',{orderId:h.order().id,date:start});
  const before=h.order(),original=h.snapshot();
  h.room.status=50;
  h.room.checkOutTime='2028-03-03 10:00:00';
  h.room.roomTotalAmount=0;
  h.detail.totalPaidAmount=0;
  const trial=await h.scan(true);
  assert.equal(trial.review.consistent,false);
  assert.deepEqual(h.snapshot(),original);
  assert.equal((await h.scan()).updated,1);
  const after=h.order();
  assert.equal(after.status,'checked_in');
  assert.equal(after.external.conflict,'cancelled_after_checkin');
  assert.deepEqual([folio(after).charge,folio(after).paid],[30000,10000]);
  for(const field of ['start','end','arrivalTime','departureTime','resourceId','nightlyRates','transactions'])
    assert.deepEqual(after[field],before[field],field);
  const marked=h.snapshot();
  assert.equal((await h.scan()).unchanged,1);
  assert.deepEqual(h.snapshot(),marked);
});

test('cancelling one occupied room cannot transfer the protected receipt to a sibling',async t=>{
  const h=setup(t);
  h.detail.accomOrderInfos.push({...h.room,roomOrderNum:'B',roomSerialNum:'R02'});
  assert.equal((await h.scan()).created,2);
  h.write('checkin',{orderId:h.order().id,date:start});
  const sibling=h.order('B');
  h.room.status=50;
  h.room.roomTotalAmount=0;
  assert.equal((await h.scan()).updated,1);
  assert.equal(h.order().external.conflict,'cancelled_after_checkin');
  assert.deepEqual(h.order('B'),sibling);
  assert.equal(folio(h.order()).paid,10000);
  assert.equal((await h.scan(true)).review.consistent,false);
});

test('an audited night stays fixed on refresh, and changing a note does not move the receipt to a new business day',async t=>{
  const h=setup(t);
  await h.scan();
  h.write('checkin',{orderId:h.order().id,date:start});
  h.room.status=70;
  h.write('night_audit');
  const prior=h.order().transactions;
  h.room.roomTotalAmount=450;
  await h.rejectedRefresh();
  h.room.roomTotalAmount=300;
  h.detail.remark='TEST updated';
  assert.equal((await h.scan()).updated,1);
  assert.deepEqual(h.order().transactions,prior);
  assert.equal(h.order().notes,'TEST updated');
});

test('an open split also blocks a changed payment and an in-house clock cannot move the occupied boundary',async t=>{
  const h=setup(t);
  await h.scan();
  const orderId=h.order().id;
  h.write('checkin',{orderId,date:start});
  h.room.checkInTime=start+' 16:30:00';
  await h.rejectedRefresh();
  h.room.checkInTime=start+' 15:00:00';
  h.write('settle_split',{orderId,bills:[{label:'A',charge:15000,paid:10000},{label:'B',charge:15000,paid:0}]});
  h.detail.totalPaidAmount=135;
  await h.rejectedRefresh();
  h.detail.totalPaidAmount=100;
  assert.equal((await h.scan()).unchanged,1);
});

test('contradictory or partial nightly details require review before replacing a known charge',async t=>{
  const h=setup(t);
  assert.equal((await h.scan()).created,1);
  const dates=[start,'2028-03-02','2028-03-03'];
  for(const entries of [dates.map(date=>({date,rate:0})),[{date:start,rate:175}],
    [...dates,end].map(date=>({date,rate:100}))]){
    h.room.roomRateDetails=entries;
    await h.rejectedRefresh();
  }
  h.room.roomRateDetails=dates.map((date,i)=>({date,rate:[80,140,80][i]}));
  assert.equal((await h.scan()).updated,1);
  assert.deepEqual(h.order().nightlyRates.map(n=>n.amount),[8000,14000,8000]);
});

test('changing only the order of rooms cannot silently move an existing parent receipt',async t=>{
  const h=setup(t);
  h.detail.accomOrderInfos.push({...h.room,roomOrderNum:'B',roomSerialNum:'R02'});
  assert.equal((await h.scan()).created,2);
  h.detail.accomOrderInfos.reverse();
  await h.rejectedRefresh();
  assert.deepEqual([folio(h.order()).paid,folio(h.order('B')).paid],[10000,0]);
  h.detail.accomOrderInfos.reverse();
  assert.equal((await h.scan(true)).review.consistent,true);
});
