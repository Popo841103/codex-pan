import { request } from 'node:http';
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Store } from '../server/store.js';
import { makeServer } from '../server/http.js';
import { financeKeysEqual, hotelLedgerExport, HOTEL_LEDGER_GAPS, LedgerInputError } from '../src/hotel-ledger.js';

const propertyId = 'EXAMPLE-STORE';
// Amounts below are labelled example sen, not room prices.
const q = { propertyId, from: '2026-04-01', to: '2026-05-02' };

function stay(extra) {
  return {
    propertyId,
    guest: 'Example Guest',
    status: 'confirmed',
    source: 'booking',
    start: '2026-04-01',
    end: '2026-04-02',
    nightly: 1,
    nightlyRates: [{ date: '2026-04-01', amount: 1 }],
    transactions: [],
    ...extra,
  };
}

function report(orders, query = q) {
  return hotelLedgerExport({ orders }, { ...q, ...query });
}

test('finance key comparison accepts only the same string', () => {
  assert.equal(financeKeysEqual('example-finance-key', 'example-finance-key'), true);
  assert.equal(financeKeysEqual('example-finance-key', 'example-finance-key '), false);
  assert.equal(financeKeysEqual('a', 'ab'), false);
  assert.equal(financeKeysEqual('', 'example-finance-key'), false);
  assert.equal(financeKeysEqual('example-finance-key', ''), false);
  assert.equal(financeKeysEqual(undefined, 'example-finance-key'), false);
  assert.equal(financeKeysEqual('example-finance-key', null), false);
});

test('stay-night export dedupes a mirror and a native stay and keeps unknown commission null', () => {
  const result = report([
    stay({
      id: 'so-example-1', source: 'booking', channelOrderId: 'Example-OTA-1', resourceId: 'R1',
      start: '2026-04-01', end: '2026-04-04',
      nightlyRates: [
        { date: '2026-04-01', amount: 100 },
        { date: '2026-04-02', amount: 100 },
        { date: '2026-04-03', amount: 100 },
      ],
      transactions: [{ id: 'mirror-pay', kind: 'payment', amount: 50, method: 'smartorder', external: true }],
      external: { provider: 'smartorder', id: 'EX:1' },
    }),
    stay({
      id: 'native-example-1', source: 'booking', channelOrderId: 'example-ota-1', resourceId: 'R1',
      start: '2026-04-01', end: '2026-04-04',
      nightlyRates: [
        { date: '2026-04-01', amount: 999 },
        { date: '2026-04-02', amount: 999 },
        { date: '2026-04-03', amount: 999 },
      ],
      transactions: [
        { id: 'native-pay', kind: 'payment', amount: 80, method: 'bank', businessDate: '2026-05-01' },
        { id: 'native-deposit', kind: 'deposit_in', amount: 500, method: 'cash' },
      ],
      commission: { amount: 7, reference: 'EXAMPLE-INV', expected: { amount: 99 } },
    }),
    stay({
      id: 'walkin-example', source: 'walkin', channelOrderId: '',
      nightlyRates: [{ date: '2026-04-01', amount: 25 }],
      transactions: [{ id: 'walkin-pay', kind: 'payment', amount: 25, method: 'cash' }],
    }),
    stay({
      id: 'trip-example', source: 'tripcom', start: '2026-04-02', end: '2026-04-03',
      nightlyRates: [{ date: '2026-04-02', amount: 1 }],
      commission: { amount: 0, reference: 'EXAMPLE-ZERO' },
    }),
    stay({
      id: 'agoda-example', source: 'agoda', start: '2026-04-02', end: '2026-04-03',
      nightlyRates: [{ date: '2026-04-02', amount: 1 }],
      commission: { expected: { amount: 99, rate: 10 } },
    }),
    stay({
      id: 'airbnb-example', source: 'airbnb', start: '2026-04-02', end: '2026-04-03',
      nightlyRates: [{ date: '2026-04-02', amount: 1 }],
      commission: { amount: 9, reference: 'EXAMPLE-OLD' },
      commissionCorrections: [{ correctedAmount: 4, reference: 'EXAMPLE-NEW' }],
    }),
    stay({
      id: 'expedia-example', source: 'expedia', start: '2026-04-02', end: '2026-04-03',
      nightlyRates: [{ date: '2026-04-02', amount: 15 }],
    }),
    stay({
      id: 'cancelled-example', status: 'cancelled',
      nightlyRates: [{ date: '2026-04-01', amount: 100 }],
      transactions: [{ id: 'cancelled-pay', kind: 'payment', amount: 100, method: 'cash' }],
    }),
    stay({
      id: 'boxed-example', inventoryStatus: 'boxed',
      nightlyRates: [{ date: '2026-04-01', amount: 100 }],
    }),
    stay({ id: 'other-property', propertyId: 'OTHER-EXAMPLE', nightlyRates: [{ date: '2026-04-01', amount: 100 }] }),
  ]);

  assert.equal(result.data, 'test-only');
  assert.equal(result.ledger, 'hotel');
  assert.equal(result.currency, 'RM');
  assert.equal(result.amountUnit, 'sen');
  assert.equal(result.basis, 'stay_night');
  assert.equal(result.propertyId, propertyId);
  assert.deepEqual(result.channels, ['Booking', 'Agoda', 'Trip', 'Airbnb', 'direct/other']);
  assert.deepEqual(result.gaps, HOTEL_LEDGER_GAPS);
  assert.deepEqual(result.omitted, { cancelled: 1, boxed: 1 });
  assert.deepEqual(result.problems, []);
  assert.deepEqual(result.duplicates, [{
    reason: 'same_channel_order',
    keptOrderId: 'so-example-1',
    mergedOrderId: 'native-example-1',
    roomChargeFrom: 'smartorder',
    paymentsFrom: 'pms',
    commissionFrom: 'pms',
  }]);
  assert.deepEqual(result.daily, [
    { date: '2026-04-01', channel: 'Booking', receivable: 100, received: 27, commission: 3, currency: 'RM' },
    { date: '2026-04-01', channel: 'direct/other', receivable: 25, received: 25, commission: null, currency: 'RM' },
    { date: '2026-04-02', channel: 'Booking', receivable: 100, received: 27, commission: 2, currency: 'RM' },
    { date: '2026-04-02', channel: 'Agoda', receivable: 1, received: 0, commission: null, currency: 'RM' },
    { date: '2026-04-02', channel: 'Trip', receivable: 1, received: 0, commission: 0, currency: 'RM' },
    { date: '2026-04-02', channel: 'Airbnb', receivable: 1, received: 0, commission: 4, currency: 'RM' },
    { date: '2026-04-02', channel: 'direct/other', receivable: 15, received: 0, commission: null, currency: 'RM' },
    { date: '2026-04-03', channel: 'Booking', receivable: 100, received: 26, commission: 2, currency: 'RM' },
  ]);
  assert.deepEqual(result.monthly, [
    { month: '2026-04', channel: 'Booking', receivable: 300, received: 80, commission: 7, currency: 'RM' },
    { month: '2026-04', channel: 'Agoda', receivable: 1, received: 0, commission: null, currency: 'RM' },
    { month: '2026-04', channel: 'Trip', receivable: 1, received: 0, commission: 0, currency: 'RM' },
    { month: '2026-04', channel: 'Airbnb', receivable: 1, received: 0, commission: 4, currency: 'RM' },
    { month: '2026-04', channel: 'direct/other', receivable: 40, received: 25, commission: null, currency: 'RM' },
  ]);
  for (const entry of result.entries) {
    assert.deepEqual(Object.keys(entry).sort(), ['amount', 'category', 'channel', 'currency', 'date', 'ledger', 'note', 'source']);
    assert.equal(entry.ledger, 'hotel');
    assert.equal(entry.currency, 'RM');
    assert.ok(entry.source === 'pms' || entry.source === 'smartorder');
  }
  const bookingReceivable = result.entries.filter(entry => entry.channel === 'Booking' && entry.category === 'receivable');
  assert.ok(bookingReceivable.every(entry => entry.source === 'smartorder' && entry.amount === 100));
  const bookingReceived = result.entries.filter(entry => entry.channel === 'Booking' && entry.category === 'received');
  assert.ok(bookingReceived.every(entry => entry.source === 'pms'));
  const text = JSON.stringify(result);
  assert.equal(text.includes('Example Guest'), false);
  assert.equal(text.includes('"amount":999'), false);
  assert.equal(text.includes('"amount":50'), false);
  assert.equal(text.includes('"amount":500'), false);
  assert.equal(text.includes('"amount":99'), false);
  assert.equal(text.includes('"amount":9'), false);
  assert.equal(result.daily.some(row => row.date.startsWith('2026-05')), false);
});

test('multi-room mirrors stay separate, and a different room id is not merged', () => {
  const rooms = report([
    stay({
      id: 'so-room-a', channelOrderId: 'example-ota-2', resourceId: 'R2', external: { provider: 'smartorder', id: 'EX:2' },
      start: '2026-04-05', end: '2026-04-06', nightlyRates: [{ date: '2026-04-05', amount: 30 }],
    }),
    stay({
      id: 'so-room-b', channelOrderId: 'example-ota-2', resourceId: 'R3', external: { provider: 'smartorder', id: 'EX:3' },
      start: '2026-04-05', end: '2026-04-06', nightlyRates: [{ date: '2026-04-05', amount: 40 }],
    }),
  ], { from: '2026-04-05', to: '2026-04-05' });
  assert.deepEqual(rooms.duplicates, []);
  assert.equal(rooms.daily[0].receivable, 70);
  assert.equal(rooms.daily[0].commission, null);

  const distinct = report([
    stay({
      id: 'so-room-1', channelOrderId: 'example-ota-3', resourceId: 'R4', external: { provider: 'smartorder', id: 'EX:4' },
      start: '2026-04-06', end: '2026-04-07', nightlyRates: [{ date: '2026-04-06', amount: 11 }],
    }),
    stay({
      id: 'native-room-2', channelOrderId: 'example-ota-3', resourceId: 'R5',
      start: '2026-04-06', end: '2026-04-07', nightlyRates: [{ date: '2026-04-06', amount: 22 }],
    }),
  ], { from: '2026-04-06', to: '2026-04-06' });
  assert.deepEqual(distinct.duplicates, []);
  assert.equal(distinct.daily[0].receivable, 33);
});

test('native duplicates and date changes are not collapsed', () => {
  const natives = report([
    stay({ id: 'native-a', channelOrderId: 'example-ota-4', nightlyRates: [{ date: '2026-04-01', amount: 10 }] }),
    stay({ id: 'native-b', channelOrderId: 'example-ota-4', nightlyRates: [{ date: '2026-04-01', amount: 12 }] }),
  ]);
  assert.deepEqual(natives.duplicates, []);
  assert.equal(natives.daily[0].receivable, 22);

  const drifted = report([
    stay({
      id: 'so-drift', channelOrderId: 'example-ota-5', resourceId: 'R1', external: { provider: 'smartorder', id: 'EX:5' },
      nightlyRates: [{ date: '2026-04-01', amount: 10 }],
    }),
    stay({
      id: 'native-drift', channelOrderId: 'example-ota-5', resourceId: 'R1',
      start: '2026-04-05', end: '2026-04-06', nightlyRates: [{ date: '2026-04-05', amount: 12 }],
    }),
  ]);
  assert.deepEqual(drifted.duplicates, []);
  assert.equal(drifted.daily.reduce((n, row) => n + row.receivable, 0), 22);
});

test('payments on the mirror are kept when the native stay has none, and a partial range keeps the night share', () => {
  const kept = report([
    stay({
      id: 'so-paid', channelOrderId: 'example-ota-6', external: { provider: 'smartorder', id: 'EX:6' },
      nightlyRates: [{ date: '2026-04-01', amount: 100 }],
      transactions: [{ id: 'mirror-only', kind: 'payment', amount: 50 }],
    }),
    stay({
      id: 'native-unpaid', channelOrderId: 'example-ota-6',
      nightlyRates: [{ date: '2026-04-01', amount: 999 }],
      commission: { amount: 7, reference: 'EXAMPLE-INV' },
    }),
  ]);
  assert.equal(kept.daily[0].receivable, 100);
  assert.equal(kept.daily[0].received, 50);
  assert.equal(kept.daily[0].commission, 7);
  assert.equal(kept.entries.find(entry => entry.category === 'received').source, 'smartorder');
  assert.equal(kept.entries.find(entry => entry.category === 'commission').source, 'pms');

  const partial = report([
    stay({
      id: 'partial-example',
      start: '2026-04-01', end: '2026-04-04',
      nightlyRates: [
        { date: '2026-04-01', amount: 100 },
        { date: '2026-04-02', amount: 100 },
        { date: '2026-04-03', amount: 100 },
      ],
      transactions: [{ id: 'partial-pay', kind: 'payment', amount: 90 }],
    }),
  ], { from: '2026-04-01', to: '2026-04-02' });
  assert.equal(partial.daily.reduce((n, row) => n + row.receivable, 0), 200);
  assert.equal(partial.daily.reduce((n, row) => n + row.received, 0), 60);
  assert.equal(partial.daily[0].commission, null);
});

test('check-in basis posts the stay once, and refunds reduce received', () => {
  const nights = [
    { date: '2026-04-01', amount: 100 },
    { date: '2026-04-02', amount: 100 },
    { date: '2026-04-03', amount: 100 },
  ];
  const checkIn = report([
    stay({
      id: 'checkin-example', start: '2026-04-01', end: '2026-04-04', nightlyRates: nights,
      transactions: [{ id: 'checkin-pay', kind: 'payment', amount: 90 }],
    }),
  ], { basis: 'check_in' });
  assert.equal(checkIn.basis, 'check_in');
  assert.deepEqual(checkIn.daily, [
    { date: '2026-04-01', channel: 'Booking', receivable: 300, received: 90, commission: null, currency: 'RM' },
  ]);

  const refunded = report([
    stay({
      id: 'refund-example', nightlyRates: [{ date: '2026-04-01', amount: 40 }],
      transactions: [
        { id: 'refund-pay', kind: 'payment', amount: 100 },
        { id: 'refund-out', kind: 'refund', amount: 30 },
      ],
    }),
  ]);
  assert.equal(refunded.daily[0].receivable, 40);
  assert.equal(refunded.daily[0].received, 70);

  const hourly = report([
    stay({ id: 'hourly-example', hourly: true, start: '2026-04-08', end: '2026-04-08', nightly: 8, nightlyRates: undefined }),
  ], { from: '2026-04-08', to: '2026-04-08' });
  assert.equal(hourly.daily[0].receivable, 8);

  const released = report([
    stay({
      id: 'released-example', nightlyRates: [{ date: '2026-04-07', amount: 6 }],
      external: { provider: 'smartorder', id: 'EX:released', released: true },
    }),
    stay({
      id: 'nobeds-example', source: 'agoda', nightlyRates: [{ date: '2026-04-08', amount: 5 }],
      external: { provider: 'nobeds', id: 'NB:1' },
    }),
  ], { from: '2026-04-07', to: '2026-04-08' });
  assert.equal(released.entries.find(entry => entry.date === '2026-04-07').source, 'pms');
  assert.equal(released.entries.find(entry => entry.channel === 'Agoda').source, 'pms');
});

test('ledger query bounds reject bad input and accept a calendar month', () => {
  const state = { orders: [] };
  assert.equal(hotelLedgerExport(state, { propertyId, month: '2026-04' }).to, '2026-04-30');
  assert.equal(hotelLedgerExport(state, { propertyId, month: '2024-02' }).to, '2024-02-29');
  assert.doesNotThrow(() => hotelLedgerExport(state, { propertyId, from: '2026-01-01', to: '2027-01-01' }));
  for (const query of [
    { basis: 'cash' },
    { from: '2026-04-02', to: '2026-04-01' },
    { from: '2026-01-01', to: '2027-01-02' },
    { month: '2026-13' },
    { month: '2026-04', from: '2026-04-02', to: '2026-04-30' },
    { propertyId: ' ' },
  ]) {
    assert.throws(() => hotelLedgerExport(state, { propertyId, from: '2026-04-01', to: '2026-04-02', ...query }), LedgerInputError);
  }
});

test('hotel ledger HTTP export requires a separate key for each property and stays distinct from ops', async t => {
  const dir = mkdtempSync(join(tmpdir(), 'jovian-ledger-'));
  const store = new Store(join(dir, 'test.sqlite'));
  store.seedTestProperties();
  t.after(() => { try { store.close(); } catch { /* already closed */ } rmSync(dir, { recursive: true, force: true }); });
  const pass = 'example-pass-1';
  store.createUser({ username: 'example-admin', password: pass, role: 'admin', propertyIds: ['TEST-KL', 'TEST-PG'] });
  store.db.prepare('INSERT INTO properties (id, revision, body) VALUES (?,?,?)').run(propertyId, 0, JSON.stringify({
    properties: [{ id: propertyId, name: 'EXAMPLE' }],
    resources: [], blocks: [], businessDate: '2026-04-01',
    orders: [stay({
      id: 'http-example', nightlyRates: [{ date: '2026-04-01', amount: 41 }],
      transactions: [{ id: 'http-pay', kind: 'payment', amount: 41, method: 'cash' }],
      commission: { amount: 0, reference: 'EXAMPLE-HTTP' },
    })],
  }));

  const origin = 'https://pms-fixture.example';
  const disabled = makeServer(store, { publicOrigin: origin, financeApiKey: '' });
  const enabled = makeServer(store, {
    publicOrigin: origin, readonlyOpsToken: 'test-ops', readonlyOpsPropertyId: propertyId,
    financeApiKeys: JSON.stringify({[propertyId]:'example-finance-key','TEST-PG':'example-pg-key','NO-SUCH':'example-missing-key'}),
  });
  await Promise.all([disabled, enabled].map(server => new Promise(resolve => server.listen(0, '127.0.0.1', resolve))));
  t.after(() => Promise.all([disabled, enabled].map(server => new Promise(resolve => {
    server.closeAllConnections();
    server.close(resolve);
  }))));

  const send = (server, path, options = {}) => new Promise((resolve, reject) => {
    const req = request({
      hostname: '127.0.0.1', port: server.address().port, path, method: options.method || 'GET',
      headers: { Host: 'pms-fixture.example', ...options.headers },
    }, res => {
      let data = '';
      res.setEncoding('utf8');
      res.on('data', chunk => { data += chunk; });
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: data }));
    });
    req.on('error', reject);
    req.end();
  });
  const keysOf = value => {
    const found = new Set();
    const walk = node => {
      if (!node || typeof node !== 'object') return;
      for (const [key, child] of Object.entries(node)) { found.add(key); walk(child); }
    };
    walk(value);
    return found;
  };
  const path = `/api/finance/v1/hotel-ledger?p=${propertyId}&month=2026-04`;
  const hub = { Origin: 'https://hub.jovianhome.com' };

  let response = await send(disabled, path, { headers: hub });
  assert.equal(response.status, 503);
  assert.deepEqual(JSON.parse(response.body), { error: 'disabled' });
  assert.equal(response.headers['access-control-allow-origin'], undefined);
  response = await send(disabled, path, { method: 'POST', headers: { ...hub, 'X-PMS-Finance-Key': 'example-finance-key' } });
  assert.equal(response.status, 503);
  assert.equal(response.headers['access-control-allow-origin'], undefined);

  response = await send(enabled, path, { headers: hub });
  assert.equal(response.status, 401);
  assert.deepEqual(JSON.parse(response.body), { error: 'unauthorized' });
  assert.equal(response.headers['access-control-allow-origin'], undefined);
  const cookie = `jovian_session=${store.login('example-admin', pass).token}`;
  response = await send(enabled, path, { headers: { Cookie: cookie, ...hub } });
  assert.equal(response.status, 401);
  response = await send(enabled, path, { headers: { 'X-PMS-Finance-Key': 'wrong-example-key' } });
  assert.equal(response.status, 401);
  response = await send(enabled, path, { headers: { Authorization: 'Bearer wrong-example-key' } });
  assert.equal(response.status, 401);
  response = await send(enabled, path, {
    headers: { Authorization: 'Bearer example-finance-key', 'X-PMS-Finance-Key': 'other-example-key' },
  });
  assert.equal(response.status, 401);

  response = await send(enabled, path, { method: 'OPTIONS', headers: { ...hub, 'Access-Control-Request-Method': 'GET' } });
  assert.equal(response.status, 405);
  assert.equal(response.headers.allow, 'GET');
  assert.equal(response.headers['access-control-allow-origin'], undefined);
  response = await send(enabled, '/api/finance/v1/hotel-ledger?p=NO-SUCH&from=2026-04-01&to=2026-04-01', {
    headers: { 'X-PMS-Finance-Key': 'example-finance-key' },
  });
  assert.equal(response.status, 401);
  response = await send(enabled, '/api/finance/v1/hotel-ledger?p=NO-SUCH&from=2026-04-01&to=2026-04-01', {
    headers: { 'X-PMS-Finance-Key': 'example-missing-key' },
  });
  assert.equal(response.status, 404);
  const pgPath = '/api/finance/v1/hotel-ledger?p=TEST-PG&month=2026-04';
  for (const [requested, key] of [[pgPath,'example-finance-key'],[path,'example-pg-key'],[path,'test-ops']]) {
    response = await send(enabled, requested, { headers: { Authorization: 'Bearer '+key } });
    assert.equal(response.status, 401);
    assert.deepEqual(JSON.parse(response.body),{error:'unauthorized'});
  }
  response = await send(enabled, pgPath, { headers: { Authorization: 'Bearer example-pg-key' } });
  assert.equal(response.status, 200);
  assert.equal(JSON.parse(response.body).propertyId, 'TEST-PG');
  assert(!response.body.includes('http-example'));
  for (const requested of ['/api/finance/v1/hotel-ledger?month=2026-04',path+'&p=TEST-PG',path+'&month=2026-05']) {
    response = await send(enabled, requested, { headers: { Authorization: 'Bearer example-finance-key' } });
    assert.equal(response.status, 400);
  }
  response = await send(enabled,path,{ headers: {Authorization:['Bearer example-finance-key','Bearer example-pg-key']} });
  assert.equal(response.status,401);
  response = await send(enabled, '/api/finance/v1/hotel-ledger?p=bad%20id&from=2026-04-01&to=2026-04-01', {
    headers: { Authorization: 'Bearer example-finance-key' },
  });
  assert.equal(response.status, 400);
  response = await send(enabled, path, { headers: { Host: 'wrong.example', 'X-PMS-Finance-Key': 'example-finance-key' } });
  assert.equal(response.status, 403);

  response = await send(enabled, path, { headers: { ...hub, Authorization: 'Bearer example-finance-key', 'X-PMS-Finance-Key': 'example-finance-key' } });
  assert.equal(response.status, 200);
  assert.equal(response.headers['access-control-allow-origin'], undefined);
  assert.equal(response.headers['cache-control'], 'no-store');
  assert.equal(response.headers['set-cookie'], undefined);
  const body = JSON.parse(response.body);
  assert.equal(body.propertyId, propertyId);
  assert.equal(body.amountUnit, 'sen');
  assert.equal(body.daily[0].receivable, 41);
  assert.equal(body.daily[0].received, 41);
  assert.equal(body.daily[0].commission, 0);
  assert.equal(body.entries.every(entry => entry.ledger === 'hotel' && entry.currency === 'RM'), true);

  response = await send(enabled, '/api/readonly/v1/ops?p='+propertyId, { headers: {...hub,Authorization:'Bearer test-ops'} });
  assert.equal(response.status, 200);
  assert.equal(response.headers['access-control-allow-origin'], 'https://hub.jovianhome.com');
  const ops = JSON.parse(response.body);
  const opsKeys = keysOf(ops);
  for (const key of ['amount', 'receivable', 'received', 'commission', 'nightly', 'entries']) assert.equal(opsKeys.has(key), false);
  const example = ops.properties.find(row => row.id === propertyId);
  assert.equal(JSON.stringify(example).includes('41'), false);
  assert.equal(JSON.stringify(ops).includes('http-example'), false);
  assert.equal(ops.data, 'test-only');
});

test('hotel ledger rejects unscoped, malformed or shared keys, including keys reused for ops', async t => {
  const read=[];
  const source={hotelLedger:id=>{read.push(id);return {id};}};
  const endpoint=async options=>{
    const server=makeServer(source,{readonlyOpsToken:'test-ops',...options});
    await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
    t.after(()=>new Promise(resolve=>{server.closeAllConnections();server.close(resolve);}));
    return 'http://127.0.0.1:'+server.address().port+'/api/finance/v1/hotel-ledger?month=2026-04&p=';
  };
  const headers={Authorization:'Bearer test-finance'};
  for(const options of [
    {financeApiKey:'test-finance'},
    {financeApiKeys:'not-json'},
    {financeApiKeys:'{"01":"test-finance","02":"test-finance"}'},
    {financeApiKeys:'{"01":"test-ops"}'},
    {financeApiKeys:'{"01":""}',financeApiKey:'test-finance',financePropertyId:'01'},
    {financeApiKeys:'{"bad id":"test-finance"}'},
  ]){
    const base=await endpoint(options);
    const res=await fetch(base+'01',{headers});
    assert.equal(res.status,503);assert.deepEqual(await res.json(),{error:'disabled'});
  }
  const base=await endpoint({financeApiKey:'test-finance',financePropertyId:'01'});
  assert.equal((await fetch(base+'02',{headers})).status,401);
  assert.deepEqual(read,[]);
  assert.equal((await fetch(base+'01',{headers})).status,200);
  assert.deepEqual(read,['01']);
});
