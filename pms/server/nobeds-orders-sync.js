// Nobeds → JOVIAN 订单导入：OTA 经 Nobeds 进来的订单（新单 / 改单 / 取消）写进 JOVIAN，
// 复用 external_sync 镜像规则（前台已办的入住、收款、换房不被覆盖）。默认关闭，管理员在设置页打开。
import { createHash } from 'node:crypto';
import { ServiceError } from './store.js';
import { nobedsToken } from './nobeds-sync.js';
import { nobedsSyncCommand } from '../src/nobeds-orders.js';

const day = 86400000;
const ymd = ms => new Date(ms).toISOString().slice(0, 10);
const key = (...p) => 'nb-' + createHash('sha256').update(p.join('|')).digest('hex').slice(0, 40);

export function ensureNobedsOrderTables(db) {
  db.exec(`CREATE TABLE IF NOT EXISTS nobeds_room_map(property_id TEXT NOT NULL REFERENCES properties(id), nobeds_room_id INTEGER NOT NULL,
    room_type_id TEXT NOT NULL, PRIMARY KEY(property_id, nobeds_room_id))`);
  const cols = db.prepare('PRAGMA table_info(nobeds_config)').all().map(c => c.name);
  if (!cols.length) return;
  if (!cols.includes('orders_enabled')) db.exec('ALTER TABLE nobeds_config ADD COLUMN orders_enabled INTEGER NOT NULL DEFAULT 0');
  if (!cols.includes('sync_user_id')) db.exec('ALTER TABLE nobeds_config ADD COLUMN sync_user_id TEXT');
  if (!cols.includes('orders_report')) db.exec('ALTER TABLE nobeds_config ADD COLUMN orders_report TEXT');
}

function requireAdmin(store, user, propertyId) {
  const ok = typeof propertyId === 'string' && user?.id && store.db.prepare(`SELECT 1 FROM users JOIN user_properties ON users.id=user_properties.user_id
    WHERE users.id=? AND users.active=1 AND users.role='admin' AND user_properties.property_id=?`).get(user.id, propertyId);
  if (!ok) throw new ServiceError(403, 'forbidden');
}

export function roomMap(store, propertyId) {
  return Object.fromEntries(store.db.prepare('SELECT nobeds_room_id, room_type_id FROM nobeds_room_map WHERE property_id=?').all(propertyId)
    .map(r => [String(r.nobeds_room_id), r.room_type_id]));
}

export function nobedsOrdersStatus(store, user, propertyId) {
  requireAdmin(store, user, propertyId);
  const cfg = store.db.prepare('SELECT orders_enabled, orders_report FROM nobeds_config WHERE property_id=?').get(propertyId);
  return { configured: !!cfg, enabled: cfg?.orders_enabled === 1, report: cfg?.orders_report ? JSON.parse(cfg.orders_report) : null,
    map: store.db.prepare('SELECT nobeds_room_id nobedsRoomId, room_type_id roomTypeId FROM nobeds_room_map WHERE property_id=? ORDER BY nobeds_room_id').all(propertyId) };
}

export function saveNobedsRoomMap(store, user, { propertyId, map } = {}) {
  requireAdmin(store, user, propertyId);
  if (!Array.isArray(map) || map.length > 500) throw new ServiceError(400, 'input');
  const state = JSON.parse(store.db.prepare('SELECT body FROM properties WHERE id=?').get(propertyId)?.body || '{}');
  const types = new Set((state.roomTypes || []).filter(t => t.propertyId === propertyId && !t.archived).map(t => t.id));
  for (const m of map) if (!Number.isSafeInteger(m?.nobedsRoomId) || m.nobedsRoomId < 1 || !types.has(m.roomTypeId)) throw new ServiceError(400, 'input');
  store.transaction(() => {
    store.db.prepare('DELETE FROM nobeds_room_map WHERE property_id=?').run(propertyId);
    for (const m of map) store.db.prepare('INSERT OR REPLACE INTO nobeds_room_map VALUES(?,?,?)').run(propertyId, m.nobedsRoomId, m.roomTypeId);
  });
  return nobedsOrdersStatus(store, user, propertyId);
}

export function setNobedsOrdersEnabled(store, user, { propertyId, enabled } = {}) {
  requireAdmin(store, user, propertyId);
  if (typeof enabled !== 'boolean') throw new ServiceError(400, 'input');
  if (!store.db.prepare('SELECT 1 FROM nobeds_config WHERE property_id=?').get(propertyId)) throw new ServiceError(404, 'not_configured');
  if (enabled && !store.db.prepare('SELECT 1 FROM nobeds_room_map WHERE property_id=?').get(propertyId)) throw new ServiceError(409, 'nobeds_map_required');
  store.db.prepare('UPDATE nobeds_config SET orders_enabled=?, sync_user_id=? WHERE property_id=?').run(enabled ? 1 : 0, user.id, propertyId);
  return nobedsOrdersStatus(store, user, propertyId);
}

async function getBookings(fetchImpl, token, from, to) {
  const url = new URL('https://api.nobeds.com/api/bookings/' + encodeURIComponent(token));
  url.searchParams.set('fromdate', from); url.searchParams.set('todate', to);
  const res = await fetchImpl(url, { redirect: 'error', signal: AbortSignal.timeout(30000), headers: { Accept: 'application/json' } });
  if (!res.ok) throw new Error('nobeds_bookings_' + res.status);
  const text = await res.text(); if (text.length > 20000000) throw new Error('nobeds_bookings_too_large');
  const rows = JSON.parse(text); if (!Array.isArray(rows)) throw new Error('nobeds_bookings_contract');
  return rows;
}

// dryRun：只算不写。user：试运行时的管理员；定时任务用打开导入的那个管理员身份写入。
export async function runNobedsOrders(store, propertyId, { dryRun = false, user = null, fetchImpl = globalThis.fetch, now = Date.now() } = {}) {
  const runId = 'nb-' + new Date(now).toISOString().replace(/[^0-9]/g, '').slice(0, 14);
  const report = { runId, at: new Date(now).toISOString(), dryRun, bookings: 0, created: 0, updated: 0, unchanged: 0, duplicates: [], boxed: [], problems: [], errors: [] };
  const cfg = store.db.prepare('SELECT * FROM nobeds_config WHERE property_id=?').get(propertyId);
  const token = nobedsToken(store, propertyId);
  if (!cfg || !token) return { ...report, errors: ['not_configured'] };
  const actor = user || (cfg.sync_user_id && store.db.prepare('SELECT id FROM users WHERE id=? AND active=1').get(cfg.sync_user_id));
  if (!dryRun && !actor) return { ...report, errors: ['sync_user_missing'] };
  const map = roomMap(store, propertyId);
  const today = now + 8 * 3600000;
  let rows;
  try { rows = await getBookings(fetchImpl, token, ymd(today - 30 * day), ymd(today + 365 * day)); }
  catch (e) { report.errors.push(String(e.message || e).replaceAll(token, '[redacted]')); return save(store, propertyId, report, dryRun); }
  report.bookings = rows.length;
  for (const b of rows) {
    const state = JSON.parse(store.db.prepare('SELECT body FROM properties WHERE id=?').get(propertyId).body);
    const { command, problems, duplicates } = nobedsSyncCommand(state, propertyId, b, map, runId);
    report.problems.push(...problems.map(p => ({ orderId: b?.order_id ?? null, ...p })).slice(0, 50));
    report.duplicates.push(...duplicates.map(d => ({ orderId: b.order_id, existing: d.existing })));
    if (!command) continue;
    if (dryRun) { report.wouldWrite = (report.wouldWrite || 0) + 1; continue; }
    const attempt = (cmd, suffix = '') => {
      const r = store.db.prepare('SELECT revision FROM properties WHERE id=?').get(propertyId);
      store.command(actor, { key: key(runId, propertyId, command.orderNum, suffix), expectedRevision: r.revision, command: cmd });
      const entry = JSON.parse(store.db.prepare('SELECT body FROM properties WHERE id=?').get(propertyId).body).externalSyncs?.[0] || {};
      report.created += entry.created || 0; report.updated += entry.updated || 0;
    };
    try { attempt(command); }
    catch (e) {
      if (e.message === 'external_unchanged') { report.unchanged++; continue; }
      if (!/allocation|inventory/i.test(e.message || '')) { report.errors.push(`${b.order_id}: ${e.message}`); continue; }
      // 房型满了：未入住的单先放进订单盒子，不漏单，报告里列出来让人处理。
      try { attempt({ ...command, stays: command.stays.map(s => s.status === 'confirmed' ? { ...s, boxed: true } : s) }, 'box'); report.boxed.push(b.order_id); }
      catch (e2) { if (e2.message === 'external_unchanged') report.unchanged++; else report.errors.push(`${b.order_id}: ${e2.message}`); }
    }
  }
  report.problems = report.problems.slice(0, 50); report.duplicates = report.duplicates.slice(0, 50); report.errors = report.errors.slice(0, 50);
  return save(store, propertyId, report, dryRun);
}
function save(store, propertyId, report, dryRun) {
  store.db.prepare('UPDATE nobeds_config SET orders_report=? WHERE property_id=?').run(JSON.stringify(report), propertyId);
  return report;
}

export function startNobedsOrders(store, { minutes = 1 } = {}) {
  let running = false;
  const tick = async () => {
    if (running) return; running = true;
    try { for (const { property_id } of store.db.prepare('SELECT property_id FROM nobeds_config WHERE orders_enabled=1').all()) {
      try { await runNobedsOrders(store, property_id); } catch (e) { console.error('nobeds orders', property_id, e?.message); }
    } } finally { running = false; }
  };
  const t = setInterval(tick, minutes * 60000); t.unref?.(); setTimeout(tick, 25000).unref?.();
  return t;
}
