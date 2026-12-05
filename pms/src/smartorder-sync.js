// SmartOrder → JOVIAN 只读镜像同步（纯函数部分，浏览器与服务端共用）。
// SmartOrder 是主系统：这里只把它的订单翻译成 JOVIAN 的"镜像订单"，从不向 SmartOrder 写任何东西。
// 一张 SmartOrder 订单可含多间房（accomOrderInfos），每间房对应 JOVIAN 一条 stay，
// 外部编号 = `${orderNum}:${roomOrderNum}`，以它为键做 新增 / 更新 / 取消。
import { sourceOf } from './import-center.js';

export const SYNC_PROVIDER = 'smartorder';
export const SYNC_START = '2026-11-01';

const day = v => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}/.test(v)) ? v.slice(0, 10) : null;
const addDay = d => new Date(Date.parse(d + 'T00:00:00Z') + 86400000).toISOString().slice(0, 10);
const daysOf = (a, b) => { const out = []; for (let d = a; d < b; d = addDay(d)) out.push(d); return out; };
const sen = v => { const n = Number(v); return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) : 0; };
const clip = (v, max) => String(v ?? '').trim().slice(0, max);
const norm = v => String(v ?? '').trim().toLowerCase().replace(/\s+/g, ' ');

// 房间状态 40 已预订 / 70 已入住 / 80 已退房 / 50 已取消；房间状态缺失时退回整单状态。
export function stayStatus(room, order) {
  const s = { 40: 'confirmed', 70: 'checked_in', 80: 'checked_out', 50: 'cancelled' }[room?.status];
  if (s) return s;
  return { 3: 'checked_in', 4: 'cancelled', 5: 'cancelled', 6: 'cancelled', 7: 'checked_out' }[order?.reserveStatus] || 'confirmed';
}

// 渠道名 → JOVIAN 渠道代码（与导入中心同一套别名），认不出的记为 other，原名保留在 externalChannel。
export function channelSource(name) { return sourceOf(name || ''); }

// 在 JOVIAN 里找对应的房间与房型：房号按 label 精确匹配（不分大小写），房型按中/英文名匹配。
export function matchRoom(state, propertyId, room) {
  const resources = (state.resources || []).filter(r => r.propertyId === propertyId && !r.archived);
  const types = (state.roomTypes || []).filter(t => t.propertyId === propertyId && !t.archived);
  const resource = resources.find(r => norm(r.label) === norm(room.roomSerialNum)) || null;
  const byName = types.find(t => [t.names?.zh, t.names?.en].some(n => n && norm(n) === norm(room.roomTypeName)));
  const roomType = (resource && types.find(t => t.id === resource.roomTypeId)) || byName || null;
  return { resource, roomType };
}

// 把一张 SmartOrder 订单详情（/pms/api/v3/order/detail 的 data）翻译成镜像 stay 列表。
// 返回 { stays, problems }：problems 是无法映射的房间（例如 JOVIAN 还没有这个房型），不写入、只报告。
export function normalizeOrder(state, propertyId, detail) {
  const stays = [], problems = [];
  if (!detail || typeof detail.orderNum !== 'string' || !detail.orderNum) return { stays, problems: [{ code: 'order_shape' }] };
  const rooms = Array.isArray(detail.accomOrderInfos) ? detail.accomOrderInfos : [];
  // totalPaidAmount 是 SmartOrder 已收净额；按房间顺序分摊，余数落在最后一间。
  let paidLeft = sen(detail.totalPaidAmount);
  const channelOrderId = clip((detail.channelOrderNums || []).find(Boolean), 100);
  rooms.forEach((room, index) => {
    const externalId = `${detail.orderNum}:${room.roomOrderNum ?? index + 1}`;
    const start = day(room.checkInTime);
    let end = day(room.checkOutTime);
    if (!start || !end) { problems.push({ externalId, code: 'dates' }); return; }
    if (end <= start) end = addDay(start); // 钟点房 / 当日退：按一晚占用
    const { resource, roomType } = matchRoom(state, propertyId, room);
    if (!roomType) { problems.push({ externalId, code: 'room_type', roomTypeName: clip(room.roomTypeName, 80), room: clip(room.roomSerialNum, 40) }); return; }
    const nights = daysOf(start, end);
    const total = sen(room.roomTotalAmount);
    const given = new Map((room.roomRateDetails || []).filter(r => day(r.date)).map(r => [day(r.date), sen(r.rate)]));
    let nightlyRates;
    if (nights.every(d => given.has(d))) nightlyRates = nights.map(date => ({ date, amount: given.get(date) }));
    else {
      const base = Math.floor(total / nights.length), rest = total - base * nights.length;
      nightlyRates = nights.map((date, i) => ({ date, amount: base + (i === 0 ? rest : 0) }));
    }
    const charge = nightlyRates.reduce((n, r) => n + r.amount, 0);
    const paid = index === rooms.length - 1 ? paidLeft : Math.min(paidLeft, charge);
    paidLeft -= paid;
    const guest = (room.guestInfo || []).find(g => g?.guestName) || {};
    stays.push({
      externalId, orderNum: detail.orderNum,
      guest: clip(guest.guestName || detail.reserveName || 'SmartOrder guest', 100) || 'SmartOrder guest',
      phone: clip(guest.phone || detail.reservePhone, 40), email: clip(guest.email || detail.reserveEmail, 254),
      start, end, status: stayStatus(room, detail),
      resourceId: resource?.id || null, roomTypeId: roomType.id, productId: roomType.productId || 'room', gender: roomType.gender || 'any',
      nightly: nightlyRates[0]?.amount || 0, nightlyRates,
      source: channelSource(detail.channelName), externalChannel: clip(detail.channelName, 60),
      channelOrderId, collection: detail.payType === 1 && detail.channelCode && channelSource(detail.channelName) !== 'direct' ? 'channel' : 'hotel',
      paid, notes: clip(detail.remark, 2000), externalRoom: clip(room.roomSerialNum, 40), externalRoomType: clip(room.roomTypeName, 80),
      externalUpdated: clip(detail.orderCreateTime, 30),
    });
  });
  return { stays, problems };
}

// 每张 SmartOrder 订单生成一条 external_sync 命令：一张单出问题（例如库存冲突）不影响其他单。
export function syncCommand(state, propertyId, detail, runId) {
  const { stays, problems } = normalizeOrder(state, propertyId, detail);
  return { command: stays.length ? { type: 'external_sync', propertyId, provider: SYNC_PROVIDER, runId, orderNum: detail.orderNum, stays } : null, problems };
}

// 镜像订单字段：比较时只看这些，避免无变化的同步也推进版本。
export const mirroredFields = ['guest', 'phone', 'email', 'start', 'end', 'status', 'resourceId', 'roomTypeId', 'productId', 'gender', 'nightly', 'source', 'channelOrderId', 'collection', 'notes'];
