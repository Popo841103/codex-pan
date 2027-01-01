import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID, randomBytes } from 'node:crypto';
import { Store } from '../server/store.js';
import { NobedsMessages } from '../server/nobeds-messages.js';
import { ensureNobedsTable, saveNobedsConfig, nobedsMessagingConfig, setNobedsMessagesSend } from '../server/nobeds-sync.js';
import { ensureNobedsOrderTables, saveNobedsRoomMap } from '../server/nobeds-orders-sync.js';
import { runNobedsInbox } from '../server/nobeds-inbox.js';

const propertyId = 'TEST-KL';
const now = Date.parse('2029-01-08T02:00:00Z');
const booking = { order_id: 123, hotel_id: 10, referral: 'Booking.com', referral_order_id: 'TEST-123' };
const message = { id: 1, rid: 123, hotel_id: 10, message: 'Synthetic inbox test' };
function setup(t) {
  const calls = [];
  const adapter = new NobedsMessages({}, async () => {
    calls.push('unexpected outbound request');
    return Response.json({});
  }, id => nobedsMessagingConfig(store, id));
  const store = new Store(':memory:', { messagesAdapter: adapter });
  t.after(() => store.close());
  store.seedTestProperties();
  store.integrationKey = randomBytes(32);
  const { db } = store;
  ensureNobedsTable(db);
  ensureNobedsOrderTables(db);
  const admin = store.createUser({ username: 'inbox-test', password: randomUUID(), role: 'admin', propertyIds: [propertyId] });
  const reset = () => saveNobedsConfig(store, admin, { propertyId, token: randomUUID() });
  const confirm = () => {
    const survey={at:new Date(now).toISOString(),isActive:true,errors:[],rentals:[{roomId:101}]};
    db.prepare('UPDATE nobeds_config SET last_report=? WHERE property_id=?').run(JSON.stringify(survey),propertyId);
    const expectedAccount=db.prepare('SELECT updated_at FROM nobeds_config WHERE property_id=?').get(propertyId).updated_at;
    return saveNobedsRoomMap(store, admin, { propertyId, map: [], expectedMap: [],expectedAccount,expectedCheck:survey.at });
  };
  const snapshot = () => [
    db.prepare('SELECT hotel_id, inbox_report, mapping_pending, messages_send FROM nobeds_config WHERE property_id=?').get(propertyId),
    ...['ota_threads','ota_messages','ota_audit','ota_outgoing'].map(table => db.prepare('SELECT * FROM ' + table).all()),
  ];
  const run = (bookings = [booking], messages = []) => runNobedsInbox(store, propertyId, {
    now, fetchImpl: async url => {
      const route = url.pathname.split('/')[2];
      calls.push(route);
      const result = route === 'bookings' ? bookings : messages;
      return Response.json(typeof result === 'function' ? await result() : result);
    },
  });
  const body = JSON.parse(db.prepare('SELECT body FROM properties WHERE id=?').get(propertyId).body);
  body.orders.push({ id: 'test-booking', propertyId, status: 'confirmed', source: 'booking',
    start: '2029-01-09', end: '2029-01-11', channelOrderId: booking.referral_order_id, transactions: [] });
  db.prepare('UPDATE properties SET body=? WHERE id=?').run(JSON.stringify(body), propertyId);
  reset();
  return { store, admin, calls, snapshot, reset, confirm, run };
}

test('inbox refuses an expired bookings response even after the new mapping has been reconfirmed', async t => {
  const { run, calls, snapshot, reset, confirm } = setup(t);
  let fresh;
  const stale = await run(async () => {
    reset(); confirm();
    await run([{ ...booking, hotel_id: 20, referral_order_id: 'TEST-OTHER' }]);
    fresh = snapshot();
    return [booking];
  }, [message]);
  assert.deepEqual(stale.errors, ['nobeds_report_superseded']);
  assert.deepEqual(calls, ['bookings', 'bookings']);
  assert.equal(fresh[0].hotel_id, 20);
  assert.deepEqual(snapshot(), fresh);
});

for (const outcome of ['success', 'failure']) {
  test('inbox keeps previous thread and report unchanged for an obsolete message ' + outcome, async t => {
    const { run, reset, snapshot, confirm } = setup(t);
    await run();
    let fresh;
    const stale = await run([booking], () => {
      reset();
      if (outcome === 'success') confirm();
      fresh = snapshot();
      if (outcome === 'failure') throw new Error('synthetic fetch failure');
      return [message];
    });
    assert.deepEqual(stale.errors, ['nobeds_report_superseded']);
    assert.deepEqual(snapshot(), fresh);
  });
}

test('pending mapping blocks inbox and the stored account sender without making any calls', async t => {
  const { run, reset, store, admin, snapshot, calls } = setup(t);
  await run();
  setNobedsMessagesSend(store, admin, { propertyId, enabled: true });
  reset();
  calls.length = 0;
  const before = snapshot();
  const [thread] = before[1];
  assert.deepEqual((await run()).errors, ['nobeds_map_pending']);
  await assert.rejects(store.guest.command(admin, {
    key: randomUUID(), expectedRevision: thread.revision,
    command: { type: 'guest_send', propertyId, threadId: thread.id, body: 'Synthetic test', confirmed: true },
  }), /messages_not_connected/);
  assert.deepEqual(calls, []);
  assert.deepEqual(snapshot(), before);
});

test('a new hotel never pulls the previous hotel thread, even if the provider reuses its reservation id', async t => {
  const { run, reset, confirm, snapshot, calls } = setup(t);
  await run([booking], [message]);
  reset(); confirm();
  calls.length = 0;
  await run();
  assert.deepEqual(calls, ['bookings', 'messages']);
  const before = snapshot().slice(1);
  reset(); confirm();
  calls.length = 0;
  const report = await run([{ ...booking, hotel_id: 20 }], [{ ...message, id: 2, hotel_id: 20 }]);
  assert.deepEqual(calls, ['bookings']);
  assert.equal(report.threads, 0);
  assert.equal(snapshot()[0].hotel_id, 20);
  assert.deepEqual(snapshot().slice(1), before);
});

test('a message with another hotel id is not imported, nor are threads fetched when hotels are ambiguous', async t => {
  const { run, snapshot, calls } = setup(t);
  const result = await run([booking], [{ ...message, hotel_id: 20 }]);
  assert.equal(result.imported, 0);
  assert.equal(snapshot()[2].length, 0);
  calls.length = 0;
  const mixed = await run([booking, { ...booking, hotel_id: 20 }], [message]);
  assert.deepEqual(mixed.errors, ['nobeds_multiple_hotels']);
  assert.deepEqual(calls, ['bookings']);
  assert.equal(snapshot()[2].length, 0);
});
