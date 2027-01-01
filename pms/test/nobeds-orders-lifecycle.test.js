import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { Store } from '../server/store.js';
import { ensureNobedsTable, saveNobedsConfig } from '../server/nobeds-sync.js';
import { ensureNobedsOrderTables, nobedsOrdersStatus, runNobedsOrders, saveNobedsRoomMap, setNobedsOrdersEnabled } from '../server/nobeds-orders-sync.js';

const property = 'TEST-KL', other = 'TEST-PG';
const booking = { order_id: 201, room_id: 66, checkin: '2029-04-10', checkout: '2029-04-12', total: 200, status: 'confirmed' };
const superseded = result => {
  assert.deepEqual(result.errors, ['nobeds_report_superseded']);
  assert.equal(result.errorCount, 1);
  assert.equal(result.created + result.updated + (result.wouldWrite || 0), 0);
};

function setup(t) {
  const store = new Store(':memory:');
  t.after(() => store.close());
  store.seedTestProperties();
  store.integrationKey = randomBytes(32);
  const { db } = store;
  ensureNobedsTable(db);
  ensureNobedsOrderTables(db);
  const makeAdmin = username => store.createUser({ username, password: randomUUID(), role: 'admin', propertyIds: [property, other] });
  const admin = makeAdmin('lifecycle-one'), second = makeAdmin('lifecycle-two');
  const status = (propertyId = property) => nobedsOrdersStatus(store, second, propertyId);
  const map = (nobedsRoomId, propertyId = property) => saveNobedsRoomMap(store, admin, {
    propertyId, map: [{ nobedsRoomId, roomTypeId: propertyId + '-legacy-room-any' }], expectedMap: status(propertyId).map,
  });
  const enable = (enabled, user = admin, propertyId = property) => setNobedsOrdersEnabled(store, user, { propertyId, enabled });
  for (const id of [property, other]) {
    saveNobedsConfig(store, admin, { propertyId: id, token: randomUUID() });
    map(66, id);
    enable(true, admin, id);
  }
  const snapshot = () => ['properties', 'claims', 'audit', 'receipts', 'notifications', 'booking_requests']
    .map(table => db.prepare('SELECT * FROM ' + table).all());
  let calls = 0;
  const run = ({ propertyId = property, user = admin, dryRun = false, sessionActive, reply = [booking] } = {}) =>
    runNobedsOrders(store, propertyId, {
      user, dryRun, sessionActive, now: Date.parse('2029-04-01T07:00:00Z'),
      fetchImpl: async () => { calls++; return Response.json(await reply); },
    });
  const pending = options => {
    const deferred = Promise.withResolvers();
    const result = run({ ...options, reply: deferred.promise });
    return { result, release: () => deferred.resolve([booking]), fail: () => deferred.reject(new Error('synthetic failure')) };
  };
  return { store, db, admin, second, status, map, enable, snapshot, run, pending, count: () => calls };
}

test('same-property runs in the same second cannot replay an older booking or overwrite a newer report', async t => {
  const { pending, run, snapshot, status } = setup(t);
  for (const dryRun of [true, false]) {
    const old = pending({ dryRun });
    const fresh = await run({ dryRun: !dryRun, reply: [] });
    const before = snapshot();
    old.release();
    superseded(await old.result);
    assert.deepEqual(snapshot(), before);
    assert.deepEqual(status().report, fresh);
  }
  const failed = pending({ user: null });
  const latest = await run({ dryRun: true });
  failed.fail();
  superseded(await failed.result);
  assert.deepEqual(status().report, latest);
});

test('only the latest request may write, even while its own response is still outstanding', async t => {
  const { pending, snapshot, status } = setup(t);
  const before = snapshot();
  const old = pending({ user: null });
  const latest = pending({ user: null });
  old.release();
  superseded(await old.result);
  assert.deepEqual(snapshot(), before);
  assert.equal(status().report, null);
  latest.release();
  assert.equal((await latest.result).created, 1);
});

test('a mapping changed and then restored invalidates a response without replacing the last completed trial', async t => {
  const { run, pending, status, map, snapshot } = setup(t);
  const baseline = await run({ dryRun: true, reply: [] });
  const before = snapshot();
  for (const dryRun of [true, false]) {
    const old = pending({ dryRun });
    const epoch = status().epoch;
    map(67); map(66);
    old.release();
    const stale = await old.result;
    assert.deepEqual(stale.errors, ['nobeds_map_stale']);
    assert.equal(stale.mappingChanged, true);
    assert.ok(status().epoch > epoch);
    assert.deepEqual(status().report, { ...baseline, mappingChanged: true });
    assert.deepEqual(snapshot(), before);
  }
  const stale = pending({ dryRun: true });
  map(67);
  const fresh = await run({ dryRun: true, reply: [] });
  stale.release();
  superseded(await stale.result);
  assert.deepEqual(status().report, fresh);
});

test('switching automatic import off, cycling it, or changing its operator invalidates the old task', async t => {
  const { pending, admin, second, status, enable, snapshot, run, count } = setup(t);
  const before = snapshot();
  for (const change of [() => enable(false), () => { enable(false); enable(true); }, () => enable(true, second)]) {
    enable(true, admin);
    const old = pending({ user: null });
    change();
    old.release();
    superseded(await old.result);
    assert.deepEqual(snapshot(), before);
    assert.equal(status().report, null);
  }
  enable(false);
  const n = count();
  assert.equal((await run({ user: null })).errorCount, 1);
  assert.equal(count(), n);
  assert.equal((await run()).created, 1); // Explicit administrator run remains available.
});

for (const [revoke, sql] of [
  ['deactivation', 'UPDATE users SET active=0 WHERE id=?'],
  ['account role', "UPDATE users SET role='operations' WHERE id=?"],
  ['property role', "UPDATE user_properties SET role='operations' WHERE user_id=? AND property_id='TEST-KL'"],
  ['property membership', "DELETE FROM user_properties WHERE user_id=? AND property_id='TEST-KL'"],
]) {
  test('automatic import and manual trials reject revoked ' + revoke + ' before writing or calling again', async t => {
    const { db, admin, pending, status, snapshot, run, count } = setup(t);
    const before = snapshot();
    const old = pending({ user: null });
    db.prepare(sql).run(admin.id);
    old.release();
    superseded(await old.result);
    assert.deepEqual(snapshot(), before);
    assert.equal(status().report, null);
    const n = count();
    assert.equal((await run({ user: null })).errorCount, 1);
    assert.equal((await run({ dryRun: true })).errorCount, 1);
    assert.equal(count(), n);
  });
}

test('an expired or replaced browser session and a throwing session checker cannot publish any results', async t => {
  const { pending, status, snapshot, run, count } = setup(t);
  const before = snapshot();
  for (const dryRun of [true, false]) {
    let active = true;
    const old = pending({ dryRun, sessionActive: () => active });
    active = false;
    old.release();
    superseded(await old.result);
    assert.deepEqual(snapshot(), before);
    assert.equal(status().report, null);
  }
  const n = count();
  const error = await run({ sessionActive: () => { throw new Error('synthetic expiration'); } });
  assert.equal(error.errorCount, 1);
  assert.equal(count(), n);
});

test('a failed session check cannot be undone by a later callback returning true', async t => {
  const { run, snapshot, status } = setup(t);
  let checks = 0;
  const before = snapshot();
  const result = await run({ sessionActive: () => ++checks !== 2 });
  superseded(result);
  assert.equal(status().report, null);
  assert.deepEqual(snapshot(), before);
});

test('two completed runs in the same second keep separate receipts, and repeated data is unchanged', async t => {
  const { run, db } = setup(t);
  assert.equal((await run()).created, 1);
  const reply = [{ ...booking, total: 300, checkout: '2029-04-13' }];
  assert.equal((await run({ reply })).updated, 1);
  assert.equal((await run({ reply })).unchanged, 1);
  assert.equal(db.prepare('SELECT count(*) AS n FROM receipts').get().n, 2);
});

test('a run in another property and identical settings do not invalidate an active automatic task', async t => {
  const { pending, run, status, map, enable, db } = setup(t);
  const old = pending({ user: null });
  const epoch = status().epoch;
  assert.ok(Number.isSafeInteger(epoch));
  map(66); enable(true);
  ensureNobedsOrderTables(db);
  const independent = await run({ propertyId: other, dryRun: true, reply: [] });
  assert.equal(status().epoch, epoch);
  old.release();
  assert.equal((await old.result).created, 1);
  assert.deepEqual(status(other).report, independent);
});

test('closing import just before Store.command still cancels the write inside the store transaction', async t => {
  const { store, run, enable, status, snapshot } = setup(t);
  const original = store.command.bind(store);
  const before = snapshot();
  store.command = (...args) => { enable(false); return original(...args); };
  superseded(await run({ user: null }));
  assert.deepEqual(snapshot(), before);
  assert.equal(status().report, null);
});
