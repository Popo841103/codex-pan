// OTA 聊天自动收件：经 Nobeds 把 Booking.com / Airbnb 的客人消息拉进 JOVIAN「客人消息」。
// 1. 读 Nobeds 订单，按 OTA 订单号自动把 JOVIAN 订单和 Nobeds 会话关联起来（不再需要手工绑定）；
// 2. 对在住、待入住、离店 14 天内的会话拉取新消息（Booking.com 离店后还有 14 天回复窗口）。
// 只读：这里不发消息。Agoda、Trip.com 的聊天 Nobeds 接口不提供，仍在各自后台回复。
import { randomUUID, createHash } from 'node:crypto';
import { sourceOf } from '../src/import-center.js';
import { nobedsToken } from './nobeds-sync.js';

const CHAT_CHANNELS = ['booking', 'airbnb'];
const day = 86400000;
const ymd = ms => new Date(ms).toISOString().slice(0, 10);
const digest = value => createHash('sha256').update(value).digest('hex');

async function getJson(fetchImpl, route, token, query) {
  const url = new URL('https://api.nobeds.com/api/' + route + '/' + encodeURIComponent(token));
  for (const [k, v] of Object.entries(query || {})) url.searchParams.set(k, String(v));
  const res = await fetchImpl(url, { redirect: 'error', signal: AbortSignal.timeout(20000), headers: { Accept: 'application/json' } });
  if (!res.ok) throw new Error('nobeds_' + route + '_' + res.status);
  const text = await res.text();
  if (text.length > 5000000) throw new Error('nobeds_' + route + '_too_large');
  return JSON.parse(text);
}

export function matchOrder(orders, booking) {
  const ota = booking.referral_order_id == null ? '' : String(booking.referral_order_id).trim();
  const nid = String(booking.order_id);
  return orders.find(o => o.external?.provider === 'nobeds' && String(o.external.orderId ?? o.external.id) === nid)
    || (ota && orders.find(o => String(o.channelOrderId || '').trim() === ota)) || null;
}

function bindThreads(db, propertyId, bookings, report, today) {
  // Nobeds 酒店编号：订单里都带 hotel_id，只有一个时才记下（多个说明令牌不是单店的，不自动关联）。
  const hotels = [...new Set(bookings.map(b => b.hotel_id).filter(Number.isSafeInteger))];
  if (hotels.length === 1) db.prepare('UPDATE nobeds_config SET hotel_id=? WHERE property_id=? AND (hotel_id IS NULL OR hotel_id<>?)').run(hotels[0], propertyId, hotels[0]);
  else if (hotels.length > 1) {
    report.errors.push('nobeds_multiple_hotels');
    return [];
  }
  const hotelId = db.prepare('SELECT hotel_id FROM nobeds_config WHERE property_id=?').get(propertyId)?.hotel_id;

  const state = JSON.parse(db.prepare('SELECT body FROM properties WHERE id=?').get(propertyId)?.body || '{"orders":[]}');
  const orders = (state.orders || []).filter(o => o.propertyId === propertyId);
  if (hotelId) {
    for (const b of bookings) {
      const channel = sourceOf(b.referral || '');
      if (!CHAT_CHANNELS.includes(channel) || !Number.isSafeInteger(b.order_id) || b.hotel_id !== hotelId) continue;
      const order = matchOrder(orders, b);
      if (!order) { if (report.unmatched.length < 30) report.unmatched.push({ channel, otaOrder: String(b.referral_order_id ?? '').slice(0, 40), checkin: String(b.checkin || '').slice(0, 10) }); continue; }
      if (order.source !== channel) continue;
      if (db.prepare('SELECT 1 FROM ota_threads WHERE property_id=? AND (rid=? OR order_id=?)').get(propertyId, b.order_id, order.id)) continue;
      const id = randomUUID();
      db.prepare('INSERT INTO ota_threads(id,property_id,hotel_id,rid,order_id,channel) VALUES(?,?,?,?,?,?)').run(id, propertyId, hotelId, b.order_id, order.id, channel);
      db.prepare('INSERT INTO ota_audit VALUES(?,?,?,?,?,?)').run(randomUUID(), id, null, 'auto_bind', report.at, JSON.stringify({ rid: b.order_id }));
      report.linked++;
    }
  }

  const byId = new Map(orders.map(o => [o.id, o]));
  return db.prepare('SELECT * FROM ota_threads WHERE property_id=? AND hotel_id=?').all(propertyId, hotelId).filter(t => {
    const o = byId.get(t.order_id);
    return o && CHAT_CHANNELS.includes(t.channel) && o.source === t.channel && o.status !== 'cancelled' && o.end >= ymd(today - 14 * day);
  });
}

export async function runNobedsInbox(store, propertyId, { fetchImpl = globalThis.fetch, now = Date.now() } = {}) {
  const report = { at: new Date(now).toISOString(), linked: 0, threads: 0, imported: 0, unmatched: [], errors: [] };
  const db = store.db;
  const cfg = db.prepare('SELECT sealed_token, mapping_pending FROM nobeds_config WHERE property_id=?').get(propertyId);
  if (cfg?.mapping_pending) return { ...report, errors: ['nobeds_map_pending'] };
  const token = nobedsToken(store, propertyId);
  if (!cfg || !token) return { ...report, errors: ['not_configured'] };
  // Every replacement seals a fresh value, even when the new mapping is identical.
  // Recheck after asynchronous calls inside each write transaction.
  const check = db.prepare('SELECT hotel_id FROM nobeds_config WHERE property_id=? AND sealed_token=? AND mapping_pending=0');
  const current = () => check.get(propertyId, cfg.sealed_token);
  const superseded = () => ({ ...report, unmatched: [], errors: ['nobeds_report_superseded'] });
  const today = now + 8 * 3600000;
  let bookings = [];
  try {
    const rows = await getJson(fetchImpl, 'bookings', token, { fromdate: ymd(today - 30 * day), todate: ymd(today + 120 * day) });
    if (!Array.isArray(rows) || rows.some(row => !row || typeof row !== 'object')) throw new Error('nobeds_bookings_contract');
    bookings = rows;
  } catch (e) {
    report.errors.push(/^nobeds_bookings_(?:\d{3}|too_large|contract)$/.test(e?.message) ? e.message : 'nobeds_bookings_failed');
  }
  const threads = store.transaction(() => current() && bindThreads(db, propertyId, bookings, report, today));
  if (!threads) return superseded();
  for (const thread of threads) {
    if (current()?.hotel_id !== thread.hotel_id) return superseded();
    report.threads++;
    let rows;
    try {
      const raw = await getJson(fetchImpl, 'messages', token, { rid: thread.rid });
      if (!Array.isArray(raw) || raw.some(r => r?.hotel_id !== thread.hotel_id || r.rid !== thread.rid)) throw new Error('messages_contract');
      rows = raw.filter(r => Number.isSafeInteger(r.id) && r.rid === thread.rid && typeof r.message === 'string');
    } catch (e) {
      const changed = store.transaction(() => current()?.hotel_id === thread.hotel_id &&
        db.prepare('UPDATE ota_threads SET last_error=? WHERE id=?').run('messages_upstream', thread.id));
      if (!changed) return superseded();
      report.errors.push('messages_upstream'); continue;
    }
    const at = new Date(now).toISOString();
    let imported = 0;
    const saved = store.transaction(() => {
      if (current()?.hotel_id !== thread.hotel_id) return false;
      for (const row of rows) for (const [direction, body] of [['in', row.message], ['out_sync', row.reply || '']]) if (body && body.length <= 20000) {
        imported += db.prepare('INSERT OR IGNORE INTO ota_messages VALUES(?,?,?,?,?,?,?)')
          .run(randomUUID(), thread.id, row.id + ':' + digest(body), direction, body, new Date(row.created_at || now).toISOString(), at).changes;
      }
      db.prepare('UPDATE ota_threads SET revision=revision+1,last_sync=?,last_error=NULL WHERE id=?').run(at, thread.id);
      if (imported) db.prepare('INSERT INTO ota_audit VALUES(?,?,?,?,?,?)').run(randomUUID(), thread.id, null, 'auto_sync', at, JSON.stringify({ imported }));
      return true;
    });
    if (!saved) return superseded();
    report.imported += imported;
  }
  const result = db.prepare('UPDATE nobeds_config SET inbox_report=? WHERE property_id=? AND sealed_token=? AND mapping_pending=0')
    .run(JSON.stringify(report), propertyId, cfg.sealed_token);
  return result.changes ? report : superseded();
}

// 定时给所有填了 Nobeds 令牌的门店收件（默认每分钟）。
export function startNobedsInbox(store, { minutes = 1, fetchImpl } = {}) {
  let running = false;
  const tick = async () => {
    if (running) return; running = true;
    try {
      for (const { property_id } of store.db.prepare('SELECT property_id FROM nobeds_config WHERE mapping_pending=0').all()) {
        try { await runNobedsInbox(store, property_id, { fetchImpl }); } catch (e) { console.error('nobeds inbox', property_id, e?.message); }
      }
    } finally { running = false; }
  };
  const timer = setInterval(tick, minutes * 60000);
  timer.unref?.();
  setTimeout(tick, 15000).unref?.();
  return timer;
}
