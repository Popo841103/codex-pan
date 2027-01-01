import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {Store} from '../server/store.js';
import {ensureNobedsTable, saveNobedsConfig} from '../server/nobeds-sync.js';
import {ensureNobedsOrderTables, saveNobedsRoomMap, setNobedsOrdersEnabled, runNobedsOrders, nobedsOrdersStatus} from '../server/nobeds-orders-sync.js';
import {normalizeNobedsBooking, nobedsStatus} from '../src/nobeds-orders.js';

const propertyId='TEST-KL', ROOM='TEST-KL-legacy-room-any', now=Date.parse('2026-12-06T00:00:00Z');
let bookings=[];
const fetchImpl=async url=>{assert.equal(url.origin,'https://api.nobeds.com');assert.equal(url.pathname.split('/')[2],'bookings');return new Response(JSON.stringify(bookings),{status:200});};
const bk=(o)=>({order_id:501,hotel_id:9,room_id:101,name:'Synthetic Guest',email:'g@example.invalid',phone:'',checkin:'2026-12-10T14:00:00',checkout:'2026-12-12T12:00:00',price:300,total:300,prepay:300,status:'confirmed',referral:'Booking.com',referral_order_id:'BDC-111',...o});

function setup(t){
 const store=new Store(':memory:');store.seedTestProperties();ensureNobedsTable(store.db);ensureNobedsOrderTables(store.db);store.integrationKey=Buffer.alloc(32,5);
 t.after(()=>store.close());
 store.createUser({username:'nb-admin',password:randomUUID(),role:'admin',propertyIds:[propertyId]});
 const user=store.db.prepare('SELECT id FROM users WHERE username=?').get('nb-admin');
 saveNobedsConfig(store,user,{propertyId,token:'synthetic_fixture_credential'});
 return {store,user,orders:()=>store.read(user).orders.filter(o=>o.external?.provider==='nobeds')};
}

test('normalize：房型映射、按晚拆价、渠道、取消状态',()=>{
 const state={roomTypes:[{id:ROOM,propertyId,productId:'room',gender:'any'}]};
 const {stays,problems}=normalizeNobedsBooking(state,propertyId,bk(),{'101':ROOM});
 assert.deepEqual(problems,[]);assert.equal(stays[0].source,'booking');assert.deepEqual(stays[0].nightlyRates.map(r=>r.amount),[15000,15000]);
 assert.equal(stays[0].collection,'channel');assert.equal(stays[0].channelOrderId,'BDC-111');
 assert.equal(normalizeNobedsBooking(state,propertyId,bk({room_id:999}),{'101':ROOM}).problems[0].code,'room_type');
 assert.equal(nobedsStatus({status:'Canceled'}),'cancelled');assert.equal(nobedsStatus({canceled:1,status:'New'}),'cancelled');assert.equal(nobedsStatus({status:'New'}),'confirmed');
});

test('导入：要先配房型映射才能打开；试运行不写；新单、改单、取消依次写进 JOVIAN',async t=>{
 const {store,user,orders}=setup(t);
 assert.throws(()=>setNobedsOrdersEnabled(store,user,{propertyId,enabled:true}),/nobeds_map_required/);
 saveNobedsRoomMap(store,user,{propertyId,map:[{nobedsRoomId:101,roomTypeId:ROOM}]});
 setNobedsOrdersEnabled(store,user,{propertyId,enabled:true});
 bookings=[bk(),bk({order_id:502,room_id:999,referral_order_id:'BDC-222'})];
 const dry=await runNobedsOrders(store,propertyId,{dryRun:true,user,fetchImpl,now});
 assert.equal(dry.wouldWrite,1);assert.equal(dry.problems.length,1);assert.equal(orders().length,0);
 const r=await runNobedsOrders(store,propertyId,{fetchImpl,now});
 assert.deepEqual(r.errors,[]);assert.equal(r.created,1);
 let o=orders()[0];assert.equal(o.id,'nb-501-1');assert.equal(o.source,'booking');assert.equal(o.end,'2026-12-12');assert.equal(o.resourceId,null);
 assert.equal(nobedsOrdersStatus(store,user,propertyId).report.created,1);
 bookings=[bk({checkout:'2026-12-13T12:00:00',total:450,price:450,prepay:450})];
 assert.equal((await runNobedsOrders(store,propertyId,{fetchImpl,now:now+60000})).updated,1);
 assert.equal(orders()[0].end,'2026-12-13');
 assert.equal((await runNobedsOrders(store,propertyId,{fetchImpl,now:now+120000})).unchanged,1);
 bookings=[bk({checkout:'2026-12-13T12:00:00',total:450,prepay:450,status:'Canceled'})];
 await runNobedsOrders(store,propertyId,{fetchImpl,now:now+180000});
 assert.equal(orders()[0].status,'cancelled');
});

test('过渡期：同一张 OTA 单已从 SmartOrder 镜像进来，就不重复建单',async t=>{
 const {store,user,orders}=setup(t);
 saveNobedsRoomMap(store,user,{propertyId,map:[{nobedsRoomId:101,roomTypeId:ROOM}]});setNobedsOrdersEnabled(store,user,{propertyId,enabled:true});
 const body=JSON.parse(store.db.prepare('SELECT body FROM properties WHERE id=?').get(propertyId).body);
 body.orders.push({id:'so-x',propertyId,guest:'Synthetic Guest',status:'confirmed',start:'2026-12-10',end:'2026-12-12',source:'booking',channelOrderId:'BDC-111',roomTypeId:ROOM,external:{provider:'smartorder',id:'X:1'},transactions:[]});
 store.db.prepare('UPDATE properties SET body=? WHERE id=?').run(JSON.stringify(body),propertyId);
 bookings=[bk()];
 const r=await runNobedsOrders(store,propertyId,{fetchImpl,now});
 assert.equal(r.created,0);assert.deepEqual(r.duplicates,[{orderId:501,existing:'so-x'}]);assert.equal(orders().length,0);
 assert.equal(r.reviewCount,0);assert.deepEqual(r.reviews,[]);
});

function duplicateFixture(t,others=[]){
 const {store,user}=setup(t);
 saveNobedsRoomMap(store,user,{propertyId,map:[{nobedsRoomId:101,roomTypeId:ROOM},
   {nobedsRoomId:102,roomTypeId:'TEST-KL-legacy-bed-female'}]});
 setNobedsOrdersEnabled(store,user,{propertyId,enabled:true});
 const snapshot=()=>store.db.prepare('SELECT body,revision FROM properties WHERE id=?').get(propertyId);
 const body=JSON.parse(snapshot().body);
 const base={id:'so-x',propertyId,guest:'Synthetic Guest',status:'confirmed',start:'2026-12-10',end:'2026-12-12',
   source:'booking',channelOrderId:' BDC-111 ',roomTypeId:ROOM,external:{provider:'smartorder',id:'X:1',released:true},
   nightly:14000,nightlyRates:[{date:'2026-12-10',amount:14000},{date:'2026-12-11',amount:16000}],
   transactions:[{kind:'payment',amount:3100},{kind:'deposit_in',amount:10000}]};
 body.orders.push(base,...others.map((patch,i)=>({...base,id:'test-'+i,...patch})));
 store.db.prepare('UPDATE properties SET body=? WHERE id=?').run(JSON.stringify(body),propertyId);
 return {snapshot,run:dryRun=>runNobedsOrders(store,propertyId,{dryRun,user,fetchImpl,now}),
   saved:()=>nobedsOrdersStatus(store,user,propertyId).report};
}

test('duplicate changes are review-only in preview and sync, including released stays and payments',async t=>{
 const {run,snapshot,saved}=duplicateFixture(t,[{propertyId:'TEST-PG'},{source:'agoda'},{status:'cancelled'},
   {external:{provider:'nobeds'}},{channelOrderId:'BDC-222',external:null,nightlyRates:undefined,nightly:15000}]);
 const before=snapshot();
 bookings=[bk({prepay:0}),bk({order_id:502,canceled:true}),bk({order_id:503,checkout:'2026-12-13',room_id:102,status:'checked in',total:450}),
   bk({order_id:504,total:undefined,price:undefined}),bk({order_id:505,referral_order_id:'BDC-222',total:305}),
   bk({order_id:506,total:'',price:undefined}),bk({order_id:507,total:0})];
 for(const dry of [true,false]){
   const r=await run(dry);
   assert.deepEqual(r.reviews,[{orderId:502,fields:['cancel']},{orderId:503,fields:['dates','roomType','status','price']},
     {orderId:505,fields:['price']},{orderId:507,fields:['price']}]);
   assert.equal(r.reviewCount,4);
   assert.deepEqual(r.duplicates,bookings.map(b=>({orderId:b.order_id,existing:b.order_id===505?'test-4':'so-x'})));
   assert.deepEqual(saved().reviews,r.reviews);
   assert.equal(r.wouldWrite||0,0);assert.equal(r.created+r.updated,0);
   assert.deepEqual(snapshot(),before);
 }
});

test('multiple matching stays are ambiguous, with independent review count and no first-stay comparisons',async t=>{
 const {run,snapshot,saved}=duplicateFixture(t,[{external:null}]);
 const before=snapshot();
 bookings=Array.from({length:52},(_,i)=>bk({order_id:601+i,room_id:102,total:42,canceled:i===0}));
 const r=await run(false);
 assert.equal(r.reviewCount,52);assert.equal(r.reviews.length,50);
 assert.deepEqual(r.reviews,bookings.slice(0,50).map((b,i)=>({orderId:b.order_id,fields:i===0?['cancel','multiple']:['multiple']})));
 assert.equal(r.duplicates.length,50);assert.deepEqual(r.duplicates[0],{orderId:601,existing:'so-x'});
 assert.equal(saved().reviewCount,52);assert.deepEqual(snapshot(),before);
});

test('incomplete or malformed legacy schedules never turn a review into a price estimate or stop the run',async t=>{
 const {run,snapshot}=duplicateFixture(t,[
   {channelOrderId:'BDC-222',nightlyRates:[{date:'2026-12-10',amount:10000}]},
   {channelOrderId:'BDC-333',start:'2026-12-10T00:00:00Z',nightlyRates:[
     {date:'2026-12-10T00:00:00Z',amount:10000},{date:'2026-12-11',amount:10000}]}
 ]);
 const before=snapshot();
 bookings=[bk({referral_order_id:'BDC-222'}),bk({order_id:502,referral_order_id:'BDC-333'}),bk({order_id:503,status:'checked out'})];
 const r=await run(true);
 assert.deepEqual(r.reviews,[{orderId:502,fields:['dates']},{orderId:503,fields:['status']}]);
 assert.equal(r.reviewCount,2);assert.deepEqual(snapshot(),before);
});
