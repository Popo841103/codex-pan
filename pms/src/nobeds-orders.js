// 把 Nobeds 的订单（GET /api/bookings）翻译成 external_sync 镜像 stay。
// 房型靠「Nobeds 房源 → JOVIAN 房型」映射（设置页配置）；不指定房间，由前台排房。
import { sourceOf } from './import-center.js';
import {channelSourcesOverlap,orderHasReference,referenceSource} from './reservations.js';

const clip = (v, n) => (v == null ? '' : String(v)).slice(0, n);
// Keep the calendar date supplied by the property. An offset must not move
// it to a different UTC date, and Date.parse alone can normalize Feb 30.
const timestamp = /^\d{4}-\d{2}-\d{2}(?:[ T](?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d+)?)?(?:Z|[+-](?:[01]\d|2[0-3]):?[0-5]\d)?)?$/;
const day = v => {
  if (typeof v !== 'string' || !timestamp.test(v)) return null;
  const date = v.slice(0, 10), time = Date.parse(date + 'T00:00:00Z');
  return Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === date ? date : null;
};
const addDay = d => new Date(Date.parse(d + 'T00:00:00Z') + 86400000).toISOString().slice(0, 10);
const nightsOf = (a, b) => { const out = []; for (let d = a; d < b; d = addDay(d)) out.push(d); return out; };
const absent = v => v == null || (typeof v === 'string' && !v.trim());
const sen = v => {
  if (typeof v !== 'number' && !(typeof v === 'string' && /^\d+(?:\.\d+)?$/.test(v.trim()))) return null;
  const n = Number(v), amount = Math.round(n * 100);
  if (!Number.isSafeInteger(amount) || n < 0 || (amount === 0 && /[1-9]/.test(String(v)))) return null;
  return amount;
};

// Only conclusive states can replace an existing stay. A request or dispute
// containing the word "cancel" is not a cancellation acknowledgement.
export function nobedsStatus(b) {
  if ([true,1,'1'].includes(b.canceled)) return 'cancelled';
  if (b.canceled!=null&&![false,0,'0',''].includes(b.canceled)) return null;
  if (b.status!=null&&typeof b.status!=='string') return null;
  const s=(b.status??'').trim().toLowerCase().replace(/[ _-]+/g,' ');
  if (s==='cancelled'||s==='canceled')return 'cancelled';
  if (['checked out','checkedout','departed'].includes(s))return 'checked_out';
  if (['checked in','checkedin','in house','inhouse','arrived'].includes(s))return 'checked_in';
  return ['', 'new','confirmed'].includes(s)?'confirmed':null;
}

function reference(value){
  if(value==null)return '';
  if(Number.isSafeInteger(value)&&value>0)return String(value);
  if(typeof value!=='string'||/[\u0000-\u001f\u007f]/u.test(value))return null;
  const id=value.trim();
  return id.length<=100?id:null;
}

function sourceIdentity(b){
  const channelOrderId=reference(b.referral_order_id);
  const referral=typeof b.referral==='string'?b.referral.trim():'';
  const source=referral?sourceOf(referral):(channelOrderId?.startsWith('BDC')?'booking':'other');
  return {channelOrderId,source:typeof source==='string'?source:'other'};
}

// roomMap：{ [nobedsRoomId]: jovianRoomTypeId }
export function normalizeNobedsBooking(state, propertyId, b, roomMap) {
  const { stays, problems } = inspectBooking(state, propertyId, b, roomMap);
  return { stays, problems };
}

function inspectBooking(state, propertyId, b, roomMap) {
  const problems = [];
  if (!b || !Number.isSafeInteger(b.order_id) || b.order_id < 1) return { stays: [], problems: [{ code: 'order_shape' }] };
  const orderNum = String(b.order_id), externalId = orderNum + ':1';
  const start = day(b.checkin), end = day(b.checkout);
  if (!start || !end || end <= start || Date.parse(end) - Date.parse(start) > 366 * 86400000)
    return { stays: [], problems: [{ externalId, code: 'dates' }] };
  const roomTypeId = roomMap[String(b.room_id)];
  const roomType = (state.roomTypes || []).find(t => t.id === roomTypeId && t.propertyId === propertyId && !t.archived);
  if (!roomType) return { stays: [], problems: [{ externalId, code: 'room_type', nobedsRoom: clip(b.room_id, 20) }] };
  const referral = clip(b.referral,60);
  const {source,channelOrderId}=sourceIdentity(b);
  if(channelOrderId===null||b.referral!=null&&typeof b.referral!=='string')
    return {stays:[],problems:[{externalId,code:'channel_reference_conflict'}]};
  const identity = { externalId,start,end,roomTypeId,source,status:nobedsStatus(b),channelOrderId };
  // An unpriced duplicate can still warn of a cancellation or change of dates.
  // Keep its comparison fields separate from all writable stays.
  const invalid = code => ({ stays: [], problems: [{ externalId, code }], reviewOnly: identity });
  if(!identity.status)return invalid('status');
  if(absent(b.status)&&identity.status==='confirmed'&&(state.orders||[]).some(o=>o.propertyId===propertyId&&
    o.external?.provider==='nobeds'&&o.external.id===externalId&&['cancelled','checked_in','checked_out'].includes(o.status)))
    return invalid('status');
  const raw = b.total ?? b.price;
  if (absent(raw)) return invalid('amount_missing');
  const total = sen(raw), missingPrepay = absent(b.prepay);
  const prepaid = missingPrepay ? 0 : sen(b.prepay);
  if (total == null || prepaid == null || prepaid > 100000000) return invalid('amount');
  if (missingPrepay && (state.orders || []).some(o => o.propertyId === propertyId &&
      o.external?.provider === 'nobeds' && o.external.id === externalId &&
      o.transactions?.some(t => t.external && t.amount))) return invalid('amount_missing');
  const nights = nightsOf(start, end);
  const base = Math.floor(total / nights.length), rest = total - base * nights.length;
  // external_sync validates each nightly amount and payment in sen.
  if (base + rest > 100000000) return invalid('amount');
  const nightlyRates = nights.map((date, i) => ({ date, amount: base + (i === 0 ? rest : 0) }));
  // No evidence that an excess represents a deposit, additional charge
  // or refund. Preserve the original receipt and compare the quote only.
  if (prepaid > total) return {...invalid('amount_excess'), reviewOnly:{...identity,nightlyRates}};
  const paid = prepaid;
  return { problems, stays: [{
    ...identity, orderNum,
    guest: clip(b.name, 100) || 'Nobeds guest', phone: clip(b.phone, 40), email: clip(b.email, 254),
    resourceId: null, productId: roomType.productId || 'room', gender: roomType.gender || 'any',
    nightly: nightlyRates[0].amount, nightlyRates,
    externalChannel: referral || 'Nobeds',
    collection: source !== 'direct' && paid >= total && total > 0 ? 'channel' : 'hotel',
    paid, notes: clip(b.notes ?? b.comment ?? '', 2000), externalRoom: clip(b.room_id, 40),
  }] };
}

// 过渡期同一张 OTA 单可能已经从 SmartOrder 镜像进来（或前台手工录入）：按渠道 + OTA 订单号找，找到就不再重复建单。
function duplicateMatches(state, propertyId, stay) {
  const ref=reference(stay.channelOrderId);
  if (!ref) return [];
  const matches = (state.orders || []).filter(o => o.propertyId === propertyId
    && orderHasReference(o,ref)
    && channelSourcesOverlap(referenceSource(o),stay.source)
    && (o.external?.provider!=='nobeds'||o.external.id&&o.external.id!==stay.externalId));
  // A rebooked reference can also have a cancelled historical copy. Compare
  // the current stays first. Never resurrect a cancelled-only reference.
  const current = matches.filter(o => o.status !== 'cancelled');
  return current.length ? current : matches;
}

export function duplicateOf(state, propertyId, stay) {
  return duplicateMatches(state, propertyId, stay)[0] || null;
}

// Compare accommodation only. An absent quote, partial schedule or unknown
// nightly rate is not a zero price. Do not use payments, deposits or extras.
function roomTotal(order) {
  if (order.hourly || day(order.start) !== order.start || day(order.end) !== order.end) return null;
  const nights = (Date.parse(order.end) - Date.parse(order.start)) / 86400000;
  if (!Number.isSafeInteger(nights) || nights < 1) return null;
  const valid = amount => Number.isSafeInteger(amount) && amount >= 0;
  if (order.nightlyRates == null) return valid(order.nightly) && valid(nights * order.nightly) ? nights * order.nightly : null;
  if (!Array.isArray(order.nightlyRates) || order.nightlyRates.length !== nights) return null;
  let date = order.start, total = 0;
  for (const rate of order.nightlyRates) {
    if (rate?.date !== date || !valid(rate.amount)) return null;
    total += rate.amount;
    date = addDay(date);
  }
  return valid(total) ? total : null;
}

function duplicateFields(matches, stay, booking) {
  const old = matches[0], fields = [];
  if (stay.status === 'cancelled') fields.push('cancel');
  if (matches.length > 1) return [...fields, 'multiple'];
  if (old.start !== stay.start || old.end !== stay.end) fields.push('dates');
  if (old.roomTypeId !== stay.roomTypeId) fields.push('roomType');
  if (stay.status && stay.status !== 'cancelled' && (booking.status || old.status === 'cancelled') && old.status !== stay.status) fields.push('status');
  const before = roomTotal(old), after = roomTotal(stay);
  if (before != null && after != null && before !== after) fields.push('price');
  return fields;
}

// A thin, read-only view. Keep only validated local catalogue keys and
// calendar facts. Raw references, names, contact details and receipts do not
// belong to a reconciliation report.
function comparisonStay(state,propertyId,row){
  const roomTypeId=state.roomTypes?.find(t=>t.propertyId===propertyId&&t.id===row.roomTypeId)?.id??null;
  const resourceId=state.resources?.find(r=>r.propertyId===propertyId&&r.id===row.resourceId)?.id??null;
  const status=['confirmed','checked_in','checked_out','cancelled'].includes(row.status)?row.status:null;
  return {start:day(row.start),end:day(row.end),status,roomTypeId,resourceId,amount:roomTotal(row)};
}

// Detect two new provider IDs for the same channel reference before the
// first row can consume a room. Do not guess which ID owns a multi-room sale.
export function nobedsBatchConflicts(rows){
  const references=new Map(),ids=new Set(),repeated=new Set(),ambiguous=new Set();
  for(const b of rows){
    if(!Number.isSafeInteger(b?.order_id)||b.order_id<1)continue;
    if(ids.has(b.order_id))repeated.add(b.order_id);
    ids.add(b.order_id);
    const {source,channelOrderId}=sourceIdentity(b);
    if(!channelOrderId)continue;
    if(!references.has(channelOrderId))references.set(channelOrderId,new Map());
    const channels=references.get(channelOrderId);
    const conflict=channels.get(source)??channels.get('other');
    if(conflict!==undefined&&conflict!==b.order_id){
      ambiguous.add(conflict);ambiguous.add(b.order_id);
    }
    if(source==='other'&&channels.size){
      for(const id of channels.values())if(id!==b.order_id){ambiguous.add(id);ambiguous.add(b.order_id);}
    }
    if(!channels.has(source))channels.set(source,b.order_id);
  }
  return {ambiguous,repeated};
}

export function nobedsSyncCommand(state, propertyId, booking, roomMap, runId, batch) {
  const { stays, problems, reviewOnly } = inspectBooking(state, propertyId, booking, roomMap);
  const duplicates=[],reviews=[];
  let comparison;
  const s=reviewOnly||stays[0];
  if(s){
    const original=(state.orders||[]).find(o=>o.propertyId===propertyId&&o.external?.provider==='nobeds'&&o.external.id===s.externalId);
    const previous=reference(original?.channelOrderId);
    const otherChanged=original?.source==='other'&&original.external.channel&&
      String(original.external.channel).trim().toLowerCase()!==String(booking.referral||'Nobeds').trim().toLowerCase();
    const repointed=original&&(previous&&previous!==s.channelOrderId||original.source&&original.source!==s.source||otherChanged);
    const matches=repointed?[original]:duplicateMatches(state,propertyId,s);
    const uncertain=repointed||matches.some(o=>o.external?.provider==='nobeds'||referenceSource(o)==='other'||s.source==='other'||
      reference(o.channelOrderId)!==s.channelOrderId)||
      batch?.repeated.has(booking.order_id)||!matches.length&&batch?.ambiguous.has(booking.order_id);
    if(uncertain)problems.push({externalId:s.externalId,code:'channel_reference_conflict'});
    if(matches.length)duplicates.push({externalId:s.externalId,existing:matches[0].id});
    const fields=matches.length?duplicateFields(matches,s,booking):[];
    if(uncertain)fields.push('reference');
    if(fields.length){
      reviews.push({orderId:booking.order_id,fields});
      comparison={orderId:booking.order_id,source:s.source,fields,matchCount:matches.length,
        incoming:comparisonStay(state,propertyId,s),current:matches.slice(0,50).map(o=>comparisonStay(state,propertyId,o))};
    }
  }
  const command=stays.length&&!duplicates.length&&!problems.length?
    {type:'external_sync',propertyId,provider:'nobeds',runId,orderNum:String(booking.order_id),stays}:null;
  return {command,problems,duplicates,reviews,...(comparison?{comparison}:{})};
}
