// Test export of room revenue for a hotel ledger. Amounts are integer sen.
// Commission that was never recorded stays null; it is not reported as zero.
import { createHash, timingSafeEqual } from 'node:crypto';
import { isBoxed } from './inventory-actions.js';

export class LedgerInputError extends Error {
  constructor() { super('input'); this.name = 'LedgerInputError'; }
}

export const HOTEL_LEDGER_GAPS = [
  'commission_unknown_is_null',
  'expected_commission_rate_not_used',
  'smartorder_sync_does_not_store_commission',
  'deposits_extras_taxes_penalties_and_ar_excluded',
  'cancelled_and_boxed_confirmed_stays_excluded',
  'payments_on_cancelled_stays_excluded',
  'cash_receipt_date_not_exported',
  'other_channels_reported_as_direct',
  'nobeds_mirrors_reported_as_pms',
  'date_changes_are_not_deduped',
  'native_stays_without_a_mirror_are_not_deduped',
  'amount_is_integer_sen',
];

const CHANNEL_BY_SOURCE = new Map([
  ['booking', 'Booking'],
  ['agoda', 'Agoda'],
  ['tripcom', 'Trip'],
  ['trip', 'Trip'],
  ['airbnb', 'Airbnb'],
]);
const CHANNEL_ORDER = ['Booking', 'Agoda', 'Trip', 'Airbnb', 'direct/other'];
const CATEGORY_ORDER = ['receivable', 'received', 'commission'];
const NOTES = {
  stay_night: {
    receivable: 'Room charge recognized on each stay night. Amount is integer sen (RM 0.01).',
    received: 'Recorded payments minus refunds, allocated to stay nights in proportion to the room charge. Deposits are not included. Amount is integer sen (RM 0.01).',
    commission: 'OTA commission recorded on the stay, allocated to stay nights. Unknown commission is null, not zero. Amount is integer sen (RM 0.01).',
  },
  check_in: {
    receivable: 'Room charge recognized on the check-in date. Amount is integer sen (RM 0.01).',
    received: 'Recorded payments minus refunds, recognized on the check-in date. Deposits are not included. Amount is integer sen (RM 0.01).',
    commission: 'OTA commission recorded on the stay, recognized on the check-in date. Unknown commission is null, not zero. Amount is integer sen (RM 0.01).',
  },
};

const isDate = value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) &&
  Number.isFinite(Date.parse(`${value}T00:00:00Z`)) && new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value;

export function financeExportEnabled(value) {
  return typeof value === 'string' && value.length > 0;
}

// Hash both sides to a fixed length, then compare those digests. The digest
// length does not depend on which key was presented.
export function financeKeysEqual(provided, expected) {
  if (typeof provided !== 'string' || typeof expected !== 'string') return false;
  const actual = createHash('sha256').update(provided).digest();
  const configured = createHash('sha256').update(expected).digest();
  return timingSafeEqual(actual, configured);
}

export function ledgerChannel(source) {
  return CHANNEL_BY_SOURCE.get(source) || 'direct/other';
}

export function ledgerOrderSource(order) {
  const external = order?.external;
  if (!external || external.released === true) return 'pms';
  return (external.provider || 'smartorder') === 'smartorder' ? 'smartorder' : 'pms';
}

function monthBounds(month) {
  if (typeof month !== 'string' || !/^\d{4}-\d{2}$/.test(month)) return null;
  const from = `${month}-01`;
  if (!isDate(from)) return null;
  const cursor = new Date(`${from}T00:00:00Z`);
  cursor.setUTCMonth(cursor.getUTCMonth() + 1, 0);
  return { from, to: cursor.toISOString().slice(0, 10) };
}

function resolveQuery(query) {
  const basis = query.basis == null || query.basis === '' ? 'stay_night' : query.basis;
  if (basis !== 'stay_night' && basis !== 'check_in') throw new LedgerInputError();
  let from = query.from;
  let to = query.to;
  if (query.month != null && query.month !== '') {
    const bounds = monthBounds(query.month);
    if (!bounds) throw new LedgerInputError();
    if ((from || to) && (from !== bounds.from || to !== bounds.to)) throw new LedgerInputError();
    from = bounds.from;
    to = bounds.to;
  }
  if (!isDate(from) || !isDate(to) || from > to) throw new LedgerInputError();
  const days = Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86400000) + 1;
  if (days > 366) throw new LedgerInputError();
  return { from, to, basis };
}

function nightLines(order) {
  if (Array.isArray(order.nightlyRates) && order.nightlyRates.length) {
    const lines = [];
    for (const rate of order.nightlyRates) {
      if (!rate || !isDate(rate.date) || !Number.isSafeInteger(rate.amount) || rate.amount < 0) return { error: 'amount' };
      lines.push({ date: rate.date, amount: rate.amount });
    }
    return { lines };
  }
  if (isDate(order.start) && isDate(order.end) && order.end > order.start) {
    const count = Math.round((Date.parse(`${order.end}T00:00:00Z`) - Date.parse(`${order.start}T00:00:00Z`)) / 86400000);
    if (count < 1 || count > 366) return { error: 'dates' };
    if (!Number.isSafeInteger(order.nightly) || order.nightly < 0) return { error: 'amount' };
    const lines = [];
    for (let i = 0; i < count; i += 1) {
      lines.push({
        date: new Date(Date.parse(`${order.start}T00:00:00Z`) + i * 86400000).toISOString().slice(0, 10),
        amount: order.nightly,
      });
    }
    return { lines };
  }
  if (order.hourly === true && isDate(order.start) && Number.isSafeInteger(order.nightly) && order.nightly >= 0) {
    return { lines: [{ date: order.start, amount: order.nightly }] };
  }
  return { error: 'dates' };
}

function netReceived(order) {
  if (order.transactions != null && !Array.isArray(order.transactions)) return { error: 'payments' };
  let net = 0;
  let any = false;
  for (const entry of order.transactions || []) {
    if (!entry || (entry.kind !== 'payment' && entry.kind !== 'refund')) continue;
    if (!Number.isSafeInteger(entry.amount) || entry.amount < 0) return { error: 'payments' };
    any = true;
    net += entry.kind === 'payment' ? entry.amount : -entry.amount;
    if (!Number.isSafeInteger(net)) return { error: 'payments' };
  }
  return { net, any };
}

function knownCommission(order, problems) {
  const corrections = Array.isArray(order.commissionCorrections) ? order.commissionCorrections : [];
  if (corrections.length) {
    const value = corrections.at(-1)?.correctedAmount;
    if (Number.isSafeInteger(value) && value >= 0) return value;
    problems?.push({ orderId: String(order.id), code: 'commission' });
    return null;
  }
  if (order.commission == null) return null;
  const value = order.commission.amount;
  if (Number.isSafeInteger(value) && value >= 0) return value;
  if (value != null) problems?.push({ orderId: String(order.id), code: 'commission' });
  return null;
}

function richness(order) {
  let score = 0;
  if (knownCommission(order) !== null) score += 4;
  const pay = netReceived(order);
  if (!pay.error && pay.any) score += 2;
  if (!nightLines(order).error) score += 1;
  return score;
}

function compareRichness(a, b) {
  const delta = richness(b) - richness(a);
  if (delta) return delta;
  return String(a.id).localeCompare(String(b.id));
}

function normRef(order) {
  const ref = String(order.channelOrderId ?? '').trim().toLowerCase();
  return ref || null;
}

function sumSen(values) {
  let total = 0;
  for (const value of values) {
    total += value;
    if (!Number.isSafeInteger(total)) return null;
  }
  return total;
}

// Spread an integer across nights by room-charge weight. The remainder goes to
// the largest fractional part, then to the earlier night.
function allocate(total, weights) {
  if (!Number.isSafeInteger(total) || !weights.length) return null;
  const sum = sumSen(weights);
  if (sum === null) return null;
  if (sum === 0) {
    const out = weights.map(() => 0);
    out[0] = total;
    return out;
  }
  const negative = total < 0;
  const absTotal = Math.abs(total);
  const parts = [];
  const fracs = [];
  for (let i = 0; i < weights.length; i += 1) {
    const product = absTotal * weights[i];
    if (!Number.isSafeInteger(product)) return null;
    parts.push(Math.floor(product / sum));
    fracs.push({ i, frac: product % sum });
  }
  let remainder = absTotal - parts.reduce((n, part) => n + part, 0);
  fracs.sort((a, b) => b.frac - a.frac || a.i - b.i);
  for (let k = 0; k < remainder; k += 1) parts[fracs[k].i] += 1;
  return parts.map(part => (negative ? -part : part));
}

function canPair(native, mirror) {
  if (ledgerChannel(native.source) !== ledgerChannel(mirror.source)) return false;
  const ref = normRef(native);
  if (!ref || ref !== normRef(mirror)) return false;
  if (native.start !== mirror.start || native.end !== mirror.end) return false;
  if (native.resourceId && mirror.resourceId && native.resourceId !== mirror.resourceId) return false;
  return true;
}

function assignPairs(natives, mirrors) {
  const candidates = [];
  for (const native of natives) {
    for (const mirror of mirrors) {
      if (!canPair(native, mirror)) continue;
      const sameRoom = Boolean(native.resourceId && mirror.resourceId && native.resourceId === mirror.resourceId);
      candidates.push({ native, mirror, score: sameRoom ? 0 : 1 });
    }
  }
  candidates.sort((a, b) => a.score - b.score
    || String(a.native.id).localeCompare(String(b.native.id))
    || String(a.mirror.id).localeCompare(String(b.mirror.id)));
  const usedN = new Set();
  const usedM = new Set();
  const pairs = [];
  for (const candidate of candidates) {
    if (usedN.has(candidate.native) || usedM.has(candidate.mirror)) continue;
    usedN.add(candidate.native);
    usedM.add(candidate.mirror);
    pairs.push(candidate);
  }
  return {
    pairs,
    natives: natives.filter(order => !usedN.has(order)),
    mirrors: mirrors.filter(order => !usedM.has(order)),
  };
}

function collapseExternal(mirrors, duplicates) {
  const groups = new Map();
  const loose = [];
  for (const mirror of mirrors) {
    const id = typeof mirror.external?.id === 'string' ? mirror.external.id : '';
    if (!id) { loose.push(mirror); continue; }
    const list = groups.get(id) || [];
    list.push(mirror);
    groups.set(id, list);
  }
  const out = [...loose];
  for (const list of groups.values()) {
    const ranked = [...list].sort(compareRichness);
    out.push(ranked[0]);
    for (const other of ranked.slice(1)) {
      duplicates.push({
        reason: 'same_external_id',
        keptOrderId: String(ranked[0].id),
        mergedOrderId: String(other.id),
        roomChargeFrom: 'smartorder',
        paymentsFrom: 'smartorder',
        commissionFrom: knownCommission(ranked[0]) === null ? null : 'smartorder',
      });
    }
  }
  return out;
}

function mergePair(native, mirror, problems) {
  const nativeNights = nightLines(native);
  const mirrorNights = nightLines(mirror);
  const nativePay = netReceived(native);
  const mirrorPay = netReceived(mirror);
  const rate = !mirrorNights.error ? { order: mirror, nights: mirrorNights.lines }
    : !nativeNights.error ? { order: native, nights: nativeNights.lines } : null;
  const pay = !nativePay.error && nativePay.any ? { order: native, net: nativePay.net }
    : !mirrorPay.error && mirrorPay.any ? { order: mirror, net: mirrorPay.net }
    : !nativePay.error ? { order: native, net: nativePay.net }
    : !mirrorPay.error ? { order: mirror, net: mirrorPay.net } : null;
  const nativeCommission = knownCommission(native, problems);
  const mirrorCommission = knownCommission(mirror, problems);
  const commission = nativeCommission !== null ? nativeCommission : mirrorCommission;
  const commissionOrder = nativeCommission !== null ? native : mirrorCommission !== null ? mirror : (rate?.order || native);
  if (!rate || !pay) {
    const code = !rate ? (mirrorNights.error || nativeNights.error || 'dates') : 'payments';
    problems.push({ orderId: String(native.id), code });
    problems.push({ orderId: String(mirror.id), code });
    return {
      duplicate: {
        reason: 'same_channel_order',
        keptOrderId: String((rate?.order || mirror).id),
        mergedOrderId: String((rate?.order === native ? mirror : native).id),
        roomChargeFrom: rate ? ledgerOrderSource(rate.order) : null,
        paymentsFrom: null,
        commissionFrom: null,
      },
      stay: null,
    };
  }
  return {
    duplicate: {
      reason: 'same_channel_order',
      keptOrderId: String(rate.order.id),
      mergedOrderId: String(rate.order === native ? mirror.id : native.id),
      roomChargeFrom: ledgerOrderSource(rate.order),
      paymentsFrom: ledgerOrderSource(pay.order),
      commissionFrom: commission === null ? null : ledgerOrderSource(commissionOrder),
    },
    stay: {
      id: String(rate.order.id),
      channel: ledgerChannel(rate.order.source || native.source),
      nights: rate.nights,
      checkIn: rate.order.start,
      receivableSource: ledgerOrderSource(rate.order),
      receivedSource: ledgerOrderSource(pay.order),
      commissionSource: ledgerOrderSource(commissionOrder),
      commission,
      net: pay.net,
    },
  };
}

function stayFrom(order, problems) {
  const nights = nightLines(order);
  const pay = netReceived(order);
  if (nights.error || pay.error) {
    problems.push({ orderId: String(order.id), code: nights.error || pay.error });
    return null;
  }
  const source = ledgerOrderSource(order);
  return {
    id: String(order.id),
    channel: ledgerChannel(order.source),
    nights: nights.lines,
    checkIn: order.start,
    receivableSource: source,
    receivedSource: source,
    commissionSource: source,
    commission: knownCommission(order, problems),
    net: pay.net,
  };
}

function selectStays(orders, problems) {
  const mirrors = [];
  const natives = [];
  for (const order of orders) (ledgerOrderSource(order) === 'smartorder' ? mirrors : natives).push(order);
  const duplicates = [];
  const uniqueMirrors = collapseExternal(mirrors, duplicates);
  const assigned = assignPairs(natives, uniqueMirrors);
  const stays = [];
  for (const pair of assigned.pairs) {
    const merged = mergePair(pair.native, pair.mirror, problems);
    duplicates.push(merged.duplicate);
    if (merged.stay) stays.push(merged.stay);
  }
  for (const order of [...assigned.mirrors, ...assigned.natives]) {
    const stay = stayFrom(order, problems);
    if (stay) stays.push(stay);
  }
  duplicates.sort((a, b) => a.mergedOrderId.localeCompare(b.mergedOrderId) || a.keptOrderId.localeCompare(b.keptOrderId));
  return { stays, duplicates };
}

function addCell(cells, date, category, channel, source, amount) {
  const key = [date, category, channel, source].join('\0');
  const cell = cells.get(key) || { date, category, channel, source, amount: 0, known: true };
  if (amount === null) cell.known = false;
  else {
    cell.amount += amount;
    if (!Number.isSafeInteger(cell.amount)) throw new Error('ledger_amount');
  }
  cells.set(key, cell);
}

function contribute(stay, range, cells) {
  const weights = stay.nights.map(night => night.amount);
  if (range.basis === 'check_in') {
    if (!isDate(stay.checkIn)) return 'dates';
    if (stay.checkIn < range.from || stay.checkIn > range.to) return null;
    const receivable = sumSen(weights);
    if (receivable === null) return 'amount';
    addCell(cells, stay.checkIn, 'receivable', stay.channel, stay.receivableSource, receivable);
    addCell(cells, stay.checkIn, 'received', stay.channel, stay.receivedSource, stay.net);
    addCell(cells, stay.checkIn, 'commission', stay.channel, stay.commissionSource, stay.commission);
    return null;
  }
  const receivedParts = allocate(stay.net, weights);
  const commissionParts = stay.commission === null ? weights.map(() => null) : allocate(stay.commission, weights);
  if (!receivedParts || !commissionParts) return 'amount';
  stay.nights.forEach((night, index) => {
    if (night.date < range.from || night.date > range.to) return;
    addCell(cells, night.date, 'receivable', stay.channel, stay.receivableSource, night.amount);
    addCell(cells, night.date, 'received', stay.channel, stay.receivedSource, receivedParts[index]);
    addCell(cells, night.date, 'commission', stay.channel, stay.commissionSource, commissionParts[index]);
  });
  return null;
}

function rollup(cells) {
  const dailyMap = new Map();
  for (const cell of cells.values()) {
    const key = `${cell.date}\0${cell.channel}`;
    const row = dailyMap.get(key) || {
      date: cell.date, channel: cell.channel, receivable: 0, received: 0, commission: 0, commissionKnown: true, currency: 'RM',
    };
    if (cell.category === 'commission') {
      if (!cell.known) row.commissionKnown = false;
      else if (row.commissionKnown) row.commission += cell.amount;
    } else row[cell.category] += cell.amount;
    dailyMap.set(key, row);
  }
  const daily = [...dailyMap.values()]
    .sort((a, b) => a.date.localeCompare(b.date) || CHANNEL_ORDER.indexOf(a.channel) - CHANNEL_ORDER.indexOf(b.channel))
    .map(row => ({
      date: row.date,
      channel: row.channel,
      receivable: row.receivable,
      received: row.received,
      commission: row.commissionKnown ? row.commission : null,
      currency: 'RM',
    }));
  const monthlyMap = new Map();
  for (const day of daily) {
    const month = day.date.slice(0, 7);
    const key = `${month}\0${day.channel}`;
    const row = monthlyMap.get(key) || {
      month, channel: day.channel, receivable: 0, received: 0, commission: 0, commissionKnown: true, currency: 'RM',
    };
    row.receivable += day.receivable;
    row.received += day.received;
    if (day.commission === null) row.commissionKnown = false;
    else if (row.commissionKnown) row.commission += day.commission;
    monthlyMap.set(key, row);
  }
  const monthly = [...monthlyMap.values()]
    .sort((a, b) => a.month.localeCompare(b.month) || CHANNEL_ORDER.indexOf(a.channel) - CHANNEL_ORDER.indexOf(b.channel))
    .map(row => ({
      month: row.month,
      channel: row.channel,
      receivable: row.receivable,
      received: row.received,
      commission: row.commissionKnown ? row.commission : null,
      currency: 'RM',
    }));
  return { daily, monthly };
}

export function hotelLedgerExport(state, query = {}) {
  if (!query || typeof query.propertyId !== 'string' || !query.propertyId.trim()) throw new LedgerInputError();
  const range = resolveQuery(query);
  const problems = [];
  let cancelled = 0;
  let boxed = 0;
  const orders = [];
  for (const order of state?.orders || []) {
    if (!order || typeof order !== 'object' || order.propertyId !== query.propertyId) continue;
    if (typeof order.id !== 'string' || !order.id) {
      problems.push({ orderId: '', code: 'order' });
      continue;
    }
    if (order.status === 'cancelled') { cancelled += 1; continue; }
    if (order.status === 'confirmed' && isBoxed(order)) { boxed += 1; continue; }
    orders.push(order);
  }
  const selected = selectStays(orders, problems);
  const cells = new Map();
  for (const stay of selected.stays) {
    const error = contribute(stay, range, cells);
    if (error) problems.push({ orderId: stay.id, code: error });
  }
  const notes = NOTES[range.basis];
  const entries = [...cells.values()].map(cell => ({
    date: cell.date,
    ledger: 'hotel',
    category: cell.category,
    channel: cell.channel,
    amount: cell.known ? cell.amount : null,
    currency: 'RM',
    source: cell.source,
    note: notes[cell.category],
  })).sort((a, b) => a.date.localeCompare(b.date)
    || CATEGORY_ORDER.indexOf(a.category) - CATEGORY_ORDER.indexOf(b.category)
    || CHANNEL_ORDER.indexOf(a.channel) - CHANNEL_ORDER.indexOf(b.channel)
    || (a.source === b.source ? 0 : a.source === 'pms' ? -1 : 1));
  const seen = new Set();
  const uniqueProblems = [];
  for (const problem of problems) {
    const key = `${problem.orderId}\0${problem.code}`;
    if (seen.has(key)) continue;
    seen.add(key);
    uniqueProblems.push(problem);
  }
  uniqueProblems.sort((a, b) => a.orderId.localeCompare(b.orderId) || a.code.localeCompare(b.code));
  const { daily, monthly } = rollup(cells);
  return {
    data: 'test-only',
    ledger: 'hotel',
    currency: 'RM',
    amountUnit: 'sen',
    basis: range.basis,
    propertyId: query.propertyId,
    from: range.from,
    to: range.to,
    channels: CHANNEL_ORDER,
    entries,
    daily,
    monthly,
    duplicates: selected.duplicates,
    omitted: { cancelled, boxed },
    problems: uniqueProblems,
    gaps: HOTEL_LEDGER_GAPS,
  };
}
