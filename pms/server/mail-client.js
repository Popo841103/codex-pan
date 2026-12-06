// 极简 IMAP / SMTP 客户端（不依赖第三方包），只做 JOVIAN 收发 OTA 客人邮件需要的几件事：
// IMAP：登录 → 选 INBOX → 按 UID 取新邮件原文；SMTP：隐式 TLS 465 → AUTH LOGIN → 发一封纯文本邮件。
import tls from 'node:tls';

export class MailError extends Error {}

function lineReader(socket) {
  let buffer = Buffer.alloc(0); const waiters = [];
  let ended = null;
  socket.on('data', chunk => { buffer = Buffer.concat([buffer, chunk]); flush(); });
  socket.on('error', e => { ended = e; flush(); });
  socket.on('close', () => { ended ??= new MailError('mail_closed'); flush(); });
  function flush() {
    while (waiters.length) {
      const w = waiters[0];
      if (w.bytes != null) {
        if (buffer.length < w.bytes) { if (ended) { waiters.shift().reject(ended); continue; } return; }
        const out = buffer.subarray(0, w.bytes); buffer = buffer.subarray(w.bytes); waiters.shift().resolve(out); continue;
      }
      const i = buffer.indexOf('\r\n');
      if (i < 0) { if (ended) { waiters.shift().reject(ended); continue; } return; }
      const out = buffer.subarray(0, i).toString('utf8'); buffer = buffer.subarray(i + 2); waiters.shift().resolve(out);
    }
  }
  return {
    line: () => new Promise((resolve, reject) => { waiters.push({ resolve, reject }); flush(); }),
    bytes: n => new Promise((resolve, reject) => { waiters.push({ bytes: n, resolve, reject }); flush(); }),
  };
}

const defaultConnect = (host, port) => new Promise((resolve, reject) => {
  const s = tls.connect({ host, port, servername: host, timeout: 30000 }, () => resolve(s));
  s.once('error', reject);
  s.setTimeout(30000, () => s.destroy(new MailError('mail_timeout')));
});

const quote = s => '"' + String(s).replace(/[\\"]/g, m => '\\' + m) + '"';

// 取 INBOX 里 UID 大于 sinceUid 的邮件原文（最多 limit 封）。返回 { uidValidity, messages:[{uid, raw}] }。
export async function imapFetch({ host, port = 993, user, password, sinceUid = 0, limit = 50, connect = defaultConnect }) {
  const socket = await connect(host, port);
  const r = lineReader(socket);
  let tag = 0;
  const cmd = async text => {
    const t = 'J' + (++tag); socket.write(t + ' ' + text + '\r\n');
    const untagged = [];
    for (;;) {
      const line = await r.line();
      const lit = line.match(/\{(\d+)\}$/);
      if (lit) { const data = await r.bytes(Number(lit[1])); const rest = await r.line(); untagged.push({ line, data, rest }); continue; }
      if (line.startsWith(t + ' ')) {
        if (!/^\S+ OK/i.test(line)) throw new MailError(/AUTHENTICATIONFAILED|LOGIN|auth/i.test(line) ? 'mail_auth' : 'mail_imap');
        return untagged;
      }
      untagged.push({ line });
    }
  };
  try {
    const greet = await r.line();
    if (!/^\* (OK|PREAUTH)/i.test(greet)) throw new MailError('mail_imap');
    await cmd('LOGIN ' + quote(user) + ' ' + quote(password));
    const sel = await cmd('SELECT INBOX');
    const uidValidity = Number(sel.map(u => u.line.match(/UIDVALIDITY (\d+)/i)?.[1]).find(Boolean) || 0);
    const search = await cmd('UID SEARCH UID ' + (sinceUid + 1) + ':*');
    const uids = search.flatMap(u => (u.line.match(/^\* SEARCH(.*)$/i)?.[1] || '').trim().split(/\s+/).filter(Boolean).map(Number))
      .filter(u => u > sinceUid).sort((a, b) => a - b).slice(0, limit);
    const messages = [];
    for (const uid of uids) {
      const got = await cmd('UID FETCH ' + uid + ' (UID BODY.PEEK[])');
      const item = got.find(u => u.data);
      if (item) messages.push({ uid, raw: item.data.toString('latin1') });
    }
    await cmd('LOGOUT').catch(() => {});
    return { uidValidity, messages };
  } finally { socket.destroy(); }
}

export async function smtpSend({ host, port = 465, user, password, from, to, subject, text, inReplyTo, connect = defaultConnect }) {
  const socket = await connect(host, port);
  const r = lineReader(socket);
  const reply = async () => { let line; do line = await r.line(); while (/^\d{3}-/.test(line)); return line; };
  const expect = async (text, code) => {
    if (text != null) socket.write(text + '\r\n');
    const line = await reply();
    if (!line.startsWith(String(code))) throw new MailError(line.startsWith('535') ? 'mail_auth' : 'mail_smtp');
    return line;
  };
  const b64 = s => Buffer.from(s, 'utf8').toString('base64');
  try {
    await expect(null, 220);
    await expect('EHLO jovianhome.com', 250);
    await expect('AUTH LOGIN', 334);
    await expect(b64(user), 334);
    await expect(b64(password), 235);
    await expect('MAIL FROM:<' + from + '>', 250);
    await expect('RCPT TO:<' + to + '>', 250);
    await expect('DATA', 354);
    const headers = [
      'From: <' + from + '>', 'To: <' + to + '>',
      'Subject: =?UTF-8?B?' + b64(subject) + '?=',
      'Date: ' + new Date().toUTCString(),
      'MIME-Version: 1.0', 'Content-Type: text/plain; charset=UTF-8', 'Content-Transfer-Encoding: base64',
      ...(inReplyTo ? ['In-Reply-To: ' + inReplyTo, 'References: ' + inReplyTo] : []),
    ];
    const body = b64(text).replace(/.{1,76}/g, '$&\r\n');
    await expect(headers.join('\r\n') + '\r\n\r\n' + body + '.', 250);
    socket.write('QUIT\r\n');
    return { accepted: true };
  } finally { setTimeout(() => socket.destroy(), 200).unref?.(); }
}

// ---- MIME 解析（够用即可：头部、RFC2047、multipart、base64 / quoted-printable、utf-8 / latin1）----
function decodeBytes(buf, charset) {
  const cs = (charset || 'utf-8').toLowerCase();
  try { return new TextDecoder(cs === 'gb2312' ? 'gbk' : cs).decode(buf); } catch { return buf.toString('utf8'); }
}
function decodeTransfer(body, encoding) {
  const enc = (encoding || '').toLowerCase();
  if (enc === 'base64') return Buffer.from(body.replace(/[^A-Za-z0-9+/=]/g, ''), 'base64');
  if (enc === 'quoted-printable') {
    const s = body.replace(/=\r?\n/g, '');
    const out = []; for (let i = 0; i < s.length; i++) {
      if (s[i] === '=' && /^[0-9A-F]{2}$/i.test(s.slice(i + 1, i + 3))) { out.push(parseInt(s.slice(i + 1, i + 3), 16)); i += 2; }
      else out.push(s.charCodeAt(i) & 0xff);
    }
    return Buffer.from(out);
  }
  return Buffer.from(body, 'latin1');
}
export function decodeWords(value) {
  return String(value || '').replace(/=\?([^?]+)\?([bq])\?([^?]*)\?=\s*(?==\?)?/gi, (_, cs, enc, text) =>
    decodeBytes(enc.toLowerCase() === 'b' ? Buffer.from(text, 'base64') : decodeTransfer(text.replace(/_/g, ' '), 'quoted-printable'), cs));
}
function splitHead(raw) {
  const i = raw.search(/\r?\n\r?\n/);
  const head = i < 0 ? raw : raw.slice(0, i), body = i < 0 ? '' : raw.slice(i).replace(/^\r?\n\r?\n/, '');
  const headers = {};
  for (const line of head.replace(/\r?\n[ \t]+/g, ' ').split(/\r?\n/)) {
    const m = line.match(/^([^:]+):\s*(.*)$/); if (m) headers[m[1].toLowerCase()] ??= m[2];
  }
  return { headers, body };
}
const param = (value, name) => (String(value || '').match(new RegExp(name + '="?([^";]+)"?', 'i')) || [])[1];
function textOf(part) {
  const type = (part.headers['content-type'] || 'text/plain').toLowerCase();
  if (type.startsWith('multipart/')) {
    const boundary = param(part.headers['content-type'], 'boundary'); if (!boundary) return { plain: '', html: '' };
    const pieces = part.body.split('--' + boundary).slice(1).filter(p => !p.startsWith('--'));
    const out = { plain: '', html: '' };
    for (const p of pieces) { const t = textOf(splitHead(p.replace(/^\r?\n/, ''))); out.plain ||= t.plain; out.html ||= t.html; }
    return out;
  }
  const text = decodeBytes(decodeTransfer(part.body, part.headers['content-transfer-encoding']), param(part.headers['content-type'], 'charset'));
  if (type.startsWith('text/html')) return { plain: '', html: text };
  if (type.startsWith('text/')) return { plain: text, html: '' };
  return { plain: '', html: '' };
}
const htmlToText = html => html.replace(/<(br|\/p|\/div|\/tr)[^>]*>/gi, '\n').replace(/<[^>]+>/g, '')
  .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'")
  .replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
const addressOf = v => (String(v || '').match(/<([^>]+)>/)?.[1] || String(v || '').trim()).toLowerCase();

export function parseMail(raw) {
  const top = splitHead(raw);
  const t = textOf(top);
  return {
    messageId: top.headers['message-id'] || '',
    from: addressOf(decodeWords(top.headers.from)), fromName: decodeWords(top.headers.from).replace(/<[^>]+>/, '').replace(/"/g, '').trim(),
    replyTo: addressOf(decodeWords(top.headers['reply-to'] || top.headers.from)),
    to: addressOf(decodeWords(top.headers.to)),
    subject: decodeWords(top.headers.subject || ''),
    date: top.headers.date ? new Date(top.headers.date) : null,
    text: (t.plain || htmlToText(t.html)).replace(/\r\n/g, '\n').trim(),
  };
}
