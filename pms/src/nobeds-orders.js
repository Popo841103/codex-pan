// 把 Nobeds 的订单（GET /api/bookings）翻译成 external_sync 镜像 stay。
// 房型靠「Nobeds 房源 → JOVIAN 房型」映射（设置页配置）；不指定房间，由前台排房。
import { sourceOf } from './import-center.js';

const clip = (v, n) => (v == null ? '' : String(v)).slice(0, n);
const day = v => { const m = String(v || '').match(/^(\d{4}-\d{2}-\d{2})/); return m ? m[1] : null; };
const addDay = d => new Date(Date.parse(d + 'T00:00:00Z') + 86400000).toISOString().slice(0, 10);
const nightsOf = (a, b) => { const out = []; for (let d = a; d < b; d = addDay(d)) out.push(d); return out; };
const sen = v => { const n = Number(v); return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) : 0; };

export function nobedsStatus(b) {
  const s = String(b.status || '').toLowerCase();
  if (b.canceled === true || b.canceled === 1 || b.canceled === '1' || /cancel/.test(s)) return 'cancelled';
  if (/checked.?out|departed/.test(s)) return 'checked_out';
  if (/checked.?in|in.?house|arrived/.test(s)) return 'checked_in';
  return 'confirmed';
}

// roomMap：{ [nobedsRoomId]: jovianRoomTypeId }
export function normalizeNobedsBooking(state, propertyId, b, roomMap) {
  const problems = [];
  if (!b || !Number.isSafeInteger(b.order_id) || b.order_id < 1) return { stays: [], problems: [{ code: 'order_shape' }] };
  const orderNum = String(b.order_id), externalId = orderNum + ':1';
  const start = day(b.checkin); let end = day(b.checkout);
  if (!start || !end) return { stays: [], problems: [{ externalId, code: 'dates' }] };
  if (end <= start) end = addDay(start);
  const roomTypeId = roomMap[String(b.room_id)];
  const roomType = (state.roomTypes || []).find(t => t.id === roomTypeId && t.propertyId === propertyId && !t.archived);
  if (!roomType) return { stays: [], problems: [{ externalId, code: 'room_type', nobedsRoom: clip(b.room_id, 20) }] };
  const nights = nightsOf(start, end);
  const total = sen(b.total ?? b.price);
  const base = Math.floor(total / nights.length), rest = total - base * nights.length;
  const nightlyRates = nights.map((date, i) => ({ date, amount: base + (i === 0 ? rest : 0) }));
  const referral = clip(b.referral, 60);
  const source = referral ? sourceOf(referral) : (String(b.referral_order_id || '').startsWith('BDC') ? 'booking' : 'other');
  const paid = Math.min(sen(b.prepay), total);
  return { problems, stays: [{
    externalId, orderNum,
    guest: clip(b.name, 100) || 'Nobeds guest', phone: clip(b.phone, 40), email: clip(b.email, 254),
    start, end, status: nobedsStatus(b),
    resourceId: null, roomTypeId: roomType.id, productId: roomType.productId || 'room', gender: roomType.gender || 'any',
    nightly: nightlyRates[0]?.amount || 0, nightlyRates,
    source, externalChannel: referral || 'Nobeds',
    channelOrderId: clip(b.referral_order_id, 100),
    collection: source !== 'direct' && paid >= total && total > 0 ? 'channel' : 'hotel',
    paid, notes: clip(b.notes ?? b.comment ?? '', 2000), externalRoom: clip(b.room_id, 40),
  }] };
}

// 过渡期同一张 OTA 单可能已经从 SmartOrder 镜像进来（或前台手工录入）：按渠道 + OTA 订单号找，找到就不再重复建单。
export function duplicateOf(state, propertyId, stay) {
  if (!stay.channelOrderId) return null;
  return (state.orders || []).find(o => o.propertyId === propertyId && o.status !== 'cancelled'
    && String(o.channelOrderId || '').trim() === stay.channelOrderId.trim() && o.source === stay.source
    && (o.external?.provider || '') !== 'nobeds') || null;
}

export function nobedsSyncCommand(state, propertyId, booking, roomMap, runId) {
  const { stays, problems } = normalizeNobedsBooking(state, propertyId, booking, roomMap);
  const kept = [], dups = [];
  for (const s of stays) { const d = duplicateOf(state, propertyId, s); if (d) dups.push({ externalId: s.externalId, existing: d.id }); else kept.push(s); }
  return { command: kept.length ? { type: 'external_sync', propertyId, provider: 'nobeds', runId, orderNum: String(booking.order_id), stays: kept } : null, problems, duplicates: dups };
}
