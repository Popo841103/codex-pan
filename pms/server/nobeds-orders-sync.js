// Nobeds → JOVIAN 订单导入：OTA 经 Nobeds 进来的订单（新单 / 改单 / 取消）写进 JOVIAN，
// 复用 external_sync 镜像规则（前台已办的入住、收款、换房不被覆盖）。默认关闭，管理员在设置页打开。
import { createHash } from 'node:crypto';
import { ServiceError } from './store.js';
import { invalidateNobedsMapping, nobedsToken } from './nobeds-sync.js';
import { nobedsStatus, nobedsSyncCommand, nobedsBatchConflicts } from '../src/nobeds-orders.js';
import { apply, preview } from '../src/demo-store.js';
import { InventoryConflict } from '../src/inventory.js';

const day = 86400000;
const ymd = ms => new Date(ms).toISOString().slice(0, 10);
const key = (...p) => 'nb-' + createHash('sha256').update(p.join('|')).digest('hex').slice(0, 40);

export function ensureNobedsOrderTables(db) {
  db.exec(`CREATE TABLE IF NOT EXISTS nobeds_room_map(property_id TEXT NOT NULL REFERENCES properties(id), nobeds_room_id INTEGER NOT NULL,
    room_type_id TEXT NOT NULL, PRIMARY KEY(property_id, nobeds_room_id))`);
  // Redacted comparison cache for the latest report only. Do not copy a
  // booking payload or use the independently truncated duplicate summary.
  db.exec(`CREATE TABLE IF NOT EXISTS nobeds_order_review(
    property_id TEXT NOT NULL REFERENCES properties(id), epoch INTEGER NOT NULL, revision INTEGER NOT NULL,
    position INTEGER NOT NULL, order_id INTEGER NOT NULL, entry TEXT NOT NULL, PRIMARY KEY(property_id,position));
    CREATE INDEX IF NOT EXISTS nobeds_review_by_id ON nobeds_order_review(property_id,order_id,position)`);
  const cols = db.prepare('PRAGMA table_info(nobeds_config)').all().map(c => c.name);
  if (!cols.length) return;
  if (!cols.includes('orders_enabled')) db.exec('ALTER TABLE nobeds_config ADD COLUMN orders_enabled INTEGER NOT NULL DEFAULT 0');
  if (!cols.includes('sync_user_id')) db.exec('ALTER TABLE nobeds_config ADD COLUMN sync_user_id TEXT');
  if (!cols.includes('orders_report')) db.exec('ALTER TABLE nobeds_config ADD COLUMN orders_report TEXT');
  if (!cols.includes('orders_epoch')) db.exec('ALTER TABLE nobeds_config ADD COLUMN orders_epoch INTEGER NOT NULL DEFAULT 0');
  if (!cols.includes('orders_map_epoch')) db.exec('ALTER TABLE nobeds_config ADD COLUMN orders_map_epoch INTEGER NOT NULL DEFAULT 0');
}

function isAdmin(store, user, propertyId) {
  return typeof propertyId === 'string' && user?.id && store.db.prepare(`SELECT 1 FROM users JOIN user_properties ON users.id=user_properties.user_id
    WHERE users.id=? AND users.active=1 AND users.role='admin' AND user_properties.property_id=?
      AND COALESCE(NULLIF(user_properties.role,''),users.role)='admin'`).get(user.id, propertyId);
}

function requireAdmin(store, user, propertyId) {
  if (!isAdmin(store, user, propertyId)) throw new ServiceError(403, 'forbidden');
}

export function roomMap(store, propertyId) {
  return Object.fromEntries(store.db.prepare('SELECT nobeds_room_id, room_type_id FROM nobeds_room_map WHERE property_id=?').all(propertyId)
    .map(r => [String(r.nobeds_room_id), r.room_type_id]));
}

export function nobedsOrdersStatus(store, user, propertyId) {
  requireAdmin(store, user, propertyId);
  const cfg = store.db.prepare('SELECT orders_enabled, orders_report, mapping_pending, orders_epoch FROM nobeds_config WHERE property_id=?').get(propertyId);
  return { configured: !!cfg, enabled: cfg?.orders_enabled === 1, mappingPending:cfg?.mapping_pending===1, epoch:cfg?.orders_epoch ?? 0,
    reviewEpoch:currentReviewEpoch(store,propertyId),
    report: cfg?.orders_report ? JSON.parse(cfg.orders_report) : null,
    map: store.db.prepare('SELECT nobeds_room_id nobedsRoomId, room_type_id roomTypeId FROM nobeds_room_map WHERE property_id=? ORDER BY nobeds_room_id').all(propertyId) };
}

// Only the latest report has a drill-down. Each page must still match the
// property, source configuration, saved report and local inventory revision.
function currentReviewEpoch(store,propertyId){
  return store.db.prepare(`SELECT r.epoch FROM nobeds_order_review r
    JOIN nobeds_config c ON c.property_id=r.property_id AND c.orders_epoch=r.epoch
    JOIN properties p ON p.id=r.property_id AND p.revision=r.revision
    WHERE r.property_id=? AND r.position=0 AND c.mapping_pending=0 AND c.orders_report IS NOT NULL
      AND COALESCE(json_extract(c.orders_report,'$.mappingChanged'),0)=0`).get(propertyId)?.epoch??null;
}

export function nobedsReviewPage(store,user,{propertyId,epoch,offset=0,orderId}={}){
  return store.transaction(()=>{
    requireAdmin(store,user,propertyId);
    if(!Number.isSafeInteger(epoch)||epoch<1||!Number.isSafeInteger(offset)||offset<0||
       orderId!==undefined&&(!Number.isSafeInteger(orderId)||orderId<1))throw new ServiceError(400,'input');
    if(currentReviewEpoch(store,propertyId)!==epoch)throw new ServiceError(409,'nobeds_report_superseded');
    const where='property_id=? AND epoch=?'+(orderId===undefined?'':' AND order_id=?');
    const args=orderId===undefined?[propertyId,epoch]:[propertyId,epoch,orderId];
    const total=store.db.prepare('SELECT COUNT(*) AS n FROM nobeds_order_review WHERE '+where).get(...args).n;
    const rows=store.db.prepare('SELECT entry FROM nobeds_order_review WHERE '+where+' ORDER BY position LIMIT 10 OFFSET ?')
      .all(...args,offset).map(r=>JSON.parse(r.entry));
    return {propertyId,epoch,offset,total,rows};
  });
}

function checkedMap(rows) {
  if (!Array.isArray(rows) || rows.length > 500) throw new ServiceError(400, 'input');
  const result = {};
  for (const m of rows) {
    if (!Number.isSafeInteger(m?.nobedsRoomId) || m.nobedsRoomId < 1 || Object.hasOwn(result, m.nobedsRoomId) ||
        typeof m.roomTypeId !== 'string' || !m.roomTypeId) throw new ServiceError(400, 'input');
    result[m.nobedsRoomId] = m.roomTypeId;
  }
  return result;
}
function sameMapping(a, b) {
  const ids = Object.keys(a);
  return ids.length === Object.keys(b).length && ids.every(id => a[id] === b[id]);
}

export function saveNobedsRoomMap(store, user, { propertyId, map, expectedMap, expectedAccount, expectedCheck } = {}) {
  return store.transaction(() => {
    requireAdmin(store, user, propertyId);
    const proposed = checkedMap(map);
    const current = roomMap(store, propertyId);
    const row=store.db.prepare('SELECT mapping_pending,updated_at,last_report FROM nobeds_config WHERE property_id=?').get(propertyId);
    const pending=row?.mapping_pending;
    const report=row?.last_report?JSON.parse(row.last_report):null;
    if(expectedAccount!==undefined&&expectedAccount!==row?.updated_at||
       expectedCheck!==undefined&&expectedCheck!==(report?.at??null))throw new ServiceError(409,'nobeds_map_stale');
    if (pending && expectedMap === undefined) throw new ServiceError(409, 'nobeds_map_pending');
    // Compare the complete displayed mapping inside the write transaction.
    // The old side may include an archived type that the user is correcting.
    if (expectedMap !== undefined && !sameMapping(current, checkedMap(expectedMap)))
      throw new ServiceError(409, 'nobeds_map_stale');
    if(pending){
      const ids=(report?.rentals||[]).filter(x=>Number.isSafeInteger(x.roomId)&&x.roomId>0);
      const active=new Set(ids.filter(x=>x.active!==false).map(x=>x.roomId));
      if(!expectedAccount||!expectedCheck||report?.isActive!==true||report?.errors?.length||
         !ids.length||new Set(ids.map(x=>x.roomId)).size!==ids.length||map.some(x=>!active.has(x.nobedsRoomId)))
        throw new ServiceError(409,'nobeds_map_pending');
    }
    const state = JSON.parse(store.db.prepare('SELECT body FROM properties WHERE id=?').get(propertyId)?.body || '{}');
    const types = new Set((state.roomTypes || []).filter(t => t.propertyId === propertyId && !t.archived).map(t => t.id));
    if (map.some(m => !types.has(m.roomTypeId))) throw new ServiceError(400, 'input');
    if (!sameMapping(current, proposed)) {
      store.db.prepare('DELETE FROM nobeds_room_map WHERE property_id=?').run(propertyId);
      const insert = store.db.prepare('INSERT INTO nobeds_room_map VALUES(?,?,?)');
      for (const m of map) insert.run(propertyId, m.nobedsRoomId, m.roomTypeId);
      store.db.prepare(`UPDATE nobeds_config SET orders_epoch=orders_epoch+1,
        orders_map_epoch=orders_map_epoch+1 WHERE property_id=?`).run(propertyId);
      invalidateNobedsMapping(store, propertyId);
    }
    if (pending) store.db.prepare('UPDATE nobeds_config SET mapping_pending=0 WHERE property_id=?').run(propertyId);
    return nobedsOrdersStatus(store, user, propertyId);
  });
}

export function setNobedsOrdersEnabled(store, user, { propertyId, enabled, expectedEpoch } = {}) {
  return store.transaction(() => {
    requireAdmin(store, user, propertyId);
    if (typeof enabled !== 'boolean') throw new ServiceError(400, 'input');
    const cfg = store.db.prepare('SELECT mapping_pending,orders_epoch FROM nobeds_config WHERE property_id=?').get(propertyId);
    if (!cfg) throw new ServiceError(404, 'not_configured');
    if(enabled&&expectedEpoch!==undefined&&expectedEpoch!==cfg.orders_epoch)throw new ServiceError(409,'nobeds_report_superseded');
    if (enabled && cfg.mapping_pending) throw new ServiceError(409, 'nobeds_map_pending');
    if (enabled && !store.db.prepare('SELECT 1 FROM nobeds_room_map WHERE property_id=?').get(propertyId)) throw new ServiceError(409, 'nobeds_map_required');
    const actorId = enabled ? user.id : null;
    store.db.prepare(`UPDATE nobeds_config SET orders_enabled=?, sync_user_id=?, orders_epoch=orders_epoch+1
      WHERE property_id=? AND (orders_enabled<>? OR sync_user_id IS NOT ?)`)
      .run(Number(enabled), actorId, propertyId, Number(enabled), actorId);
    return nobedsOrdersStatus(store, user, propertyId);
  });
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

// Only known local categories belong in the report. A thrown fetch or parser
// error might contain the remote URL, credential, or part of a response.
const syncErrors = new Set(['date_range','input','scope','duplicate','duplicate_stay','external_bill_state','external_missing_stay',
  'external_in_house','audited','forbidden','room_type_scope','stale_revision','idempotency_conflict','login_required']);
const retryInBox = e => /allocation|inventory/i.test(e?.message || '');
const errorCode = e => e instanceof InventoryConflict || retryInBox(e) ? 'inventory_conflict' : syncErrors.has(e?.message) ? e.message : 'sync_failed';

const superseded = 'nobeds_report_superseded';
const staleMap = 'nobeds_map_stale';

// Reserve one generation per property before doing any I/O. The scheduler
// must use the currently enabled operator. Explicit administrator runs are
// independent of the scheduler switch but still require a valid session.
function beginRun(store, propertyId, user, sessionActive, expectedEpoch) {
  return store.transaction(() => {
    const db = store.db;
    const cfg = db.prepare('SELECT * FROM nobeds_config WHERE property_id=?').get(propertyId);
    if (!cfg) return { error: 'not_configured' };
    if (cfg.mapping_pending) return { error: 'nobeds_map_pending' };
    if (!user && (!cfg.orders_enabled || !cfg.sync_user_id)) return { error: 'sync_user_missing' };
    const actor = { id: user ? user.id : cfg.sync_user_id };
    const authorized = () => {
      if (!isAdmin(store, actor, propertyId) || (user && user.id !== actor.id)) return false;
      try { return sessionActive === undefined || sessionActive() === true; }
      catch { return false; }
    };
    if (!authorized()) return { error: user ? 'forbidden' : 'sync_user_missing' };
    if(expectedEpoch!==undefined&&expectedEpoch!==cfg.orders_epoch)throw new ServiceError(409,superseded);
    const token = nobedsToken(store, propertyId);
    if (!token) return { error: 'not_configured' };
    const map = roomMap(store, propertyId);
    const epoch = db.prepare(`UPDATE nobeds_config SET orders_epoch=orders_epoch+1 WHERE property_id=?
      RETURNING orders_epoch`).get(propertyId).orders_epoch;
    const current = db.prepare(`SELECT orders_enabled,sync_user_id,orders_epoch,orders_map_epoch FROM nobeds_config
      WHERE property_id=? AND sealed_token=? AND mapping_pending=0`);
    let retired = false;
    function invalidation() {
      if (retired) return superseded;
      const row = current.get(propertyId, cfg.sealed_token);
      if (!row || !authorized() || (!user && (!row.orders_enabled || row.sync_user_id !== actor.id))) {
        retired = true;
        return superseded;
      }
      // Every map edit advances both counters. Any additional increment means
      // a new run or operator setting took precedence, even in the same second.
      const edits = row.orders_map_epoch - cfg.orders_map_epoch;
      if (row.orders_epoch !== epoch + edits) return superseded;
      if (edits || !sameMapping(map, roomMap(store, propertyId))) return staleMap;
      return null;
    }
    return { token, actor, map, epoch, invalidation };
  });
}

// A trial keeps only the report. Neither successful nor failed attempts call
// Store.command, reserve inventory, issue receipts, or update the property.
export async function runNobedsOrders(store, propertyId, { dryRun = false, user = null, sessionActive, expectedEpoch, fetchImpl = globalThis.fetch, now = Date.now() } = {}) {
  const runId = 'nb-' + new Date(now).toISOString().replace(/[^0-9]/g, '').slice(0, 14);
  const report = { runId, at: new Date(now).toISOString(), dryRun, bookings: 0, created: 0, updated: 0, unchanged: 0,
    ...(dryRun ? {wouldCreate:0, wouldUpdate:0, wouldWrite:0} : {}),
    duplicateCount:0, duplicates:[], reviewCount:0, reviews:[], conflictCount:0, conflicts:[],
    boxed:[], problemCount:0, problems:[], errorCount:0, errors:[] };
  const { error, token, actor, map, epoch, invalidation } = beginRun(store, propertyId, user, sessionActive, expectedEpoch);
  if (error) return { ...report, errorCount:1, errors:[error] };
  const empty = structuredClone(report),comparisons=[];
  const finish = () => store.transaction(() => {
    const reason = invalidation();
    if (!reason) return save(store, propertyId, report,comparisons,epoch);
    const rejected = { ...empty, errorCount:1, errors:[reason] };
    if (reason === staleMap) {
      rejected.bookings = report.bookings;
      rejected.mappingChanged = true;
      // Preserve a prior completed report (already flagged as stale by the
      // mapping edit). For a first run, keep the original diagnostic only.
      if (!sameMapping(map, roomMap(store, propertyId)) &&
          !store.db.prepare('SELECT orders_report FROM nobeds_config WHERE property_id=?').get(propertyId).orders_report)
        return save(store, propertyId, rejected);
    }
    return rejected;
  });
  const today = now + 8 * 3600000;
  let rows;
  try { rows = await getBookings(fetchImpl, token, ymd(today - 30 * day), ymd(today + 365 * day)); }
  catch (e) {
    report.errors.push(/^nobeds_bookings_(?:\d{3}|too_large|contract)$/.test(e?.message) ? e.message : 'nobeds_bookings_failed');
  }
  report.bookings = rows?.length || 0;
  if (report.errors.length || invalidation()) return finish();
  const read = () => JSON.parse(store.db.prepare('SELECT body FROM properties WHERE id=?').get(propertyId).body);
  const batch=nobedsBatchConflicts(rows);
  let trial = dryRun ? read() : null;
  for (const b of rows) {
    const state = dryRun ? trial : read();
    const { command, problems, duplicates, reviews, comparison } = nobedsSyncCommand(state, propertyId, b, map, runId,batch);
    if(comparison)comparisons.push(comparison);
    report.reviewCount += reviews.length;
    report.reviews.push(...reviews.slice(0, 50 - report.reviews.length));
    for (const p of problems) {
      const item = {orderId:Number.isSafeInteger(b?.order_id) ? b.order_id : null, ...p};
      if (!/^\d+$/.test(item.nobedsRoom)) delete item.nobedsRoom;
      report.problems.push(item);
    }
    report.duplicates.push(...duplicates.map(d => ({ orderId: b.order_id, existing: d.existing })));
    // A repeated cancellation is still a conflict even when the reducer
    // returns external_unchanged or a missing price prevents a command.
    const incomingId = command?.stays[0]?.externalId ?? problems[0]?.externalId;
    if (incomingId && nobedsStatus(b) === 'cancelled' && state.orders.some(o =>
      o.propertyId === propertyId && o.external?.provider === 'nobeds' && !o.external.released &&
      o.external.id === incomingId && ['checked_in','checked_out'].includes(o.status))) {
      report.conflictCount++;
      if (report.conflicts.length < 50) report.conflicts.push(b.order_id);
    }
    if (!command) continue;
    const attempt = (cmd, suffix = '') => {
      const requestKey = key(runId, propertyId, epoch, command.orderNum, suffix);
      if (dryRun) {
        // apply returns a private copy. Advance it only after continuous
        // allocation succeeds, so a box retry starts from the previous state.
        const next = apply(state, {...cmd,id:requestKey,actor:'trial',at:report.at});
        preview(next, propertyId);
        const entry = next.externalSyncs[0];
        report.wouldCreate += entry.created;
        report.wouldUpdate += entry.updated;
        report.wouldWrite = report.wouldCreate + report.wouldUpdate;
        next.audit = [];
        trial = next;
        return;
      }
      const r = store.db.prepare('SELECT revision FROM properties WHERE id=?').get(propertyId);
      store.command(actor, { key: requestKey, expectedRevision: r.revision, command: cmd }, {
        beforeApply() {
          const reason = invalidation();
          if (reason) throw new ServiceError(409, reason);
        },
      });
      const entry = read().externalSyncs?.[0] || {};
      report.created += entry.created || 0; report.updated += entry.updated || 0;
    };
    try { attempt(command); }
    catch (e) {
      if (invalidation()) return finish();
      if (e.message === 'external_unchanged') { report.unchanged++; continue; }
      if (!retryInBox(e)) { report.errors.push(`${b.order_id}: ${errorCode(e)}`); continue; }
      // 房型满了：未入住的单先放进订单盒子，不漏单，报告里列出来让人处理。
      try { attempt({ ...command, stays: command.stays.map(s => s.status === 'confirmed' ? { ...s, boxed: true } : s) }, 'box'); report.boxed.push(b.order_id); }
      catch (e2) { if (e2.message === 'external_unchanged') report.unchanged++; else report.errors.push(`${b.order_id}: ${errorCode(e2)}`); }
    }
  }
  return finish();
}
function save(store, propertyId, report, comparisons=[],epoch) {
  // This runs inside finish()'s transaction. Replace only the derived cache
  // alongside the latest summary. Orders, receipts and audit are independent.
  store.db.prepare('DELETE FROM nobeds_order_review WHERE property_id=?').run(propertyId);
  if(comparisons.length){
    const revision=store.db.prepare('SELECT revision FROM properties WHERE id=?').get(propertyId).revision;
    const put=store.db.prepare('INSERT INTO nobeds_order_review(property_id,epoch,revision,position,order_id,entry) VALUES(?,?,?,?,?,?)');
    for(const [position,row] of comparisons.entries())put.run(propertyId,epoch,revision,position,row.orderId,JSON.stringify(row));
  }
  report.problemCount = report.problems.length;
  report.duplicateCount = report.duplicates.length;
  report.errorCount = report.errors.length;
  report.problems = report.problems.slice(0, 50); report.duplicates = report.duplicates.slice(0, 50); report.errors = report.errors.slice(0, 50);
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
