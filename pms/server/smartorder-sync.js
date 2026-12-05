// SmartOrder Open API → JOVIAN 镜像同步（服务端）。
// 只调用 SmartOrder 的查询接口（token / order search / order detail），从不调用任何写接口。
// 凭证只从环境变量读取：SMARTORDER_CLIENT_ID / SMARTORDER_CLIENT_SECRET，绝不写进代码、日志或数据库。
import { createHash } from 'node:crypto';
import { seal, open } from './integration-crypto.js';
import { syncCommand, SYNC_START } from '../src/smartorder-sync.js';

export const SMARTORDER_BASE = 'https://openapi.smartorder.ai';
const SEARCH = '/pms/api/v3/order/search', HISTORY = '/pms/api/v3/order/search/history', DETAIL = '/pms/api/v3/order/detail';

export class SmartOrderError extends Error {
  constructor(code, message) { super(message); this.code = code; }
}

export class SmartOrderClient {
  #secret;
  constructor({ clientId, clientSecret, base = SMARTORDER_BASE, fetch = globalThis.fetch, now = () => Date.now() }) {
    if (!clientId || !clientSecret) throw new SmartOrderError('config', '缺少 SMARTORDER_CLIENT_ID / SMARTORDER_CLIENT_SECRET');
    this.clientId = clientId; this.#secret = clientSecret; this.base = base; this.fetch = fetch; this.now = now; this.token = null; this.calls = 0;
  }
  async accessToken() {
    if (this.token && this.token.expires > this.now() + 60000) return this.token.value;
    const res = await this.fetch(this.base + '/auth/token', {
      method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ client_id: this.clientId, client_secret: this.#secret, grant_type: 'client_credentials' }).toString(),
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok || !body.access_token) throw new SmartOrderError('auth', `取 token 失败（HTTP ${res.status}${body.error ? ' ' + body.error : ''}）`);
    this.token = { value: body.access_token, expires: this.now() + (Number(body.expires_in) || 1800) * 1000 };
    return this.token.value;
  }
  async post(path, payload, retry = true) {
    const token = await this.accessToken();
    this.calls++;
    const res = await this.fetch(this.base + path, { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + token }, body: JSON.stringify(payload) });
    if (res.status === 401 && retry) { this.token = null; return this.post(path, payload, false); }
    if (res.status === 403) throw new SmartOrderError('forbidden', '应用没有这家酒店的访问权限（HTTP 403）');
    const body = await res.json().catch(() => null);
    if (!res.ok || !body) throw new SmartOrderError('http', `${path} HTTP ${res.status}`);
    if (String(body.code) !== '1') throw new SmartOrderError('api', `${path} 返回 ${body.code} ${body.msg || ''}`.trim());
    return body.data;
  }
  // 翻页取订单号；history 为 true 时查 90 天前创建的订单。
  async orderNums({ hotelNum, beginDate, endDate, history = false, maxPages = 200 }) {
    const nums = [];
    for (let pageNum = 1; pageNum <= maxPages; pageNum++) {
      const page = await this.post(history ? HISTORY : SEARCH, { hotelNum: Number(hotelNum), dateType: 3, beginDate, endDate, pageNum });
      nums.push(...(page?.list || []).filter(n => typeof n === 'string' && n));
      if (!page || page.boolLastPage || page.empty || pageNum >= (page.pages || 1)) break;
    }
    return nums;
  }
  detail(hotelNum, orderNum) { return this.post(DETAIL, { hotelNum: Number(hotelNum), orderNum }); }
}

const addDays = (d, n) => new Date(Date.parse(d + 'T00:00:00Z') + n * 86400000).toISOString().slice(0, 10);
const todayMy = now => new Date(now + 8 * 3600000).toISOString().slice(0, 10);
const key = (...parts) => 'so-' + createHash('sha256').update(parts.join('|')).digest('hex').slice(0, 40);

// 一次同步：取退房日 ≥ since 的所有订单（近 90 天创建 + 更早创建的历史单），逐单写成镜像。
// dryRun 时只读取并翻译，不写 JOVIAN。
export async function runSmartOrderSync({ store, client, username, propertyId, hotelNum, since = SYNC_START, dryRun = false, now = Date.now(), until }) {
  const endDate = until || addDays(todayMy(now), 365);
  const runId = 'run-' + new Date(now).toISOString().replace(/[^0-9]/g, '').slice(0, 14);
  const report = { runId, since, endDate, dryRun, orders: 0, created: 0, updated: 0, unchanged: 0, stays: 0, problems: [], errors: [], floating: [], boxed: [] };
  const user = store.db.prepare('SELECT * FROM users WHERE username=? AND active=1').get(username);
  if (!user) throw new SmartOrderError('config', `同步账号 ${username} 不存在或已停用`);
  if (!store.db.prepare('SELECT 1 FROM properties WHERE id=?').get(propertyId)) throw new SmartOrderError('config', `门店 ${propertyId} 不存在`);
  // SmartOrder 每次查询的日期跨度最多 31 天，所以按 31 天一段分段查。
  const windows = [];
  for (let b = since; b <= endDate; b = addDays(b, 31)) { const e = addDays(b, 30); windows.push([b, e < endDate ? e : endDate]); }
  const found = [];
  for (const [beginDate, end] of windows) {
    found.push(...await client.orderNums({ hotelNum, beginDate, endDate: end }));
    try { found.push(...await client.orderNums({ hotelNum, beginDate, endDate: end, history: true })); }
    catch (e) { if (!report.errors.some(x => x.orderNum === null)) report.errors.push({ orderNum: null, error: 'history: ' + e.message }); }
  }
  const nums = [...new Set(found)];
  report.orders = nums.length;
  const describe = stays => stays.map(x => `${x.externalRoom || x.resourceId || '?'}${x.externalRoomType ? ' [' + x.externalRoomType + ']' : ''} ${x.start}~${x.end} ${x.status}`);
  // SmartOrder 原始状态码，方便核对冲突单在 SmartOrder 里到底是什么状态。
  const raw = detail => ({ reserveStatus: detail?.reserveStatus ?? null, roomStatus: (detail?.accomOrderInfos || []).map(r => r?.status ?? null), channel: String(detail?.channelName || '').slice(0, 40) });
  const isInventory = e => /allocation|inventory/i.test(e?.message || '');
  const pending = [];
  const write = (orderNum, detail, final) => {
    const row = store.db.prepare('SELECT revision, body FROM properties WHERE id=?').get(propertyId);
    const { command, problems } = syncCommand(JSON.parse(row.body), propertyId, detail, runId);
    if (!final) report.problems.push(...problems.map(p => ({ orderNum, ...p })));
    if (!command) return;
    if (!final) report.stays += command.stays.length;
    if (dryRun) return;
    const attempt = cmd => {
      const r = store.db.prepare('SELECT revision FROM properties WHERE id=?').get(propertyId);
      store.command(user, { key: cmd === command ? key(runId, propertyId, orderNum) : key(runId, propertyId, orderNum, 'float'), expectedRevision: r.revision, command: cmd });
      const entry = JSON.parse(store.db.prepare('SELECT body FROM properties WHERE id=?').get(propertyId).body).externalSyncs?.[0] || {};
      report.created += entry.created || 0; report.updated += entry.updated || 0; report.unchanged += entry.unchanged || 0;
    };
    try { attempt(command); }
    catch (e) {
      if (e.message === 'external_unchanged') { report.unchanged += command.stays.length; return; }
      if (!isInventory(e)) { report.errors.push({ orderNum, error: e.message || String(e), stays: describe(command.stays), ...raw(detail) }); return; }
      // 房间被占：先等这一轮其他订单换完房再试（SmartOrder 里两张单互换房间时会这样）。
      if (!final) { pending.push([orderNum, detail]); return; }
      // 还是不行：未入住的单先不固定房间，只占房型库存，照样写进 JOVIAN，不能漏单。
      const floating = command.stays.some(x => x.status === 'confirmed' && x.resourceId)
        ? { ...command, stays: command.stays.map(x => x.status === 'confirmed' ? { ...x, resourceId: null } : x) } : null;
      try { if (!floating) throw e; attempt(floating); report.floating.push({ orderNum, stays: describe(command.stays) }); return; }
      catch (e2) { if (e2.message === 'external_unchanged') { report.unchanged += command.stays.length; return; } if (!isInventory(e2)) { report.errors.push({ orderNum, error: e2.message || String(e2), stays: describe(command.stays), ...raw(detail) }); return; } }
      // 房型也满了：未入住的单放进订单盒子（不占房），不漏单。
      const boxed = command.stays.some(x => x.status === 'confirmed')
        ? { ...command, stays: command.stays.map(x => x.status === 'confirmed' ? { ...x, resourceId: null, boxed: true } : x) } : null;
      try { if (!boxed) throw e; attempt(boxed); report.boxed.push({ orderNum, stays: describe(command.stays), channel: raw(detail).channel }); }
      catch (e3) {
        if (e3.message === 'external_unchanged') { report.unchanged += command.stays.length; return; }
        report.errors.push({ orderNum, error: e3.message || String(e3), stays: describe(command.stays), ...raw(detail) });
      }
    }
  };
  for (const orderNum of nums) {
    let detail;
    try { detail = await client.detail(hotelNum, orderNum); }
    catch (e) { report.errors.push({ orderNum, error: e.message }); continue; }
    write(orderNum, detail, false);
  }
  for (const [orderNum, detail] of pending) write(orderNum, detail, true);
  return report;
}

// ---- 网页里配置（管理员在"设置 → SmartOrder 同步"填写），密钥加密存库 ----
export class SmartOrderConfigError extends Error { constructor(status, code) { super(code); this.status = status; this.code = code; } }
const cfgFail = (status, code) => { throw new SmartOrderConfigError(status, code); };
export function ensureSmartOrderTable(db) {
  db.exec(`CREATE TABLE IF NOT EXISTS smartorder_config (property_id TEXT PRIMARY KEY REFERENCES properties(id),
    client_id TEXT NOT NULL, secret TEXT NOT NULL, hotel_num TEXT NOT NULL, enabled INTEGER NOT NULL DEFAULT 0,
    user_id TEXT NOT NULL REFERENCES users(id), since TEXT NOT NULL, updated_at TEXT NOT NULL, last_report TEXT)`);
}
function adminOf(store, user, propertyId) {
  ensureSmartOrderTable(store.db);
  const fresh = store.db.prepare('SELECT * FROM users WHERE id=? AND active=1').get(user?.id);
  if (!fresh || fresh.role !== 'admin' || typeof propertyId !== 'string' || !store.db.prepare('SELECT 1 FROM user_properties WHERE user_id=? AND property_id=?').get(fresh.id, propertyId)) cfgFail(403, 'forbidden');
  return fresh;
}
const mask = id => id.length <= 6 ? '***' : id.slice(0, 3) + '***' + id.slice(-3);
export function smartOrderStatus(store, user, propertyId) {
  adminOf(store, user, propertyId);
  const row = store.db.prepare('SELECT * FROM smartorder_config WHERE property_id=?').get(propertyId);
  if (!row) return { configured: false };
  const by = store.db.prepare('SELECT username FROM users WHERE id=?').get(row.user_id);
  return { configured: true, clientId: mask(row.client_id), hotelNum: row.hotel_num, enabled: !!row.enabled, since: row.since, syncUser: by?.username || null, updatedAt: row.updated_at, lastReport: row.last_report ? JSON.parse(row.last_report) : null };
}
export function saveSmartOrderConfig(store, user, input = {}) {
  const actor = adminOf(store, user, input.propertyId);
  if (!store.integrationKey) cfgFail(503, 'integration_key_missing');
  const before = store.db.prepare('SELECT * FROM smartorder_config WHERE property_id=?').get(input.propertyId);
  const clientId = String(input.clientId ?? '').trim() || before?.client_id || '', hotelNum = String(input.hotelNum ?? '').trim();
  const secret = String(input.clientSecret ?? '').trim(), since = String(input.since || before?.since || SYNC_START);
  if (!/^[A-Za-z0-9_-]{4,100}$/.test(clientId) || !/^\d{1,20}$/.test(hotelNum) || !/^\d{4}-\d{2}-\d{2}$/.test(since)) cfgFail(400, 'input');
  if (!secret && !before) cfgFail(400, 'secret_required');
  if (secret && (secret.length < 8 || secret.length > 300 || /\s/.test(secret))) cfgFail(400, 'input');
  const sealed = secret ? seal(store.integrationKey, secret, 'smartorder:' + input.propertyId) : before.secret;
  const at = new Date().toISOString();
  store.db.prepare(`INSERT INTO smartorder_config(property_id,client_id,secret,hotel_num,enabled,user_id,since,updated_at,last_report) VALUES(?,?,?,?,?,?,?,?,NULL)
    ON CONFLICT(property_id) DO UPDATE SET client_id=excluded.client_id,secret=excluded.secret,hotel_num=excluded.hotel_num,enabled=excluded.enabled,user_id=excluded.user_id,since=excluded.since,updated_at=excluded.updated_at`)
    .run(input.propertyId, clientId, sealed, hotelNum, input.enabled ? 1 : 0, actor.id, since, at);
  return smartOrderStatus(store, user, input.propertyId);
}
function clientFor(store, row, fetchImpl) {
  if (!store.integrationKey) cfgFail(503, 'integration_key_missing');
  let secret; try { secret = open(store.integrationKey, row.secret, 'smartorder:' + row.property_id); } catch { cfgFail(503, 'integration_key_mismatch'); }
  return new SmartOrderClient({ clientId: row.client_id, clientSecret: secret, ...(fetchImpl ? { fetch: fetchImpl } : {}) });
}
const running = new Set();
export async function runConfiguredSync(store, propertyId, { dryRun = false, fetchImpl, now } = {}) {
  ensureSmartOrderTable(store.db);
  const row = store.db.prepare('SELECT * FROM smartorder_config WHERE property_id=?').get(propertyId);
  if (!row) cfgFail(404, 'not_configured');
  if (running.has(propertyId)) cfgFail(409, 'sync_running');
  running.add(propertyId);
  let report;
  try {
    const user = store.db.prepare('SELECT username FROM users WHERE id=? AND active=1').get(row.user_id);
    if (!user) cfgFail(409, 'sync_user_inactive');
    const client = clientFor(store, row, fetchImpl);
    try { report = await runSmartOrderSync({ store, client, username: user.username, propertyId, hotelNum: row.hotel_num, since: row.since, dryRun, ...(now ? { now } : {}) }); report.apiCalls = client.calls; }
    catch (e) { report = { runId: 'run-failed', dryRun, error: e instanceof SmartOrderError ? e.message : 'sync_failed', orders: 0, created: 0, updated: 0, unchanged: 0, stays: 0, problems: [], errors: [] }; }
    report.at = new Date().toISOString();
    report.problems = report.problems.slice(0, 50); report.errors = report.errors.slice(0, 50); report.floating = (report.floating || []).slice(0, 50); report.boxed = (report.boxed || []).slice(0, 100);
    store.db.prepare('UPDATE smartorder_config SET last_report=? WHERE property_id=?').run(JSON.stringify(report), propertyId);
    return report;
  } finally { running.delete(propertyId); }
}
export async function runSmartOrderFromWeb(store, user, input = {}) {
  adminOf(store, user, input.propertyId);
  return runConfiguredSync(store, input.propertyId, { dryRun: input.dryRun !== false });
}

// 在 PMS 服务进程里定时同步：网页里启用的门店都会跑；环境变量配置仍然支持。
export function startConfiguredSync(store, { minutes = 10, log = console.log, setTimer = setInterval } = {}) {
  ensureSmartOrderTable(store.db);
  const tick = async () => {
    for (const row of store.db.prepare('SELECT property_id FROM smartorder_config WHERE enabled=1').all()) {
      try { const r = await runConfiguredSync(store, row.property_id); log(`[smartorder] ${row.property_id} 订单 ${r.orders}，新增 ${r.created}，更新 ${r.updated}，无变化 ${r.unchanged}，未映射 ${r.problems.length}，错误 ${r.errors.length}${r.error ? '，失败：' + r.error : ''}`); }
      catch (e) { if (e.code !== 'sync_running') log(`[smartorder] ${row.property_id} 同步失败：${e.code || 'error'}`); }
    }
  };
  setTimeout(tick, 15000);
  return setTimer(tick, Math.max(5, minutes) * 60000);
}

// 在 PMS 服务进程里定时同步（避免第二个进程同时写 SQLite）。只有环境变量齐全时才启动。
export function startSmartOrderSync(store, env = process.env, { log = console.log, setTimer = setInterval } = {}) {
  const { SMARTORDER_CLIENT_ID: clientId, SMARTORDER_CLIENT_SECRET: clientSecret, SMARTORDER_HOTEL_ID: hotelNum, SMARTORDER_PROPERTY_ID: propertyId, SMARTORDER_SYNC_USER: username } = env;
  if (!clientId || !clientSecret || !hotelNum || !propertyId || !username) return null;
  const minutes = Math.max(5, Number(env.SMARTORDER_SYNC_MINUTES) || 10);
  const client = new SmartOrderClient({ clientId, clientSecret });
  let running = false;
  const tick = async () => {
    if (running) return; running = true;
    try {
      const r = await runSmartOrderSync({ store, client, username, propertyId, hotelNum, since: env.SMARTORDER_SYNC_SINCE || SYNC_START });
      log(`[smartorder] ${r.runId} 订单 ${r.orders}，新增 ${r.created}，更新 ${r.updated}，无变化 ${r.unchanged}，未映射 ${r.problems.length}，错误 ${r.errors.length}`);
      for (const e of r.errors.slice(0, 5)) log(`[smartorder] 错误 ${e.orderNum || ''} ${e.error}`);
    } catch (e) { log(`[smartorder] 同步失败：${e.message}`); }
    finally { running = false; }
  };
  tick();
  return setTimer(tick, minutes * 60000);
}
