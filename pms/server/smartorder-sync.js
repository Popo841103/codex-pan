// SmartOrder Open API → JOVIAN 镜像同步（服务端）。
// 只调用 SmartOrder 的查询接口（token / order search / order detail），从不调用任何写接口。
// 凭证只从环境变量读取：SMARTORDER_CLIENT_ID / SMARTORDER_CLIENT_SECRET，绝不写进代码、日志或数据库。
import { createHash, randomUUID } from 'node:crypto';
import {apply,preview,inHouseConflicts} from '../src/demo-store.js';
import {channelSourcesOverlap,orderReferences,referenceSource} from '../src/reservations.js';
import {InventoryConflict} from '../src/inventory.js';
import { seal, open } from './integration-crypto.js';
import { syncCommand, SYNC_START } from '../src/smartorder-sync.js';

export const SMARTORDER_BASE = 'https://openapi.smartorder.ai';
const SEARCH = '/pms/api/v3/order/search', HISTORY = '/pms/api/v3/order/search/history', DETAIL = '/pms/api/v3/order/detail';

export class SmartOrderError extends Error {
  constructor(code, message) { super(message); this.code = code; }
}

export class SmartOrderClient {
  #secret;
  constructor({ clientId, clientSecret, base = SMARTORDER_BASE, fetch = globalThis.fetch, now = () => Date.now() }) {
    if (!clientId || !clientSecret) throw new SmartOrderError('config', '缺少 SMARTORDER_CLIENT_ID / SMARTORDER_CLIENT_SECRET');
    this.clientId = clientId; this.#secret = clientSecret; this.base = base; this.fetch = fetch; this.now = now; this.token = null; this.calls = 0;
  }
  async accessToken() {
    if (this.token && this.token.expires > this.now() + 60000) return this.token.value;
    const res = await this.fetch(this.base + '/auth/token', {
      method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ client_id: this.clientId, client_secret: this.#secret, grant_type: 'client_credentials' }).toString(),
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok || !body.access_token) throw new SmartOrderError('auth', `取 token 失败（HTTP ${res.status}${body.error ? ' ' + body.error : ''}）`);
    this.token = { value: body.access_token, expires: this.now() + (Number(body.expires_in) || 1800) * 1000 };
    return this.token.value;
  }
  async post(path, payload, retry = true) {
    const token = await this.accessToken();
    this.calls++;
    const res = await this.fetch(this.base + path, { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + token }, body: JSON.stringify(payload) });
    if (res.status === 401 && retry) { this.token = null; return this.post(path, payload, false); }
    if (res.status === 403) throw new SmartOrderError('forbidden', '应用没有这家酒店的访问权限（HTTP 403）');
    const body = await res.json().catch(() => null);
    if (!res.ok || !body) throw new SmartOrderError('http', `${path} HTTP ${res.status}`);
    if (String(body.code) !== '1') throw new SmartOrderError('api', `${path} 返回 ${body.code} ${body.msg || ''}`.trim());
    return body.data;
  }
  // 翻页取订单号；history 为 true 时查 90 天前创建的订单。
  async orderNums({ hotelNum, beginDate, endDate, history = false, maxPages = 200 }) {
    const numericId=hotelIdNumber(hotelNum);
    const nums = [];
    let declared;
    for (let pageNum = 1; pageNum <= maxPages; pageNum++) {
      const page = await this.post(history ? HISTORY : SEARCH, { hotelNum: numericId, dateType: 3, beginDate, endDate, pageNum });
      if(!Array.isArray(page?.list)||page.list.some(n=>typeof n!=='string'||!n.trim())||
          (page.pageNum!=null&&Number(page.pageNum)!==pageNum))throw new SmartOrderError('incomplete','incomplete_order_page');
      nums.push(...page.list);
      // A missing count is not a zero-page result. Do not certify a
      // truncated list when upstream page totals change during a window.
      if(page.pages!=null){
        const pages=Number(page.pages);
        if(!/^\d+$/.test(String(page.pages))||!Number.isSafeInteger(pages)||
            (declared!=null&&declared!==pages)||(pages<pageNum&&!(pages===0&&pageNum===1&&!page.list.length)))
          throw new SmartOrderError('incomplete','incomplete_order_page');
        declared=pages;
      }
      const pages=declared;
      if(page.boolLastPage===true||page.empty===true||Number.isSafeInteger(pages)&&pageNum>=pages){
        if(page.boolLastPage===false||pageNum<pages||page.empty===true&&page.list.length)
          throw new SmartOrderError('incomplete','incomplete_order_page');
        return nums;
      }
      if(!page.list.length||(!Number.isSafeInteger(pages)&&page.boolLastPage!==false))break;
    }
    throw new SmartOrderError('incomplete','incomplete_order_page');
  }
  detail(hotelNum, orderNum) { return this.post(DETAIL, { hotelNum: hotelIdNumber(hotelNum), orderNum }); }
}

const addDays = (d, n) => new Date(Date.parse(d + 'T00:00:00Z') + n * 86400000).toISOString().slice(0, 10);
const todayMy = now => new Date(now + 8 * 3600000).toISOString().slice(0, 10);
// The existing client serializes Hotel ID as a JSON number. Never round
// an identifier into a request for a different property.
const validHotelId=id=>/^\d{1,20}$/.test(String(id))&&Number.isSafeInteger(Number(id));
function hotelIdNumber(id){
  if(!validHotelId(id))throw new SmartOrderError('config','hotel_num');
  return Number(id);
}
const validDay=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&addDays(d,0)===d;
const key = (...parts) => 'so-' + createHash('sha256').update(parts.join('|')).digest('hex').slice(0, 40);

// Exercise the very same merge and continuous inventory planner on an isolated
// property snapshot. A trial must account for the other stays in this run.
function simulate(snapshot, command, at) {
  const next = apply(snapshot, {...command, id:randomUUID(), actor:'trial', at});
  preview(next,command.propertyId);
  return next;
}
const isInventory=e=>e instanceof InventoryConflict||e?.message==='inventory_conflict'||e?.message==='No continuous allocation satisfies inventory constraints';
const pendingStay=s=>s.status==='confirmed'||s.status==='checked_in';
const isMirror=o=>o.external&&(o.external.provider||'smartorder')==='smartorder'&&!o.external.released;

// Only new, confirmed rooms can be put in the box. Keep every other sibling
// fixed if possible. All probes are local. The chosen result is committed once.
function resolveCollision(snapshot, command, at){
  const existing=new Set(snapshot.orders.filter(o=>o.propertyId===command.propertyId&&isMirror(o)).map(o=>o.external.id));
  const feasible=stays=>{
    try{simulate(snapshot,{...command,stays},at);return true;}
    catch(e){if(e.message==='external_unchanged')return true;
      if(e instanceof InventoryConflict&&e.message!=='No continuous allocation satisfies inventory constraints')throw e;
      if(!isInventory(e))throw e;
      return false;
    }
  };
  const flexible=s=>s.status==='confirmed';
  const roomTypeOnly=s=>({...s,resourceId:null});
  const stays=command.stays.map(s=>flexible(s)?roomTypeOnly(s):s);
  if(!feasible(stays)){
    const movable=s=>flexible(s)&&!existing.has(s.externalId);
    const boxed=stays.map(s=>movable(s)?{...s,boxed:true}:s);
    if(!feasible(boxed))throw Error('inventory_conflict');
    for(const [i,s] of stays.entries()){
      if(!movable(s))continue;
      const candidate=boxed.slice();candidate[i]=s;
      if(feasible(candidate))boxed[i]=s;
    }
    stays.splice(0,stays.length,...boxed);
  }
  for(const [i,s] of command.stays.entries()){
    if(!flexible(s)||!s.resourceId||stays[i].boxed)continue;
    const candidate=stays.slice();candidate[i]=s;
    if(feasible(candidate))stays[i]=s;
  }
  return {...command,stays};
}

// Match every known channel reference, including historical secondary IDs.
// Count one shared reference once even if a parent spans several rooms.
function repeatedReferences(orders){
  const channels=new Map();
  let count=0;
  for(const order of orders){
    if(!pendingStay(order))continue;
    const parent=order.external?JSON.stringify([order.external.provider||'smartorder',order.external.orderNum||order.external.id])
      :JSON.stringify(['local',order.reservationId||order.id]);
    const channel=referenceSource(order);
    for(const ref of new Set(orderReferences(order))){
      if(!channels.has(ref))channels.set(ref,new Map());
      const parents=channels.get(ref);
      if(!parents)continue;
      if([...parents].some(([source,key])=>key!==parent&&channelSourcesOverlap(source,channel))){
        count++;channels.set(ref,null);
      }else parents.set(channel,parent);
    }
  }
  return count;
}

// Compare the normalized stay before and after simulation. Report counts
// only. Local payments and deposits do not belong to the source allocation.
function compareAmounts(original,orders,source,propertyId){
  const matches=rows=>new Map(rows.filter(o=>o.propertyId===propertyId&&isMirror(o)).map(o=>[o.external.id,o]));
  const before=matches(original.orders),after=matches(orders);
  const counts={existing:0,newStays:0,nightlyChanged:0,paidChanged:0,paidUnknown:0,unresolved:0};
  const sameRates=(o,s)=>o.nightlyRates?.length===s.nightlyRates.length&&
    s.nightlyRates.every((r,i)=>o.nightlyRates[i]?.date===r.date&&o.nightlyRates[i].amount===r.amount);
  const paid=o=>(o.transactions||[]).filter(t=>t.external).reduce((sum,t)=>sum+t.amount,0);
  for(const [id,s] of source){
    const prior=before.get(id),next=after.get(id);
    if(s.paid==null)counts.paidUnknown++;
    if(prior){
      counts.existing++;
      if(!sameRates(prior,s))counts.nightlyChanged++;
      if(s.paid!=null&&paid(prior)!==s.paid)counts.paidChanged++;
    }else counts.newStays++;
    if(!next||!sameRates(next,s)||(s.paid!=null&&paid(next)!==s.paid))counts.unresolved++;
  }
  return counts;
}

function reviewTrial(report,snapshot,source,revision,changed,original,day){
  const issues={};
  const add=(key,n=1)=>{if(n)issues[key]=(issues[key]||0)+n;};
  add('errors',report.errors.length);
  // A rejected duplicate never reaches the simulated snapshot below.
  const duplicateRefs=report.problems.filter(p=>p.code==='channel_reference_conflict').length;
  add('duplicates',duplicateRefs);
  add('unmapped',report.problems.length-duplicateRefs);
  add('pendingChanges',report.created+report.updated);
  if(!source.size)add('empty');
  if(changed)add('stale');
  const orders=snapshot.orders.filter(o=>o.propertyId===report.propertyId);
  const reconciliation=compareAmounts(original,orders,source,report.propertyId);
  add('paidUnknown',reconciliation.paidUnknown);
  add('amountMismatch',reconciliation.unresolved);
  add('duplicates',repeatedReferences(orders));
  add('occupied',inHouseConflicts(snapshot,report.propertyId,day).size);
  const seen=new Set();
  let active=0;
  for(const order of orders){
    const current=pendingStay(order);
    if(!isMirror(order))continue;
    const id=order.external.id,from=source.get(id);
    if(seen.has(id))add('duplicates');
    seen.add(id);
    if(order.external.conflict)add('conflicts');
    if(current){
      active++;
      if(order.inventoryStatus==='boxed')add('boxed');
      else if(!order.resourceId)add('unassigned');
      if(!from)add('missing');
    }
    if(from&&(from.status!==order.status||from.start!==order.start||from.end!==order.end||
        from.roomTypeId!==order.roomTypeId||current&&from.resourceId&&
        (from.resourceId!==order.resourceId||order.roomSegments?.some(part=>part.resourceId!==from.resourceId))))add('mismatch');
  }
  for(const [id,stay] of source){
    if(!seen.has(id))add('missing');
    if(stay.reviewTime)add('timing');
  }
  try{preview(snapshot,report.propertyId);}catch{add('inventory');}
  return {revision,active,checked:source.size,reconciliation,issues,consistent:Object.keys(issues).length===0};
}

// Reads active and historical windows. Trial results never make business writes.
export async function runSmartOrderSync({ store, client, username, propertyId, hotelNum, since = SYNC_START, dryRun = false, now = Date.now(), until }) {
  const endDate = until || addDays(todayMy(now), 365);
  const runId = 'run-' + randomUUID();
  const report = { runId, propertyId, since, endDate, dryRun, orders: 0, created: 0, updated: 0, unchanged: 0, stays: 0, problems: [], errors: [], floating: [], boxed: [] };
  const user = store.db.prepare('SELECT * FROM users WHERE username=? AND active=1').get(username);
  if (!user) throw new SmartOrderError('config', `同步账号 ${username} 不存在或已停用`);
  if(!store.permissionsFor(user,propertyId).includes('business_date_init')||store.roomTypeScope(user,propertyId))throw new SmartOrderError('forbidden','forbidden');
  if(![since,endDate].every(validDay)||since>endDate)
    throw new SmartOrderError('dates','date_range');
  const initial=store.db.prepare('SELECT revision,body FROM properties WHERE id=?').get(propertyId);
  if(!initial)throw new SmartOrderError('config','property_missing');
  const original=dryRun?JSON.parse(initial.body):null;
  let trial=original;
  // Inclusive 31-day windows. Clamp before formatting to keep year 9999 valid.
  const found = [],last=Date.parse(endDate),dayMs=86400000;
  for(let start=Date.parse(since);start<=last;start+=31*dayMs){
    const beginDate=new Date(start).toISOString().slice(0,10);
    const end=new Date(Math.min(last,start+30*dayMs)).toISOString().slice(0,10);
    found.push(...await client.orderNums({ hotelNum, beginDate, endDate: end }));
    try { found.push(...await client.orderNums({ hotelNum, beginDate, endDate: end, history: true })); }
    catch (e) { if (!report.errors.some(x => x.orderNum === null)) report.errors.push({ orderNum: null, error: 'history: ' + e.message }); }
  }
  const nums = [...new Set(found)];
  report.orders = nums.length;
  const describe = stays => stays.map(x => `${x.externalRoom || x.resourceId || '?'}${x.externalRoomType ? ' [' + x.externalRoomType + ']' : ''} ${x.start}~${x.end} ${x.status}`);
  // SmartOrder 原始状态码，方便核对冲突单在 SmartOrder 里到底是什么状态。
  const raw = detail => ({ reserveStatus: detail?.reserveStatus ?? null, roomStatus: (detail?.accomOrderInfos || []).map(r => r?.status ?? null), channel: String(detail?.channelName || '').slice(0, 40) });
  const source=new Map(),pending=[];
  const at=new Date(now).toISOString();
  const getRow=()=>store.db.prepare('SELECT revision,body FROM properties WHERE id=?').get(propertyId);
  const write=(orderNum,detail,final)=>{
    const row=dryRun?initial:getRow();
    const snapshot=dryRun?trial:JSON.parse(row.body);
    if(detail?.orderNum!==orderNum||detail.hotelNum!=null&&String(detail.hotelNum)!==String(hotelNum)){
      report.problems.push({orderNum,code:'source_mismatch'});return;
    }
    let translated;
    try{translated=syncCommand(snapshot,propertyId,detail,runId);}
    catch{report.problems.push({orderNum,code:'order_shape'});return;}
    const {command,problems}=translated;
    if(!final)report.problems.push(...problems.map(p=>({orderNum,...p})));
    if(!command)return;
    if(!final){
      report.stays+=command.stays.length;
      if(dryRun)command.stays.forEach((s,i)=>{
        const input=detail.accomOrderInfos[i];
        const reviewTime=input.checkInTime.slice(0,10)===input.checkOutTime.slice(0,10);
        source.set(s.externalId,{status:s.status,roomTypeId:s.roomTypeId,resourceId:s.resourceId,start:s.start,end:s.end,reviewTime,
          nightlyRates:s.nightlyRates,paid:detail.totalPaidAmount==null?null:s.paid});
      });
    }
    const attempt=cmd=>{
      let entry;
      if(dryRun){
        trial=simulate(snapshot,cmd,at);
        entry=trial.externalSyncs[0];
        trial.audit=[];
      }else{
        const result=store.command(user,{key:key(runId,propertyId,orderNum),expectedRevision:row.revision,command:cmd});
        entry=JSON.parse(getRow().body).externalSyncs?.find(r=>r.id===result.id);
      }
      if(!entry)throw Error('sync_receipt');
      for(const field of ['created','updated','unchanged'])report[field]+=entry[field]||0;
    };
    try{
      if(!final){attempt(command);return;}
      const alternative=resolveCollision(snapshot,command,at);
      attempt(alternative);
      const boxed=alternative.stays.filter(s=>s.boxed);
      const floating=alternative.stays.filter((s,i)=>!s.boxed&&!s.resourceId&&command.stays[i].resourceId);
      if(boxed.length)report.boxed.push({orderNum,stays:describe(boxed),channel:raw(detail).channel});
      if(floating.length)report.floating.push({orderNum,stays:describe(floating)});
    }catch(e){
      if(e.message==='external_unchanged'){report.unchanged+=command.stays.length;return;}
      if(!final&&isInventory(e)){pending.push([orderNum,detail]);return;}
      report.errors.push({orderNum,error:isInventory(e)?'inventory_conflict':e.message||'sync_failed',stays:describe(command.stays),...raw(detail)});
    }
  };
  for (const orderNum of nums) {
    let detail;
    try { detail = await client.detail(hotelNum, orderNum); }
    catch (e) { report.errors.push({ orderNum, error: e.message }); continue; }
    write(orderNum, detail, false);
  }
  for (const [orderNum, detail] of pending) write(orderNum, detail, true);
  if(dryRun)report.review=reviewTrial(report,trial,source,initial.revision,getRow().revision!==initial.revision,original,todayMy(now));
  return report;
}

// ---- 网页里配置（管理员在"设置 → SmartOrder 同步"填写），密钥加密存库 ----
export class SmartOrderConfigError extends Error { constructor(status, code) { super(code); this.status = status; this.code = code; } }
const cfgFail = (status, code) => { throw new SmartOrderConfigError(status, code); };
export function ensureSmartOrderTable(db) {
  db.exec(`CREATE TABLE IF NOT EXISTS smartorder_config (property_id TEXT PRIMARY KEY REFERENCES properties(id),
    client_id TEXT NOT NULL, secret TEXT NOT NULL, hotel_num TEXT NOT NULL, enabled INTEGER NOT NULL DEFAULT 0,
    user_id TEXT NOT NULL REFERENCES users(id), since TEXT NOT NULL, updated_at TEXT NOT NULL, last_report TEXT)`);
}
function adminOf(store, user, propertyId) {
  ensureSmartOrderTable(store.db);
  const fresh = store.db.prepare('SELECT * FROM users WHERE id=? AND active=1').get(user?.id);
  if (!fresh || fresh.role !== 'admin' || typeof propertyId !== 'string' || !store.db.prepare('SELECT 1 FROM user_properties WHERE user_id=? AND property_id=?').get(fresh.id, propertyId)) cfgFail(403, 'forbidden');
  return fresh;
}
const mask = id => id.length <= 6 ? '***' : id.slice(0, 3) + '***' + id.slice(-3);
export function smartOrderStatus(store, user, propertyId) {
  adminOf(store, user, propertyId);
  const row = store.db.prepare('SELECT * FROM smartorder_config WHERE property_id=?').get(propertyId);
  if (!row) return { configured: false };
  const by = store.db.prepare('SELECT username FROM users WHERE id=?').get(row.user_id);
  const lastReport=row.last_report?JSON.parse(row.last_report):null;
  const revision=store.db.prepare('SELECT revision FROM properties WHERE id=?').get(propertyId).revision;
  return { configured: true, clientId: mask(row.client_id), hotelNum: row.hotel_num, enabled: !!row.enabled, since: row.since, syncUser: by?.username || null, updatedAt: row.updated_at, lastReport,
    reviewCurrent: !!lastReport?.review?.reconciliation&&lastReport.review.revision===revision,
    canRelease: !releaseBlock(store,propertyId,revision) };
}
export function saveSmartOrderConfig(store, user, input = {}) {
  const actor = adminOf(store, user, input.propertyId);
  if(running.has(input.propertyId))cfgFail(409,'sync_running');
  if (!store.integrationKey) cfgFail(503, 'integration_key_missing');
  const before = store.db.prepare('SELECT * FROM smartorder_config WHERE property_id=?').get(input.propertyId);
  const clientId = String(input.clientId ?? '').trim() || before?.client_id || '', hotelNum = String(input.hotelNum ?? '').trim();
  const secret = String(input.clientSecret ?? '').trim(), since = String(input.since || before?.since || SYNC_START);
  if (!/^[A-Za-z0-9_-]{4,100}$/.test(clientId) || !validHotelId(hotelNum) || !validDay(since)) cfgFail(400, 'input');
  if (!secret && !before) cfgFail(400, 'secret_required');
  if (secret && (secret.length < 8 || secret.length > 300 || /\s/.test(secret))) cfgFail(400, 'input');
  const sealed = secret ? seal(store.integrationKey, secret, 'smartorder:' + input.propertyId) : before.secret;
  const at = new Date().toISOString();
  store.db.prepare(`INSERT INTO smartorder_config(property_id,client_id,secret,hotel_num,enabled,user_id,since,updated_at,last_report) VALUES(?,?,?,?,?,?,?,?,NULL)
    ON CONFLICT(property_id) DO UPDATE SET client_id=excluded.client_id,secret=excluded.secret,hotel_num=excluded.hotel_num,enabled=excluded.enabled,user_id=excluded.user_id,since=excluded.since,updated_at=excluded.updated_at,last_report=NULL`)
    .run(input.propertyId, clientId, sealed, hotelNum, input.enabled ? 1 : 0, actor.id, since, at);
  return smartOrderStatus(store, user, input.propertyId);
}
function clientFor(store, row, fetchImpl) {
  if (!store.integrationKey) cfgFail(503, 'integration_key_missing');
  let secret; try { secret = open(store.integrationKey, row.secret, 'smartorder:' + row.property_id); } catch { cfgFail(503, 'integration_key_mismatch'); }
  return new SmartOrderClient({ clientId: row.client_id, clientSecret: secret, ...(fetchImpl ? { fetch: fetchImpl } : {}) });
}
const running = new Set();
const environmentSync=new WeakMap();
// A matching inventory trial is a necessary local check, never a claim that
// OTA cutover, settlement or receipt migration has been verified.
export function releaseBlock(store,propertyId,revision){
  if(environmentSync.get(store)===propertyId||running.has(propertyId))return 'sync_enabled';
  const exists=store.db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='smartorder_config'").get();
  const config=exists&&store.db.prepare('SELECT enabled,last_report FROM smartorder_config WHERE property_id=?').get(propertyId);
  if(config?.enabled)return 'sync_enabled';
  const report=config?.last_report?JSON.parse(config.last_report):null;
  const check=report?.review?.reconciliation;
  if(!report?.dryRun||report.propertyId!==propertyId||!report.review?.consistent||
     !check||check.existing!==report.review.checked||check.newStays!==0||check.nightlyChanged!==0||
     check.paidChanged!==0||check.paidUnknown!==0||check.unresolved!==0||
     !report.review.issues||Object.keys(report.review.issues).length||
     report.review.revision!==revision||!report.review.checked||report.created||report.updated||
     report.review.checked!==report.unchanged||report.error||report.errors?.length||report.problems?.length)
    return 'sync_review';
  // Actual occupancy can move to another segment at midnight without a write.
  const row=store.db.prepare('SELECT body FROM properties WHERE id=? AND revision=?').get(propertyId,revision);
  if(!row||inHouseConflicts(JSON.parse(row.body),propertyId,todayMy(Date.now())).size)return 'sync_review';
  return null;
}
export async function runConfiguredSync(store, propertyId, { dryRun = false, fetchImpl, now } = {}) {
  ensureSmartOrderTable(store.db);
  const row = store.db.prepare('SELECT * FROM smartorder_config WHERE property_id=?').get(propertyId);
  if (!row) cfgFail(404, 'not_configured');
  if (running.has(propertyId)) cfgFail(409, 'sync_running');
  running.add(propertyId);
  let report;
  try {
    const user = store.db.prepare('SELECT username FROM users WHERE id=? AND active=1').get(row.user_id);
    if (!user) cfgFail(409, 'sync_user_inactive');
    const client = clientFor(store, row, fetchImpl);
    try { report = await runSmartOrderSync({ store, client, username: user.username, propertyId, hotelNum: row.hotel_num, since: row.since, dryRun, ...(now ? { now } : {}) }); report.apiCalls = client.calls; }
    catch (e) { report = { runId: 'run-failed', dryRun, error: e instanceof SmartOrderError ? e.message : 'sync_failed', orders: 0, created: 0, updated: 0, unchanged: 0, stays: 0, problems: [], errors: [] }; }
    report.at = new Date().toISOString();
    report.problems = report.problems.slice(0, 50); report.errors = report.errors.slice(0, 50); report.floating = (report.floating || []).slice(0, 50); report.boxed = (report.boxed || []).slice(0, 100);
    store.db.prepare('UPDATE smartorder_config SET last_report=? WHERE property_id=?').run(JSON.stringify(report), propertyId);
    return report;
  } finally { running.delete(propertyId); }
}
export async function runSmartOrderFromWeb(store, user, input = {}) {
  adminOf(store, user, input.propertyId);
  return runConfiguredSync(store, input.propertyId, { dryRun: input.dryRun !== false });
}

// 在 PMS 服务进程里定时同步：网页里启用的门店都会跑；环境变量配置仍然支持。
export function startConfiguredSync(store, { minutes = 10, log = console.log, setTimer = setInterval } = {}) {
  ensureSmartOrderTable(store.db);
  const tick = async () => {
    for (const row of store.db.prepare('SELECT property_id FROM smartorder_config WHERE enabled=1').all()) {
      try { const r = await runConfiguredSync(store, row.property_id); log(`[smartorder] ${row.property_id} 订单 ${r.orders}，新增 ${r.created}，更新 ${r.updated}，无变化 ${r.unchanged}，未映射 ${r.problems.length}，错误 ${r.errors.length}${r.error ? '，失败：' + r.error : ''}`); }
      catch (e) { if (e.code !== 'sync_running') log(`[smartorder] ${row.property_id} 同步失败：${e.code || 'error'}`); }
    }
  };
  setTimeout(tick, 15000);
  return setTimer(tick, Math.max(5, minutes) * 60000);
}

// 在 PMS 服务进程里定时同步（避免第二个进程同时写 SQLite）。只有环境变量齐全时才启动。
export function startSmartOrderSync(store, env = process.env, { log = console.log, setTimer = setInterval } = {}) {
  const { SMARTORDER_CLIENT_ID: clientId, SMARTORDER_CLIENT_SECRET: clientSecret, SMARTORDER_HOTEL_ID: hotelNum, SMARTORDER_PROPERTY_ID: propertyId, SMARTORDER_SYNC_USER: username } = env;
  if (!clientId || !clientSecret || !hotelNum || !propertyId || !username) return null;
  environmentSync.set(store,propertyId);
  const minutes = Math.max(5, Number(env.SMARTORDER_SYNC_MINUTES) || 10);
  const client = new SmartOrderClient({ clientId, clientSecret });
  let running = false;
  const tick = async () => {
    if (running) return; running = true;
    try {
      const r = await runSmartOrderSync({ store, client, username, propertyId, hotelNum, since: env.SMARTORDER_SYNC_SINCE || SYNC_START });
      log(`[smartorder] ${r.runId} 订单 ${r.orders}，新增 ${r.created}，更新 ${r.updated}，无变化 ${r.unchanged}，未映射 ${r.problems.length}，错误 ${r.errors.length}`);
      for (const e of r.errors.slice(0, 5)) log(`[smartorder] 错误 ${e.orderNum || ''} ${e.error}`);
    } catch (e) { log(`[smartorder] 同步失败：${e.message}`); }
    finally { running = false; }
  };
  tick();
  return setTimer(tick, minutes * 60000);
}
