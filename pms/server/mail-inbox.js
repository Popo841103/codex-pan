// Agoda / Trip.com 客人消息走邮件：两家都把客人留言转发到门店邮箱（Agoda 在 YCS「联系人 → Customer Messages」里设置），
// 回复发到平台的转发地址，再由平台转给客人。JOVIAN 定时用 IMAP 读这个邮箱，按订单号挂到对应订单的会话里；
// 回复用 SMTP 发出（默认关闭，管理员打开）。邮箱密码由管理员在设置页填写，加密存库，不进仓库、不进日志。
import { randomUUID, createHash } from 'node:crypto';
import { seal, open } from './integration-crypto.js';
import { ServiceError } from './store.js';
import { imapFetch, smtpSend, parseMail } from './mail-client.js';

export const MAIL_CHANNELS = ['agoda', 'tripcom'];
const digest = v => createHash('sha256').update(v).digest('hex');
const aad = p => 'mail:' + p;

export function ensureMailTables(db) {
  db.exec(`CREATE TABLE IF NOT EXISTS mail_config(property_id TEXT PRIMARY KEY REFERENCES properties(id),
    address TEXT NOT NULL, sealed_password TEXT NOT NULL, imap_host TEXT NOT NULL, smtp_host TEXT NOT NULL,
    uid_validity INTEGER NOT NULL DEFAULT 0, last_uid INTEGER NOT NULL DEFAULT 0, send_enabled INTEGER NOT NULL DEFAULT 0,
    updated_at TEXT NOT NULL, report TEXT)`);
  const cols = db.prepare('PRAGMA table_info(ota_threads)').all().map(c => c.name);
  if (cols.length && !cols.includes('reply_to')) db.exec('ALTER TABLE ota_threads ADD COLUMN reply_to TEXT');
  if (cols.length && !cols.includes('reply_ref')) db.exec('ALTER TABLE ota_threads ADD COLUMN reply_ref TEXT');
}

function requireAdmin(store, user, propertyId) {
  const ok = typeof propertyId === 'string' && user?.id && store.db.prepare(`SELECT 1 FROM users JOIN user_properties ON users.id=user_properties.user_id
    WHERE users.id=? AND users.active=1 AND users.role='admin' AND user_properties.property_id=?`).get(user.id, propertyId);
  if (!ok) throw new ServiceError(403, 'forbidden');
}
const row = (store, p) => store.db.prepare('SELECT * FROM mail_config WHERE property_id=?').get(p);

export function mailStatus(store, user, propertyId) {
  requireAdmin(store, user, propertyId);
  const r = row(store, propertyId);
  return r ? { configured: true, address: r.address, imapHost: r.imap_host, smtpHost: r.smtp_host, sendEnabled: r.send_enabled === 1,
    updatedAt: r.updated_at, report: r.report ? JSON.parse(r.report) : null } : { configured: false };
}

const hostOk = h => typeof h === 'string' && /^[a-z0-9.-]{3,100}$/i.test(h);
export function saveMailConfig(store, user, { propertyId, address, password = '', imapHost = 'imap.hostinger.com', smtpHost = 'smtp.hostinger.com' } = {}) {
  requireAdmin(store, user, propertyId);
  if (typeof address !== 'string' || !/^[^\s@]{1,64}@[a-z0-9.-]{3,100}$/i.test(address) || !hostOk(imapHost) || !hostOk(smtpHost)) throw new ServiceError(400, 'mail_input');
  if (typeof password !== 'string' || password.length > 300) throw new ServiceError(400, 'mail_input');
  const existing = row(store, propertyId);
  if (!password && !existing) throw new ServiceError(400, 'mail_password_required');
  if (!store.integrationKey) throw new ServiceError(503, 'integration_key_missing');
  const sealed = password ? seal(store.integrationKey, password, aad(propertyId)) : existing.sealed_password;
  const changedBox = !existing || existing.address.toLowerCase() !== address.toLowerCase() || existing.imap_host !== imapHost;
  store.db.prepare(`INSERT INTO mail_config(property_id,address,sealed_password,imap_host,smtp_host,updated_at) VALUES(?,?,?,?,?,?)
    ON CONFLICT(property_id) DO UPDATE SET address=excluded.address,sealed_password=excluded.sealed_password,imap_host=excluded.imap_host,
    smtp_host=excluded.smtp_host,updated_at=excluded.updated_at${changedBox ? ',uid_validity=0,last_uid=0,report=NULL' : ''}`)
    .run(propertyId, address.toLowerCase(), sealed, imapHost, smtpHost, new Date().toISOString());
  return mailStatus(store, user, propertyId);
}

export function setMailSend(store, user, { propertyId, enabled } = {}) {
  requireAdmin(store, user, propertyId);
  if (typeof enabled !== 'boolean') throw new ServiceError(400, 'input');
  if (!row(store, propertyId)) throw new ServiceError(404, 'not_configured');
  store.db.prepare('UPDATE mail_config SET send_enabled=? WHERE property_id=?').run(enabled ? 1 : 0, propertyId);
  return mailStatus(store, user, propertyId);
}

export function channelOfMail(mail) {
  const where = (mail.from + ' ' + mail.replyTo + ' ' + mail.subject).toLowerCase();
  if (/agoda/.test(where)) return 'agoda';
  if (/trip\.com|ctrip|携程/.test(where)) return 'tripcom';
  return null;
}

// 在邮件主题和正文里找 JOVIAN 订单的 OTA 订单号（至少 5 位，前后不是数字或字母）。
export function matchMailOrder(orders, mail, channel) {
  const hay = mail.subject + '\n' + mail.text;
  return orders.find(o => {
    const id = String(o.channelOrderId || '').trim();
    if (o.source !== channel || id.length < 5) return false;
    const esc = id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp('(^|[^0-9A-Za-z])' + esc + '($|[^0-9A-Za-z])').test(hay);
  }) || null;
}

function nextRid(db, propertyId) {
  // 邮件会话没有 Nobeds 订单号；用负数占位，和 Nobeds 的正数订单号区分。
  const min = db.prepare('SELECT MIN(rid) n FROM ota_threads WHERE property_id=?').get(propertyId).n;
  return Math.min(-1, (min ?? 0) - 1);
}

export async function runMailInbox(store, propertyId, { now = Date.now(), fetchMail = imapFetch } = {}) {
  const db = store.db, cfg = row(store, propertyId);
  const report = { at: new Date(now).toISOString(), fetched: 0, imported: 0, linked: 0, ignored: 0, unmatched: [], errors: [] };
  if (!cfg || !store.integrationKey) return { ...report, errors: ['not_configured'] };
  let password;
  try { password = open(store.integrationKey, cfg.sealed_password, aad(propertyId)); } catch { return { ...report, errors: ['integration_key_mismatch'] }; }
  let result;
  try { result = await fetchMail({ host: cfg.imap_host, user: cfg.address, password, sinceUid: cfg.last_uid }); }
  catch (e) { report.errors.push(/auth/.test(e.message) ? 'mail_auth' : 'mail_unreachable'); db.prepare('UPDATE mail_config SET report=? WHERE property_id=?').run(JSON.stringify(report), propertyId); return report; }
  let { uidValidity, messages } = result;
  if (cfg.uid_validity && uidValidity && uidValidity !== cfg.uid_validity) {
    // 邮箱被重建：从头再读一遍（已导入的按指纹去重）。
    result = await fetchMail({ host: cfg.imap_host, user: cfg.address, password, sinceUid: 0 }); ({ uidValidity, messages } = result);
  }
  const state = JSON.parse(db.prepare('SELECT body FROM properties WHERE id=?').get(propertyId)?.body || '{"orders":[]}');
  const orders = (state.orders || []).filter(o => o.propertyId === propertyId);
  let lastUid = cfg.uid_validity === uidValidity ? cfg.last_uid : 0;
  const at = new Date(now).toISOString();
  for (const { uid, raw } of messages) {
    report.fetched++; lastUid = Math.max(lastUid, uid);
    let mail; try { mail = parseMail(raw); } catch { report.ignored++; continue; }
    if (mail.from === cfg.address) { report.ignored++; continue; }
    const channel = channelOfMail(mail);
    if (!channel) { report.ignored++; continue; }
    const order = matchMailOrder(orders, mail, channel);
    if (!order) { if (report.unmatched.length < 30) report.unmatched.push({ channel, subject: mail.subject.slice(0, 120), at: mail.date && !isNaN(mail.date) ? mail.date.toISOString() : null }); continue; }
    store.transaction(() => {
      let thread = db.prepare('SELECT * FROM ota_threads WHERE property_id=? AND order_id=?').get(propertyId, order.id);
      if (!thread) {
        const id = randomUUID();
        db.prepare('INSERT INTO ota_threads(id,property_id,hotel_id,rid,order_id,channel,reply_to,reply_ref) VALUES(?,?,?,?,?,?,?,?)')
          .run(id, propertyId, 0, nextRid(db, propertyId), order.id, channel, mail.replyTo, mail.messageId || null);
        db.prepare('INSERT INTO ota_audit VALUES(?,?,?,?,?,?)').run(randomUUID(), id, null, 'auto_bind', at, JSON.stringify({ via: 'mail' }));
        thread = db.prepare('SELECT * FROM ota_threads WHERE id=?').get(id); report.linked++;
      } else if (MAIL_CHANNELS.includes(thread.channel)) {
        db.prepare('UPDATE ota_threads SET reply_to=?,reply_ref=? WHERE id=?').run(mail.replyTo, mail.messageId || thread.reply_ref, thread.id);
      }
      const body = mail.text.slice(0, 20000) || mail.subject;
      const changes = db.prepare('INSERT OR IGNORE INTO ota_messages VALUES(?,?,?,?,?,?,?)')
        .run(randomUUID(), thread.id, 'mail:' + digest(mail.messageId || raw.slice(0, 5000)), 'in', body, mail.date && !isNaN(mail.date) ? mail.date.toISOString() : at, at).changes;
      report.imported += changes;
      db.prepare('UPDATE ota_threads SET revision=revision+1,last_sync=?,last_error=NULL WHERE id=?').run(at, thread.id);
    });
  }
  db.prepare('UPDATE mail_config SET uid_validity=?,last_uid=?,report=? WHERE property_id=?').run(uidValidity || 0, lastUid, JSON.stringify(report), propertyId);
  return report;
}

// 给 GuestMessages 用：邮件会话的配置和发信。
export class MailChannel {
  constructor(store, { send = smtpSend, fetchMail = imapFetch } = {}) { this.store = store; this.sendImpl = send; this.fetchMail = fetchMail; }
  config(propertyId) { const r = row(this.store, propertyId); return r ? { address: r.address, sendEnabled: r.send_enabled === 1 } : null; }
  sync(propertyId) { return runMailInbox(this.store, propertyId, { fetchMail: this.fetchMail }); }
  async send(propertyId, thread, body) {
    const r = row(this.store, propertyId);
    if (!r || !thread.reply_to) throw new ServiceError(503, 'messages_not_connected');
    const password = open(this.store.integrationKey, r.sealed_password, aad(propertyId));
    const order = JSON.parse(this.store.db.prepare('SELECT body FROM properties WHERE id=?').get(propertyId).body).orders.find(o => o.id === thread.order_id);
    return this.sendImpl({ host: r.smtp_host, user: r.address, password, from: r.address, to: thread.reply_to,
      subject: 'Re: ' + (thread.channel === 'agoda' ? 'Agoda' : 'Trip.com') + ' booking ' + (order?.channelOrderId || ''), text: body, inReplyTo: thread.reply_ref || undefined });
  }
}

export function startMailInbox(store, { minutes = 1 } = {}) {
  let running = false;
  const tick = async () => {
    if (running) return; running = true;
    try { for (const { property_id } of store.db.prepare('SELECT property_id FROM mail_config').all()) {
      try { await runMailInbox(store, property_id); } catch (e) { console.error('mail inbox', property_id, e?.message); }
    } } finally { running = false; }
  };
  const timer = setInterval(tick, minutes * 60000); timer.unref?.(); setTimeout(tick, 20000).unref?.();
  return timer;
}
