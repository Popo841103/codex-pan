import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {Store} from '../server/store.js';
import {ensureNobedsTable, saveNobedsConfig, nobedsMessagingConfig, setNobedsMessagesSend} from '../server/nobeds-sync.js';
import {NobedsMessages} from '../server/nobeds-messages.js';
import {runNobedsInbox, matchOrder} from '../server/nobeds-inbox.js';

const propertyId='TEST-KL', token='synthetic_fixture_credential';
const HOTEL=4242;

function fakeNobeds(calls){
 return async(url,init={})=>{
  const route=url.pathname.split('/')[2];
  calls.push({route,method:init.method||'GET',query:Object.fromEntries(url.searchParams)});
  assert.equal(url.origin,'https://api.nobeds.com');
  let body;
  if(route==='bookings')body=[
   {order_id:9001,hotel_id:HOTEL,referral:'Booking.com',referral_order_id:'BK-777',checkin:'2026-12-10T14:00:00'},
   {order_id:9002,hotel_id:HOTEL,referral:'Airbnb',referral_order_id:'HM-NOPE',checkin:'2026-12-11T14:00:00'},
   {order_id:9003,hotel_id:HOTEL,referral:'Agoda',referral_order_id:'AG-1',checkin:'2026-12-12T14:00:00'},
  ];
  else if(route==='messages'&&(init.method||'GET')==='GET')body=[{id:1,hotel_id:HOTEL,rid:Number(url.searchParams.get('rid')),message:'Synthetic question',reply:'',created_at:'2026-12-06T01:00:00Z'}];
  else body={success:true};
  return new Response(JSON.stringify(body),{status:200});
 };
}

function setup(t,calls){
 let ref=null;
 const store=new Store(':memory:',{messagesAdapter:new NobedsMessages({},fakeNobeds(calls),pid=>ref&&nobedsMessagingConfig(ref,pid))});
 ref=store;
 store.seedTestProperties();ensureNobedsTable(store.db);store.integrationKey=Buffer.alloc(32,7);
 t.after(()=>store.close());
 store.createUser({username:'nb-admin',password:randomUUID(),role:'admin',propertyIds:[propertyId]});
 const user=store.db.prepare('SELECT id FROM users WHERE username=?').get('nb-admin');
 saveNobedsConfig(store,user,{propertyId,token});
 const row=store.db.prepare('SELECT body FROM properties WHERE id=?').get(propertyId);
 const body=JSON.parse(row.body);
 body.orders.push({id:'ord-bk',propertyId,guest:'Synthetic Guest',status:'confirmed',start:'2026-12-10',end:'2026-12-12',source:'booking',channelOrderId:'BK-777',transactions:[]});
 store.db.prepare('UPDATE properties SET body=? WHERE id=?').run(JSON.stringify(body),propertyId);
 return {store,user};
}

test('OTA 聊天：按 OTA 订单号自动关联 Booking.com 会话并收件；Agoda 和对不上的单不关联',async t=>{
 const calls=[];const {store,user}=setup(t,calls);
 const r=await runNobedsInbox(store,propertyId,{fetchImpl:fakeNobeds(calls),now:Date.parse('2026-12-06T00:00:00Z')});
 assert.deepEqual(r.errors,[]);
 assert.equal(r.linked,1);assert.equal(r.imported,1);
 assert.equal(r.unmatched.length,1);assert.equal(r.unmatched[0].channel,'airbnb');
 assert.ok(calls.every(c=>c.method==='GET'));
 assert.doesNotMatch(JSON.stringify(r),/synthetic_fixture_credential/);
 // 再跑一次不重复关联、不重复导入
 const again=await runNobedsInbox(store,propertyId,{fetchImpl:fakeNobeds(calls),now:Date.parse('2026-12-06T00:05:00Z')});
 assert.equal(again.linked,0);assert.equal(again.imported,0);
 // 收件箱里能看到，并且有未读
 const view=store.guest.read(user,propertyId,{});
 assert.equal(view.threads.length,1);assert.equal(view.threads[0].channel,'booking');assert.equal(view.threads[0].unread,1);
 assert.deepEqual(store.guest.unread(user,propertyId),{unread:1});
 assert.deepEqual(store.guest.unread({id:'nobody'},propertyId),{unread:0});
});

test('OTA 聊天：回复默认关闭，管理员打开后用设置页的令牌经 Nobeds 发出',async t=>{
 const calls=[];const {store,user}=setup(t,calls);
 await runNobedsInbox(store,propertyId,{fetchImpl:fakeNobeds(calls),now:Date.parse('2026-12-06T00:00:00Z')});
 const thread=store.db.prepare('SELECT * FROM ota_threads').get();
 const send=()=>store.guest.command(user,{key:'send-'+randomUUID().slice(0,8),expectedRevision:store.db.prepare('SELECT revision FROM ota_threads WHERE id=?').get(thread.id).revision,command:{type:'guest_send',propertyId,threadId:thread.id,body:'Synthetic reply',confirmed:true}});
 await assert.rejects(send,/messages_send_disabled/);
 setNobedsMessagesSend(store,user,{propertyId,enabled:true});
 const result=await send();
 assert.equal(result.status,'provider_accepted');
 assert.ok(calls.some(c=>c.route==='messages'&&c.method==='POST'));
});

test('matchOrder：Nobeds 自己同步来的订单按 Nobeds 订单号匹配',()=>{
 const orders=[{id:'a',external:{provider:'nobeds',orderId:9001}},{id:'b',channelOrderId:'X'}];
 assert.equal(matchOrder(orders,{order_id:9001,referral_order_id:'zzz'}).id,'a');
 assert.equal(matchOrder(orders,{order_id:1,referral_order_id:'X'}).id,'b');
 assert.equal(matchOrder(orders,{order_id:2,referral_order_id:''}),null);
});
