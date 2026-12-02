// 手动跑一次 SmartOrder 同步：  node server/smartorder-sync-cli.js [--dry-run]
// 需要环境变量 SMARTORDER_CLIENT_ID / SMARTORDER_CLIENT_SECRET / SMARTORDER_HOTEL_ID /
// SMARTORDER_PROPERTY_ID / SMARTORDER_SYNC_USER，可选 PMS_DB、SMARTORDER_SYNC_SINCE。
// --dry-run 只读取 SmartOrder 并报告会写入什么，不改 JOVIAN；正式写入请在 PMS 服务停止时运行，
// 或者直接让服务进程自己定时同步（main.js 在变量齐全时自动启动）。
import { resolve } from 'node:path';
import { Store } from './store.js';
import { SmartOrderClient, runSmartOrderSync } from './smartorder-sync.js';
const env = process.env, dryRun = process.argv.includes('--dry-run');
const store = new Store(resolve(env.PMS_DB || '.data/jovian.sqlite'));
try {
  const client = new SmartOrderClient({ clientId: env.SMARTORDER_CLIENT_ID, clientSecret: env.SMARTORDER_CLIENT_SECRET });
  const r = await runSmartOrderSync({ store, client, username: env.SMARTORDER_SYNC_USER, propertyId: env.SMARTORDER_PROPERTY_ID, hotelNum: env.SMARTORDER_HOTEL_ID, since: env.SMARTORDER_SYNC_SINCE || undefined, dryRun });
  console.log(JSON.stringify({ ...r, apiCalls: client.calls }, null, 2));
} catch (e) { console.error('同步失败：' + e.message); process.exitCode = 1; }
finally { store.close(); }
