import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {Store} from '../server/store.js';
import {ensureNobedsTable,saveNobedsConfig} from '../server/nobeds-sync.js';
import * as adapter from '../server/nobeds-orders-sync.js';

const propertyId='TEST-KL',roomTypeId=propertyId+'-legacy-room-any',other='TEST-PG';
const before='2029-01-03',after='2029-01-05',now=Date.parse('2028-12-30T16:25:00Z');
const inbound=(order_id,extra={})=>({order_id,room_id:11,checkin:before,checkout:after,referral:'Booking.com',
 referral_order_id:'TEST-CHANNEL',name:'PRIVATE',notes:'PRIVATE',phone:'PRIVATE',total:300.50,prepay:0,status:'Cancelled',...extra});
function fixture(t,count=1){
 const store=new Store(':memory:');t.after(()=>store.close());store.seedTestProperties();const {db}=store;
 ensureNobedsTable(db);adapter.ensureNobedsOrderTables(db);
 store.integrationKey=Buffer.alloc(32,5);
 const staff=(role,propertyIds)=>store.createUser({username:'TEST-'+randomUUID(),password:randomUUID(),role,propertyIds});
 const user=staff('admin',[propertyId]);
 const replace=()=>saveNobedsConfig(store,user,{propertyId,token:randomUUID()});
 replace();
 const remap=map=>adapter.saveNobedsRoomMap(store,user,{propertyId,map});
 remap([{nobedsRoomId:11,roomTypeId}]);
 const state=()=>JSON.parse(db.prepare('SELECT body FROM properties WHERE id=?').get(propertyId).body);
 const s=state();
 for(let i=0;i<count;i++)s.orders.push({propertyId,id:'PRIVATE-ROOM-'+i,roomTypeId,resourceId:propertyId+'-R'+(i+1),
  start:before,end:after,nightly:15025,source:'booking',channelOrderId:' TEST-CHANNEL ',guest:'PRIVATE',phone:'PRIVATE',country:'PRIVATE',
  external:{provider:'smartorder',id:'PRIVATE:'+i},transactions:[{kind:'deposit_in',amount:7000},{kind:'payment',amount:5500}],status:'confirmed'});
 db.prepare('UPDATE properties SET body=? WHERE id=?').run(JSON.stringify(s),propertyId);
 const run=(rows,dryRun=true)=>adapter.runNobedsOrders(store,propertyId,{user,dryRun,now,fetchImpl:async()=>Response.json(rows)});
 const status=()=>adapter.nobedsOrdersStatus(store,user,propertyId);
 const page=(epoch,extras={},actor=user)=>adapter.nobedsReviewPage(store,actor,{propertyId,epoch,...extras});
 const snap=()=>['properties','claims','receipts','audit','notifications','booking_requests'].map(n=>db.prepare('SELECT * FROM '+n).all());
 return {run,status,page,snap,replace,remap,db,state,staff,store,user};
}

test('exact ID beyond the summary, stable page ordering and no customer fields or business writes',async t=>{
 const {run,status,page,snap,db}=fixture(t);
 const rows=Array.from({length:52},(_,i)=>inbound(710500+i));
 rows.push(inbound(7105,{status:'confirmed',checkout:'2029-01-06',total:425.75}));
 const old=snap(),report=await run(rows);
 assert.equal(report.reviews.length,50);assert.equal(report.reviewCount,53);assert.equal(report.wouldWrite,0);
 const {reviewEpoch:epoch}=status();assert(Number.isSafeInteger(epoch));
 const first=page(epoch);
 assert.equal(first.total,53);assert.equal(first.rows.length,10);
 assert.deepEqual(first.rows.map(x=>x.orderId),rows.slice(0,10).map(x=>x.order_id));
 assert.equal(page(epoch,{offset:50}).rows.length,3);
 assert.equal(page(epoch,{orderId:710}).total,0);
 const exact=page(epoch,{orderId:7105});
 assert.equal(exact.total,1);assert.deepEqual(exact.rows[0].fields,['dates','price']);
 assert.equal(exact.rows[0].current[0].amount,30050);
 assert.equal(exact.rows[0].incoming.amount,42575);
 assert.equal(exact.rows[0].current[0].resourceId,propertyId+'-R1');
 assert.doesNotMatch(JSON.stringify(db.prepare('SELECT * FROM nobeds_order_review').all()),/PRIVATE|TEST-CHANNEL|phone|external|guest|transactions|deposit_in|prepay/);
 for(const invalid of [{offset:-1},{offset:'1'},{offset:0.5},{epoch:null},{orderId:'7105'},{orderId:0},{orderId:Infinity}])
  assert.throws(()=>page(epoch,invalid),e=>e.status===400);
 assert.deepEqual(snap(),old);
});

test('same reference with multiple rooms retains every candidate and avoids charge allocation',async t=>{
 const {run,status,page,snap}=fixture(t,2);
 const old=snap();
 for(const dry of [true,false]){
  await run([inbound(7,{total:undefined})],dry);
  const [row]=page(status().reviewEpoch).rows;
  assert.equal(row.matchCount,2);assert.equal(row.current.length,2);
  assert.equal(row.incoming.amount,null);assert.deepEqual(row.fields,['cancel','multiple']);
  assert.deepEqual(snap(),old);
 }
});

test('report replacement, revision change, map change and account change invalidate the old page',async t=>{
 const {run,status,page,db,replace,remap}=fixture(t);
 await run([inbound(1)]);
 const first=status().reviewEpoch;
 await run([inbound(2)]);assert.throws(()=>page(first),e=>e.status===409);
 const second=status().reviewEpoch;assert.equal(page(second).rows[0].orderId,2);
 db.prepare('UPDATE properties SET revision=revision+1 WHERE id=?').run(propertyId);
 assert.throws(()=>page(second),e=>e.status===409);assert.equal(status().reviewEpoch,null);
 await run([inbound(3)]);const third=status().reviewEpoch;
 remap([]);assert.throws(()=>page(third),e=>e.status===409);
 remap([{nobedsRoomId:11,roomTypeId}]);
 await run([inbound(4)]);const fourth=status().reviewEpoch;
 replace();assert.throws(()=>page(fourth),e=>e.status===409);assert.equal(status().reviewEpoch,null);
});

test('only an active property administrator can read comparison details, even after the report opened',async t=>{
 const {run,status,page,staff,db}=fixture(t);
 const clerk=staff('operations',[propertyId]),elsewhere=staff('admin',[other]),otherAdmin=staff('admin',[propertyId]);
 await run([inbound(1)]);
 const epoch=status().reviewEpoch;
 for(const person of [clerk,elsewhere])assert.throws(()=>page(epoch,{},person),e=>e.status===403);
 assert.equal(page(epoch,{},otherAdmin).rows.length,1);
 db.prepare('UPDATE users SET active=0 WHERE id=?').run(otherAdmin.id);
 assert.throws(()=>page(epoch,{},otherAdmin),e=>e.status===403);
});

test('two unseen IDs for a single channel reference and contradictory repeats do not write a partial reservation',async t=>{
 const {run,status,page,snap}=fixture(t,0),old=snap();
 for(const rows of [[inbound(1,{status:'New'}),inbound(2)],[inbound(1),inbound(1,{status:'New'})]]){
  for(const dry of [true,false]){
   const r=await run(rows,dry);
   assert.equal(r.created+r.updated+(r.wouldWrite||0),0);assert.equal(r.reviewCount,2);
   assert.equal(page(status().reviewEpoch).rows[0].matchCount,0);
   assert.deepEqual(snap(),old);
  }
 }
});

test('a new report without differences retires previous projected comparison data',async t=>{
 const {run,status,page,db}=fixture(t);
 await run([inbound(17)]);const epoch=status().reviewEpoch;
 await run([]);assert.equal(status().reviewEpoch,null);
 assert.throws(()=>page(epoch),e=>e.status===409);
 assert.equal(db.prepare('SELECT COUNT(*) AS n FROM nobeds_order_review').get().n,0);
});

test('old order control panels cannot start a trial or activate imports after another administrator changes the scope',async t=>{
 const {store,user,status,run,replace,remap}=fixture(t);
 const enabled=(expectedEpoch,on=true)=>adapter.setNobedsOrdersEnabled(store,user,{propertyId,enabled:on,expectedEpoch});
 let fetched=0;
 const start=expectedEpoch=>adapter.runNobedsOrders(store,propertyId,{dryRun:true,user,expectedEpoch,fetchImpl:async()=>{fetched++;return Response.json([]);}});
 const old=status().epoch;
 await run([]);
 assert.throws(()=>enabled(old),e=>e.status===409);
 await assert.rejects(start(old),e=>e.status===409);
 const fresh=status().epoch;
 assert(enabled(fresh).enabled);assert.equal(enabled(old,false).enabled,false);
 const same=status().epoch;
 remap([]);remap([{nobedsRoomId:11,roomTypeId}]);
 await assert.rejects(start(same),e=>e.status===409);
 const prior=status().epoch;
 replace();
 assert(status().epoch>prior);assert.equal(fetched,0);
});
