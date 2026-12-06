import {loadOrCreateGuestKey} from './self-checkin.js';
import {NobedsMessages,loadMessagingConfig} from './nobeds-messages.js';
import { readFileSync, mkdirSync } from 'node:fs';
import { dirname,resolve } from 'node:path';
import { Store } from './store.js';
import { startSmartOrderSync, startConfiguredSync, ensureSmartOrderTable } from './smartorder-sync.js';
import { ensureNobedsTable, nobedsMessagingConfig } from './nobeds-sync.js';
import { startNobedsInbox } from './nobeds-inbox.js';
import { MailChannel, startMailInbox } from './mail-inbox.js';
import { ensureNobedsOrderTables, startNobedsOrders } from './nobeds-orders-sync.js';
import { ensureNobedsPushTables, startNobedsPush } from './nobeds-push.js';
import { makeServer,validatePublicOrigin } from './http.js';
const publicOrigin=validatePublicOrigin(process.env.PMS_PUBLIC_ORIGIN);
const path=resolve(process.env.PMS_DB || '.data/jovian.sqlite');
mkdirSync(dirname(path),{recursive:true,mode:0o700});
let storeRef=null;
// 客人消息：服务器文件配置优先；没有时用设置页保存的 Nobeds 令牌。
const store=new Store(path,{messagesAdapter:new NobedsMessages(loadMessagingConfig(process.env.PMS_NOBEDS_CONFIG),fetch,propertyId=>storeRef&&nobedsMessagingConfig(storeRef,propertyId))});
storeRef=store;
store.guest.mail=new MailChannel(store);
store.checkin.key=loadOrCreateGuestKey(resolve(dirname(path),'self-checkin.key'),{allowCreate:!store.db.prepare("SELECT 1 FROM sc_grants WHERE submission IS NOT NULL UNION ALL SELECT 1 FROM sc_receipts WHERE json_extract(response,'$.sealed') IS NOT NULL UNION ALL SELECT 1 FROM sc_access WHERE pin IS NOT NULL UNION ALL SELECT 1 FROM sl_access WHERE pin IS NOT NULL LIMIT 1").get()});
if(!store.db.prepare('SELECT count(*) n FROM users WHERE active=1').get().n){store.close();console.error('No users configured. Run npm run setup first.');process.exit(1);}
let recovery=null;
try{recovery=JSON.parse(readFileSync(new URL('./account-recovery.json',import.meta.url),'utf8'));}catch(error){if(error.code!=='ENOENT')throw error;}
const server=makeServer(store,{publicOrigin,recovery});
// SmartOrder 只读镜像：只有 SMARTORDER_* 环境变量齐全时才启动，否则什么都不做。
const syncTimer=startSmartOrderSync(store);
// 管理员在网页里配置的 SmartOrder 同步：密钥用单独的本机密钥文件加密后存库。
ensureSmartOrderTable(store.db);
ensureNobedsTable(store.db);
ensureNobedsOrderTables(store.db);
ensureNobedsPushTables(store.db);
store.integrationKey=loadOrCreateGuestKey(resolve(dirname(path),'integrations.key'),{allowCreate:true});
const webSyncTimer=startConfiguredSync(store,{minutes:Number(process.env.SMARTORDER_SYNC_MINUTES)||10});
// OTA 聊天：每 1 分钟经 Nobeds 收一次 Booking.com / Airbnb 客人消息（Nobeds 消息没有推送，只能轮询）。
const inboxTimer=startNobedsInbox(store,{minutes:Number(process.env.NOBEDS_INBOX_MINUTES)||1});
// Agoda / Trip.com 客人消息：每分钟读一次门店邮箱。
// Nobeds 订单导入：打开后每分钟拉一次 OTA 新单 / 改单 / 取消。
const ordersTimer=startNobedsOrders(store,{minutes:Number(process.env.NOBEDS_ORDERS_MINUTES)||1});
// 房态房价推给 Nobeds：打开后每 5 分钟推一次有变化的格子。
const pushTimer=startNobedsPush(store,{minutes:Number(process.env.NOBEDS_PUSH_MINUTES)||5});
const mailTimer=startMailInbox(store,{minutes:Number(process.env.MAIL_INBOX_MINUTES)||1});
const port=Number(process.env.PMS_PORT||8010);
server.listen(port,'127.0.0.1',()=>console.log(`JOVIAN PMS test service: ${publicOrigin||'http://127.0.0.1:'+server.address().port}/web/`));
const stop=()=>{if(syncTimer)clearInterval(syncTimer);clearInterval(webSyncTimer);clearInterval(inboxTimer);clearInterval(mailTimer);clearInterval(ordersTimer);clearInterval(pushTimer);server.close(()=>{store.close();process.exit(0);});};
process.on('SIGINT',stop);process.on('SIGTERM',stop);
