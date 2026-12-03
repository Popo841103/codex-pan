import { seal, open } from './integration-crypto.js';
import { ServiceError } from './store.js';

export function ensureNobedsTable(db) {
  db.exec(`CREATE TABLE IF NOT EXISTS nobeds_config (
    property_id TEXT PRIMARY KEY REFERENCES properties(id),
    sealed_token TEXT NOT NULL, updated_at TEXT NOT NULL, last_report TEXT
  )`);
}

function requireAdmin(store, user, propertyId) {
  const member = typeof propertyId === 'string' && user?.id && store.db.prepare(`
    SELECT 1 FROM users JOIN user_properties ON users.id=user_properties.user_id
    WHERE users.id=? AND users.active=1 AND users.role='admin' AND user_properties.property_id=?
  `).get(user.id, propertyId);
  if (!member) throw new ServiceError(403, 'forbidden');
}

const config = (store, propertyId) => store.db.prepare('SELECT * FROM nobeds_config WHERE property_id=?').get(propertyId);
const aad = propertyId => 'nobeds:' + propertyId;

export function nobedsStatus(store, user, propertyId) {
  requireAdmin(store, user, propertyId);
  const row = config(store, propertyId);
  return row ? {
    configured: true, updatedAt: row.updated_at,
    lastReport: row.last_report ? JSON.parse(row.last_report) : null,
  } : { configured: false };
}

// The channel workspace exposes only a property-scoped summary of the saved read check.
export function nobedsChannelStatus(store, user, propertyId) {
  store.authorize(user, propertyId);
  const row = config(store, propertyId);
  if (!row) return { state: 'notConnected' };
  if (!row.last_report) return { state: 'channelTrialPending' };

  const report = JSON.parse(row.last_report);
  let state = 'channelTrialIncomplete';
  if (report.isActive === false) state = 'channelInactive';
  if (report.isActive === true && report.errors.length === 0) state = 'channelReadVerified';
  return { state, checkedAt: report.at };
}

export function saveNobedsConfig(store, user, { propertyId, token = '' }) {
  requireAdmin(store, user, propertyId);
  if (typeof token !== 'string' || (token !== '' && (token.length < 8 || token.length > 300 || /[^A-Za-z0-9_~.-]/.test(token)))) {
    throw new ServiceError(400, 'nobeds_token_invalid');
  }
  if (!token) {
    const status = nobedsStatus(store, user, propertyId);
    if (!status.configured) throw new ServiceError(400, 'nobeds_token_required');
    return status;
  }
  if (!store.integrationKey) throw new ServiceError(503, 'integration_key_missing');
  store.db.prepare(`INSERT INTO nobeds_config(property_id,sealed_token,updated_at) VALUES(?,?,?)
    ON CONFLICT(property_id) DO UPDATE SET sealed_token=excluded.sealed_token,
      updated_at=excluded.updated_at,last_report=NULL`)
    .run(propertyId, seal(store.integrationKey, token, aad(propertyId)), new Date().toISOString());
  return nobedsStatus(store, user, propertyId);
}

const routes = ['status', 'rentals', 'bookings'];
const isObject = row => row !== null && typeof row === 'object' && !Array.isArray(row);

// The only upstream operation is a GET to a fixed route. Redirects could expose the path credential.
async function readNobeds(fetchImpl, route, token, window) {
  if (!routes.includes(route)) throw new Error('Unsupported Nobeds route');
  const url = new URL('https://api.nobeds.com');
  url.pathname = '/api/' + route + '/' + encodeURIComponent(token);
  if (route === 'bookings') url.search = new URLSearchParams(window);
  let response;
  try {
    response = await fetchImpl(url, {
      method: 'GET', redirect: 'error', signal: AbortSignal.timeout(15000),
      headers: { Accept: 'application/json' },
    });
  } catch {
    return { error: { route, code: 'unreachable' } };
  }
  if (!response.ok) return { error: { route, code: 'http', status: response.status } };
  try {
    const body = await response.json();
    const valid = route === 'status'
      ? isObject(body) && typeof body.hotelName === 'string'
      : Array.isArray(body) && body.every(isObject);
    if (valid) return { body };
  } catch {
    // Upstream response bodies and parser errors may include credentials or guest data.
  }
  return { error: { route, code: 'invalid_response' } };
}

const day = 86400000;
const date = ms => new Date(ms).toISOString().slice(0, 10);
const boolean = value => [true, 1, '1'].includes(value) ? true : [false, 0, '0'].includes(value) ? false : null;

export async function runNobedsDryRun(store, user, { propertyId }, { fetchImpl = globalThis.fetch, now = Date.now() } = {}) {
  requireAdmin(store, user, propertyId);
  const row = config(store, propertyId);
  if (!row) throw new ServiceError(404, 'not_configured');
  if (!store.integrationKey) throw new ServiceError(503, 'integration_key_missing');
  let token;
  try {
    token = open(store.integrationKey, row.sealed_token, aad(propertyId));
  } catch {
    throw new ServiceError(503, 'integration_key_mismatch');
  }

  const malaysiaToday = now + 8 * 3600000;
  const window = { fromdate: date(malaysiaToday - 7 * day), todate: date(malaysiaToday + 30 * day) };
  const [status, rentals, bookings] = await Promise.all(routes.map(route => readNobeds(fetchImpl, route, token, window)));
  const errors = [status, rentals, bookings].flatMap(result => result.error ? [result.error] : []);
  const label = value => typeof value === 'string'
    ? value.replaceAll(token, '[redacted]').replace(/https?:\/\/[^\s]+|\/api\/(?:status|rentals|bookings)\/[^\s]+/gi, '[redacted]').slice(0, 250)
    : null;
  const subscription = status.body?.subscriptionTill;
  const report = {
    at: new Date(now).toISOString(), window, errors,
    hotelName: label(status.body?.hotelName),
    isActive: boolean(status.body?.isActive),
    subscriptionTill: typeof subscription === 'string' && /^\d{4}-\d{2}-\d{2}/.test(subscription) ? label(subscription) : null,
    rentalCount: rentals.body?.length ?? null,
    rentals: rentals.body?.map(rental => ({
      roomId: Number.isSafeInteger(rental.room_id) ? rental.room_id : label(rental.room_id),
      title: label(rental.title), active: boolean(rental.active),
      quantity: Number.isSafeInteger(rental.quantity) ? rental.quantity : null,
      type: Number.isSafeInteger(rental.type) ? rental.type : label(rental.type),
    })) ?? [],
    bookingCount: bookings.body?.length ?? null,
  };
  requireAdmin(store, user, propertyId);
  const saved = store.db.prepare(`UPDATE nobeds_config SET last_report=?
    WHERE property_id=? AND sealed_token=? AND (last_report IS NULL OR json_extract(last_report,'$.at') <= ?)`)
    .run(JSON.stringify(report), propertyId, row.sealed_token, report.at);
  if (!saved.changes) throw new ServiceError(409, 'nobeds_report_superseded');
  return report;
}
