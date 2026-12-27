import test from 'node:test';
import assert from 'node:assert/strict';
import { accommodationReport, roomChargeDetail, extraChargeDetail, cancellationPenaltyDetail } from '../src/financial-reports.js';

const from = '2028-02-28', to = '2028-02-29', end = '2028-03-01';
const query = { propertyId: 'P', from, to, lang: 'ms' };
const stay = {
  id: 'stay-1', reservationId: 'group-77', propertyId: 'P', guest: 'Sample A', phone: '000-777',
  source: 'direct', channelOrderId: 'Ref-42', roomTypeId: 't1', resourceId: 'B', productId: 'room',
  start: from, end, status: 'confirmed', ratePlanCode: 'FLEX',
  roomSegments: [{ start: from, end: to, resourceId: 'A' }, { start: to, end, resourceId: 'B' }],
  nightlyRates: [{ date: from, amount: 10000 }, { date: to, amount: 13000 }]
};
const hourly = {
  id: 'stay-2', propertyId: 'P', guest: 'Sample B', source: 'direct', status: 'confirmed',
  productId: 'room', roomTypeId: 't2', resourceId: 'C', start: to, end, nightly: 4500,
  hourly: { usageDate: to, name: 'Day plan', planId: 'DAY', startTime: '09:00', endTime: '12:00' }
};
const at = '2028-03-01T05:00:00.000Z';
const extra = { name: 'Test extra', kind: 'charge', quantity: 2, unitAmount: 1200, businessDate: from, actor: 'desk', at };
const cancelled = { ...stay, status: 'cancelled', finalCharge: 1700, cancelBusinessDate: to, cancelledAt: at,
  transactions: [{ kind: 'payment', amount: 3400 }, { kind: 'refund', amount: 1700 }, { kind: 'deposit_in', amount: 700 }] };
const fixture = orders => ({
  orders: [...orders, { ...cancelled, propertyId: 'X' }, { ...stay, propertyId: 'X', extraCharges: [{...extra, actor: 'foreign'}] }],
  roomTypes: [{ propertyId: 'X', id: 't1', name: 'Foreign' }, { propertyId: 'P', id: 't1', names: { ms: 'Bilik', en: 'Room' } },
    { propertyId: 'P', id: 't2', name: 'Day' }],
  resources: [{ propertyId: 'X', id: 'A', label: 'Foreign' }, { propertyId: 'P', id: 'A', label: '101' },
    { propertyId: 'P', id: 'B', label: '102' }, { propertyId: 'P', id: 'C', label: '103' }],
  audit: [{ propertyId: 'X', type: 'cancel', orderId: stay.id, at, actor: 'foreign' }]
});

test('P01 counts a night once per line, separates hourly revenue from ADR, and respects dated room moves', () => {
  const state = fixture([stay, hourly, { ...stay, id: 'box', inventoryStatus: 'boxed' }, { ...cancelled, id: 'void' }]);
  const report = roomChargeDetail(state, query);
  assert.deepEqual(report.rows.map(r => [r.nights, r.resourceLabel, r.roomTypeName, r.stayType]), [
    [1, '101', 'Bilik', 'normal'], [1, '102', 'Bilik', 'normal'], [0, '103', 'Day', 'hourly']
  ]);
  assert.equal(report.rows[0].ratePlanCode, 'FLEX');
  assert.equal(report.rows[2].ratePlanName, 'Day plan');
  assert.equal(report.rows[2].end, to);
  assert.deepEqual([report.total, report.roomTotal, report.hourlyTotal, report.hourlyCount, report.nightCount, report.adr],
    [27500, 23000, 4500, 1, 2, 11500]);
  const onlyDay = roomChargeDetail(state, { ...query, chargeType: 'hourly' });
  assert.deepEqual([onlyDay.total, onlyDay.adr, onlyDay.nightCount], [4500, null, 0]);
  assert.deepEqual(onlyDay.choices.chargeTypes.sort(), ['hourly', 'room']);
  assert.deepEqual(onlyDay.choices.roomTypes, [{ id: 't1', name: 'Bilik' }, { id: 't2', name: 'Day' }]);
  const last = roomChargeDetail(state, { ...query, from: to, roomTypeId: 't1', stayType: 'normal' });
  assert.deepEqual([last.total, last.nightCount, last.adr], [13000, 1, 13000]);
});

test('P01, P02 and P04 filter the same reservation, channel reference, phone, name, type and source', () => {
  for (const report of [roomChargeDetail, extraChargeDetail, cancellationPenaltyDetail]) {
    const state = fixture([{ ...(report === cancellationPenaltyDetail ? cancelled : stay), extraCharges: [extra] }]);
    for (const term of ['GROUP-77', 'stay-1', ' ref-42 ', '000-777', 'sample a']) {
      assert.ok(report(state, { ...query, query: term }).rows.length);
    }
    for (const filter of [{ query: 'other' }, { stayType: 'hourly' }, { source: 'other' }, { roomTypeId: 't2' }]) {
      const result = report(state, { ...query, ...filter });
      assert.equal(result.rows.length, 0);
      assert.equal(result.total ?? result.totals.net, 0);
    }
  }
});

test('P02 signed totals, quantities, item choices and operators follow the filtered business dates', () => {
  const discount = { ...extra, quantity: 1, kind: 'discount', businessDate: to };
  const state = fixture([{ ...stay, extraCharges: [extra, discount, { ...extra, name: 'Undated', businessDate: null }] },
    { ...hourly, extraCharges: [{ ...extra, businessDate: to, name: 'Another', actor: 'shift' }] },
    { ...cancelled, id: 'void', extraCharges: [extra] }]);
  const report = extraChargeDetail(state, { ...query, actor: 'desk', itemName: extra.name });
  assert.deepEqual(report.rows.map(r => [r.amount, r.resourceLabel, r.actor, r.at]), [[2400, '101', 'desk', at], [-1200, '102', 'desk', at]]);
  assert.deepEqual(report.totals, { charge: 2400, discount: 1200, net: 1200, count: 2 });
  assert.equal(report.names[0].quantity, 1);
  assert.deepEqual(report.daily, [{ date: from, amount: 2400 }, { date: to, amount: -1200 }]);
  assert.equal(report.unallocated.length, 0);
  assert.equal(report.superseded, 1);
  assert.deepEqual(report.choices.actors, ['desk', 'shift']);
  assert.ok(report.choices.itemNames.includes('Another'));
  assert.equal(extraChargeDetail(state, { ...query, actor: 'shift' }).superseded, 0);
  assert.equal(extraChargeDetail(state, { ...query, itemName: 'Undated' }).unallocated.length, 1);
  const legacy = extraChargeDetail(fixture([{ ...stay, extraCharges: [{ ...extra, actor: undefined, at: undefined }] }]), query);
  assert.deepEqual([legacy.rows[0].actor, legacy.rows[0].at], [null, null]);
});

test('P04 matches the current cancellation in this property, keeping operation time distinct from the business date', () => {
  const state = fixture([cancelled, { ...cancelled, id: 'unknown', finalCharge: 0 }]);
  state.audit.push({ type: 'cancel', propertyId: 'P', orderId: stay.id, actor: 'prior', at: '2028-02-27T00:00:00.000Z' });
  state.receptionHistory = [{ type: 'cancel', propertyId: 'P', orderId: stay.id, actor: 'desk', at }];
  const report = cancellationPenaltyDetail(state, { ...query, actor: 'desk' });
  assert.deepEqual(report.rows.map(r => [r.actor, r.at, r.date, r.received, r.roomTypeName]), [['desk', at, to, 1700, 'Bilik']]);
  assert.deepEqual([report.count, report.total, report.booked], [1, 1700, 23000]);
  assert.deepEqual(report.choices.actors, ['desk']);
  assert.deepEqual(report.daily, [{ date: to, amount: 1700 }]);
  assert.equal(cancellationPenaltyDetail(state, { ...query, actor: 'foreign' }).total, 0);
  assert.equal(cancellationPenaltyDetail(state, query).rows.find(r => r.orderId === 'unknown').actor, null);
});

test('P01 + P02 + P04 reconcile to earned charges, excluding boxed stays and superseded amounts', () => {
  const state = fixture([{ ...stay, extraCharges: [extra] }, hourly, { ...cancelled, id: 'void', extraCharges: [extra] },
    { ...stay, id: 'box', inventoryStatus: 'boxed', extraCharges: [extra] }]);
  const before = structuredClone(state);
  for (const q of [query, { ...query, from: to }, { ...query, to: from }]) {
    assert.equal(roomChargeDetail(state, q).total + extraChargeDetail(state, q).totals.net + cancellationPenaltyDetail(state, q).total,
      accommodationReport(state, q).total);
  }
  assert.deepEqual(state, before);
});
