// JOVIAN → Nobeds 房态房价推送：按「Nobeds 房源 ↔ JOVIAN 房型」对应关系，把未来 N 天每天的
// 可售数、价格（选定的价格计划）、最少入住晚数推给 Nobeds，再由 Nobeds 推给各 OTA。
// 只推变化过的格子（和上次成功推送的值比较）。默认关闭；打开前可以试运行看要推什么。
// Nobeds 的写接口没有分渠道价格字段：各渠道加价 / 减价在 Nobeds 后台设。
import { ServiceError } from './store.js';
import { nobedsToken } from './nobeds-sync.js';
import { roomMap } from './nobeds-orders-sync.js';
import { rateAvailability } from '../src/rate-availability.js';
import { planDefaultAmount } from '../src/rates.js';

const DAY = 86400000;
const ymd = ms => new Date(ms).toISOString().slice(0, 10);

export function ensureNobedsPushTables(db) {
  db.exec(`CREATE TABLE IF NOT EXISTS nobeds_push(property_id TEXT NOT NULL, nobeds_room_id INTEGER NOT NULL, date TEXT NOT NULL,
    available INTEGER NOT NULL, price REAL NOT NULL, min_stay INTEGER NOT NULL, pushed_at TEXT NOT NULL, PRIMARY KEY(property_id, nobeds_room_id, date))`);
  const cols = db.prepare('PRAGMA table_info(nobeds_config)').all().map(c => c.name);
  if (!cols.length) return;
  if (!cols.includes('push_enabled')) db.exec('ALTER TABLE nobeds_config ADD COLUMN push_enabled INTEGER NOT NULL DEFAULT 0');
  if (!cols.includes('push_plan')) db.exec('ALTER TABLE nobeds_config ADD COLUMN push_plan TEXT');
  if (!cols.includes('push_days')) db.exec('ALTER TABLE nobeds_config ADD COLUMN push_days INTEGER NOT NULL DEFAULT 180');
  if (!cols.includes('push_report')) db.exec('ALTER TABLE nobeds_config ADD COLUMN push_report TEXT');
}

function requireAdmin(store, user, propertyId) {
  const ok = typeof propertyId === 'string' && user?.id && store.db.prepare(`SELECT 1 FROM users JOIN user_properties ON users.id=user_properties.user_id
    WHERE users.id=? AND users.active=1 AND users.role='admin' AND user_properties.property_id=?`).get(user.id, propertyId);
  if (!ok) throw new ServiceError(403, 'forbidden');
}
const stateOf = (store, p) => JSON.parse(store.db.prepare('SELECT body FROM properties WHERE id=?').get(p)?.body || '{}');
const plansOf = (state, p) => (state.ratePlans || []).filter(x => x.propertyId === p && !x.archived);

export function nobedsPushStatus(store, user, propertyId) {
  requireAdmin(store, user, propertyId);
  const cfg = store.db.prepare('SELECT push_enabled, push_plan, push_days, push_report FROM nobeds_config WHERE property_id=?').get(propertyId);
  const plans = plansOf(stateOf(store, propertyId), propertyId).map(p => ({ code: p.code, name: p.name, kind: p.kind || 'base' }));
  return { configured: !!cfg, enabled: cfg?.push_enabled === 1, plan: cfg?.push_plan || plans.find(p => p.kind !== 'derived')?.code || null,
    days: cfg?.push_days || 180, plans, report: cfg?.push_report ? JSON.parse(cfg.push_report) : null };
}

export function saveNobedsPush(store, user, { propertyId, plan, days, enabled } = {}) {
  requireAdmin(store, user, propertyId);
  if (!store.db.prepare('SELECT 1 FROM nobeds_config WHERE property_id=?').get(propertyId)) throw new ServiceError(404, 'not_configured');
  if (plan !== undefined && !plansOf(stateOf(store, propertyId), propertyId).some(p => p.code === plan)) throw new ServiceError(400, 'input');
  if (days !== undefined && (!Number.isInteger(days) || days < 7 || days > 365)) throw new ServiceError(400, 'input');
  if (enabled !== undefined && typeof enabled !== 'boolean') throw new ServiceError(400, 'input');
  if (enabled && !Object.keys(roomMap(store, propertyId)).length) throw new ServiceError(409, 'nobeds_map_required');
  if (plan !== undefined) store.db.prepare('UPDATE nobeds_config SET push_plan=? WHERE property_id=?').run(plan, propertyId);
  if (days !== undefined) store.db.prepare('UPDATE nobeds_config SET push_days=? WHERE property_id=?').run(days, propertyId);
  if (enabled !== undefined) store.db.prepare('UPDATE nobeds_config SET push_enabled=? WHERE property_id=?').run(enabled ? 1 : 0, propertyId);
  return nobedsPushStatus(store, user, propertyId);
}

// 计算要推的格子：每个对应的 Nobeds 房源、每一天。
export function pushRows(state, propertyId, map, planCode, from, days) {
  const plan = plansOf(state, propertyId).find(p => p.code === planCode);
  if (!plan) return { rows: [], problems: ['plan_missing'] };
  const businessDate = state.businessDate || from;
  const rows = [], problems = [];
  for (const [nobedsRoomId, roomTypeId] of Object.entries(map)) {
    if (plan.roomTypeIds && !plan.roomTypeIds.includes(roomTypeId)) { problems.push('plan_room_type:' + roomTypeId); continue; }
    for (let i = 0; i < days; i++) {
      const date = ymd(Date.parse(from + 'T00:00:00Z') + i * DAY);
      const cell = (state.rateCells || []).find(r => r.propertyId === propertyId && r.planCode === plan.code && r.roomTypeId === roomTypeId && r.date === date);
      const amount = cell ? cell.amount : planDefaultAmount(plan, date);
      if (amount == null) { if (problems.length < 20) problems.push('price_missing:' + roomTypeId + ':' + date); continue; }
      let available;
      try { available = rateAvailability(state, propertyId, roomTypeId, date, businessDate); } catch { available = 0; }
      if (cell?.sale === 'closed') available = 0;
      rows.push({ nobedsRoomId: Number(nobedsRoomId), date, available, price: Math.round(amount) / 100, minStay: cell?.minStay || plan.minStay || 0 });
    }
  }
  return { rows, problems };
}

export async function runNobedsPush(store, propertyId, { dryRun = false, fetchImpl = globalThis.fetch, now = Date.now(), concurrency = 4 } = {}) {
  const report = { at: new Date(now).toISOString(), dryRun, cells: 0, changed: 0, pushed: 0, failed: 0, sample: [], problems: [], errors: [] };
  const cfg = store.db.prepare('SELECT * FROM nobeds_config WHERE property_id=?').get(propertyId);
  const token = nobedsToken(store, propertyId);
  if (!cfg || !token) return { ...report, errors: ['not_configured'] };
  const state = stateOf(store, propertyId), map = roomMap(store, propertyId);
  const planCode = cfg.push_plan || plansOf(state, propertyId).find(p => p.kind !== 'derived')?.code;
  const from = ymd(now + 8 * 3600000);
  const { rows, problems } = pushRows(state, propertyId, map, planCode, from, cfg.push_days || 180);
  report.cells = rows.length; report.problems = problems.slice(0, 20);
  const last = new Map(store.db.prepare('SELECT * FROM nobeds_push WHERE property_id=?').all(propertyId).map(r => [r.nobeds_room_id + ':' + r.date, r]));
  const changed = rows.filter(r => { const l = last.get(r.nobedsRoomId + ':' + r.date); return !l || l.available !== r.available || l.price !== r.price || l.min_stay !== r.minStay; });
  report.changed = changed.length; report.sample = changed.slice(0, 10);
  if (!dryRun) {
    const save = store.db.prepare('INSERT OR REPLACE INTO nobeds_push VALUES(?,?,?,?,?,?,?)');
    let index = 0;
    const worker = async () => {
      while (index < changed.length) {
        const r = changed[index++];
        try {
          const res = await fetchImpl(new URL('https://api.nobeds.com/api/availability/' + encodeURIComponent(token)), {
            method: 'POST', redirect: 'error', signal: AbortSignal.timeout(20000),
            headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
            body: JSON.stringify({ room_id: r.nobedsRoomId, date: r.date, available: r.available, price: r.price, min_stay: r.minStay }),
          });
          const text = await res.text();
          if (!res.ok) throw new Error('nobeds_push_' + res.status);
          if (text.trim().startsWith('{')) { const j = JSON.parse(text); if (j.error || j.success === false) throw new Error('nobeds_push_rejected'); }
          save.run(propertyId, r.nobedsRoomId, r.date, r.available, r.price, r.minStay, new Date(now).toISOString());
          report.pushed++;
        } catch (e) { report.failed++; if (report.errors.length < 10) report.errors.push(String(e.message || e).replaceAll(token, '[redacted]')); }
      }
    };
    await Promise.all(Array.from({ length: Math.max(1, concurrency) }, worker));
  }
  store.db.prepare('UPDATE nobeds_config SET push_report=? WHERE property_id=?').run(JSON.stringify(report), propertyId);
  return report;
}

export function startNobedsPush(store, { minutes = 5 } = {}) {
  let running = false;
  const tick = async () => {
    if (running) return; running = true;
    try { for (const { property_id } of store.db.prepare('SELECT property_id FROM nobeds_config WHERE push_enabled=1').all()) {
      try { await runNobedsPush(store, property_id); } catch (e) { console.error('nobeds push', property_id, e?.message); }
    } } finally { running = false; }
  };
  const t = setInterval(tick, minutes * 60000); t.unref?.(); setTimeout(tick, 40000).unref?.();
  return t;
}
