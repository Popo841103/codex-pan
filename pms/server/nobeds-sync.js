import { seal, open } from './integration-crypto.js';
import { ServiceError } from './store.js';

export function ensureNobedsTable(db) {
  db.exec(`CREATE TABLE IF NOT EXISTS nobeds_config (
    property_id TEXT PRIMARY KEY REFERENCES properties(id),
    sealed_token TEXT NOT NULL, updated_at TEXT NOT NULL, last_report TEXT
  )`);
  // OTA 聊天：Nobeds 酒店编号（从订单里读到）、是否允许从 JOVIAN 回复、最近一次收件结果。
  const cols = db.prepare('PRAGMA table_info(nobeds_config)').all().map(c => c.name);
  if (!cols.includes('mapping_pending')) db.exec('ALTER TABLE nobeds_config ADD COLUMN mapping_pending INTEGER NOT NULL DEFAULT 0');
  if (!cols.includes('hotel_id')) db.exec('ALTER TABLE nobeds_config ADD COLUMN hotel_id INTEGER');
  if (!cols.includes('messages_send')) db.exec('ALTER TABLE nobeds_config ADD COLUMN messages_send INTEGER NOT NULL DEFAULT 0');
  if (!cols.includes('inbox_report')) db.exec('ALTER TABLE nobeds_config ADD COLUMN inbox_report TEXT');
}

// 设置页保存的令牌，供 OTA 聊天使用（只有 Booking.com 和 Airbnb 的聊天能经 Nobeds 收发）。
export function nobedsMessagingConfig(store, propertyId) {
  if (!store.integrationKey) return null;
  const row = config(store, propertyId);
  if (!row || row.mapping_pending || !row.hotel_id) return null;
  return { hotelId: row.hotel_id, token: open(store.integrationKey, row.sealed_token, aad(propertyId)), channels: ['booking', 'airbnb'], sendEnabled: row.messages_send === 1 };
}
export function nobedsToken(store, propertyId) {
  const row = config(store, propertyId);
  if (!row || row.mapping_pending || !store.integrationKey) return null;
  return open(store.integrationKey, row.sealed_token, aad(propertyId));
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
    ...(row.mapping_pending ? { mappingPending:true } : {}),
    lastReport: row.last_report ? JSON.parse(row.last_report) : null,
    messages: { hotelId: row.hotel_id ?? null, sendEnabled: row.messages_send === 1, lastInbox: row.inbox_report ? JSON.parse(row.inbox_report) : null },
  } : { configured: false };
}

// 是否允许从 JOVIAN 回复 OTA 客人（经 Nobeds 发到 Booking.com / Airbnb 聊天）。默认关闭，管理员打开。
export function setNobedsMessagesSend(store, user, { propertyId, enabled } = {}) {
  requireAdmin(store, user, propertyId);
  if (typeof enabled !== 'boolean') throw new ServiceError(400, 'input');
  const row = config(store, propertyId);
  if (!row) throw new ServiceError(404, 'not_configured');
  if (enabled && row.mapping_pending) throw new ServiceError(409, 'nobeds_map_pending');
  store.db.prepare('UPDATE nobeds_config SET messages_send=? WHERE property_id=?').run(enabled ? 1 : 0, propertyId);
  return nobedsStatus(store, user, propertyId);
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
  return { state, checkedAt: report.at, ota: otaSummary(report) };
}

// A changed mapping or account cannot inherit a previous outbound run.
// Run inside the caller's transaction. Older installations may not yet have
// the optional orders and push tables. Keep the original reports and receipts.
export function invalidateNobedsMapping(store, propertyId) {
  const fields = new Set(store.db.prepare('PRAGMA table_info(nobeds_config)').all().map(c => c.name));
  if (fields.has('push_enabled'))
    store.db.prepare('UPDATE nobeds_config SET push_enabled=0 WHERE property_id=? AND push_enabled=1').run(propertyId);
  if (fields.has('push_epoch'))
    store.db.prepare('UPDATE nobeds_config SET push_epoch=push_epoch+1 WHERE property_id=?').run(propertyId);
  if (fields.has('orders_report'))
    store.db.prepare(`UPDATE nobeds_config SET orders_report=json_set(orders_report,'$.mappingChanged',json('true'))
      WHERE property_id=? AND orders_report IS NOT NULL AND json_valid(orders_report)`).run(propertyId);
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
  return store.transaction(() => {
    const previous = config(store, propertyId);
    const sealed = seal(store.integrationKey, token, aad(propertyId));
    const at = new Date(Math.max(Date.now(),(Date.parse(previous?.updated_at)||0)+1)).toISOString();
    if (!previous) {
      store.db.prepare('INSERT INTO nobeds_config(property_id,sealed_token,updated_at) VALUES(?,?,?)')
        .run(propertyId, sealed, at);
    } else {
      // Every explicit replacement needs a fresh review. Do not match a new
      // account to the old hotel's chat ID, or automatically resume imports.
      store.db.prepare(`UPDATE nobeds_config SET sealed_token=?,updated_at=?,last_report=NULL,
        mapping_pending=1,messages_send=0,hotel_id=NULL WHERE property_id=?`).run(sealed, at, propertyId);
      if(Object.hasOwn(previous,'orders_epoch'))
        store.db.prepare('UPDATE nobeds_config SET orders_epoch=orders_epoch+1 WHERE property_id=?').run(propertyId);
      if (Object.hasOwn(previous,'orders_enabled'))
        store.db.prepare('UPDATE nobeds_config SET orders_enabled=0,sync_user_id=NULL WHERE property_id=?').run(propertyId);
      invalidateNobedsMapping(store, propertyId);
    }
    return nobedsStatus(store, user, propertyId);
  });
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

const standardMapping = 'hotel_id room_id rate_id check errors lastcheck lasterror lastsend'.split(' ');
const mappingFields = {
  agoda: standardMapping,
  airbnb: 'listing_id user_id sync instant export import check errors lastcheck lasterror lastsend'.split(' '),
  booking: standardMapping,
  expedia: standardMapping,
  hostelworld: standardMapping,
  trip: 'hotel_id room_id rate_id check errors lasterror lastsend'.split(' '),
};
const targetChannels = ['booking', 'airbnb', 'agoda', 'trip', 'hostelworld'];
const mappingIds = ['hotel_id', 'listing_id', 'room_id', 'rate_id'];
const numericId = value => Number.isSafeInteger(value) ? value
  : typeof value === 'string' && /^\d{1,16}$/.test(value) && Number.isSafeInteger(Number(value)) ? Number(value) : null;

function mappingValue(field, value, label) {
  if (value == null || value === '') return null;
  if (field.endsWith('_id')) return numericId(typeof value === 'string' ? label(value).trim() : value);
  if (typeof value === 'string') {
    const clean = label(value).trim();
    if (!clean) return null;
    if (field.startsWith('last') && /^\d{4}-\d{2}-\d{2}(?:[ T]\d{2}:\d{2}:\d{2}(?:\.\d{1,7})?(?:Z|[+-]\d{2}:\d{2})?)?$/.test(clean)) return clean;
    if (!field.startsWith('last') && /^\d{1,6}$/.test(clean)) return Number(clean);
    if (['sync', 'instant', 'export', 'import', 'check'].includes(field) && /^(?:true|false|enabled|disabled)$/i.test(clean)) return clean;
    // Free-form diagnostics can embed credentials or guest details.
    return '[redacted]';
  }
  return typeof value === 'boolean' || Number.isSafeInteger(value) ? value : null;
}

function statusRentals(rows, label, roomLabel) {
  return rows.filter(isObject).map(row => ({
    roomId: numericId(typeof row.roomId === 'string' ? label(row.roomId) : row.roomId),
    title: roomLabel(row.title),
    integrations: Object.fromEntries(Object.keys(mappingFields).flatMap(channel => {
      const value = label(row.integrations?.[channel])?.trim().slice(0, 64);
      if (!value) return [];
      // Preserve recognizable connection labels without storing arbitrary upstream text.
      const safe = /^(?:connected|disconnected|pending|inactive|active|enabled|disabled|not connected|authorized|unauthorized|error|unmapped)$/i.test(value);
      return [[channel, safe ? value : '[redacted]']];
    })),
  }));
}

function otaSummary(report) {
  const statusRows = report.statusRentals ?? [];
  const statusByRoom = new Map(statusRows.filter(row => row.roomId != null).map(row => [row.roomId, row]));
  const rentals = report.rentals ?? [];
  const mappingRead = Array.isArray(report.statusRentals) && report.rentalCount != null;
  const rentalIds = new Set(rentals.map(row => numericId(row.roomId)).filter(id => id != null));
  const rows = [
    ...rentals.map(row => ({ rental: row, status: statusByRoom.get(numericId(row.roomId)) })),
    ...statusRows.filter(row => !rentalIds.has(row.roomId)).map(row => ({ status: row })),
  ];
  const ota = Object.fromEntries(targetChannels.map(channel => {
    const rooms = rows.map(({ rental, status }) => {
      const fields = Object.fromEntries(mappingFields[channel].flatMap(field => {
        const value = rental?.[channel + '_' + field];
        return value == null ? [] : [[field, value]];
      }));
      const mapping = mappingIds.some(field => fields[field] != null) ? 'mapped'
        : rental && mappingRead ? 'unmapped' : 'unknown';
      return {
        roomId: rental?.roomId ?? status?.roomId ?? null,
        title: rental?.title ?? status?.title ?? null,
        integration: status?.integrations[channel] ?? null,
        mapping,
        ...fields,
      };
    });
    const integrations = rooms.map(room => room.integration?.toLowerCase());
    const hasConnection = integrations.includes('connected');
    const disconnected = integrations.includes('disconnected');
    const mapped = rooms.some(room => room.mapping === 'mapped');
    const connection = hasConnection && disconnected ? 'mixed'
      : hasConnection ? 'connected'
      : integrations.some(value => value && value !== 'disconnected') ? 'reported'
      : disconnected ? 'disconnected' : 'unknown';
    const mapping = mapped ? 'mapped' : mappingRead && rooms.every(room => room.mapping === 'unmapped') ? 'unmapped' : 'unknown';
    return [channel, { connection, mapping, rooms }];
  }));
  return { ...ota, google: { connection: 'notInPayload', mapping: 'unknown', rooms: [] } };
}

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
  const roomLabel = value => {
    const clean = label(value);
    return clean && /@|(?:\+?\d[ .()-]*){7,}|\b(?:token|secret|password|webhook)\s*[:=]|\b(?:guest|address|email|phone|name)\s*[:=]/i.test(clean)
      ? '[redacted]' : clean;
  };
  const subscription = status.body?.subscriptionTill;
  const report = {
    at: new Date(now).toISOString(), window, errors,
    hotelName: label(status.body?.hotelName),
    isActive: boolean(status.body?.isActive),
    subscriptionTill: typeof subscription === 'string' && /^\d{4}-\d{2}-\d{2}/.test(subscription) ? label(subscription) : null,
    statusRentals: statusRentals(Array.isArray(status.body?.rentals) ? status.body.rentals : [], label, roomLabel),
    rentalCount: rentals.body?.length ?? null,
    rentals: rentals.body?.map(rental => ({
      roomId: Number.isSafeInteger(rental.room_id) ? rental.room_id
        : numericId(rental.room_id) != null ? label(rental.room_id) : roomLabel(rental.room_id),
      title: roomLabel(rental.title), active: boolean(rental.active),
      quantity: Number.isSafeInteger(rental.quantity) ? rental.quantity : null,
      type: Number.isSafeInteger(rental.type) ? rental.type : roomLabel(rental.type),
      ...Object.fromEntries(Object.entries(mappingFields).flatMap(([channel, fields]) =>
        fields.flatMap(field => {
          const key = channel + '_' + field;
          return Object.hasOwn(rental, key) ? [[key, mappingValue(field, rental[key], label)]] : [];
        }))),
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
