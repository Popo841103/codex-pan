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

export async function runNobedsInbox(store, propertyId, { fetchImpl = globalThis.fetch, now = Date.now() } = {}) {
  const report = { at: new Date(now).toISOString(), linked: 0, threads: 0, imported: 0, unmatched: [], errors: [] };
  const token = nobedsToken(store, propertyId);
  if (!token) return { ...report, errors: ['not_configured'] };
  const db = store.db;
  const today = now + 8 * 3600000;
  let bookings = [];
  try {
    bookings = await getJson(fetchImpl, 'bookings', token, { fromdate: ymd(today - 30 * day), todate: ymd(today + 120 * day) });
    if (!Array.isArray(bookings)) throw new Error('nobeds_bookings_contract');
  } catch (e) { report.errors.push(String(e.message || e).replaceAll(token, '[redacted]')); }

  // Nobeds 酒店编号：订单里都带 hotel_id，只有一个时才记下（多个说明令牌不是单店的，不自动关联）。
  const hotels = [...new Set(bookings.map(b => b.hotel_id).filter(Number.isSafeInteger))];
  if (hotels.length === 1) db.prepare('UPDATE nobeds_config SET hotel_id=? WHERE property_id=? AND (hotel_id IS NULL OR hotel_id<>?)').run(hotels[0], propertyId, hotels[0]);
  else if (hotels.length > 1) report.errors.push('nobeds_multiple_hotels');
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
      db.prepare('INSERT INTO ota_audit VALUES(?,?,?,?,?,?)').run(randomUUID(), id, null, 'auto_bind', new Date(now).toISOString(), JSON.stringify({ rid: b.order_id }));
      report.linked++;
    }
  }

  const byId = new Map(orders.map(o => [o.id, o]));
  const threads = db.prepare('SELECT * FROM ota_threads WHERE property_id=?').all(propertyId).filter(t => {
    const o = byId.get(t.order_id);
    return o && o.status !== 'cancelled' && o.end >= ymd(today - 14 * day);
  });
  for (const thread of threads) {
    report.threads++;
    let rows;
    try {
      const raw = await getJson(fetchImpl, 'messages', token, { rid: thread.rid });
      if (!Array.isArray(raw)) throw new Error('messages_contract');
      rows = raw.filter(r => Number.isSafeInteger(r.id) && r.rid === thread.rid && typeof r.message === 'string');
    } catch (e) {
      db.prepare('UPDATE ota_threads SET last_error=? WHERE id=?').run('messages_upstream', thread.id);
      report.errors.push('messages_upstream'); continue;
    }
    const at = new Date(now).toISOString();
    let imported = 0;
    store.transaction(() => {
      for (const row of rows) for (const [direction, body] of [['in', row.message], ['out_sync', row.reply || '']]) if (body && body.length <= 20000) {
        imported += db.prepare('INSERT OR IGNORE INTO ota_messages VALUES(?,?,?,?,?,?,?)')
          .run(randomUUID(), thread.id, row.id + ':' + digest(body), direction, body, new Date(row.created_at || now).toISOString(), at).changes;
      }
      db.prepare('UPDATE ota_threads SET revision=revision+1,last_sync=?,last_error=NULL WHERE id=?').run(at, thread.id);
      if (imported) db.prepare('INSERT INTO ota_audit VALUES(?,?,?,?,?,?)').run(randomUUID(), thread.id, null, 'auto_sync', at, JSON.stringify({ imported }));
    });
    report.imported += imported;
  }
  db.prepare('UPDATE nobeds_config SET inbox_report=? WHERE property_id=?').run(JSON.stringify(report), propertyId);
  return report;
}

// 定时给所有填了 Nobeds 令牌的门店收件（默认每分钟）。
export function startNobedsInbox(store, { minutes = 1, fetchImpl } = {}) {
  let running = false;
  const tick = async () => {
    if (running) return; running = true;
    try {
      for (const { property_id } of store.db.prepare('SELECT property_id FROM nobeds_config').all()) {
        try { await runNobedsInbox(store, property_id, { fetchImpl }); } catch (e) { console.error('nobeds inbox', property_id, e?.message); }
      }
    } finally { running = false; }
  };
  const timer = setInterval(tick, minutes * 60000);
  timer.unref?.();
  setTimeout(tick, 15000).unref?.();
  return timer;
}
