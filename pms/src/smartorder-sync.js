// SmartOrder → JOVIAN 只读镜像同步（纯函数部分，浏览器与服务端共用）。
// SmartOrder 是主系统：这里只把它的订单翻译成 JOVIAN 的"镜像订单"，从不向 SmartOrder 写任何东西。
// 一张 SmartOrder 订单可含多间房（accomOrderInfos），每间房对应 JOVIAN 一条 stay，
// 外部编号 = `${orderNum}:${roomOrderNum}`，以它为键做 新增 / 更新 / 取消。
import { sourceOf } from './import-center.js';
import {channelSourcesOverlap,orderReferences,referenceSource} from './reservations.js';

export const SYNC_PROVIDER = 'smartorder';
export const SYNC_START = '2026-11-01';

const day = v => {
  if(typeof v!=='string'||!/^\d{4}-\d{2}-\d{2}(?:$|[ T])/.test(v))return null;
  const d=v.slice(0,10),time=Date.parse(d+'T00:00:00Z');
  return Number.isFinite(time)&&new Date(time).toISOString().slice(0,10)===d?d:null;
};
const addDay = d => new Date(Date.parse(d + 'T00:00:00Z') + 86400000).toISOString().slice(0, 10);
const daysOf = (a, b) => { const out = []; for (let d = a; d < b; d = addDay(d)) out.push(d); return out; };
const sen = v => { const n = Number(v); return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) : 0; };
const validAmount=v=>(typeof v==='number'||typeof v==='string'&&/^\d+(?:\.\d+)?$/.test(v.trim()))&&
  Number.isFinite(Number(v))&&Number(v)>=0&&Number.isSafeInteger(sen(v));
// Keep an explicitly supplied local wall clock. Do not infer a timezone or
// invent a time on date-only records.
const localClock=v=>/^\d{4}-\d{2}-\d{2}[ T]([01]\d|2[0-3]):[0-5]\d(?::00(?:\.0+)?)?$/.test(v)?v.slice(11,16):null;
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

// A channel reference belongs to the reservation, not a particular room.
// Look at every supplied reference for a collision, without assigning the
// additional numbers to individual stays or comparing guest information.
const otaSources=new Set(['booking','agoda','airbnb','tripcom','expedia','traveloka','tiket','hostelworld','klook','vrbo']);
function referenceConflict(state,propertyId,stays,refs){
  const incoming=new Map(stays.map(s=>[s.externalId,s]));
  const source=referenceSource(stays[0],SYNC_PROVIDER);
  const known=new Set(),collisions=new Set();
  for(const old of state.orders||[]){
    if(old.propertyId!==propertyId)continue;
    const external=old.external;
    const smart=external&&(external.provider||SYNC_PROVIDER)===SYNC_PROVIDER;
    const ref=String(old.channelOrderId??'').trim();
    if(smart&&incoming.has(external.id)){
      // A missing or different OTA must not clear the prepayment. Two
      // unresolved channel names need an explicit match, not just "other".
      if(otaSources.has(old.source)&&old.source!==source)return true;
      if(old.source==='other'&&ref&&external.channel&&
         norm(external.channel)!==norm(stays[0].externalChannel))return true;
      // An extension may reorder the list of parent references. Retain a
      // known number, and never overwrite it with a different nonempty one.
      if(ref&&refs.size&&!refs.has(ref))return true;
      for(const key of orderReferences(old))known.add(key);
      if(ref)incoming.get(external.id).channelOrderId=ref;
      incoming.delete(external.id);
      continue;
    }
    // Only active siblings of this very same parent can share its key.
    if(smart&&!external.released&&external.orderNum===stays[0].orderNum)continue;
    // Stored sources are already validated JOVIAN codes. Re-parsing them
    // as display labels would turn e.g. bookingengine into "other".
    const prior=referenceSource(old);
    // Unknown channels cannot prove either identity or independence. Send
    // them for review, including cancelled or converted local reservations.
    if(channelSourcesOverlap(source,prior)){
      for(const key of orderReferences(old))if(refs.has(key))collisions.add(key);
    }
  }
  // A historical collision may not prevent a same-stay extension. A new room
  // or a newly claimed number still requires the operator to reconcile it.
  return [...collisions].some(key=>incoming.size>0||!known.has(key));
}

// Keep qualifiers and bed labels intact. A translation may repeat within a
// type, but may also be another type's name in a different language.
const typeNames=t=>[t.names?.zh,t.names?.en,t.names?.ms].filter(n=>typeof n==='string'&&n.trim()).map(norm);
const validSerial=v=>v==null||typeof v==='string'||Number.isSafeInteger(v);
const unmatched=problem=>({resource:null,roomType:null,problem});
export function matchRoom(state, propertyId, room) {
  if(!validSerial(room.roomSerialNum))return unmatched('unknown_room');
  if(room.roomTypeName!=null&&typeof room.roomTypeName!=='string')return unmatched('room_type');
  const resources = (state.resources || []).filter(r => r.propertyId === propertyId);
  const types = (state.roomTypes || []).filter(t => t.propertyId === propertyId);
  const serial=norm(room.roomSerialNum),name=norm(room.roomTypeName);
  const units=serial?resources.filter(r=>!r.archived&&norm(r.label)===serial):[];
  const names=name?types.filter(t=>!t.archived&&typeNames(t).includes(name)):[];
  if(units.length>1||(!units.length&&names.length>1))return unmatched('ambiguous_room');
  if(!units.length){
    if(!names[0]?.id)return unmatched('room_type');
    // A supplied serial may never fall back to an unassigned reservation.
    if(serial)return unmatched('unknown_room');
    if(types.some(t=>t!==names[0]&&t.id===names[0].id))return unmatched('ambiguous_room');
    return {resource:null,roomType:names[0]};
  }
  const resource=units[0];
  if(!resource.id)return unmatched('unknown_room');
  if(resources.some(r=>r!==resource&&r.id===resource.id))return unmatched('ambiguous_room');
  const linked=types.filter(t=>t.id&&t.id===resource.roomTypeId);
  if(linked.length>1)return unmatched('ambiguous_room');
  const roomType=linked[0];
  if(!roomType||roomType.archived)return unmatched('room_type');
  if(name&&!names.includes(roomType)){
    if(names.length)return unmatched('ambiguous_room');
    // Only the original unnamed, auto-created types had no name to check.
    if(!roomType.legacy||typeNames(roomType).length)return unmatched('room_type');
  }
  return {resource,roomType};
}

// 把一张 SmartOrder 订单详情（/pms/api/v3/order/detail 的 data）翻译成镜像 stay 列表。
// 返回 { stays, problems }：problems 是无法映射的房间（例如 JOVIAN 还没有这个房型），不写入、只报告。
export function normalizeOrder(state, propertyId, detail) {
  const stays = [], problems = [];
  if (!detail || typeof detail.orderNum !== 'string' || !detail.orderNum) return { stays, problems: [{ code: 'order_shape' }] };
  const rooms = Array.isArray(detail.accomOrderInfos) ? detail.accomOrderInfos : [];
  if(!rooms.length)return {stays,problems:[{code:'empty_order'}]};
  if(detail.currency!=null&&String(detail.currency).toUpperCase()!=='MYR')return {stays,problems:[{code:'currency'}]};
  // Missing payment information is not a zero. Skip the entire reservation
  // rather than replacing any of its recorded receipts with empty lines.
  if(detail.totalPaidAmount==null&&(state.orders||[]).some(o=>o.propertyId===propertyId&&
      (o.external?.provider||'smartorder')==='smartorder'&&o.external?.orderNum===detail.orderNum&&
      o.transactions?.some(t=>t.external&&t.amount)))return {stays,problems:[{code:'paid_missing'}]};
  if(detail.totalPaidAmount!=null&&!validAmount(detail.totalPaidAmount))return {stays,problems:[{code:'amount'}]};
  const ids=new Set();
  // totalPaidAmount 是 SmartOrder 已收净额；按房间顺序分摊，余数落在最后一间。
  let paidLeft = sen(detail.totalPaidAmount);
  const rawRefs=detail.channelOrderNums??[];
  if(!Array.isArray(rawRefs)||rawRefs.some(v=>!validSerial(v)||/[\u0000-\u001f\u007f]/.test(String(v??''))||String(v??'').trim().length>100))
    return {stays,problems:[{code:'order_shape'}]};
  const refs=new Set(rawRefs.map(v=>String(v??'').trim()).filter(Boolean));
  const channelOrderId=refs.values().next().value||'';
  rooms.forEach((room, index) => {
    if(!room||room.roomOrderNum==null||!String(room.roomOrderNum).trim()){problems.push({code:'missing_stay_key'});return;}
    const externalId = `${detail.orderNum}:${room.roomOrderNum}`;
    if(ids.has(externalId)){problems.push({externalId,code:'duplicate_stay'});return;}
    ids.add(externalId);
    if(room.status!=null?!['40','50','70','80'].includes(String(room.status)):
        !['2','3','4','5','6','7'].includes(String(detail.reserveStatus))){
      problems.push({externalId,code:'status'});return;
    }
    if(room.roomTotalAmount!=null&&!validAmount(room.roomTotalAmount)){
      problems.push({externalId,code:'amount'});return;
    }
    const start = day(room.checkInTime);
    let end = day(room.checkOutTime);
    if(!start||!end||end<start||Date.parse(end)-Date.parse(start)>366*86400000){problems.push({externalId,code:'dates'});return;}
    const arrivalTime=localClock(room.checkInTime),departureTime=localClock(room.checkOutTime);
    if(room.checkInTime.length>10&&!arrivalTime||room.checkOutTime.length>10&&!departureTime){
      problems.push({externalId,code:'time'});return;
    }
    if(end===start)end=addDay(start); // Existing conservative one-night mirror, flagged for manual review.
    const { resource, roomType, problem } = matchRoom(state, propertyId, room);
    if (!roomType) {
      problems.push({ externalId, code: problem||'room_type',
        roomTypeName:typeof room.roomTypeName==='string'?clip(room.roomTypeName,80):'',
        room:validSerial(room.roomSerialNum)?clip(room.roomSerialNum,40):'' });
      return;
    }
    const nights = daysOf(start, end);
    const total = sen(room.roomTotalAmount);
    const details=room.roomRateDetails??[];
    if(!Array.isArray(details)||details.some(r=>!day(r?.date)||!validAmount(r.rate))){
      problems.push({externalId,code:'amount'});return;
    }
    const given=new Map(details.map(r=>[day(r.date),sen(r.rate)]));
    // If nightly evidence exists, do not replace it with a guessed flat rate.
    if(given.size!==details.length||((details.length||room.roomTotalAmount==null)&&
        (given.size!==nights.length||!nights.every(d=>given.has(d))))){
      problems.push({externalId,code:'nightly_amount'});return;
    }
    let nightlyRates;
    if (nights.every(d => given.has(d))) nightlyRates = nights.map(date => ({ date, amount: given.get(date) }));
    else {
      const base = Math.floor(total / nights.length), rest = total - base * nights.length;
      nightlyRates = nights.map((date, i) => ({ date, amount: base + (i === 0 ? rest : 0) }));
    }
    const charge = nightlyRates.reduce((n, r) => n + r.amount, 0);
    if(room.roomTotalAmount!=null&&charge!==total){
      problems.push({externalId,code:'nightly_amount'});return;
    }
    const paid = index === rooms.length - 1 ? paidLeft : Math.min(paidLeft, charge);
    paidLeft -= paid;
    const guest = (room.guestInfo || []).find(g => g?.guestName) || {};
    stays.push({
      externalId, orderNum: detail.orderNum,
      guest: clip(guest.guestName || detail.reserveName || 'SmartOrder guest', 100) || 'SmartOrder guest',
      phone: clip(guest.phone || detail.reservePhone, 40), email: clip(guest.email || detail.reserveEmail, 254),
      start, end, status: stayStatus(room, detail),
      ...(arrivalTime?{arrivalTime}:{}),...(departureTime?{departureTime}:{}),
      resourceId: resource?.id || null, roomTypeId: roomType.id, productId: roomType.productId || 'room', gender: roomType.gender || 'any',
      nightly: nightlyRates[0]?.amount || 0, nightlyRates,
      source: channelSource(detail.channelName), externalChannel: clip(detail.channelName, 60),
      channelOrderId, collection: detail.payType === 1 && detail.channelCode && channelSource(detail.channelName) !== 'direct' ? 'channel' : 'hotel',
      paid, notes: clip(detail.remark, 2000), externalRoom: clip(room.roomSerialNum, 40), externalRoomType: clip(room.roomTypeName, 80),
      externalUpdated: clip(detail.orderCreateTime, 30),
    });
  });
  if(!problems.length&&referenceConflict(state,propertyId,stays,refs))
    return {stays:[],problems:[{code:'channel_reference_conflict'}]};
  // A new ordering of the same rooms is not evidence of a payment transfer.
  // For an unchanged paid total, require a review before redistributing it.
  if(!problems.length && stays.length>1){
    const previous=new Map((state.orders||[]).filter(o=>o.propertyId===propertyId&&
      o.external?.orderNum===detail.orderNum&&!o.external.released&&
      (o.external.provider||'smartorder')==='smartorder').map(o=>[o.external.id,o]));
    const conflicts=stays.some(s=>s.status==='cancelled'&&
      ['checked_in','checked_out'].includes(previous.get(s.externalId)?.status));
    if(!conflicts&&previous.size===stays.length&&stays.every(s=>previous.has(s.externalId))){
      const prior=stays.map(s=>(previous.get(s.externalId).transactions||[])
        .reduce((n,t)=>n+(t.external?t.amount:0),0));
      if(prior.reduce((sum,v)=>sum+v,0)===sen(detail.totalPaidAmount)&&stays.some((s,i)=>prior[i]!==s.paid))
        problems.push({code:'payment_allocation'});
    }
  }
  return { stays, problems };
}

// 每张 SmartOrder 订单生成一条 external_sync 命令：一张单出问题（例如库存冲突）不影响其他单。
export function syncCommand(state, propertyId, detail, runId) {
  const { stays, problems } = normalizeOrder(state, propertyId, detail);
  if(problems.length||!stays.length)return {command:null,problems};
  const parentReferences=[...new Set((detail.channelOrderNums??[]).map(v=>String(v??'').trim()).filter(Boolean))].sort();
  return {command:{type:'external_sync',propertyId,provider:SYNC_PROVIDER,runId,orderNum:detail.orderNum,stays,
    ...(parentReferences.length>1?{parentReferences}:{})},problems};
}

// 镜像订单字段：比较时只看这些，避免无变化的同步也推进版本。
export const mirroredFields = ['guest', 'phone', 'email', 'start', 'end', 'status', 'resourceId', 'roomTypeId', 'productId', 'gender', 'nightly', 'source', 'channelOrderId', 'collection', 'notes'];
