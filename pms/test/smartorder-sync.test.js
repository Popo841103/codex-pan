import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {seed,apply,nightAuditExceptions,folio,externalSyncLog} from '../src/demo-store.js';
import {normalizeOrder,syncCommand,stayStatus} from '../src/smartorder-sync.js';
import {Store} from '../server/store.js';
import {SmartOrderClient,runSmartOrderSync} from '../server/smartorder-sync.js';
const propertyId='TEST-KL';let seq=0;
const send=(s,type,extra={})=>apply(s,{propertyId,id:'so-t-'+(++seq),at:'2026-11-20T03:00:00Z',date:'2026-11-20',type,...extra});
// 合成数据，不含任何真实客人信息。
const room=(over={})=>({roomOrderNum:1,roomTypeCode:11,roomTypeName:'Synthetic Type',roomCode:21,roomSerialNum:'R01',checkInTime:'2026-11-25 15:00:00',checkOutTime:'2026-11-27 12:00:00',checkInType:1,status:40,roomTotalAmount:400,
 roomRateDetails:[{date:'2026-11-25',rate:180},{date:'2026-11-26',rate:220}],guestInfo:[{guestType:1,guestName:'Test Guest',phone:'+60 12-000 0000',email:'guest@example.com'}],...over});
const order=(over={})=>({hotelNum:1,orderNum:'SO1001',orderCreateTime:'2026-11-10 10:00:00',channelOrderNums:['BK-TEST-1'],reserveName:'Test Booker',reservePhone:'',channelCode:3,channelName:'Booking.com',payType:1,reserveStatus:2,currency:'MYR',totalReserveAmount:400,totalPaidAmount:400,remark:'late arrival',accomOrderInfos:[room()],paymentInfo:[],...over});
const sync=(s,detail)=>{const {command}=syncCommand(s,propertyId,detail,'run-test');return send(s,'external_sync',command);};
const mirror=(s,id='SO1001:1')=>s.orders.find(o=>o.external?.id===id);

test('翻译 SmartOrder 订单：每晚房价、状态、渠道、已付分摊；房型对不上的只报告不写入',()=>{
 const s=seed();
 assert.equal(stayStatus({status:70}),'checked_in');assert.equal(stayStatus({},{reserveStatus:4}),'cancelled');
 const two=order({totalPaidAmount:500,accomOrderInfos:[room(),room({roomOrderNum:2,roomSerialNum:'R02',roomRateDetails:[],roomTotalAmount:301.01})]});
 const {stays,problems}=normalizeOrder(s,propertyId,two);
 assert.deepEqual(problems,[]);
 assert.deepEqual(stays[0].nightlyRates.map(r=>r.amount),[18000,22000]);
 assert.deepEqual(stays[1].nightlyRates.map(r=>r.amount),[15051,15050]); // 均分，余数落第一晚
 assert.deepEqual(stays.map(x=>x.paid),[40000,10000]);
 assert.equal(stays[0].source,'booking');assert.equal(stays[0].collection,'channel');assert.equal(stays[0].resourceId,'TEST-KL-R1');
 const bad=normalizeOrder(s,propertyId,order({accomOrderInfos:[room({roomSerialNum:'NOPE',roomTypeName:'Unknown Type'})]}));
 assert.equal(bad.stays.length,0);assert.equal(bad.problems[0].code,'room_type');
});

test('镜像订单：新增 → 改期更新 → 无变化不推进 → 取消；已付按 SmartOrder 净额',()=>{
 let s=send(seed(),'business_date_init',{date:'2026-11-20'});
 s=sync(s,order());
 let o=mirror(s);
 assert.equal(o.status,'confirmed');assert.equal(o.locked,false);assert.equal(o.channelOrderId,'BK-TEST-1');assert.equal(folio(o).charge,40000);assert.equal(folio(o).due,0);
 assert.equal(externalSyncLog(s,propertyId)[0].created,1);
 assert.throws(()=>sync(s,order()),/external_unchanged/);
 s=sync(s,order({totalPaidAmount:100,accomOrderInfos:[room({checkOutTime:'2026-11-28 12:00:00',roomTotalAmount:600,roomRateDetails:[]})]}));
 o=mirror(s);assert.equal(o.end,'2026-11-28');assert.equal(folio(o).charge,60000);assert.equal(folio(o).paid,10000);
 assert.equal(o.transactions.filter(t=>t.external).length,1);
 s=sync(s,order({accomOrderInfos:[room({status:50})],reserveStatus:4}));
 assert.equal(mirror(s).status,'cancelled');assert.equal(s.orders.filter(o=>o.external).length,1);
});

test('镜像订单：改期/改价/取消仍锁定，只能在 SmartOrder 改；夜审不把它列为异常',()=>{
 let s=send(seed(),'business_date_init',{date:'2026-11-26'});
 s=sync(s,order());
 const id=mirror(s).id;
 for(const [type,extra] of [['edit',{start:'2026-11-25',end:'2026-11-29',nightly:100}],['cancel',{reason:'x'}]])
  assert.throws(()=>send(s,type,{orderId:id,...extra}),/external_locked/,type);
 assert.equal(nightAuditExceptions(s,'2026-11-26',()=>false).filter(r=>r.orderId===id).length,0);
 // 本地订单不受影响
 s=send(s,'create',{guest:'Local Guest',productId:'room',gender:'any',start:'2026-12-01',end:'2026-12-02',resourceId:'TEST-KL-R2'});
 assert.ok(s.orders.some(o=>o.guest==='Local Guest'&&!o.external));
});

test('镜像订单：前台在 JOVIAN 办入住、收款、同房型换房；不同房型拒绝',()=>{
 let s=send(seed(),'business_date_init',{date:'2026-11-25'});
 s=sync(s,order({totalPaidAmount:0}));
 const id=mirror(s).id;
 assert.throws(()=>send(s,'assign',{orderId:id,resourceId:'TEST-KL-B1'}),/external_room_type/);
 s=send(s,'assign',{orderId:id,resourceId:'TEST-KL-R3'});
 assert.equal(mirror(s).resourceId,'TEST-KL-R3');assert.equal(mirror(s).localRoom,true);
 s=send(s,'checkin',{orderId:id,date:'2026-11-25'});
 assert.equal(mirror(s).status,'checked_in');
 s=send(s,'payment',{orderId:id,kind:'payment',amount:5000,method:'cash'});
 assert.equal(folio(mirror(s)).paid,5000);
});

test('同步不覆盖前台已办的事：状态不倒退、本地房间和收款保留；入住后 SmartOrder 取消只标冲突',()=>{
 let s=send(seed(),'business_date_init',{date:'2026-11-25'});
 s=sync(s,order({totalPaidAmount:0}));
 const id=mirror(s).id;
 s=send(s,'assign',{orderId:id,resourceId:'TEST-KL-R3'});
 s=send(s,'checkin',{orderId:id,date:'2026-11-25'});
 s=send(s,'payment',{orderId:id,kind:'payment',amount:5000,method:'cash'});
 // SmartOrder 还是“已确认”，但客人改了备注、延住一晚
 s=sync(s,order({totalPaidAmount:0,remark:'changed',accomOrderInfos:[room({checkOutTime:'2026-11-28 12:00:00',roomTotalAmount:600,roomRateDetails:[]})]}));
 let o=mirror(s);
 assert.equal(o.status,'checked_in');assert.equal(o.resourceId,'TEST-KL-R3');assert.equal(o.end,'2026-11-28');assert.equal(folio(o).paid,5000);
 // 入住后 SmartOrder 取消：不取消，只标冲突
 s=sync(s,order({totalPaidAmount:0,reserveStatus:4,accomOrderInfos:[room({status:50,checkOutTime:'2026-11-28 12:00:00',roomTotalAmount:600,roomRateDetails:[]})]}));
 o=mirror(s);
 assert.equal(o.status,'checked_in');assert.equal(o.external.conflict,'cancelled_after_checkin');
 // 没入住的单，SmartOrder 取消照常取消
 s=sync(s,order({orderNum:'SO2002',channelOrderNums:['BK-TEST-2'],accomOrderInfos:[room({roomSerialNum:'R04'})]}));
 s=sync(s,order({orderNum:'SO2002',channelOrderNums:['BK-TEST-2'],reserveStatus:4,accomOrderInfos:[room({roomSerialNum:'R04',status:50})]}));
 assert.equal(mirror(s,'SO2002:1').status,'cancelled');
});

test('停用 SmartOrder：镜像订单转为本地订单后可改期、取消，同步不再改它；需确认口令',()=>{
 let s=send(seed(),'business_date_init',{date:'2026-11-20'});
 s=sync(s,order());
 assert.throws(()=>send(s,'external_release',{provider:'smartorder'}),/input/);
 s=send(s,'external_release',{provider:'smartorder',confirm:'RELEASE'});
 const o=mirror(s);assert.equal(o.external.released,true);
 assert.throws(()=>send(s,'external_release',{provider:'smartorder',confirm:'RELEASE'}),/external_unchanged/);
 // SmartOrder 那边改了，也不再覆盖
 assert.throws(()=>sync(s,order({accomOrderInfos:[room({checkOutTime:'2026-11-28 12:00:00',roomTotalAmount:600,roomRateDetails:[]})]})),/external_unchanged/);
 s=send(s,'edit',{orderId:o.id,guest:'Test Guest',start:'2026-11-25',end:'2026-11-29',nightly:10000,source:'booking'});
 assert.equal(mirror(s).end,'2026-11-29');
 s=send(s,'cancel',{orderId:o.id,reason:'Synthetic',finalCharge:0});assert.equal(mirror(s).status,'cancelled');
});

test('服务端：自动同步开着时不能转为本地订单',async t=>{
 const store=new Store(':memory:');store.seedTestProperties();t.after(()=>store.close());
 const admin=store.createUser({username:'boss',password:'TEST boss password',role:'admin',propertyIds:[propertyId]});
 const {ensureSmartOrderTable}=await import('../server/smartorder-sync.js');ensureSmartOrderTable(store.db);
 store.db.prepare("INSERT INTO smartorder_config(property_id,client_id,secret,hotel_num,enabled,user_id,since,updated_at) VALUES(?,?,?,?,1,?,?,?)").run(propertyId,'c','x','1',admin.id??store.db.prepare("SELECT id FROM users WHERE username='boss'").get().id,'2026-11-01','2026-12-01');
 const user={id:store.db.prepare("SELECT id FROM users WHERE username='boss'").get().id};
 assert.throws(()=>store.command(user,{key:'release-test-1',expectedRevision:0,command:{type:'external_release',propertyId,provider:'smartorder',confirm:'RELEASE'}}),/sync_enabled/);
});

function fakeApi(details,{secretSeen}={}){
 const calls=[];let tokens=0;
 const fetch=async(url,init)=>{
  calls.push(url.replace('https://openapi.smartorder.ai',''));
  const json=b=>({ok:true,status:200,json:async()=>b});
  if(url.endsWith('/auth/token')){tokens++;if(secretSeen)secretSeen.push(init.body);return json({access_token:'tok-'+tokens,expires_in:1800,token_type:'Bearer'});}
  const body=JSON.parse(init.body);
  if(url.endsWith('/order/search'))return json({code:'1',data:{pageNum:body.pageNum,pages:1,boolLastPage:true,list:Object.keys(details)}});
  if(url.endsWith('/order/search/history'))return json({code:'1',data:{pageNum:1,pages:1,boolLastPage:true,list:[]}});
  if(url.endsWith('/order/detail'))return json({code:'1',data:details[body.orderNum]});
  return {ok:false,status:404,json:async()=>({})};
 };
 return {fetch,calls,tokens:()=>tokens};
}

test('服务端同步：只调用查询接口；试运行不写入；正式运行写入；再跑一次无变化不推进版本',async t=>{
 const store=new Store(':memory:');store.seedTestProperties();t.after(()=>store.close());
 store.createUser({username:'sync-bot',password:'TEST sync password 123',role:'admin',propertyIds:[propertyId]});
 const seen=[];const api=fakeApi({SO1001:order(),SO1002:order({orderNum:'SO1002',accomOrderInfos:[room({roomSerialNum:'NOPE',roomTypeName:'Unknown'})]})},{secretSeen:seen});
 const client=new SmartOrderClient({clientId:'test-client',clientSecret:'TEST-SECRET-NOT-REAL',fetch:api.fetch});
 const args={store,client,username:'sync-bot',propertyId,hotelNum:'1',now:Date.parse('2026-12-01T00:00:00Z')};
 const dry=await runSmartOrderSync({...args,dryRun:true});
 assert.equal(dry.orders,2);assert.equal(dry.stays,1);assert.equal(dry.problems.length,1);
 assert.equal(store.db.prepare('SELECT revision FROM properties WHERE id=?').get(propertyId).revision,0);
 const first=await runSmartOrderSync(args);
 assert.equal(first.created,1);assert.deepEqual(first.errors,[]);
 const rev=store.db.prepare('SELECT revision FROM properties WHERE id=?').get(propertyId).revision;
 const second=await runSmartOrderSync({...args,now:args.now+60000});
 assert.equal(second.unchanged,1);assert.equal(store.db.prepare('SELECT revision FROM properties WHERE id=?').get(propertyId).revision,rev);
 assert.ok(api.calls.every(p=>['/auth/token','/pms/api/v3/order/search','/pms/api/v3/order/search/history','/pms/api/v3/order/detail'].includes(p)));
 assert.equal(api.tokens(),1); // token 30 分钟内复用
 assert.ok(!JSON.stringify([dry,first,second]).includes('TEST-SECRET-NOT-REAL'));
 assert.ok(seen[0].includes('grant_type=client_credentials'));
 const read=store.read({id:store.db.prepare("SELECT id FROM users WHERE username='sync-bot'").get().id});
 assert.equal(read.orders.filter(o=>o.external).length,1);assert.equal(read.externalSyncs.length,1);
});

test('服务端同步：SmartOrder 里两张单互换房间，不漏单；下一轮固定到新房间',async t=>{
 const store=new Store(':memory:');store.seedTestProperties();t.after(()=>store.close());
 store.createUser({username:'sync-bot',password:'TEST sync password 123',role:'admin',propertyIds:[propertyId]});
 const details={SO1:order({orderNum:'SO1',accomOrderInfos:[room({roomSerialNum:'R01'})]}),SO2:order({orderNum:'SO2',channelOrderNums:['BK-TEST-2'],accomOrderInfos:[room({roomSerialNum:'R02'})]})};
 const api=fakeApi(details);
 const client=new SmartOrderClient({clientId:'test-client',clientSecret:'TEST-SECRET-NOT-REAL',fetch:api.fetch});
 const args={store,client,username:'sync-bot',propertyId,hotelNum:'1',now:Date.parse('2026-12-01T00:00:00Z')};
 assert.deepEqual((await runSmartOrderSync(args)).errors,[]);
 details.SO1=order({orderNum:'SO1',accomOrderInfos:[room({roomSerialNum:'R02'})]});
 details.SO2=order({orderNum:'SO2',channelOrderNums:['BK-TEST-2'],accomOrderInfos:[room({roomSerialNum:'R01'})]});
 const swap=await runSmartOrderSync({...args,now:args.now+60000});
 assert.deepEqual(swap.errors,[]);assert.equal(swap.floating.length,1);
 const user={id:store.db.prepare("SELECT id FROM users WHERE username='sync-bot'").get().id};
 const room_=(id)=>{const st=store.read(user);const o=st.orders.find(o=>o.external?.id===id+':1');return st.resources.find(r=>r.id===o.resourceId)?.label??null;};
 assert.equal(room_('SO2'),'R01');
 const again=await runSmartOrderSync({...args,now:args.now+120000});
 assert.deepEqual(again.errors,[]);assert.equal(again.floating.length,0);
 assert.equal(room_('SO1'),'R02');assert.equal(room_('SO2'),'R01');
});

test('服务端同步：房型满了的单自动放进订单盒子，不占房、不漏单；同步不把它排回房间',async t=>{
 const store=new Store(':memory:');store.seedTestProperties();t.after(()=>store.close());
 store.createUser({username:'sync-bot',password:'TEST sync password 123',role:'admin',propertyIds:[propertyId]});
 const st0=store.read({id:store.db.prepare("SELECT id FROM users WHERE username='sync-bot'").get().id});
 const rooms=st0.resources.filter(r=>r.propertyId===propertyId&&r.productId==='room').map(r=>r.label);
 const details={};
 rooms.forEach((label,i)=>{details['SO'+i]=order({orderNum:'SO'+i,channelOrderNums:['BK-'+i],accomOrderInfos:[room({roomSerialNum:label})]});});
 details.SOX=order({orderNum:'SOX',channelOrderNums:['BK-X'],channelName:'Airbnb',accomOrderInfos:[room({roomSerialNum:rooms[0]})]});
 const api=fakeApi(details);
 const client=new SmartOrderClient({clientId:'test-client',clientSecret:'TEST-SECRET-NOT-REAL',fetch:api.fetch});
 const args={store,client,username:'sync-bot',propertyId,hotelNum:'1',now:Date.parse('2026-12-01T00:00:00Z')};
 const r=await runSmartOrderSync(args);
 assert.deepEqual(r.errors,[]);assert.equal(r.boxed.length,1);assert.equal(r.boxed[0].orderNum,'SOX');
 const user={id:store.db.prepare("SELECT id FROM users WHERE username='sync-bot'").get().id};
 let x=store.read(user).orders.find(o=>o.external?.id==='SOX:1');
 assert.equal(x.inventoryStatus,'boxed');assert.equal(x.resourceId,null);
 details.SOX=order({orderNum:'SOX',channelOrderNums:['BK-X'],channelName:'Airbnb',remark:'changed',accomOrderInfos:[room({roomSerialNum:rooms[0]})]});
 const again=await runSmartOrderSync({...args,now:args.now+60000});
 assert.deepEqual(again.errors,[]);
 x=store.read(user).orders.find(o=>o.external?.id==='SOX:1');
 assert.equal(x.inventoryStatus,'boxed');assert.equal(x.resourceId,null);assert.equal(x.notes,'changed');
});

test('镜像订单可以手动放进订单盒子，再同步也留在盒子里',()=>{
 let s=send(seed(),'business_date_init',{date:'2026-11-20'});
 s=sync(s,order());const id=mirror(s).id;
 s=send(s,'box_stays',{orderIds:[id],reason:'Synthetic box'});
 assert.equal(mirror(s).inventoryStatus,'boxed');
 s=sync(s,order({remark:'x'}));
 assert.equal(mirror(s).inventoryStatus,'boxed');assert.equal(mirror(s).resourceId,null);
});

test('服务端同步：401 自动换 token 重试一次；缺凭证直接报错',async()=>{
 let n=0;const fetch=async url=>{if(url.endsWith('/auth/token'))return {ok:true,status:200,json:async()=>({access_token:'t'+(++n),expires_in:1800})};
  return n<2?{ok:false,status:401,json:async()=>({})}:{ok:true,status:200,json:async()=>({code:'1',data:{list:[],boolLastPage:true}})};};
 const c=new SmartOrderClient({clientId:'a',clientSecret:'b',fetch});
 assert.deepEqual(await c.orderNums({hotelNum:1,beginDate:'2026-11-01',endDate:'2027-01-01'}),[]);assert.equal(n,2);
 assert.throws(()=>new SmartOrderClient({clientId:'a'}),/SMARTORDER_CLIENT_SECRET/);
 void randomUUID;
});

test('网页配置：只有管理员能存；密钥加密存库、永不返回；试运行不写入，正式同步写入',async t=>{
 const {saveSmartOrderConfig,smartOrderStatus,runConfiguredSync}=await import('../server/smartorder-sync.js');
 const store=new Store(':memory:');store.seedTestProperties();t.after(()=>store.close());
 store.integrationKey=Buffer.alloc(32,7);
 store.createUser({username:'so-admin',password:'TEST so admin pass 123',role:'admin',propertyIds:[propertyId]});
 store.createUser({username:'so-staff',password:'TEST so staff pass 123',role:'operations',propertyIds:[propertyId]});
 const admin={id:store.db.prepare("SELECT id FROM users WHERE username='so-admin'").get().id};
 const staff={id:store.db.prepare("SELECT id FROM users WHERE username='so-staff'").get().id};
 assert.throws(()=>saveSmartOrderConfig(store,staff,{propertyId,clientId:'client-1',clientSecret:'TEST-SECRET-NOT-REAL',hotelNum:'1'}),/forbidden/);
 assert.throws(()=>saveSmartOrderConfig(store,admin,{propertyId,clientId:'client-1',hotelNum:'1'}),/secret_required/);
 const st=saveSmartOrderConfig(store,admin,{propertyId,clientId:'client-123456',clientSecret:'TEST-SECRET-NOT-REAL',hotelNum:'1',enabled:false});
 assert.equal(st.configured,true);assert.equal(st.clientId,'cli***456');
 const raw=JSON.stringify(store.db.prepare('SELECT * FROM smartorder_config').all());
 assert.ok(!raw.includes('TEST-SECRET-NOT-REAL'));assert.ok(!JSON.stringify(smartOrderStatus(store,admin,propertyId)).includes('TEST-SECRET'));
 // 不改密钥再次保存：保留原密钥
 saveSmartOrderConfig(store,admin,{propertyId,clientId:'',hotelNum:'1',enabled:true});
 const seen=[];const api=fakeApi({SO1001:order()},{secretSeen:seen});
 const dry=await runConfiguredSync(store,propertyId,{dryRun:true,fetchImpl:api.fetch,now:Date.parse('2026-12-01T00:00:00Z')});
 assert.equal(dry.stays,1);assert.equal(store.db.prepare('SELECT revision FROM properties WHERE id=?').get(propertyId).revision,0);
 assert.ok(seen[0].includes('client_secret=TEST-SECRET-NOT-REAL')&&seen[0].includes('client_id=client-123456'));
 const live=await runConfiguredSync(store,propertyId,{fetchImpl:api.fetch,now:Date.parse('2026-12-01T00:00:00Z')});
 assert.equal(live.created,1);
 const status=smartOrderStatus(store,admin,propertyId);
 assert.equal(status.lastReport.created,1);assert.equal(status.enabled,true);assert.ok(!JSON.stringify(status).includes('TEST-SECRET'));
 assert.throws(()=>smartOrderStatus(store,staff,propertyId),/forbidden/);
});

test('按 31 天一段分段查询（SmartOrder 限制跨度）',async t=>{
 const store=new Store(':memory:');store.seedTestProperties();t.after(()=>store.close());
 store.createUser({username:'sync-win',password:'TEST sync password 123',role:'admin',propertyIds:[propertyId]});
 const spans=[];const fetch=async(url,init)=>{const ok=b=>({ok:true,status:200,json:async()=>b});
  if(url.endsWith('/auth/token'))return ok({access_token:'t',expires_in:1800});
  const b=JSON.parse(init.body);
  if(url.includes('/order/search')){const d=(Date.parse(b.endDate)-Date.parse(b.beginDate))/864e5;spans.push(d);if(d>30)return ok({code:'2',msg:'跨度不能超过31天'});
   return ok({code:'1',data:{list:url.endsWith('history')?[]:(b.beginDate==='2026-11-01'?['SO1001']:[]),boolLastPage:true,pages:1}});}
  return ok({code:'1',data:order()});};
 const client=new SmartOrderClient({clientId:'a',clientSecret:'b',fetch});
 const r=await runSmartOrderSync({store,client,username:'sync-win',propertyId,hotelNum:'1',dryRun:true,now:Date.parse('2026-12-01T00:00:00Z')});
 assert.equal(r.orders,1);assert.deepEqual(r.errors,[]);assert.ok(spans.length>10&&spans.every(d=>d<=30));
});
