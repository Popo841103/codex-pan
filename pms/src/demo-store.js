import {previewIcal} from './financial-reports.js';
import {inventoryAt,inventoryBusinessDate,withOverdueHolds} from './rate-availability.js';
import {localDay, departureDate} from './dashboard.js';
import {changeRates,planMealSnapshot} from './rates.js';
import { isBoxed, occupiesInventory, operationalBlock, changeOrderBox, roomStatusRows } from './inventory-actions.js';
// Trustworthy business day: one persisted date per property, advanced only by night audit.
// The browser never supplies the business date; a free-form date input is a work/view date, not the audited date.
export class BusinessDayError extends Error {}
const fail = code => { throw new BusinessDayError(code); };

export const isDate = value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) &&
  Number.isFinite(Date.parse(`${value}T00:00:00Z`)) && new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value;

export function nextDay(date) {
  if (!isDate(date)) fail('date');
  return new Date(Date.parse(`${date}T00:00:00Z`) + 86400000).toISOString().slice(0, 10);
}

export function upgradeBusinessDay(state) {
  const next = { ...state };
  // Never reseed: an existing persisted business date is authoritative.
  next.businessDate ??= null;
  next.nightAudits ??= [];
  next.shiftTypes ??= [];
  next.handovers ??= [];
  return next;
}

// Any date strictly before the current business date has already been closed by an audit.
export function isAudited(state, date) {
  const { businessDate } = upgradeBusinessDay(state);
  return Boolean(businessDate) && isDate(date) && date < businessDate;
}

// Latest audit record for a property, or null when no audit has ever run.
export function lastAudit(state) {
  const { nightAudits } = upgradeBusinessDay(state);
  return nightAudits.length ? nightAudits[nightAudits.length - 1] : null;
}

const minutesOf = value => {
  if (typeof value !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(value)) fail('input');
  return Number(value.slice(0, 2)) * 60 + Number(value.slice(3, 5));
};

// A shift may cross midnight, so an end at or before its start wraps into the next day.
function shiftWindows(types) {
  return types.map(t => {
    const start = minutesOf(t.start), end = minutesOf(t.end);
    return { id: t.id, start, end: end <= start ? end + 1440 : end };
  });
}

export function shiftsOverlap(a, b) {
  const [left] = shiftWindows([a]);
  for (const offset of [0, 1440]) {
    const right = { start: minutesOf(b.start) + offset, end: (() => {
      const s = minutesOf(b.start), e = minutesOf(b.end);
      return (e <= s ? e + 1440 : e) + offset;
    })() };
    if (left.start < right.end && right.start < left.end) return true;
  }
  return false;
}

const boxed = (order, isBoxed) => (isBoxed ? isBoxed(order) : order.inventoryStatus === 'boxed');

// Reference rule, independently implemented: arrivals that never arrived and departures that never
// left must be resolved before the day closes. Box expiry and unsettled history are advisory only.
export function nightAuditExceptions(state, businessDate, isBoxed) {
  if (!isDate(businessDate)) fail('date');
  const orders = state.orders || [];
  const exceptions = [];
  for (const order of orders) {
    if (order.status === 'cancelled' || mirrored(order)) continue;
    // Hourly inventory ends at the next midnight, but its departure belongs to the usage day.
    const departure = departureDate(order);
    if (order.status === 'confirmed' && !boxed(order, isBoxed) && order.start <= businessDate)
      exceptions.push({ kind: 'no_show', severity: 'required', orderId: order.id, guest: order.guest || '', date: order.start });
    else if (order.status === 'checked_in' && departure <= businessDate)
      exceptions.push({ kind: 'overdue_checkout', severity: 'required', orderId: order.id, guest: order.guest || '', date: departure });
    else if (order.status === 'confirmed' && boxed(order, isBoxed) && order.start <= businessDate)
      exceptions.push({ kind: 'box_expiring', severity: 'advisory', orderId: order.id, guest: order.guest || '', date: order.start });
    else if (order.status === 'checked_out' && order.folioClosed !== true && departure <= businessDate)
      exceptions.push({ kind: 'unsettled_history', severity: 'advisory', orderId: order.id, guest: order.guest || '', date: departure });
  }
  const rank = { required: 0, advisory: 1 };
  return exceptions.sort((a, b) => rank[a.severity] - rank[b.severity] || a.date.localeCompare(b.date) || a.orderId.localeCompare(b.orderId));
}

export function shiftSummary(state, { from, to, propertyId, operator }) {
  const lower=Date.parse(from),upper=Date.parse(to);
  if(typeof from!=='string'||typeof to!=='string'||!Number.isFinite(lower)||!Number.isFinite(upper)||lower>=upper)fail('shift_window');
  const inWindow=at=>{const instant=Date.parse(at);return instant>=lower&&instant<upper;};
  const kinds = ['payment', 'refund', 'deposit_in', 'deposit_out'];
  const byKind = Object.fromEntries(kinds.map(kind => [kind, { count: 0, amount: 0 }]));
  const byMethod = {};
  // Only money that actually changes the cash drawer belongs in a cash count:
  // room payments less refunds. Deposits are a liability held separately and are
  // never counted as till cash, so they get their own column, not this one.
  const cashByMethod = {};
  let count = 0;
  for (const order of state.orders || []) for (const transaction of order.transactions || []) {
    if ((propertyId&&order.propertyId!==propertyId)||!inWindow(transaction.at)||(operator&&transaction.actor!==operator)) continue;
    if (!kinds.includes(transaction.kind)) continue;
    byKind[transaction.kind].count += 1;
    byKind[transaction.kind].amount += transaction.amount;
    const method = typeof transaction.method === 'string' ? transaction.method : 'unknown';
    byMethod[method] ??= { count: 0, amount: 0 };
    byMethod[method].count += 1;
    byMethod[method].amount += transaction.amount;
    if (transaction.kind === 'payment' || transaction.kind === 'refund') {
      cashByMethod[method] = (cashByMethod[method] || 0) + (transaction.kind === 'payment' ? transaction.amount : -transaction.amount);
    }
    count += 1;
  }
  let arNet=0, arCash=0;
  for (const entry of state.arEvents || []) {
    if (propertyId && entry.propertyId!==propertyId || !inWindow(entry.at)||(operator&&entry.actor!==operator)) continue;
    if (!['ar_write_off','ar_undo_write_off'].includes(entry.type)) continue;
    const movement=entry.type==='ar_write_off'?entry.amount:-entry.amount;
    arNet+=movement;
    if (entry.method==='cash') arCash+=movement;
  }
  if (arCash) cashByMethod.cash=(cashByMethod.cash||0)+arCash;
  return { from, to, count, byKind, byMethod, ...(arNet||arCash?{arNet,arCash}:{}),
    net: byKind.payment.amount - byKind.refund.amount,
    depositNet: byKind.deposit_in.amount - byKind.deposit_out.amount,
    cashExpectedByMethod: cashByMethod,
    cashExpectedTotal: cashByMethod.cash||0 };
}

// Commands are applied to an already-cloned draft; every failure throws before any mutation lands.
export function applyBusinessDay(next, command, reject, { isBoxed } = {}) {
  const state = upgradeBusinessDay(next);
  const { type } = command;
  if (type === 'business_date_init') {
    // Set once by an administrator. Never silently guessed from the server clock.
    if (state.businessDate) reject('state');
    if (!isDate(command.date)) reject('date');
    state.businessDate = command.date;
    return state;
  }
  if (type === 'night_audit') {
    if (!state.businessDate) reject('business_date');
    const exceptions = nightAuditExceptions(state, state.businessDate, isBoxed);
    const blocking = exceptions.filter(entry => entry.severity === 'required');
    if (blocking.length && (!command.force||command.mode==='auto')) reject('night_audit_exceptions');
    if (command.force) {
      const reason = typeof command.reason === 'string' ? command.reason.trim() : '';
      if (!reason || reason.length > 500) reject('reason');
      command.reason = reason;
    }
    const closed = state.businessDate;
    state.businessDate = nextDay(closed);
    // 连住房自动置为脏房: rooms whose guest stays another night turn dirty at the audit;
    // the last night is still handled by checkout.
    for (const p of state.properties || []) {
      if (!frontDeskRules(state,p.id).stayoverDirty) continue;
      for (const o of state.orders) if (o.propertyId===p.id && o.status==='checked_in' && o.resourceId && o.end>state.businessDate) {
        const r=state.resources.find(x=>x.id===o.resourceId);if(r)setCleaning(state,r,'dirty');
      }
    }
    state.nightAudits.push({ id: command.id, at: command.at, actor: command.actor || 'local',
      businessDate: closed, nextDate: state.businessDate, mode: command.mode === 'auto' ? 'auto' : 'manual',
      forced: Boolean(command.force), reason: command.force ? command.reason : '',
      exceptions, blocking: blocking.length });
    return state;
  }
  // 一键撤销夜审: only the most recent audit, only while nothing has moved the business date since,
  // with a reason. The audit stays in the history marked as undone; rooms already turned dirty stay dirty.
  if (type === 'night_audit_undo') {
    const last=[...state.nightAudits].reverse().find(a=>!a.undone);
    if (!last || state.businessDate !== last.nextDate) reject('state');
    const reason = typeof command.reason === 'string' ? command.reason.trim() : '';
    if (!reason || reason.length > 500) reject('reason');
    last.undone={at:command.at,actor:command.actor||'local',reason};
    state.businessDate=last.businessDate;
    return state;
  }
  // 历史批量夜审: close every day from the current business date through `through`, one audit
  // per day in order. Any day with blocking exceptions stops the whole batch unless forced with a reason.
  if (type === 'night_audit_batch') {
    if (!state.businessDate) reject('business_date');
    if (!isDate(command.through) || command.through < state.businessDate) reject('date');
    const days=Math.round((Date.parse(command.through)-Date.parse(state.businessDate))/86400000)+1;
    if (days > 31) reject('date_range');
    const batchId=command.id;let n=0,cur=state;
    while (cur.businessDate <= command.through && n < 31) {
      const exceptions=nightAuditExceptions(cur,cur.businessDate,isBoxed).filter(e=>e.severity==='required');
      if (exceptions.length && !command.force) reject('night_audit_exceptions');
      cur=applyBusinessDay(cur,{...command,type:'night_audit',id:batchId+'#'+(++n),mode:'manual'},reject,{isBoxed});
      cur.nightAudits.at(-1).batchId=batchId;
    }
    return cur;
  }
  if (type === 'shift_save') {
    const name = typeof command.name === 'string' ? command.name.trim() : '';
    if (!name || name.length > 20) reject('input');
    const start = typeof command.start === 'string' ? command.start : '';
    const end = typeof command.end === 'string' ? command.end : '';
    minutesOf(start); minutesOf(end);
    if (start === end) reject('input');
    const id = command.shiftId || `shift-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
    // Without an explicit id this is a new shift, so a colliding slug means a duplicate name.
    if (!command.shiftId && state.shiftTypes.some(t => t.id === id)) reject('shift_name');
    const others = state.shiftTypes.filter(t => t.id !== id);
    if (others.some(t => t.name === name)) reject('shift_name');
    const candidate = { id, name, start, end };
    if (others.some(t => shiftsOverlap(t, candidate))) reject('shift_overlap');
    const existing = state.shiftTypes.find(t => t.id === id);
    if (existing) Object.assign(existing, candidate);
    else state.shiftTypes.push(candidate);
    state.shiftTypes.sort((a, b) => minutesOf(a.start) - minutesOf(b.start));
    return state;
  }
  if (type === 'shift_delete') {
    const target = state.shiftTypes.find(t => t.id === command.shiftId);
    if (!target) reject('scope');
    if (state.handovers.some(h => h.shiftTypeId === target.id)) reject('shift_in_use');
    state.shiftTypes = state.shiftTypes.filter(t => t.id !== target.id);
    return state;
  }
  if(type==='shift_mode_save'){
    if(!['shift','shift_person'].includes(command.mode))reject('input');
    const property=state.properties.find(row=>row.id===command.propertyId);
    if(!property)reject('scope');
    property.handoverMode=command.mode;
    return state;
  }
  if (type === 'shift_handover') {
    if (!state.businessDate) reject('business_date');
    const shift = state.shiftTypes.find(t => t.id === command.shiftTypeId);
    if (!shift) reject('scope');
    const from = typeof command.from === 'string' ? command.from : '';
    const to = typeof command.to === 'string' ? command.to : '';
    if (!from || !to || from >= to) reject('shift_window');
    const note = typeof command.note === 'string' ? command.note.trim() : '';
    if (note.length > 500) reject('input');
    const mode=state.properties.find(row=>row.id===command.propertyId)?.handoverMode||'shift';
    const operator=mode==='shift_person'?(command.actor||'local'):undefined;
    const summary = shiftSummary(state, { from, to, propertyId:command.propertyId,operator });
    // A cash count is optional. Omitting it leaves an old-style handover exactly as
    // it was: no cashCount field at all, never a guessed zero. The till total is
    // one whole number of minor units, the figure a person actually counts. The
    // expected figure is payments less refunds only; deposits stay in their own
    // column because they are a liability, not money in the drawer.
    let cashCount = null;
    if (command.countedCash !== undefined) {
      if (!Number.isSafeInteger(command.countedCash) || command.countedCash < 0 || command.countedCash > 100000000) reject('cash_count');
      const variance = command.countedCash - summary.cashExpectedTotal;
      cashCount = { counted: command.countedCash, expected: summary.cashExpectedTotal, variance,
        status: variance === 0 ? 'balanced' : 'pending', approval: null };
    }
    state.handovers.push({ id: command.id, at: command.at, actor: command.actor || 'local',
      businessDate: state.businessDate, shiftTypeId: shift.id, shiftName: shift.name, from, to, note, summary,
      ...(operator?{operator}:{}),
      ...(cashCount ? { cashCount } : {}) });
    return state;
  }
  // A short or over till is never silently written off. An administrator records a
  // reason against the variance; the counted and expected figures are never changed
  // by the approval, so the original discrepancy stays readable on the record.
  if (type === 'cash_variance_approve') {
    const reason = typeof command.reason === 'string' ? command.reason.trim() : '';
    if (!reason || reason.length > 500) reject('input');
    const target = state.handovers.find(h => h.id === command.handoverId);
    if (!target || !target.cashCount) reject('scope');
    if (target.cashCount.status !== 'pending') reject('cash_variance_decided');
    state.handovers = state.handovers.map(h => h.id === command.handoverId
      ? { ...h, cashCount: { ...h.cashCount, status: 'approved', approval: { at: command.at, actor: command.actor || 'local', reason } } }
      : h);
    return state;
  }
  reject('input');
  return state;
}

// Folded in above: a release install only refreshes files that already exist,
// so the business-day rules live here rather than in a new module.
const businessDayActions = ['business_date_init','night_audit','night_audit_undo','night_audit_batch','shift_save','shift_delete','shift_handover','shift_mode_save','cash_variance_approve'];
// An account with a subset of room types cannot act on a property-wide ledger,
// advance its day or replay a whole-property import. Scope is per membership.
export function wholeDeskAction(type){
  return typeof type==='string'&&(type.startsWith('ar_')||businessDayActions.includes(type)||
    ['night_audit_handle_all','commission_close_month','commission_rate_save','import_batch','import_rollback','external_sync'].includes(type));
}
import { planInventory, InventoryConflict } from './inventory.js';
import { upgradeCatalog, configureCatalog, saleResources, overlapsAtoms, isClean, setCleaning } from './catalog.js';
import { createReservation, stayDays, prepareStay, reservationTimes, checkedChannelReference, channelSourcesOverlap, orderReferences, referenceSource, recordedChannelLabel, validContactEmail } from './reservations.js';
export class DemoError extends Error {}
const reject = code => { throw new DemoError(code); };
// How much a notice matters. Kept here rather than in the server alone so the desk
// page and the shared backend can never disagree about the default, the names of
// the kinds or what a property is allowed to override.
export const noticeLevels=['urgent','attention','routine'];
export const noticeKinds=['no_show','overdue_checkout','unassigned_arrival','checkin_review','booking_request','request_waiting','rooms_to_clean'];
export const noticeDefaults={no_show:'urgent',overdue_checkout:'urgent',unassigned_arrival:'urgent',checkin_review:'urgent',
  booking_request:'attention',request_waiting:'attention',rooms_to_clean:'routine'};
export const severityRank={urgent:0,attention:1,routine:2};
// An override is only honoured for a kind this build knows and a level that exists;
// an unlisted kind is not invented as urgent, it waits behind the people who are here.
export const severityOf=(kind,levels)=>{
  const override=levels&&Object.hasOwn(levels,kind)?levels[kind]:null;
  return noticeLevels.includes(override)?override:(noticeDefaults[kind]||'attention');
};
// Validation is shared so a browser value and a stored value are checked the same way.
// Only explicit overrides are kept: a level left at the default follows the current
// system rule instead of freezing an old one into the property's settings.
export const cleanNoticeLevels=value=>{
  if(!value||typeof value!=='object'||Array.isArray(value))return null;
  const out={};
  for(const [kind,level] of Object.entries(value)){
    if(!noticeKinds.includes(kind))return null;
    if(level===null||level===undefined||level===''||level==='default')continue;
    if(!noticeLevels.includes(level))return null;
    out[kind]=level;
  }
  return out;
};
// A conditional rule is about a fact that can be counted, not about an event. Only
// these kinds have a standing magnitude the desk can compare with a threshold: how
// many rooms are dirty, how many requests are being left waiting, how many identity
// details are waiting on a person. Stored events have no size to measure, so no rule
// can be written for them.
export const noticeRuleKinds=['rooms_to_clean','request_waiting','checkin_review'];
// A rule reads "when there are at least N of this fact, treat it as this level".
// Only explicit rules are kept, so a kind left alone keeps following the system
// default and a threshold of one is still a deliberate choice.
export const cleanNoticeRules=value=>{
  if(!value||typeof value!=='object'||Array.isArray(value))return null;
  const out={};
  for(const [kind,rule] of Object.entries(value)){
    if(!noticeRuleKinds.includes(kind))return null;
    if(rule===null||rule===undefined||rule===''||rule==='default')continue;
    if(!rule||typeof rule!=='object'||Array.isArray(rule))return null;
    if(!Number.isInteger(rule.atLeast)||rule.atLeast<1||rule.atLeast>99)return null;
    if(!noticeLevels.includes(rule.level))return null;
    out[kind]={atLeast:rule.atLeast,level:rule.level};
  }
  return out;
};
// A rule can only raise a notice towards the top of the list, never push a guest
// waiting at the door down behind routine work. If the threshold is not met, or the
// chosen level is not more urgent than the base, the base is what is read.
export const escalateSeverity=(kind,base,magnitude,rules)=>{
  const rule=rules&&Object.hasOwn(rules,kind)?rules[kind]:null;
  if(!rule||typeof magnitude!=='number'||!(magnitude>=rule.atLeast))return base;
  return severityRank[rule.level]<severityRank[base]?rule.level:base;
};
export function seed() {
  const properties = [{ id: 'TEST-KL', name: 'TEST · Kuala Lumpur' }, { id: 'TEST-PG', name: 'TEST · Penang' }];
  const resources = properties.flatMap(p => [
    ...Array.from({ length: p.id === 'TEST-KL' ? 10 : 2 }, (_, i) => ({ id: `${p.id}-R${i+1}`, label: `R${String(i+1).padStart(2,'0')}`, roomId: `${p.id}-R${i+1}`, propertyId: p.id, productId: 'room', gender: 'any', atoms: [`${p.id}-R${i+1}`], cleaning: 'clean' })),
    ...Array.from({ length: p.id === 'TEST-KL' ? 30 : 6 }, (_, i) => ({ id: `${p.id}-B${i+1}`, label: `D${Math.floor(i/6)+1} · B${i%6+1}`, roomId: `${p.id}-D${Math.floor(i/6)+1}`, propertyId: p.id, productId: 'bed', gender: i < 12 ? 'female' : i < 24 ? 'male' : 'any', atoms: [`${p.id}-B${i+1}`], cleaning: 'clean' }))
  ]);
  return upgradeCatalog({ version: 1, properties, resources, orders: [], blocks: [], audit: [], notifications: [], noticeSettings: [], noticeRules: [] });
}
export function preview(state, propertyId) {
  return planCurrentInventory(upgradeCatalog(state),propertyId);
}
function planCurrentInventory(state,propertyId,eligible){
  const owners=new Map();
  const demands = state.orders.filter(o => o.propertyId === propertyId && occupiesInventory(o)).flatMap(o => {
    // Legacy unassigned restorations can retain obsolete room segments.
    // They need one continuous provisional allocation, not fixed old rooms.
    const assignedSegments = o.resourceId && o.roomSegments?.length ? o.roomSegments : null;
    const segments = assignedSegments || [{start:o.start,end:o.end,resourceId:o.resourceId}];
    return segments.map((part, i) => {
      const id = assignedSegments ? o.id+'#segment-'+i : o.id;
      const {roomTypeId = o.roomTypeId} = part;
      owners.set(id, o.id);
      return {id,propertyId,productId:o.productId,roomTypeId,gender:o.gender,start:part.start,end:part.end,
        // Only the two outer edges of the stay have a recorded clock time.
        arrivalTime:!o.hourly && part.start===o.start ? o.arrivalTime : undefined,
        departureTime:!o.hourly && part.end===o.end ? o.departureTime : undefined,
        fixedResourceId:part.resourceId||undefined,hourly:o.hourly,sameRoomGroup:o.group||undefined};
    });
  });
  const available = new Set(saleResources(state, propertyId).map(r => r.id));
  // Read-only occupation of shared atoms by other room types carries no
  // stay reference. Reserve it in the planner and shade it on the calendar.
  const shared=(state.sharedOccupancy||[]).filter(row=>row.propertyId===propertyId);
  // Unresolved alternatives are warnings. They may overlap an existing
  // fixed stay, so treating them as a closure would break the entire view.
  const blocks=state.blocks.filter(b=>b.propertyId===propertyId).concat(shared.filter(row=>!row.allocationConflict));
  const plan=planInventory({propertyId,resources:state.resources.filter(r=>r.propertyId===propertyId)
    .map(r=>({...r,archived:!available.has(r.id)})),demands,blocks,eligible});
  return plan.map(p=>({...p,demandId:owners.get(p.demandId)})).concat(shared);
}
// Reuse the exact segment cut in both the picker and the command. Never attach
// a trial assignment to a live order object.
function placeFrom(order,id,from){
  if(from>order.start){
    const prior=order.roomSegments||[{start:order.start,end:order.end,resourceId:order.resourceId}];
    order.roomSegments=[...prior.filter(p=>p.start<from).map(p=>({...p,end:p.end>from?from:p.end})),
      {start:from,end:order.end,resourceId:id}];
  }else delete order.roomSegments;
  order.resourceId=id;
}
export function unitOn(order,day){
  // The last billed night can belong to the old room on an early move-out.
  if(order.earlyDeparture&&day>=order.end&&order.resourceId)return order.resourceId;
  const parts=order.roomSegments;
  return parts?.find(p=>p.start<=day&&p.end>day)?.resourceId||
    (parts?.at(-1)?.end<=day?parts.at(-1).resourceId:parts?.[0]?.resourceId)||order.resourceId;
}
// Treat unchanged nights as existing occupancy. Do not turn inventory
// pressure into a restriction on editing a guest note or reducing a stay.
function guardedChange(state,propertyId,prior,stay,day){
  if(!occupiesInventory(stay))return state;
  return withOverdueHolds(state,propertyId,[stay],day,undefined,prior);
}
export function assignmentChoices(state,propertyId,orderId,from,day){
  const here=r=>r.propertyId===propertyId;
  const orders=state.orders.filter(here),o=orders.find(x=>x.id===orderId);
  if(!o||!['confirmed','checked_in'].includes(o.status)||isBoxed(o))return {issue:'state',choices:[]};
  const inHouse=o.status==='checked_in';
  const audited=lastAudit({nightAudits:(state.nightAudits||[]).filter(r=>!r.propertyId||here(r))})?.businessDate;
  const issue=o.locked?'locked':
    !isDate(from)||!isDate(day)||from<o.start||from>=o.end||(!o.resourceId||o.hourly)&&from!==o.start?'date':
    audited&&from<=audited?'audited':inHouse&&from>day?'future_room_move':o.group&&from!==o.start?'segmented_stay':'';
  const rooms=state.resources.filter(here),byId=new Map(rooms.map(r=>[r.id,r]));
  const clock=inventoryBusinessDate(state,propertyId,day);
  const occupied=inHouse?orders.filter(x=>x!==o&&x.status==='checked_in')
    .flatMap(x=>[unitOn(x,day),unitOn(x,clock)]).map(id=>byId.get(id)).filter(Boolean):[];
  const reserved=orders.filter(x=>x!==o&&occupiesInventory(x));
  const shared=(inventoryAt(state,propertyId,clock).sharedOccupancy||[]).filter(here);
  const late=reserved.some(p=>p.status==='checked_in'&&p.end<=clock&&p.end<o.end)||
    shared.some(p=>p.inHouse&&p.end<=clock&&p.end<o.end);
  const blocks=state.blocks.filter(here);
  const release=new Set(reserved.filter(x=>!x.resourceId).map(x=>x.id));
  const scoped={resources:rooms,orders:[...reserved,o],blocks,sharedOccupancy:shared,roomTypes:state.roomTypes.filter(here)};
  // Keep the fast path for free targets without a timed handoff.
  let plan=[],failed=false;
  if(!issue){
    try{plan=planCurrentInventory(scoped,propertyId).filter(p=>p.demandId&&p.demandId!==o.id);}
    catch{failed=true;}
  }
  const overlaps=p=>p.start<o.end&&from<p.end&&!(o.hourly?.inventoryPolicy==='hour_slots'&&p.hourly?.inventoryPolicy==='hour_slots'&&
    (o.hourly.endTime<=p.hourly.startTime||p.hourly.endTime<=o.hourly.startTime));
  // Preview rows omit ordinary stay clocks. For touching dates let the same
  // planner used by assign check actual times, segment edges and movable stays.
  const arrival=from===o.start&&(o.hourly?.startTime||o.arrivalTime);
  const departure=!o.hourly&&o.departureTime;
  const handoffAtoms=new Set();
  if(!issue&&!failed&&(arrival||departure)){
    for(const p of [...plan,...shared,...blocks]){
      if((arrival&&p.end===from)||(departure&&p.start===o.end)){
        for(const atom of p.atoms)handoffAtoms.add(atom);
      }
    }
  }
  function reason(r,clean){
    if(r.id===o.resourceId)return 'current';
    if(issue)return issue;
    if(failed)return 'review';
    const touches=p=>overlapsAtoms(r,p);
    if(inHouse&&(occupied.some(touches)||shared.some(p=>p.inHouse&&touches(p))))return 'occupied';
    if(inHouse&&!clean)return 'dirty';
    if(blocks.some(p=>overlaps(p)&&touches(p)))return 'blocked';
    if(shared.some(p=>overlaps(p)&&touches(p)))return 'occupied';
    const hits=plan.filter(p=>overlaps(p)&&touches(p));
    if(hits.some(p=>!release.has(p.demandId)))return 'occupied';
    if(late||hits.length||o.group||r.atoms.some(a=>handoffAtoms.has(a))){
      const trial={...o};
      placeFrom(trial,r.id,from);
      const proposed={...scoped,orders:[...reserved,trial]};
      try{planCurrentInventory(guardedChange(proposed,propertyId,o,trial,clock),propertyId);}
      catch(e){return e.message==='No continuous allocation satisfies inventory constraints'?'occupied':'review';}
    }
    return '';
  }
  const choices=saleResources(scoped,propertyId).filter(r=>r.productId===o.productId&&
    (!o.roomTypeId||r.roomTypeId===o.roomTypeId)&&(!r.gender||r.gender==='any'||r.gender===o.gender))
    .map(r=>{const clean=isClean(scoped,r);return {id:r.id,label:r.label,gender:r.gender,clean,reason:reason(r,clean)};});
  return {issue,choices};
}
// Mutations are copy-on-write: a failed operation leaves the original state intact.
// Shared mode wraps this pure reducer in Store's authorized database transaction.
// Vendor names are a display catalog, never an assertion of an available API.
export const smartLockBrands=Object.freeze(['2N','33 Lock','Akiles','August','Baycom','ChatLock','igloohome','Kwikset','Lockly','Nuki','YGS','RemoteLock','Salto KS','Schlage','SmartThings','Tedee','TTLock (Sciener / Tongtong / 科技侠)','Wyze','Yale']);
export const ttLockBrand=smartLockBrands[16];
export const smartLockActions=['smart_lock_connect','smart_lock_bind','smart_lock_remove','smart_lock_settings'];
export function smartLockConfig(state,pid){return state.properties.find(p=>p.id===pid)?.smartLock||{connected:false,locks:[],settings:{autoGenerate:true,privateBefore:12,privateAfter:12,commonBefore:12,commonAfter:12,leadDays:3,length:'auto'}};}
export function stayLocks(state,order){
 const config=smartLockConfig(state,order.propertyId),room=state.resources.find(r=>r.propertyId===order.propertyId&&r.id===order.resourceId&&!r.archived);
 if(!config.connected||!room)return [];
 return config.locks.filter(l=>l.kind==='private'?l.resourceId===room.id:l.roomTypeIds.includes(room.roomTypeId));
}
// Stay instants use Malaysia local time, independently of the business date.
export function stayTimes(order){
 const h=order.hourly;
 const instant=(day,time)=>Date.parse(day+'T'+time+(time.length===5?':00':'')+'+08:00');
 return {start:instant(h?.usageDate||order.start,h?.startTime||order.arrivalTime||'15:00'),end:instant(h?.usageDate||order.end,h?.endTime||order.departureTime||'12:00')};
}
export function smartLockName(name){const value=name.replace(/^TEST · (?=TEST)/i,'');return /^TEST/i.test(value)?value:'TEST · '+value;}
export function smartLockWindow(order,lock,settings){
 const prefix=lock.kind==='private'?'private':'common',times=stayTimes(order);
 return {from:times.start-settings[prefix+'Before']*3600000,until:times.end+settings[prefix+'After']*3600000};
}
function applySmartLock(state,c){
 const property=state.properties.find(p=>p.id===c.propertyId),old=smartLockConfig(state,c.propertyId),config=structuredClone(old);
 // Passwords, tokens, arbitrary vendor IDs and host names have no place in this synthetic model.
 const fields={smart_lock_connect:['brand'],smart_lock_bind:['lockId','name','kind','resourceId','roomTypeIds','online','gateway'],smart_lock_remove:['lockId'],smart_lock_settings:['settings']}[c.type];
 if(Object.keys(c).some(k=>!['type','propertyId','id','at','actor','date',...fields].includes(k)))reject('input');
 if(c.type==='smart_lock_connect'){
  if(c.brand!==ttLockBrand)reject('smart_lock_vendor_pending');
  config.connected=true;config.mode='synthetic';config.brand=ttLockBrand;
 }else if(c.type==='smart_lock_settings'){
  const v=c.settings,keys=['autoGenerate','privateBefore','privateAfter','commonBefore','commonAfter','leadDays','length'];
  if(!v||Object.keys(v).length!==keys.length||Object.keys(v).some(k=>!keys.includes(k))||typeof v.autoGenerate!=='boolean'||!['privateBefore','privateAfter','commonBefore','commonAfter'].every(k=>Number.isInteger(v[k])&&v[k]>=0&&v[k]<=72)||!Number.isInteger(v.leadDays)||v.leadDays<0||v.leadDays>3||!(v.length==='auto'||Number.isInteger(v.length)&&v.length>=4&&v.length<=9))reject('input');
  config.settings={...v};
 }else{
  if(!config.connected)reject('checkin_lock_offline');
  const existing=config.locks.find(l=>l.id===c.lockId);
  if(c.type==='smart_lock_remove'){
   if(!existing)reject('scope');config.locks=config.locks.filter(l=>l.id!==c.lockId);
  }else{
   if(c.lockId&&!existing)reject('scope');
   const name=text(c.name,80).trim();
   if(!name||!['private','common'].includes(c.kind)||typeof c.online!=='boolean'||typeof c.gateway!=='boolean')reject('input');
   let resourceId=null,roomTypeIds=[];
   if(c.kind==='private'){
    const room=state.resources.find(r=>r.id===c.resourceId&&r.propertyId===c.propertyId&&!r.archived&&r.productId==='room');
    if(!room)reject('scope');resourceId=room.id;
    if(config.locks.some(l=>l.id!==existing?.id&&l.kind==='private'&&l.resourceId===resourceId))reject('duplicate');
   }else{
    if(!Array.isArray(c.roomTypeIds)||!c.roomTypeIds.length||new Set(c.roomTypeIds).size!==c.roomTypeIds.length||c.roomTypeIds.some(id=>!state.roomTypes.some(t=>t.id===id&&t.propertyId===c.propertyId&&!t.archived)))reject('scope');
    roomTypeIds=[...c.roomTypeIds];
   }
   const id=existing?.id||'SYNTH-'+c.id;
   const lock={id,name:smartLockName(name),brand:ttLockBrand,kind:c.kind,resourceId,roomTypeIds,online:c.online,gateway:c.gateway,mode:'synthetic'};
   config.locks=config.locks.filter(l=>l.id!==id);config.locks.push(lock);
  }
 }
 property.smartLock=config;
}

// One checkout action may contain several tenders. Only the outer command controls
// the folio, identity and posting time. This is distinct from a multi-stay batch.
export const cashierLineLimit = 100;
const tenderFields=['kind','method','amount','methodId','corporateId','currency','foreignAmount'];
function postCashier(next,order,command){
  if(command.lines===undefined){
    postTender(next,order,command);
    return;
  }
  const {lines,id,at,actor,note,reference,billId}=command;
  if(!Array.isArray(lines)||lines.length<2||lines.length>cashierLineLimit||
     typeof id!=='string'||!id||tenderFields.some(key=>Object.hasOwn(command,key)))reject('input');
  // apply() owns a private copy. A later line sees earlier balances, but throwing
  // discards the whole copy before either storage adapter can persist a receipt.
  for(const [i,line] of lines.entries()){
    if(!line||typeof line!=='object'||Array.isArray(line)||Object.keys(line).some(k=>!tenderFields.includes(k)))reject('input');
    postTender(next,order,{...line,id:id+':'+i,at,actor,note,reference,billId},id);
  }
}
function postTender(next,order,command,batchId){
  const {propertyId}=order;
  const amount = money(command.amount);
  if (!amount || !['payment','refund','deposit_in','deposit_out'].includes(command.kind)) reject('amount');
  if (!['cash','bank','card','ota','corporate'].includes(command.method)) reject('input');
  // 企业储值抵扣: paying from a corporate client's stored value. The balance must cover
  // the payment; a refund with this method returns the money to that stored value.
  // 多币种收银: a cash or card payment taken in a configured foreign currency. The folio is
  // kept in MYR at the rate in force now; the original currency and amount are kept with it.
  let foreign=null;
  if(command.currency!==undefined&&command.currency!=='MYR'){
    const cur=directoryEntries(next,propertyId,'cashierCurrency').find(r=>r.name===command.currency&&r.active);
    if(!cur||!['cash','card'].includes(command.method)||!['payment','refund'].includes(command.kind)||!Number.isSafeInteger(command.foreignAmount)||command.foreignAmount<1||command.foreignAmount>100000000000)reject('input');
    const converted=Math.round(command.foreignAmount*cur.rateMicro/1000000);
    if(converted!==amount)reject('amount');
    foreign={currency:cur.name,foreignAmount:command.foreignAmount,rateMicro:cur.rateMicro};
  }
  if (command.method==='corporate'){
    const corp=directoryEntries(next,propertyId,'corporate').find(r=>r.entryId===command.corporateId);
    if(!corp||!['payment','refund'].includes(command.kind))reject('input');
    if(command.kind==='payment'&&amount>corporateBalance(next,propertyId,corp.entryId))reject('corporate_balance');
  } else if (command.corporateId) reject('input');
  let named=null;
  if(command.methodId!==undefined){
    named=directoryEntries(next,propertyId,'paymentMethod').find(r=>r.entryId===command.methodId&&r.active);
    if(!named||named.base!==command.method)reject('input');
  }
  const balance = folio(order);
  if (command.kind === 'refund' && amount > balance.paid+Math.min(balance.folioCredit||0,0)) reject('refund');
  if (command.kind === 'deposit_out' && amount > balance.deposit) reject('refund');
  let bill;
  if (command.kind === 'payment' || command.kind === 'refund') {
    if (order.splitBills) {
      bill = order.splitBills.find(b => b.id === command.billId);
      if (!bill || bill.closedBy) reject('bill_state');
      if (command.kind === 'refund' && amount > bill.paid) reject('refund');
      bill.paid += command.kind === 'payment' ? amount : -amount;
    } else if (command.billId) reject('bill_state');
  }
  order.transactions.push({ ...(batchId?{cashierBatchId:batchId}:{}), ...(bill ? {billId:bill.id} : {}), ...(command.method==='corporate'?{corporateId:command.corporateId}:{}), ...(foreign||{}), id:command.id, actor:command.actor||'local', kind:command.kind, businessDate:next.businessDate||null, amount, method:command.method, ...(named?{methodId:named.entryId,methodName:named.name}:{}), reference:text(command.reference||'',100),note:text(command.note||'',500), at:command.at });
}

// A partial cancellation is one desk action, but each selected stay needs its
// own history, balance and room-type visibility, including after audit paging.
function cancelSelection(state,order,command,snapshot){
  const {propertyId,orderIds,at}=command;
  let stays=[order];
  if(orderIds!==undefined){
    if(!Array.isArray(orderIds)||orderIds.length<2||orderIds[0]!==order.id||
       orderIds.some(id=>typeof id!=='string'||!id)||new Set(orderIds).size!==orderIds.length)reject('input');
    const parent=state.reservations?.find(r=>r.propertyId===propertyId&&r.id===order.reservationId);
    if(!parent||!order.reservationId||orderIds.length>parent.stayIds.length)reject('scope');
    const members=new Set(parent.stayIds);
    const siblings=new Map(state.orders.filter(o=>o.propertyId===propertyId&&o.reservationId===parent.id).map(o=>[o.id,o]));
    stays=orderIds.map(id=>members.has(id)&&siblings.get(id));
    if(stays.some(o=>!o))reject('scope');
  }
  for(const stay of stays){
    if(mirrored(stay))reject('external_locked');
    if(stay.folioClosed)reject('folio_closed');
    if(command.auditOverride!==true&&(isAudited(state,stay.start)||isAudited(state,stay.end)))reject('audited');
    if(stay.splitBills)reject('bill_state');
    if(stay.status!=='confirmed')reject('state');
  }
  if(typeof command.reason!=='string'||!command.reason.trim())reject('state');
  const reason=text(command.reason,500),fee=money(command.finalCharge);
  const postingBusinessDate=state.businessDate||null,actor=command.actor||'local';
  const actionId=command.id||`${at}-${state.audit.length}`;
  const events=stays.map((stay,index)=>{
    const before=snapshot(stay);
    stay.finalCharge=index===0?fee:0;
    if(postingBusinessDate)stay.cancelBusinessDate=postingBusinessDate;
    stay.cancelledAt=at;
    stay.status='cancelled';
    stay.cancelReason=reason;
    const record={id:index===0?actionId:actionId+':'+index,propertyId,type:'cancel',at,actor,
      postingBusinessDate,orderId:stay.id,...(orderIds?{cancelBatchId:actionId}:{})};
    (state.receptionHistory??=[]).push({...record,reservationId:null});
    return {...record,resourceId:null,stayChange:{before,after:snapshot(stay),reason:reason.trim()}};
  });
  state.audit.unshift(...events);
}

// The browser can preview this exact rule, but the reducer always repeats it
// against the current property snapshot before changing any order or parent.
export function testOrderCleanup(state,propertyId,value){
  const prefix=(typeof value==='string'&&value.trim()||'TEST').slice(0,20);
  const here=row=>row.propertyId===propertyId;
  const matches=row=>String(row.guest||'').toUpperCase().startsWith(prefix.toUpperCase());
  const orders=(state.orders||[]).filter(here),candidates=orders.filter(matches);
  const byId=new Map(candidates.map(o=>[o.id,o]));
  const linked=row=>here(row)&&byId.has(row.orderId);
  const parentIds=new Set(candidates.map(o=>o.reservationId).filter(Boolean));
  const external=o=>o.external||o.channelOrderId||o.collection==='channel'||(o.source&&!['direct','walkin'].includes(o.source));
  const result=reason=>({prefix,candidates,parentIds,reason,removeCount:reason?0:candidates.length,keepCount:orders.length-(reason?0:candidates.length)});
  if(!candidates.length)return result('nothing_to_purge');

  // Preserve the original ledger error codes. A zero net balance does not erase history.
  if(candidates.some(o=>o.folioTransfers?.length))return result('bill_state');
  if(candidates.some(o=>o.arMoves?.length||o.arItemId)||(state.arItems||[]).some(linked)||(state.arEvents||[]).some(linked))return result('ar_state');
  if(candidates.some(o=>o.commission&&isCommissionClosed(state,propertyId,commissionPeriod(o.commission)))||
    (state.commissionPeriods||[]).some(p=>here(p)&&p.entries?.some(e=>byId.has(e.orderId))))return result('commission_period');
  if(candidates.some(o=>o.transactions?.length))return result('purge_transactions');
  if(candidates.some(o=>o.folioClosed||o.splitBills||o.folioEvents?.length))return result('purge_folio');
  if((state.operationsHistory||[]).some(r=>linked(r)&&['invoice_issue','invoice_void'].includes(r.type)))return result('purge_invoice');
  if(candidates.some(o=>o.extraCharges?.length||o.finalCharge||o.commission||o.commissionCorrections?.length)||
    (state.completionHistory||[]).some(r=>linked(r)&&['item_charge','quick_entry'].includes(r.type))||
    (state.operationsHistory||[]).some(r=>linked(r)&&r.type==='meal_grant'))return result('purge_charges');
  if(candidates.some(external))return result('purge_external');
  if(candidates.some(o=>!['confirmed','cancelled'].includes(o.status)||o.completedAt)||
    (state.receptionHistory||[]).some(r=>linked(r)&&['checkin','checkout','undo_checkin','undo_checkout'].includes(r.type)))return result('purge_stay');

  // Validate both directions. Never drop only the matching sibling, remove an
  // unrelated empty parent, or leave a reservation pointing at a missing stay.
  const parents=new Map();
  for(const parent of state.reservations||[]){
    if(!here(parent))continue;
    const ids=parent.stayIds||[];
    if(!parentIds.has(parent.id)&&!ids.some(id=>byId.has(id)))continue;
    if(external(parent))return result('purge_external');
    if(parent.partialScope||parent.guest&&!matches(parent)||!ids.length||parents.has(parent.id)||
      ids.some(id=>byId.get(id)?.reservationId!==parent.id))return result('purge_group');
    parents.set(parent.id,new Set(ids));
  }
  if(orders.some(o=>parentIds.has(o.reservationId)&&(!byId.has(o.id)||!parents.get(o.reservationId)?.has(o.id))))return result('purge_group');
  return result(null);
}

export function apply(state, command) {
  return applyStep(state,command,false);
}

function applyStep(state,command,walkInAssignment){
  if (command.type === 'import_batch' || command.type === 'import_rollback') return applyImport(state, command);
  if (command.type === 'external_sync') return applyExternalSync(state, command);
  if (command.type === 'external_release') return applyExternalRelease(state, command);
  let next = upgradeBusinessDay(upgradeCatalog(state));
  // Any other change ends the chance to undo the last import as a whole.
  if (next.importUndo) delete next.importUndo;
  for (const o of next.orders) { o.nightly ??= 0; o.transactions ??= []; o.notes ??= ''; o.source ??= 'direct'; o.locked ??= false; }
  const { type, propertyId } = command;
  const lastClosed=lastAudit(next)?.businessDate;
  // Shared previews combine several hotels, while each stored command sees
  // just one. Unscoped audit records from older stores still protect the date.
  const blocksBackdating=day=>command.auditOverride!==true&&isAudited(next,day)&&
    next.nightAudits.some(record=>!record.propertyId||record.propertyId===propertyId);
  const reversal=['undo_checkin','undo_checkout','restore_cancel'].includes(type);
  let settledStayIds, handledAuditOrders;
  if (['checkin','checkout'].includes(type) && (typeof command.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(command.date))) reject('date');
  if (!next.properties.some(p => p.id === propertyId)) reject('scope');
  // 早期镜像订单建单时带 locked:true（当时整单只读）；现在前台可办理，一律视为未锁。
  for (const o of next.orders) if (o.propertyId === propertyId && o.external && o.locked) o.locked = false;
  let order = next.orders.find(o => o.id === command.orderId && o.propertyId === propertyId);
  // SmartOrder 镜像订单只由同步更新：在 JOVIAN 里改它会和主系统分叉，所以一律拒绝。
  if (mirrored(order) && !externalEditable.includes(type)) reject('external_locked');
  if (mirrored(order) && type === 'assign') {
    // 只能换同房型的房，否则和 SmartOrder 的库存对不上。
    const target = next.resources.find(r => r.id === command.resourceId && r.propertyId === propertyId);
    if (target && target.roomTypeId !== order.roomTypeId) reject('external_room_type');
    order.localRoom = true;
  }
  for (const id of [...(Array.isArray(command.orderIds)?command.orderIds:[]),...(Array.isArray(command.stayIds)?command.stayIds:[])])
    if (next.orders.some(o => o.propertyId === propertyId && o.id === id && mirrored(o)) && !externalEditable.includes(type)) reject('external_locked');
  let resource = next.resources.find(r => r.id === command.resourceId && r.propertyId === propertyId);
  if(['create','create_reservation','edit'].includes(type)){
   const source=command.source||'direct';
   if((type!=='edit'||source!==order?.source)&&channelSources(next,propertyId).some(r=>r.sourceId===source&&!r.active))reject('source_disabled');
  }

  // Keep the previous commission so the local reducer's audit tells the same
  // before/after story as the shared backend's durable audit.
  const commissionBefore = type === 'commission_save' ? (order?.commission || null) : null;
  const operationDay=command.date||localDay(command.at);
  const inventoryDay=inventoryBusinessDate(next,propertyId,operationDay);
  const occupiedUnit=o=>unitOn(o,operationDay);
  const localUnit=id=>next.resources.find(r=>r.propertyId===propertyId&&r.id===id);
  const occupiedAt = (target,day) => next.orders.some(o => {
    if(o.propertyId!==propertyId||o.status!=='checked_in'||
       (['assign','checkin','undo_checkout'].includes(type)&&o.id===order?.id))return false;
    // A legacy arrival without a room needs review, not an invented location.
    const current=o.resourceId&&localUnit(unitOn(o,day));
    return current&&overlapsAtoms(current,target);
  });
  // A historical work date cannot displace a guest who moved since then.
  // Retain the operation-day checks and use the property's actual room on
  // its inventory day. Night audit has its own explicit local-day rule.
  const inHouse=(target,current=target)=>occupiedAt(target,operationDay)||
    (inventoryDay!==operationDay&&current&&occupiedAt(current,inventoryDay));
  const checkinIssue = (target,current=target) => inHouse(target,current) ? 'occupied' :
    frontDeskRules(next,propertyId).blockDirtyCheckin && target.cleaning==='dirty' ? 'dirty_room' : '';
  const staySnapshot = o => o ? { start:o.start, end:o.end, nightly:o.nightly, resourceId:o.resourceId,
    status:o.status, roomSegments:o.roomSegments||null, productId:o.productId, finalCharge:o.finalCharge ?? null, charge:folio(o).charge } : null;
  const stayBefore = reversal || ['edit','assign','checkin','checkout','lock'].includes(type) ? staySnapshot(order) : null;
  const catalogActions = ['room_type_save','physical_room_save','suite_save','resource_update','resource_archive'];
  const needsOrder = ['ar_post','settle_split','settle_bill','settle_undo','settle_unsplit','settle','reopen_folio','assign','checkin','checkout','edit','payment','cancel','lock','commission_save','tourism_tax_set'].includes(type);
  if ((needsOrder||reversal) && !order) reject('scope');
  if(order?.hourly&&type==='edit')reject('hourly_state');
  if(order?.folioClosed&&['edit','payment'].includes(type))reject('folio_closed');
  if (type === 'purge_test_orders') {
    const {candidates,parentIds,reason}=testOrderCleanup(next,propertyId,command.prefix);
    if(reason)reject(reason);
    const gone=new Set(candidates);
    next.orders=next.orders.filter(o=>!gone.has(o));
    next.reservations=(next.reservations||[]).filter(r=>r.propertyId!==propertyId||!parentIds.has(r.id));
  }
  // Locally both notice settings live in the state itself. Both modes use the same
  // validation, so a value the shared backend would refuse is refused here too. The
  // level is always recomputed from the system default, the property's own level and
  // any conditional rule together, so saving either setting cannot leave a stale one.
  const noticeRecalc = (state, scope) => {
    const levels = state.noticeSettings?.find(s => s.propertyId === scope)?.levels;
    const rules = state.noticeRules?.find(s => s.propertyId === scope)?.rules;
    state.notifications = (state.notifications||[]).map(n => n.propertyId === scope
      ? {...n, severity: escalateSeverity(n.kind, severityOf(n.kind, levels), n.magnitude, rules)} : n);
  };
  if(smartLockActions.includes(type)) applySmartLock(next,command);
  if (type === 'notice_severity_save') {
    const levels = cleanNoticeLevels(command.levels);
    if (!levels) reject('input');
    next.noticeSettings = [...(next.noticeSettings||[]).filter(s => s.propertyId !== propertyId),
      {propertyId, levels, updatedAt: command.at, updatedBy: command.actor || 'local'}];
    noticeRecalc(next, propertyId);
  }
  // A conditional rule is a setting of its own: it changes no business state and only
  // raises a standing fact towards the top when the fact is big enough to warrant it.
  if (type === 'notice_rule_save') {
    const rules = cleanNoticeRules(command.rules);
    if (!rules) reject('input');
    next.noticeRules = [...(next.noticeRules||[]).filter(s => s.propertyId !== propertyId),
      {propertyId, rules, updatedAt: command.at, updatedBy: command.actor || 'local'}];
    noticeRecalc(next, propertyId);
  }
  if (order && isBoxed(order) && ['assign','checkin','checkout','lock'].includes(type)) reject('box_state');
  const changesBoxedCharges=o=>isAudited(next,o.start)||(o.extraCharges||[]).some(row=>isAudited(next,row.businessDate));
  const previewBox=(draft,pid,restored)=>preview(
    restored.length?withOverdueHolds(draft,pid,restored,inventoryDay):draft,pid);
  const restoreForSettlement=stays=>{
    const boxedStays=stays.filter(isBoxed);
    if(!boxedStays.length)return;
    if(boxedStays.some(changesBoxedCharges))reject('audited');
    changeOrderBox(next,{...command,type:'restore_stays',orderIds:boxedStays.map(o=>o.id),autoAssign:false,reason:'Folio settlement'},previewBox);
  };
  if(order&&['settle','ar_post'].includes(type)&&order.status==='confirmed')restoreForSettlement([order]);
  if(order?.splitBills && ['settle','reopen_folio','edit'].includes(type)) reject('bill_state');
  if(deskActions.includes(type)){changeDesk(next,command);}
  else if(completionActions.includes(type)){changeCompletion(next,command);}
  else if(operationsActions.includes(type)){changeOperations(next,command);}
  else if(['directory_entry_save','customer_tag_set'].includes(type)){changeDirectory(next,command);}
  else if(batchActions.includes(type)){
    changeBatchState(next,command);
  } else if(type==='night_audit_handle_all'){
    if(!isDate(next.businessDate))reject('business_date');
    const instant=Date.parse(command.at);
    if(!Number.isFinite(instant))reject('date');
    const naturalDay=new Date(instant+8*3600000).toISOString().slice(0,10);
    const localStays=next.orders.filter(o=>o.propertyId===propertyId);
    const byId=new Map(localStays.map(o=>[o.id,o]));
    const pending=nightAuditExceptions({orders:localStays},next.businessDate,isBoxed)
      .filter(row=>row.severity==='required');
    handledAuditOrders=[];
    const record=(stay,status,resourceId=stay.resourceId)=>{
      handledAuditOrders.push({orderId:stay.id,before:stay.status,after:status,resourceId});
      stay.status=status;
    };
    for(const row of pending.filter(row=>row.kind==='overdue_checkout')){
      const stay=byId.get(row.orderId);
      record(stay,'checked_out');
      if(stay.resourceId)setCleaning(next,localUnit(stay.resourceId),'dirty');
    }
    for(const row of pending.filter(row=>row.kind==='no_show')){
      const stay=byId.get(row.orderId);
      // The audit day selects exceptions. Actual occupancy follows the KL
      // calendar day, including a room change planned for a future night.
      let assignment=stay.resourceId&&unitOn(stay,naturalDay);
      if(!assignment){
        try{assignment=preview(next,propertyId).find(p=>p.demandId===stay.id)?.resourceId;}
        catch(error){if(!(error instanceof InventoryConflict))throw error;}
      }
      const resource=localUnit(assignment);
      const status=departureDate(stay)<naturalDay?'checked_out':'checked_in';
      if(!resource||status==='checked_in'&&occupiedAt(resource,naturalDay)){
        handledAuditOrders.push({orderId:stay.id,skipped:'inventory'});
        continue;
      }
      // Do not revive historical segments when an unassigned stay acquires a new room.
      if(!stay.resourceId){
        delete stay.roomSegments;
        stay.resourceId=assignment;
      }
      record(stay,status,assignment);
    }
  } else if (type==='commission_close_month') {
    closeCommissionMonth(next,command);
  } else if (type.startsWith('ar_')) {
    changeReceivables(next,order,command);
  } else if (['settle_split','settle_bill','settle_undo','settle_unsplit'].includes(type)) {
    changeSplitBills(order, command);
  }
  else if(type==='settle') settleFolio(order,command);
  else if(type==='settle_reservation'){
    const parent=next.reservations.find(r=>r.id===command.reservationId&&r.propertyId===propertyId);
    if(!parent||parent.stayIds.length<2)reject('scope');
    const stays=parent.stayIds.map(id=>next.orders.find(o=>o.id===id&&o.propertyId===propertyId&&o.reservationId===parent.id));
    if(stays.some(stay=>!stay))reject('scope');
    const open=stays.filter(stay=>!stay.folioClosed);
    if(!open.length)reject('folio_closed');
    if(open.some(stay=>stay.splitBills))reject('bill_state');
    restoreForSettlement(open.filter(stay=>stay.status==='confirmed'));
    for(const stay of open)settleFolio(stay,command,command.id);
    settledStayIds=open.map(stay=>stay.id);
  }
  else if(type==='reopen_folio'){if(order.arItemId)reject('ar_state');if(!order.folioClosed)reject('state');const reason=text(command.reason||'',500).trim();if(!reason)reject('reason');order.folioClosed=false;(order.folioEvents??=[]).push({type:'reopen',at:command.at,actor:command.actor||'local',reason});}
  else if(['rate_plan_save','rate_plan_update','rate_plan_archive','rates_bulk_update'].includes(type)){changeRates(next,command);}
  else if (['box_stays','restore_stays'].includes(type)) {
    if(next.orders.some(o=>o.propertyId===propertyId&&Array.isArray(command.orderIds)&&command.orderIds.includes(o.id)&&changesBoxedCharges(o)))reject('audited');
    changeOrderBox(next,command,previewBox);
  } else if(type==='create_reservation') {
    // Direct check-in has its own joint allocation below. Its internal
    // assignments must not treat the same siblings as new future sales.
    // This flag is local to the reducer and cannot come from a desk command.
    const step=(s,c)=>applyStep(s,c,command.mode==='checkin'&&c.type==='assign');
    next=createReservation(next,command,step,(draft,site,arrivals,stayIds)=>{
      if(command.mode==='reserve'){
        const proposed=draft.orders.filter(o=>o.propertyId===site&&stayIds.has(o.id));
        const guarded=withOverdueHolds(draft,site,proposed,inventoryBusinessDate(draft,site,command.date));
        // Unassigned reservations also require a feasible continuous stay.
        if(guarded===draft&&!command.autoAssign)return [];
        return preview(guarded,site);
      }
      const plan=preview(draft,site);
      if(!arrivals?.size)return plan;
      // A scheduled departure does not guarantee a vacant room. Constrain only
      // this walk-in's automatic choices, keeping future bookings and fixed
      // rooms intact. The normal check-in still validates every assigned unit.
      const issues=new Map();
      const issueFor=id=>{
        if(!issues.has(id))issues.set(id,checkinIssue(localUnit(id)));
        return issues.get(id);
      };
      const blocked=plan.find(p=>arrivals.has(p.demandId)&&issueFor(p.resourceId));
      if(!blocked)return plan;
      try{return planCurrentInventory(draft,site,(d,r)=>!arrivals.has(d.id)||!issueFor(r.id));}
      catch(error){
        if(error instanceof InventoryConflict&&error.message==='No continuous allocation satisfies inventory constraints')reject(issueFor(blocked.resourceId));
        throw error;
      }
    });
  } else if(type==='display_preferences_save') {
    saveDisplayPreferences(next, command);
  } else if(type==='memo_save') {
    const memo={text:text(command.text,3000),at:command.at,actor:command.actor||'local'};
    next.properties.find(p=>p.id===propertyId).memo=memo;
    (next.memoHistory??=[]).push({id:command.id,propertyId,businessDate:next.businessDate||null,...memo});
  } else if (catalogActions.includes(type)) {
    configureCatalog(next, command);
  } else if (type === 'create') {
    if(blocksBackdating(command.start))reject('audited');
    if (!command.id || next.orders.some(o => o.id === command.id)) reject('duplicate');
    if (typeof command.guest !== 'string' || !command.guest.trim() || command.guest.length > 100) reject('guest');
    if (!['room','bed','suite'].includes(command.productId) || !['female','male','any'].includes(command.gender)) reject('input');
    const roomType = command.roomTypeId ? next.roomTypes.find(t => t.id === command.roomTypeId && t.propertyId === propertyId && t.productId === command.productId) : null;
    if (command.roomTypeId && !roomType) reject('scope');
    if (typeof command.group !== 'undefined' && (typeof command.group !== 'string' || command.group.length > 60)) reject('input');
    // Per-night amounts (used when an imported total does not split evenly across the nights).
    let nightlyRates=null;
    if(command.nightlyRates!==undefined){
      const days=stayDays(command.start,command.end);
      if(!Array.isArray(command.nightlyRates)||command.nightlyRates.length!==days.length||command.nightlyRates.some((r,i)=>!r||r.date!==days[i]||!Number.isSafeInteger(r.amount)||r.amount<0||r.amount>100000000))reject('input');
      nightlyRates=command.nightlyRates.map(r=>({date:r.date,amount:r.amount}));
    }
    const fields=guestFields(command);
    fields.channelOrderId=checkedChannelReference(next,command);
    next.orders.push({ id: command.id, propertyId, guest: command.guest.trim(), productId: command.productId, roomTypeId:roomType?.id || null, gender: command.gender, start: command.start, end: command.end, group: command.group || '', status: 'confirmed', resourceId: command.resourceId || null, history: [], nightly: money(command.nightly ?? 0), source: validSource(command.source || 'direct'), notes: text(command.notes || '',2048), transactions: [], locked:false, ...fields,
      ...(command.arrivalTime!==undefined||command.departureTime!==undefined?reservationTimes(command):{}),
      createdAt:command.at, createdBy:command.actor||'local', ...(nightlyRates?{nightlyRates}:{}) });
  } else if (type === 'assign') {
    if (!resource || ['checked_out','cancelled'].includes(order.status)) reject('state');
    if (order.locked) reject('locked');
    if(command.dragDate!==undefined){
      if(!isDate(command.dragDate))reject('date');
      if(lastClosed&&command.auditOverride!==true&&(order.start<=lastClosed||command.dragDate<=lastClosed))reject('audited');
      // Drag is a room change; rescheduling uses the existing edit and pricing flow.
      if(!order.resourceId||command.dragDate!==order.start)reject('date');
      // A whole-stay drag would replace the earlier rooms of a split stay.
      if(order.roomSegments?.length>1)reject('segmented_stay');
    }
    const from=command.fromDate||order.start;
    if(!isDate(from)||from<order.start||from>=order.end||order.hourly&&from!==order.start)reject('date');
    if(lastClosed&&from<=lastClosed&&command.auditOverride!==true)reject('audited');
    if(command.fromDate&&(!order.resourceId||!command.reason?.trim()))reject('reason');
    if(command.fromDate&&order.status==='checked_in'&&from>operationDay)reject('future_room_move');
    if (order.status === 'checked_in' && !isClean(next, resource)) reject('dirty');
    if (order.status === 'checked_in' && inHouse(resource)) reject('occupied');
    if (order.resourceId === resource.id) reject('state');
    if(from>order.start&&order.group)reject('segmented_stay');
    // Capture the actual departure room before placeFrom replaces later segments.
    // Keeping today's unit can change a future assignment without vacating a room.
    const current=order.status==='checked_in'&&from<=operationDay?occupiedUnit(order):null;
    const vacated=current&&current!==resource.id?localUnit(current):null;
    if(current&&current!==resource.id&&!vacated)reject('scope');
    if(vacated&&current!==order.resourceId)stayBefore.occupiedResourceId=current;
    const previous=vacated?.id||order.resourceId;
    placeFrom(order,resource.id,from);
    order.history.push({ from: previous, to: resource.id, fromDate:from, reason:command.reason||'', at: command.at });
    if(vacated)setCleaning(next,vacated,'dirty');
  } else if (type === 'edit') {
    if (typeof command.guest !== 'string' || !command.guest.trim()) reject('guest');
    const fields=guestFields(command,order);
    fields.channelOrderId=checkedChannelReference(next,command,order);
    amendStayPrice(next,order,command);
    order.guest = text(command.guest.trim(),100);
    order.notes = text(command.notes || '',2048);
    if (order.source !== command.source) {
      delete order.importedChannel;
      // Do not rewrite a released mirror, or revive its label on a later edit.
      if (order.external?.released && recordedChannelLabel({ source:'other', external:order.external })) order.recordedChannelCleared = true;
    }
    order.source = validSource(command.source);
    Object.assign(order,fields);
    if(command.occupants!==undefined&&order.reservationId){
      const {occupants,arrivalTime,departureTime}=prepareStay(next,propertyId,{...order,
        occupants:command.occupants,arrivalTime:command.arrivalTime??order.arrivalTime,
        departureTime:command.departureTime??order.departureTime},{posted:true});
      Object.assign(order,{occupants,arrivalTime,departureTime});
    }
  } else if (type === 'lock') {
    if (!order.resourceId || ['checked_out','cancelled'].includes(order.status)) reject('state');
    if(command.locked!==undefined&&typeof command.locked!=='boolean')reject('input');
    order.locked = command.locked ?? !order.locked;
  } else if (type === 'transfer_folio_credit') {
    const parent=next.reservations.find(r=>r.id===command.reservationId&&r.propertyId===propertyId);
    if(!parent||command.fromId===command.toId)reject('scope');
    const find=id=>next.orders.find(o=>o.id===id&&o.propertyId===propertyId&&o.reservationId===parent.id&&parent.stayIds.includes(id));
    const from=find(command.fromId), to=find(command.toId);
    if(!from||!to)reject('scope');
    if([from,to].some(o=>o.folioClosed||o.splitBills||o.arMoves?.length||isBoxed(o)))reject('bill_state');
    if(!isDate(next.businessDate))reject('business_date');
    const reason=text(command.reason,500).trim();
    if(!reason)reject('reason');
    const entry={id:command.id,fromId:from.id,toId:to.id,businessDate:next.businessDate,at:command.at,actor:command.actor||'local',reason};
    let amount;
    if(command.reverses!==undefined){
      const originalId=text(command.reverses,100);
      const originals=[from,to].map(stay=>{
        const history=stay.folioTransfers||[];
        const reversed=new Set(history.map(row=>row.reverses).filter(Boolean));
        return history.findLast(row=>!row.reverses&&!reversed.has(row.id));
      });
      const [out,incoming]=originals;
      if(!out||!incoming||out.id!==originalId||incoming.id!==originalId||
        out.fromId!==from.id||out.toId!==to.id||incoming.amount<=0||out.amount!==-incoming.amount)reject('bill_state');
      entry.reverses=originalId;
      amount=-incoming.amount;
    }else{
      amount=money(command.amount);
      const credit=folio(from);
      if(!amount||amount>Math.min(-credit.due,credit.paid+Math.min(credit.folioCredit||0,0),folio(to).due))reject('balance');
    }
    (from.folioTransfers??=[]).push({...entry,amount:-amount});
    (to.folioTransfers??=[]).push({...entry,amount});
  } else if (type === 'undo_reservation_payment') {
    const parent=next.reservations.find(r=>r.id===command.reservationId&&r.propertyId===propertyId);
    if(!parent)reject('scope');
    const batchId=text(command.batchId,100);
    const reason=text(command.reason,500).trim();
    if(!batchId||!reason)reject('reason');
    const originals=[];
    for(const stay of next.orders){
      if(stay.propertyId!==propertyId||stay.reservationId!==parent.id||!parent.stayIds.includes(stay.id))continue;
      const index=stay.transactions.findIndex(row=>row.kind==='payment'&&row.batchId===batchId);
      if(index<0)continue;
      const original=stay.transactions[index];
      if(stay.folioClosed||stay.splitBills||stay.folioTransfers?.length||stay.transactions.slice(index+1).some(row=>row.kind==='refund'))reject('bill_state');
      if(folio(stay).paid<original.amount)reject('balance');
      originals.push({stay,original});
    }
    if(originals.length<2)reject('bill_state');
    for(const [index,{stay,original}] of originals.entries()){
      stay.transactions.push({
        id:command.id+':'+index,batchId:command.id,reverses:original.id,reversesBatchId:batchId,
        actor:command.actor||'local',kind:'refund',businessDate:next.businessDate||null,amount:original.amount,method:original.method,
        reference:original.reference,note:reason,at:command.at
      });
    }
  } else if (type === 'payment_reservation') {
    const parent=next.reservations.find(r=>r.id===command.reservationId&&r.propertyId===propertyId);
    if(!parent)reject('scope');
    const {allocations,method}=command;
    const total=money(command.amount);
    if(!total||!Array.isArray(allocations)||allocations.length<2||allocations.length>parent.stayIds.length)reject('amount');
    if(!['cash','bank','card'].includes(method))reject('input');
    const reference=text(command.reference||'',100), note=text(command.note||'',500);
    const seen=new Set();
    let allocated=0;
    for(const [index,row] of allocations.entries()){
      const amount=money(row?.amount);
      if(!amount||seen.has(row.orderId))reject('amount');
      const stay=next.orders.find(o=>o.id===row.orderId&&o.propertyId===propertyId&&o.reservationId===parent.id);
      if(!stay||!parent.stayIds.includes(stay.id))reject('scope');
      if(stay.folioClosed||stay.splitBills)reject('bill_state');
      if(amount>folio(stay).due)reject('balance');
      seen.add(stay.id);
      allocated+=amount;
      stay.transactions.push({
        id:command.id+':'+index,batchId:command.id,actor:command.actor||'local',
        kind:'payment',businessDate:next.businessDate||null,amount,method,reference,note,at:command.at
      });
    }
    if(allocated!==total)reject('amount');
  } else if (type === 'payment') {
    postCashier(next,order,command);
  } else if (type === 'commission_save') {
    // A channel commission is the amount the channel actually billed, entered by
    // finance from that invoice. No rate is configured and none is ever inferred.
    if (!Number.isSafeInteger(command.amount) || command.amount < 0 || command.amount > 100000000) reject('commission_input');
    const reference = String(command.reference ?? '').trim();
    if (!reference || reference.length > 100) reject('commission_input');
    const note = String(command.note ?? '').trim();
    if (note.length > 500) reject('commission_input');
    if (typeof command.settled !== 'boolean') reject('commission_input');
    const period=commissionPeriod(order.commission)||(isDate(next.businessDate)?next.businessDate.slice(0,7):commissionPeriod({at:command.at}));
    if(command.correction===true){
      if(!order.commission||!isCommissionClosed(next,propertyId,period)||!isDate(next.businessDate))reject('commission_period');
      const currentMonth=next.businessDate.slice(0,7);
      if(isCommissionClosed(next,propertyId,currentMonth))reject('commission_period');
      const history=order.commissionCorrections??=[];
      const previous=history.at(-1)?.correctedAmount??order.commission.amount;
      if(!note||command.amount===previous||reference===order.commission.reference||history.some(row=>row.reference===reference))reject('commission_input');
      history.push({id:command.id,businessDate:next.businessDate,period:currentMonth,originalPeriod:period,reference,note,
        amount:command.amount-previous,correctedAmount:command.amount,at:command.at,actor:command.actor||'local'});
    }else{
      if(isCommissionClosed(next,propertyId,period))reject('commission_period');
      order.commission = {businessDate:order.commission?.businessDate??(isDate(next.businessDate)?next.businessDate:null),expected:order.commission?.expected??expectedCommission(next,order,next.businessDate||''),amount: command.amount, reference, note, at: command.at, actor: command.actor || 'local',...(period?{period}:{}),
      settledAt: command.settled ? command.at : null, settledBy: command.settled ? (command.actor || 'local') : null};
    }
  } else if (type === 'cancel') {
    cancelSelection(next,order,command,staySnapshot);
  } else if (reversal) {
    const expected={undo_checkin:'checked_in',undo_checkout:'checked_out',restore_cancel:'cancelled'}[type];
    if(order.status!==expected)reject('state');
    if(lastClosed&&command.auditOverride!==true){
      // The reference boundary uses the cancellation operation's local calendar day.
      const stamp=type==='restore_cancel'?(order.cancelledAt||next.audit.find(row=>row.type==='cancel'&&row.orderId===order.id)?.at):null;
      const boundary=type==='restore_cancel'?(stamp&&Number.isFinite(Date.parse(stamp))?new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Kuala_Lumpur'}).format(new Date(stamp)):null):type==='undo_checkout'?departureDate(order):order.start;
      if(!isDate(boundary)||boundary<=lastClosed)reject('audited');
    }
    if(order.folioClosed||order.splitBills||order.arMoves?.length||order.folioTransfers?.length)reject('bill_state');
    if(type==='restore_cancel'){
      // A posted penalty needs a separate accounting correction; this is a status-only action.
      if(order.finalCharge)reject('bill_state');
      // Reinstating the existing nightly and extra lines must not change a closed night.
      if(lastClosed&&command.auditOverride!==true&&changesBoxedCharges(order))reject('audited');
      // Zero was the cancellation fee, not a new rate. The original cancellation
      // and its fee remain in history. Receipts and deposits stay on the folio.
      delete order.finalCharge;
      order.status='confirmed';
    }else{
      if(isBoxed(order))reject('box_state');
      if(type==='undo_checkout'){
        const assigned=saleResources(next,propertyId).find(r=>r.id===order.resourceId);
        // The exit room can differ from the active segment on either date.
        const selected=localUnit(unitOn(order,operationDay));
        const current=localUnit(unitOn(order,inventoryDay));
        if(!assigned||!selected||!current)reject('state');
        if(inHouse(assigned)||inHouse(selected,current))reject('occupied');
      }
      order.status=type==='undo_checkout'?'checked_in':'confirmed';if(type==='undo_checkout')order.completedAt=null;
    }
  } else if (type === 'tourism_tax_set') {
    // Front desk correction: exempt a stay (e.g. MyPR holder) with a reason, or re-apply.
    if (order.folioClosed || !['confirmed','checked_in'].includes(order.status)) reject('state');
    if (order.splitBills || order.arItemId || order.arMoves?.length) reject('bill_state');
    if (typeof command.exempt!=='boolean') reject('input');
    if (command.exempt) {
      const reason=typeof command.reason==='string'?command.reason.trim():'';if(!reason||reason.length>200)reject('reason');
      order.tourismTaxExempt={reason,at:command.at,actor:command.actor||'local'};
      order.extraCharges=(order.extraCharges||[]).filter(x=>x.taxType!=='tourism');
    } else {
      delete order.tourismTaxExempt;
      if (order.status==='checked_in') postTourismTax(next,order,command);
    }
  } else if (type === 'checkin') {
    if(blocksBackdating(command.date))reject('audited');
    if (order.status !== 'confirmed' || !order.resourceId) reject('state');
    if(order.occupants){prepareStay(next,propertyId,order,{posted:true});if(order.occupants.some(p=>!p.name))reject('occupant_names');}
    // Explicit simulated business date; do not use browser UTC date as property date.
    if (command.date < order.start || command.date >= order.end) reject('date');
    // A prearranged move leaves resourceId pointing to the last room of the stay.
    resource = localUnit(occupiedUnit(order));
    if (!resource) reject('scope');
    const issue=checkinIssue(resource,localUnit(unitOn(order,inventoryDay)));
    if(issue)reject(issue);
    if (tourismTaxStatus(next,order)==='unknown') reject('tourism_country');
    order.status = 'checked_in';
    postTourismTax(next,order,command);
    if(order.ratePlanCode){
      // Check-in grants every line for a night atomically. Count issued dates
      // even after redemption, undo or a move away and back to the same night.
      const issued=new Set((next.operationsHistory||[]).filter(r=>r.propertyId===propertyId&&
        r.type==='meal_grant'&&r.orderId===order.id&&r.planIncluded).map(r=>r.usageDate));
      // Only a legacy first issue may consult the current plan. Its terms may
      // have changed since a previous issue, and an empty snapshot means no meals.
      const booked=order.planInclusions??(issued.size?[]:
        (next.ratePlans||[]).find(p=>p.propertyId===propertyId&&p.code===order.ratePlanCode)?.inclusions);
      const missing=booked?.length?stayDays(order.start,order.end).filter(date=>!issued.has(date)):[];
      const inclusions=missing.length?planMealSnapshot(next,propertyId,booked):[];
      const guests=Math.max(1,(order.adults||0)+(order.children||0));let n=0;
      for(const d of missing)for(const inc of inclusions){
        changeOperations(next,{type:'meal_grant',propertyId,id:`${command.id}-meal-${++n}`,at:command.at,actor:command.actor,orderId:order.id,mealId:inc.mealId,usageDate:d,quantity:inc.quantity*(inc.per==='guest'?guests:1)});
        const grant=next.operationsHistory.at(-1);
        grant.planIncluded=true;
        grant.name=order.planMealNames?.[inc.mealId]||grant.name;
      }
    }
  } else if (type === 'checkout') {
    if (order.status !== 'checked_in' || command.date < order.start || order.hourly && command.date!==order.start) reject('date');
    // Resolve before releasing unused nights. A move effective today can be
    // trimmed from the billed segments without changing the actual exit room.
    const departureUnit=localUnit(occupiedUnit(order));
    if(!departureUnit)reject('state');
    if(!order.hourly&&command.date<order.end){
      if(command.confirmed!==true||!['keep','recompute','half','day'].includes(command.earlyChoice))reject('early_checkout');
      if(order.folioClosed||order.splitBills||order.arMoves?.length||order.folioTransfers?.length)reject('bill_state');
      // A forced audit can pass the scheduled departure while the stay remains
      // in house. Those closed nights must still be protected from repricing.
      if(lastClosed&&order.start<=lastClosed)reject('audited');
      const rates=order.nightlyRates||stayDays(order.start,order.end).map(date=>({date,amount:order.nightly||0}));
      const effectiveEnd=command.date===order.start?nextDay(order.start):command.date;
      const retained=rates.filter(r=>r.date<effectiveEnd),removed=rates.filter(r=>r.date>=effectiveEnd).reduce((n,r)=>n+r.amount,0);
      // half/day: reference-style early-departure fee, half or one full night of the first released night.
      const firstRemoved=rates.find(r=>r.date>=effectiveEnd)?.amount||0;
      const extra=command.earlyChoice==='keep'?removed:command.earlyChoice==='day'?firstRemoved:command.earlyChoice==='half'?Math.round(firstRemoved/2):0;
      if(extra)retained[retained.length-1].amount+=extra;
      order.earlyDeparture={originalEnd:order.end,date:command.date,choice:command.earlyChoice,retainedAmount:extra,at:command.at};
      order.end=effectiveEnd;order.nightlyRates=retained;
      if(order.roomSegments)order.roomSegments=order.roomSegments.filter(p=>p.start<effectiveEnd).map(p=>({...p,end:p.end>effectiveEnd?effectiveEnd:p.end}));
    }
    const balance = folio(order);
    if (balance.due !== 0 || balance.deposit !== 0 || order.splitBills?.some(b=>b.charge!==b.paid+(b.arAmount||0))) reject('balance');
    order.status = 'checked_out';order.completedAt=command.at;
    const late=lateCheckoutMinutes(next,propertyId,order,command.at,command.date);if(late)order.lateCheckout={minutes:late,at:command.at};
    order.resourceId=departureUnit.id;
    setCleaning(next,departureUnit,'dirty');
  } else if (['bulk_clean','bulk_block','bulk_unblock'].includes(type)) {
    if (!Array.isArray(command.resourceIds) || !command.resourceIds.length || command.resourceIds.length>100 || new Set(command.resourceIds).size!==command.resourceIds.length) reject('input');
    const selected=command.resourceIds.map(id=>next.resources.find(r=>r.id===id&&r.propertyId===propertyId));
    if(selected.some(r=>!r))reject('scope');
    if(type==='bulk_clean'){
      if(!['clean','dirty'].includes(command.cleaning))reject('input');
      // Array.some also passes its index. Use the operation day for every room.
      if(selected.some(target=>inHouse(target)))reject('occupied');
      // 脏 / 净房备注: kept on the room with the change; required when the front-desk switch is on.
      const note=typeof command.note==='string'?command.note.trim():'';if(note.length>200)reject('input');
      if(frontDeskRules(next,propertyId).cleaningNote&&!note)reject('cleaning_note');
      selected.forEach(r=>{setCleaning(next,r,command.cleaning);if(note){r.cleaningNote=note;r.cleaningNoteAt=command.at;}});
    }else{
      const periods=blockPeriods(command);
      const atoms=[...new Set(selected.flatMap(r=>r.atoms))];
      if(type==='bulk_block'){
        const detail=operationalBlock(command);
        // Never displace an in-house guest, including when their planned departure is overdue.
        if(inHouse({atoms}))reject('occupied');
        for(const [index,period] of periods.entries()){
          const id=index===0?command.id:command.id+'-period-'+index;
          next.blocks.push({id,propertyId,atoms,...period,...detail});
        }
      }else{
        // Release only selected atoms during the requested range. Preserve other dates/atoms.
        const blockIds=command.blockIds;
        if(blockIds!==undefined&&(!Array.isArray(blockIds)||!blockIds.length||new Set(blockIds).size!==blockIds.length||blockIds.some(id=>!next.blocks.some(b=>b.id===id&&b.propertyId===propertyId))))reject('scope');
        next.blocks=next.blocks.flatMap((b,index)=>{
          if(b.propertyId!==propertyId||blockIds&&!blockIds.includes(b.id)||b.end<=command.start||b.start>=command.end||!b.atoms.some(a=>atoms.includes(a)))return [b];
          if(b.icalImportId)reject('input');
          const parts=[],remaining=b.atoms.filter(a=>!atoms.includes(a));
          if(remaining.length)parts.push({...b,id:`${command.id}-${index}-other`,atoms:remaining});
          const hit=b.atoms.filter(a=>atoms.includes(a));
          if(b.start<command.start)parts.push({...b,id:`${command.id}-${index}-before`,atoms:hit,end:command.start});
          if(b.end>command.end)parts.push({...b,id:`${command.id}-${index}-after`,atoms:hit,start:command.end});
          return parts;
        });
      }
    }
  } else if (businessDayActions.includes(type)) {
    try { next = applyBusinessDay(next, command, reject, { isBoxed }); }
    catch (e) { if (e instanceof BusinessDayError) reject(e.message); throw e; }
  } else if (type === 'clean') {
    if (!resource || inHouse(resource)) reject('occupied');
    setCleaning(next, resource, 'clean');
  } else if (type === 'block') {
    if (!resource) reject('scope');
    validRange(command.start,command.end);
    if(inHouse(resource))reject('occupied');
    next.blocks.push({ id: command.id, propertyId, atoms: resource.atoms, start: command.start, end: command.end, ...operationalBlock(command) });
  } else if (type === 'unblock') {
    const block = next.blocks.find(b => b.id === command.blockId && b.propertyId === propertyId);
    if (!block) reject('scope');
    if(block.icalImportId)reject('input'); // Imported holds require reasoned whole-import revocation.
    next.blocks = next.blocks.filter(b => b !== block);
  } else if (![...smartLockActions,'purge_test_orders','notice_severity_save','notice_rule_save'].includes(type)) reject('input');
  // The front desk may still be posting to yesterday. In addition to
  // both desk dates, protect the physical room used now in Kuala Lumpur.
  // This does not advance the business day or move a charge to another day.
  if(order?.status==='checked_in'&&['checkin','undo_checkout','assign'].includes(type)){
    const today=localDay(command.at);
    if(today>=order.start&&today!==operationDay&&today!==inventoryDay&&
       inHouseConflicts(next,propertyId,today).has(order.id))reject('occupied');
  }
  const changing=type==='assign'&&!walkInAssignment||type==='restore_cancel'||
    type==='edit'&&(order.start!==stayBefore.start||order.end!==stayBefore.end);
  const prior=changing&&state.orders.find(o=>o.propertyId===propertyId&&o.id===order.id);
  preview(changing?guardedChange(next,propertyId,prior,order,inventoryDay):next,propertyId);
  if(type==='cancel')return next; // per-stay reception and audit records already added
  const statusRows=roomStatusRows(state,next,command);
  const movedTo = next.orders.find(o => o.propertyId === propertyId && o.id === (order?.id || command.id)) || null;
  if(['create','create_reservation','create_hourly','checkin','checkout','undo_checkin','undo_checkout','restore_cancel'].includes(type)){
    const record={id:command.id,propertyId,type,at:command.at,actor:command.actor||'local',postingBusinessDate:next.businessDate||null,orderId:order?.id||(['create','create_hourly'].includes(type)?command.id:null),reservationId:type==='create_reservation'?command.id:null};
    (next.receptionHistory??=[]).push(record);
  }
  next.audit.unshift({ id: command.id || `${command.at}-${next.audit.length}`, propertyId, type, postingBusinessDate:next.businessDate||null, orderId: order?.id || null, resourceId: resource?.id || null, resourceIds: command.resourceIds, cleaning:command.cleaning, actor: command.actor || 'local',
    ...(stayBefore || ['create','box_stays','restore_stays'].includes(type) ? { stayChange:{ before:stayBefore,
      after:['box_stays','restore_stays'].includes(type) ? null : staySnapshot(movedTo),
      reason: typeof command.reason === 'string' ? command.reason.trim() : null } } : {}),
    ...(businessDayActions.includes(type)?{businessDate:next.businessDate,closedDate:command.type==='night_audit'?next.nightAudits.at(-1).businessDate:null}:{}),
    ...(['directory_entry_save','customer_tag_set'].includes(type)?{directoryChange:type==='directory_entry_save'?next.directoryHistory.at(-1):next.customerTagHistory.at(-1)}:{}),
    ...(operationsActions.includes(type)?{operationsChange:next.operationsHistory.at(-1)}:{}),
    ...(deskActions.includes(type)?{deskChange:next.deskHistory.at(-1)}:{}),
    ...(completionActions.includes(type)?{completionChange:next.completionHistory.at(-1)}:{}),
    ...(type==='memo_save'?{memoChange:next.memoHistory.at(-1)}:{}),
    ...(type==='transfer_folio_credit'?{reservationId:command.reservationId,fromId:command.fromId,toId:command.toId,amount:next.orders.find(o=>o.id===command.toId)?.folioTransfers?.at(-1)?.amount,reverses:command.reverses,reason:command.reason.trim()}:{}),
    ...(type==='undo_reservation_payment'?{reservationId:command.reservationId,reversesBatchId:command.batchId,reason:command.reason.trim()}:{}),
    ...(type==='payment'&&command.lines?{cashierBatchId:command.id,
      lines:order.transactions.slice(-command.lines.length).map(({id,kind,method,amount,billId})=>({id,kind,method,amount,...(billId?{billId}:{})}))}:{}),
    ...(type==='payment_reservation'?{reservationId:command.reservationId,amount:command.amount,method:command.method,allocations:command.allocations.map(({orderId,amount})=>({orderId,amount}))}:{}),
    ...(handledAuditOrders?{handledAuditOrders}:{}),
    ...(statusRows.length?{roomStatusRows:statusRows}:{}),
    ...(batchActions.includes(type)?{batchChange:{recordId:command.id,businessDate:next.businessDate}}:{}),
    ...(settledStayIds?{reservationId:command.reservationId,settledStayIds}:{}),
    ...(type==='commission_save'&&command.correction===true?{commissionCorrection:order.commissionCorrections.at(-1)}:{}),
    ...(type==='commission_save'?{commissionChange:{before:commissionBefore,after:order?.commission||null}}:{}), at: command.at });
  return next;
}

const text = (value, max) => { if(typeof value !== 'string' || value.length > max) reject('input'); return value; };
const money = value => { if (!Number.isSafeInteger(value) || value < 0 || value > 100000000) reject('amount'); return value; };
export const validSource = value => { if (!['direct','walkin','booking','airbnb','agoda','tripcom','expedia','traveloka','tiket','bookingengine','chinesesite','rednote','neppan','hostelworld','tujia','vrbo','xiaozhu','temairazu','rakuten','klook','other'].includes(value)) reject('input'); return value; };
function saveDisplayPreferences(state, {propertyId, preferences}) {
  const property = state.properties.find(row => row.id === propertyId);
  const fields = ['groups','roomTypeOrder','roomOrder','groupOrder','payments','channels','advanceCard','frontDeskRules','taxes','printing','invoicing'];
  const record = value => value !== null && typeof value === 'object' && !Array.isArray(value);
  if (!record(preferences) || !Object.keys(preferences).length || Object.keys(preferences).some(key => !fields.includes(key))) reject('input');
  const next = {...property.displayPreferences};
  const roomIds = new Set(state.physicalRooms.filter(row => row.propertyId === propertyId).map(row => row.id));
  const typeIds = new Set(state.roomTypes.filter(row => row.propertyId === propertyId).map(row => row.id));
  const order = (value, allowed) => {
    if (!Array.isArray(value) || value.length > allowed.size || new Set(value).size !== value.length || value.some(id => !allowed.has(id))) reject('input');
    return [...value];
  };
  if (Object.hasOwn(preferences,'groups')) {
    if (!Array.isArray(preferences.groups) || preferences.groups.length > 200) reject('input');
    const usedIds = new Set(), usedRooms = new Set();
    next.groups = preferences.groups.map(group => {
      if (!record(group) || typeof group.id !== 'string' || !/^[A-Za-z0-9_-]{1,80}$/.test(group.id) || usedIds.has(group.id)) reject('input');
      const name = text(group.name,80).trim();
      if (!name) reject('input');
      const members = order(group.roomIds,roomIds);
      if (members.some(id => usedRooms.has(id))) reject('input');
      usedIds.add(group.id);
      members.forEach(id => usedRooms.add(id));
      return {id:group.id,name,roomIds:members};
    });
    if (next.groupOrder) next.groupOrder = next.groupOrder.filter(id => usedIds.has(id));
  }
  const groupIds = new Set((next.groups || []).map(group => group.id));
  for (const [field,allowed] of [['roomTypeOrder',typeIds],['roomOrder',roomIds],['groupOrder',groupIds]]) {
    if (Object.hasOwn(preferences,field)) next[field] = order(preferences[field],allowed);
  }
  for (const field of ['payments','channels']) {
    if (!Object.hasOwn(preferences,field)) continue;
    const entries = preferences[field];
    if (!Array.isArray(entries) || entries.length > 40) reject('input');
    const ids = new Set();
    next[field] = entries.map(entry => {
      if (!record(entry) || typeof entry.enabled !== 'boolean' || ids.has(entry.id)) reject('input');
      if (field === 'payments') {
        if (!['cash','bank','card','ota'].includes(entry.id)) reject('input');
      } else validSource(entry.id);
      ids.add(entry.id);
      return {id:entry.id,enabled:entry.enabled};
    });
  }
  if (Object.hasOwn(preferences,'advanceCard')) {
    const {advanceCard} = preferences;
    if (!record(advanceCard) || typeof advanceCard.enabled !== 'boolean') reject('input');
    const {enabled,minutes} = advanceCard;
    if (enabled && (!Number.isInteger(minutes) || minutes < 0 || minutes > 1440)) reject('input');
    next.advanceCard = {enabled,minutes:enabled ? minutes : 0};
  }
  // 前台设置 · 功能开关 (reference): each switch is a plain boolean.
  if (Object.hasOwn(preferences,'frontDeskRules')) {
    const rules=preferences.frontDeskRules,keys=['blockDirtyCheckin','stayoverDirty','channelOrderNo','cleaningNote','closedInMetrics','hourlyAsNight','lateCheckoutMinutes'];
    if (!record(rules) || Object.keys(rules).some(k=>!keys.includes(k)) || Object.entries(rules).some(([k,v])=>k==='lateCheckoutMinutes'?!Number.isInteger(v)||v<0||v>720:typeof v!=='boolean')) reject('input');
    next.frontDeskRules = {...(next.frontDeskRules||{}),...rules};
  }
  // 税费设置: service tax (SST) and Malaysia tourism tax. Rates are configurable so the
  // same system can be sold to properties with different obligations.
  if (Object.hasOwn(preferences,'taxes')) {
    const t=preferences.taxes;if(!record(t))reject('input');
    const out={...(next.taxes||{})};
    if(Object.hasOwn(t,'sst')){const v=t.sst;if(!record(v)||typeof v.enabled!=='boolean'||!Number.isInteger(v.rateBp)||v.rateBp<0||v.rateBp>3000||!['included','added'].includes(v.mode)||typeof v.registrationNo!=='string'||v.registrationNo.length>40)reject('input');out.sst={enabled:v.enabled,rateBp:v.rateBp,mode:v.mode,registrationNo:v.registrationNo.trim()};}
    if(Object.hasOwn(t,'tourism')){const v=t.tourism;if(!record(v)||typeof v.enabled!=='boolean'||!Number.isSafeInteger(v.amount)||v.amount<0||v.amount>100000||!Array.isArray(v.exemptCountries)||v.exemptCountries.length>20||v.exemptCountries.some(c=>!/^[A-Z]{2}$/.test(c))||!Array.isArray(v.platformCollected)||v.platformCollected.length>40)reject('input');v.platformCollected.forEach(validSource);out.tourism={enabled:v.enabled,amount:v.amount,exemptCountries:[...new Set(v.exemptCountries)],platformCollected:[...new Set(v.platformCollected)]};}
    next.taxes=out;
  }
  // 打印设置: paper size, header / footer, and per-document copies and auto-open.
  if (Object.hasOwn(preferences,'printing')) {
    const v=preferences.printing,plain=(x,max)=>{if(typeof x!=='string'||x.length>max||/[<>]/.test(x))reject('input');return x.trim();};
    if(!record(v)||!printPapers.includes(v.paper)||typeof v.showSignature!=='boolean'||!record(v.documents)||Object.keys(v.documents).some(k=>!printDocuments.includes(k)))reject('input');
    const documents={};
    for(const [k,d] of Object.entries(v.documents)){if(!record(d)||!Number.isInteger(d.copies)||d.copies<1||d.copies>5||typeof d.auto!=='boolean')reject('input');documents[k]={copies:d.copies,auto:d.auto};}
    next.printing={paper:v.paper,header:plain(v.header,200),footer:plain(v.footer,500),showSignature:v.showSignature,documents:{...(next.printing?.documents||{}),...documents}};
  }
  // 发票设置: seller details on the invoice and how invoice numbers are generated.
  if (Object.hasOwn(preferences,'invoicing')) {
    const v=preferences.invoicing,plain=(x,max)=>{if(typeof x!=='string'||x.length>max||/[<>]/.test(x))reject('input');return x.trim();};
    if(!record(v)||typeof v.enabled!=='boolean'||typeof v.resetYearly!=='boolean'||typeof v.showTax!=='boolean')reject('input');
    if(typeof v.prefix!=='string'||!/^[A-Za-z0-9-]{0,12}$/.test(v.prefix)||!Number.isInteger(v.digits)||v.digits<3||v.digits>10||!Number.isSafeInteger(v.startNumber)||v.startNumber<1||v.startNumber>99999999)reject('input');
    const out={enabled:v.enabled,sellerName:plain(v.sellerName,120),companyNo:plain(v.companyNo,40),taxNo:plain(v.taxNo,40),address:plain(v.address,300),phone:plain(v.phone,40),email:plain(v.email,120),prefix:v.prefix.toUpperCase(),digits:v.digits,startNumber:v.startNumber,resetYearly:v.resetYearly,showTax:v.showTax,notes:plain(v.notes,500)};
    if(out.enabled&&!out.sellerName)reject('invoice_seller');
    next.invoicing=out;
  }
  property.displayPreferences = next;
}
export const printPapers=['A4','A5','80mm','58mm'];
export const printDocuments=['registration','bill','receipt','invoice'];
export function printSettings(state,propertyId){const v=state.properties?.find(p=>p.id===propertyId)?.displayPreferences?.printing||{};const documents={};for(const k of printDocuments)documents[k]={copies:1,auto:false,...(v.documents?.[k]||{})};return {paper:'A4',header:'',footer:'',showSignature:true,...v,documents};}
export function invoiceSettings(state,propertyId){const v=state.properties?.find(p=>p.id===propertyId)?.displayPreferences?.invoicing||{};return {enabled:false,sellerName:'',companyNo:'',taxNo:'',address:'',phone:'',email:'',prefix:'INV',digits:5,startNumber:1,resetYearly:true,showTax:true,notes:'',...v};}
// 发票: issued invoices live in the operations log; a void keeps the original row and its number.
export function invoices(state,propertyId){const rows=state.operationsHistory||[];return rows.filter(r=>r.propertyId===propertyId&&r.type==='invoice_issue').map(r=>{const v=rows.find(x=>x.type==='invoice_void'&&x.invoiceId===r.id&&x.propertyId===propertyId);return {...r,voided:!!v,voidReason:v?.reason||'',voidedAt:v?.at||'',voidedBy:v?.actor||''};});}
export function invoiceNumberFor(settings,seq,year){return settings.prefix+(settings.resetYearly?year+'-':'')+String(seq).padStart(settings.digits,'0');}
export function nextInvoiceNumber(state,propertyId,date){
 const cfg=invoiceSettings(state,propertyId),year=String(date||'').slice(0,4);
 const used=invoices(state,propertyId).filter(r=>r.prefix===cfg.prefix&&(!cfg.resetYearly||r.year===year)&&r.resetYearly===cfg.resetYearly).map(r=>r.seq);
 const seq=Math.max(cfg.startNumber,used.length?Math.max(...used)+1:cfg.startNumber);
 return {seq,year,number:invoiceNumberFor(cfg,seq,year)};
}
// 导入中心: one part of an import runs its rows as ordinary commands, all or nothing.
// The state before the first part is kept so the whole import can be undone, but only
// until any other change happens.
function applyImport(state, c) {
  const propertyId = c.propertyId;
  if (!state.properties?.some(p => p.id === propertyId)) reject('scope');
  const entry = (state.imports || []).find(r => r.id === c.importId);
  if (c.type === 'import_rollback') {
    const undo = state.importUndo;
    if (!undo || undo.importId !== c.importId || undo.propertyId !== propertyId ||
        !entry || entry.rolledBack || entry.propertyId !== propertyId || entry.partsDone !== undo.part)
      reject('import_undo_unavailable');
    const reason = typeof c.reason === 'string' ? c.reason.trim() : '';
    if (!reason || reason.length > 500) reject('reason');
    let restored;
    try { restored = JSON.parse(undo.snapshot); } catch { reject('import_undo_unavailable'); }
    if (!Array.isArray(restored?.properties) || !restored.properties.some(p => p?.id === propertyId) ||
        !Array.isArray(restored.orders) || !Array.isArray(restored.resources)) reject('import_undo_unavailable');
    // An older release could leave its preceding import marker in storage.
    // Only a snapshot already containing those released orders may be used.
    const released = new Set(restored.orders.filter(o => o?.propertyId === propertyId && o.external?.released).map(o => o.id));
    if (state.orders.some(o => o.propertyId === propertyId && o.external?.released && !released.has(o.id)))
      reject('import_undo_unavailable');
    restored.imports = (state.imports || []).map(r => r.id === c.importId ? { ...r, rolledBack: { at: c.at, actor: c.actor || 'local', reason } } : r);
    restored.audit = [{ id: c.id, propertyId, type: c.type, importId: c.importId, actor: c.actor || 'local', at: c.at, reason }, ...(state.audit || [])];
    delete restored.importUndo;
    return restored;
  }
  if (typeof c.importId !== 'string' || !/^[A-Za-z0-9-]{6,64}$/.test(c.importId) || !importKindList.includes(c.kind)) reject('input');
  if (!Number.isInteger(c.part) || !Number.isInteger(c.parts) || c.part < 1 || c.part > c.parts || c.parts > 200) reject('input');
  if (typeof c.fileName !== 'string' || c.fileName.length > 120 || !Array.isArray(c.rows) || !c.rows.length || c.rows.length > 500) reject('input');
  const prior = state.importUndo && state.importUndo.importId === c.importId ? state.importUndo : null;
  if (c.part === 1 && (prior || entry)) reject('duplicate');
  // The undo marker carries the position, the first part owns the file and
  // operator. Older local imports did not always supply an actor.
  if (c.part > 1 && (!prior || prior.propertyId !== propertyId || prior.part !== c.part - 1 ||
      !entry || entry.rolledBack || entry.propertyId !== propertyId || entry.partsDone !== prior.part ||
      entry.parts !== c.parts || entry.kind !== c.kind || entry.fileName !== c.fileName ||
      (entry.actor || 'local') !== (c.actor || 'local'))) reject('import_sequence');
  const clean = { ...state }; delete clean.importUndo;
  const snapshot = prior ? prior.snapshot : JSON.stringify(clean);
  // Merged desk previews have a date per property. A stored property holds
  // its own scalar date. Never take an initialized date from the CSV client.
  const businessDay=Object.hasOwn(state.businessDates||{},propertyId)?state.businessDates[propertyId]:state.businessDate;
  let cur = clean, commands = 0;
  for (const item of c.rows) {
    if (!item || typeof item !== 'object' || !Number.isInteger(item.row) || !Array.isArray(item.commands) || !item.commands.length || item.commands.length > 5) reject('input');
    for (const sub of item.commands) {
      if (!sub || !importSubTypeList.includes(sub.type) || sub.auditOverride !== undefined || (sub.type === 'payment' && Object.hasOwn(sub,'lines')) || typeof sub.id !== 'string' || !sub.id.startsWith(c.importId)) reject('input');
      try {
        // CSV rows are independent stays. Each create checks its reference
        // against the property including earlier rows before posting payments.
        const tagged = Object.hasOwn(sub,'importedChannel');
        if (tagged && (c.kind !== 'bookings' || sub.type !== 'create' || sub.source !== 'other' || sub.importedChannel !== 'Hotels.com')) reject('input');
        if(sub.type==='checkin'&&businessDay!=null){
          const stay=cur.orders.find(o=>o.propertyId===propertyId&&o.id===sub.orderId);
          if(!stay)reject('scope');
          if(!isDate(businessDay)||sub.date!==businessDay||stay.start>businessDay||stay.end<=businessDay)reject('in_house_date');
        }
        cur = apply(cur, { ...sub, propertyId, at: c.at, actor: c.actor || 'local' });
        if (tagged) {
          const created = cur.orders.find(o => o.propertyId === propertyId && o.id === sub.id);
          if (created?.source !== 'other') reject('input');
          created.importedChannel = 'Hotels.com';
        }
      }
      catch (e) { const err = new Error(`import_row:${item.row}:${e.message || 'input'}`); err.code = 'import_row'; throw err; }
      commands++;
    }
  }
  const next = { ...cur };
  const row = entry ? { ...entry, partsDone: c.part, rows: entry.rows + c.rows.length, commands: entry.commands + commands } : { id: c.importId, propertyId, kind: c.kind, fileName: c.fileName, at: c.at, actor: c.actor || 'local', parts: c.parts, partsDone: c.part, rows: c.rows.length, commands };
  next.imports = [...(state.imports || []).filter(r => r.id !== c.importId), row];
  next.importUndo = { importId: c.importId, propertyId, part: c.part, snapshot };
  next.audit = [{ id: c.id, propertyId, type: c.type, importId: c.importId, kind: c.kind, part: c.part, rows: c.rows.length, actor: c.actor || 'local', at: c.at }, ...(cur.audit || [])];
  return next;
}
// 镜像订单在 JOVIAN 里只允许打清洁 / 备忘这类不改订单本身的操作。
// 镜像订单：订单本身（日期、房型、房价、客人、取消）以 SmartOrder 为准，只能在 SmartOrder 改；
// 前台的事（入住、退房、收款、结账、同房型内换房、清洁、备忘）在 JOVIAN 办理，同步不会覆盖。
const externalEditable = ['clean', 'housekeeping_task', 'memo_save', 'inspection_record',
  'checkin', 'checkout', 'undo_checkin', 'undo_checkout', 'payment', 'payment_reservation', 'undo_reservation_payment',
  'settle_bill', 'settle_split', 'settle_unsplit', 'settle_undo', 'transfer_folio_credit', 'tourism_tax_set', 'assign', 'box_stays', 'restore_stays'];
const externalRank = { confirmed: 0, checked_in: 1, checked_out: 2 };
function mirrored(o) { return Boolean(o?.external && !o.external.released); }
const externalStatuses = ['confirmed', 'checked_in', 'checked_out', 'cancelled'];
// 停用 SmartOrder：镜像订单全部转为 JOVIAN 本地订单（保留原订单号作记录），之后同步不再改它们。
function applyExternalRelease(state, c) {
  const next = upgradeBusinessDay(upgradeCatalog(state));
  const propertyId = c.propertyId;
  if (!next.properties.some(p => p.id === propertyId)) reject('scope');
  if (c.provider !== 'smartorder' || c.confirm !== 'RELEASE') reject('input');
  let released = 0;
  next.orders = next.orders.map(o => {
    if (o.propertyId !== propertyId || !mirrored(o) || (o.external.provider || 'smartorder') !== 'smartorder') return o;
    released++;
    return { ...o, locked: false, external: { ...o.external, released: true, releasedAt: c.at } };
  });
  if (!released) reject('external_unchanged');
  // Restoring a pre-release CSV snapshot would turn local orders back into mirrors.
  delete next.importUndo;
  next.externalSyncs = [{ id: c.id, provider: 'smartorder', propertyId, at: c.at, actor: c.actor || 'local', released }, ...(next.externalSyncs || [])].slice(0, 200);
  next.audit = [{ id:c.id, propertyId, type:c.type, provider:c.provider, at:c.at, actor:c.actor||'local', released }, ...(next.audit||[])];
  return next;
}
// A local dated move is authoritative for room assignment. Only the final
// boundary can be extended without guessing how earlier rooms were occupied.
function mergeMirrorSegments(order, merged) {
  const parts = order.roomSegments;
  if (order.start !== merged.start || order.roomTypeId !== merged.roomTypeId ||
      order.productId !== merged.productId || order.gender !== merged.gender ||
      !order.resourceId || order.resourceId !== merged.resourceId ||
      !Array.isArray(parts) || parts.at(-1)?.resourceId !== order.resourceId) reject('segmented_stay');
  let cursor = order.start;
  for (const part of parts) {
    if (!part?.resourceId || part.start !== cursor || !isDate(part.end) || part.end <= cursor ||
        (part.roomTypeId && part.roomTypeId !== merged.roomTypeId)) reject('segmented_stay');
    cursor = part.end;
  }
  const kept = parts.filter(p => p.start < merged.end);
  if (!kept.length || (merged.status === 'checked_in' && kept.length !== parts.length)) reject('segmented_stay');
  kept[kept.length - 1] = { ...kept.at(-1), end: merged.end };
  merged.roomSegments = kept;
  merged.resourceId = kept.at(-1).resourceId;
}
// A provider may supply multiple references for a reservation without identifying
// its individual rooms. Only use those numbers to prevent duplicate claims.
// Recheck here as well as in the translator, before applying any room or receipt.
function incomingReferences(state,c,incoming){
  const raw=c.parentReferences??[];
  const fail=()=>reject('channel_reference_conflict');
  if(!Array.isArray(raw)||raw.length&&c.provider!=='smartorder')fail();
  const clean=value=>{
    if(typeof value!=='string'||value.trim().length>100||/[\u0000-\u001f\u007f]/.test(value))fail();
    return value.trim();
  };
  const refs=new Set(raw.map(clean)),known=new Set(),local=new Map();
  if(refs.has(''))fail();
  const prior=[];
  for(const o of state.orders){
    if(o.propertyId!==c.propertyId)continue;
    const external=o.external;
    if(external&&(external.provider||'smartorder')===c.provider&&external.orderNum===c.orderNum){
      local.set(external.id,o);
      for(const ref of orderReferences(o))known.add(ref);
    }else prior.push(o);
  }
  let source,added=false;
  for(const s of incoming.values()){
    if(!s)reject('input');
    const current=local.get(s.externalId);
    if(current?.external.released)continue;
    const id=clean(s.channelOrderId??'');
    const channel=referenceSource(s,c.provider);
    if(source&&source!==channel)fail();
    source=channel;
    if(!current)added=true;
    if(current?.channelOrderId?.trim()&&current.channelOrderId.trim()!==id)fail();
    if(raw.length&&(!id||!refs.has(id)))fail();
    if(id)refs.add(id);
  }
  // Keep previously observed alternate numbers after a partial source refresh.
  // Their disappearance does not establish that it is safe to sell twice.
  for(const ref of known)refs.add(ref);
  if(refs.size&&source){
    for(const o of prior){
      if(!channelSourcesOverlap(source,referenceSource(o)))continue;
      for(const ref of orderReferences(o))if(refs.has(ref)&&(added||!known.has(ref)))fail();
    }
  }
  return refs.size>1?[...refs].sort():undefined;
}
// Scheduled turnover and real departure are separate. Check the room actually
// occupied on this KL date, including shared beds and the current move segment.
export function inHouseConflicts(state,propertyId,day) {
  const units=new Map(state.resources.filter(r=>r.propertyId===propertyId).map(r=>[r.id,r]));
  const conflicts=new Set(),owners=new Map();
  for(const order of state.orders){
    if(order.propertyId!==propertyId||order.status!=='checked_in')continue;
    const current=order.resourceId&&!isBoxed(order)&&units.get(unitOn(order,day));
    if(!current?.atoms?.length){conflicts.add(order.id);continue;}
    for(const atom of current.atoms){
      if(owners.has(atom)){
        conflicts.add(owners.get(atom));
        conflicts.add(order.id);
      }else owners.set(atom,order.id);
    }
  }
  return conflicts;
}
function applyExternalSync(state, c) {
  const next = upgradeBusinessDay(upgradeCatalog(state));
  if (next.importUndo) delete next.importUndo;
  const propertyId = c.propertyId;
  if (!next.properties.some(p => p.id === propertyId)) reject('scope');
  // provider：smartorder（过渡期镜像）或 nobeds（渠道管理器，正式接 OTA）。
  if (!['smartorder', 'nobeds'].includes(c.provider) || typeof c.orderNum !== 'string' || !/^[A-Za-z0-9_-]{1,64}$/.test(c.orderNum)) reject('input');
  const P = c.provider, label = P === 'nobeds' ? 'Nobeds' : 'SmartOrder', prefix = P === 'nobeds' ? 'nb-' : 'so-';
  if (!Array.isArray(c.stays) || !c.stays.length || c.stays.length > 50) reject('input');
  const incoming = new Map(c.stays.map(row => [row?.externalId, row]));
  if (incoming.size !== c.stays.length) reject('duplicate_stay');
  const parentReferences=incomingReferences(next,c,incoming);
  // The source reports one paid total. Losing even a checked-out sibling
  // would allocate the same payment to the remaining rooms a second time.
  const cancelledInHouse = new Set();
  for (const stay of next.orders) {
    const ref = stay.external;
    if (stay.propertyId !== propertyId || !ref || (ref.provider || 'smartorder') !== P ||
        ref.released || ref.orderNum !== c.orderNum) continue;
    const replacement = incoming.get(ref.id);
    if (!replacement) reject('external_missing_stay');
    if (replacement.status === 'cancelled' && ['checked_in','checked_out'].includes(stay.status))
      cancelledInHouse.add(ref.id);
  }
  const result = { created: [], updated: [], unchanged: [] };
  const arrivals = [];
  let checkSegments = false;
  for (const s of c.stays) {
    if (!s || typeof s.externalId !== 'string' || !s.externalId.startsWith(c.orderNum + ':') || s.externalId.length > 100) reject('input');
    validRange(s.start, s.end);
    if (!externalStatuses.includes(s.status) || !['room','bed','suite'].includes(s.productId) || !['female','male','any'].includes(s.gender)) reject('input');
    const roomType = next.roomTypes.find(t => t.id === s.roomTypeId && t.propertyId === propertyId);
    if (!roomType) reject('scope');
    if (s.resourceId !== null && !next.resources.some(r => r.id === s.resourceId && r.propertyId === propertyId)) reject('scope');
    const days = stayDays(s.start, s.end);
    if (!Array.isArray(s.nightlyRates) || s.nightlyRates.length !== days.length || s.nightlyRates.some((r, i) => !r || r.date !== days[i])) reject('input');
    const nightlyRates = s.nightlyRates.map(r => ({ date: r.date, amount: money(r.amount) }));
    const paid = money(s.paid || 0);
    const clocks={};
    if(P==='smartorder')for(const key of ['arrivalTime','departureTime']){
      if(s[key]==null)continue;
      if(typeof s[key]!=='string'||!/^([01]\d|2[0-3]):[0-5]\d$/.test(s[key]))reject('input');
      clocks[key]=s[key];
    }
    const fields = {
      guest: text(s.guest, 100).trim() || label + ' guest', email: text(s.email || '', 254), phone: text(s.phone || '', 40),
      start: s.start, end: s.end, status: s.status, resourceId: s.resourceId, roomTypeId: roomType.id, productId: s.productId, gender: s.gender,
      ...clocks, nightly: money(s.nightly || 0), nightlyRates, source: validSource(s.source || 'other'), channelOrderId: text(s.channelOrderId || '', 100),
      collection: s.collection === 'channel' ? 'channel' : 'hotel', notes: text(s.notes || '', 2048),
    };
    const external = { provider: P, id: s.externalId, orderNum: c.orderNum, ...(parentReferences?{parentReferences}:{}), channel: text(s.externalChannel || '', 60), room: text(s.externalRoom || '', 40), syncedAt: c.at };
    const payment = paid ? [{ id: `${P === 'nobeds' ? 'nb-' : ''}${s.externalId}-paid`, kind: 'payment', amount: paid, method: P, methodName: label, at: c.at, actor: c.actor || 'local', businessDate: next.businessDate || null, external: true }] : [];
    let order = next.orders.find(o => o.propertyId === propertyId && o.external?.id === s.externalId && (o.external.provider || 'smartorder') === P);
    if (order?.external?.released) { result.unchanged.push(order.id); continue; } // 已转为本地订单，不再跟 SmartOrder
    // A cancellation conflict freezes the whole parent allocation. Record
    // just the warning, including when the upstream totals have gone to zero.
    if (cancelledInHouse.size) {
      if (cancelledInHouse.has(s.externalId) && order.external.conflict !== 'cancelled_after_checkin') {
        order.external.conflict = 'cancelled_after_checkin';
        result.updated.push(order.id);
      } else if (order) result.unchanged.push(order.id);
      continue;
    }
    if (!order) {
      const id = `${prefix}${s.externalId.replace(/[^A-Za-z0-9_-]/g, '-')}`;
      if (next.orders.some(o => o.id === id)) reject('duplicate');
      const box = s.boxed === true && fields.status === 'confirmed'
        ? { inventoryStatus: 'boxed', resourceId: null, inventoryHistory: [{ action: 'boxed', fromResourceId: fields.resourceId, toResourceId: null, at: c.at, actor: c.actor || 'local', reason: label + ' 同步：房间已满，自动放入订单盒子' }] } : {};
      next.orders.push({ id, propertyId, group: '', history: [], locked: false, color: '', country: '', guestLanguage: '', channelNotes: '', ...fields, ...box, transactions: payment, external, createdAt: c.at, createdBy: c.actor || 'local', ...(fields.status === 'cancelled' ? { cancelReason: label + ' 已取消' } : {}) });
      result.created.push(id);
      // NOBEDS supplies a room type only. Its unassigned rows still
      // go through the existing inventory planner, never a guessed room.
      if(fields.status==='checked_in'&&(P==='smartorder'||fields.resourceId))arrivals.push(id);
      continue;
    }
    const before = JSON.stringify([externalMirror(order), (order.transactions || []).filter(t => t.external).map(t => t.amount)]);
    // 合并规则：订单本身跟 SmartOrder；前台已在 JOVIAN 办的事不被覆盖。
    const merged = { ...fields };
    let conflict = null;
    if (order.localRoom && order.roomTypeId === fields.roomTypeId && order.resourceId) merged.resourceId = order.resourceId;
    if (order.inventoryStatus === 'boxed') merged.resourceId = null; // 盒子里的单不占房，同步不把它排回房间
    // A mirror refresh cannot move an occupied room. A front-desk move is
    // explicit and uses the normal assignment rules and audit trail.
    if (order.status === 'checked_in' &&
        (merged.start !== order.start || (merged.arrivalTime && order.arrivalTime && merged.arrivalTime !== order.arrivalTime) ||
         merged.roomTypeId !== order.roomTypeId || (order.resourceId && merged.resourceId !== order.resourceId)))
      reject('external_in_house');
    if (fields.status === 'cancelled') {
      if (order.status === 'checked_in' || order.status === 'checked_out') { merged.status = order.status; conflict = 'cancelled_after_checkin'; }
    } else if (order.status !== 'cancelled' && (externalRank[order.status] ?? 0) > (externalRank[fields.status] ?? 0)) merged.status = order.status;
    if (order.roomSegments?.length && !isBoxed(order) && ['confirmed','checked_in'].includes(merged.status)) {
      mergeMirrorSegments(order, merged);
      checkSegments = true;
    }
    const priorPayments = (order.transactions || []).filter(t => t.external);
    const samePayment = priorPayments.length === payment.length && payment.every((t,i) =>
      priorPayments[i].id === t.id && priorPayments[i].amount === t.amount);
    // The local front desk owns the same protected folio and closed nights
    // irrespective of which channel supplied the reservation.
    {
      const protectedBill = order.folioClosed || order.splitBills || order.arItemId ||
        order.arMoves?.length || order.folioTransfers?.length;
      const cancelled = (merged.status === 'cancelled') !== (order.status === 'cancelled');
      const changedTerms = ['start','end','nightly','source','collection','roomTypeId','productId'].some(k => merged[k] !== order[k]);
      if (protectedBill && (!samePayment || cancelled || changedTerms ||
          JSON.stringify(order.nightlyRates) !== JSON.stringify(merged.nightlyRates))) reject('external_bill_state');
      if (next.nightAudits.some(record => !record.undone && (!record.propertyId || record.propertyId === propertyId))) {
        const frozen = rates => rates.filter(r => r.date < next.businessDate).map(r => [r.date,r.amount]);
        const prior = frozen(order.nightlyRates || []);
        if (JSON.stringify(prior) !== JSON.stringify(frozen(merged.nightlyRates)) ||
            (prior.length && (cancelled || merged.source !== order.source))) reject('audited');
      }
    }
    if(merged.status==='checked_in'&&(P==='smartorder'||merged.resourceId)&&
       (order.status!=='checked_in'||order.resourceId!==merged.resourceId))arrivals.push(order.id);
    Object.assign(order, merged, { external: { ...order.external, ...external, conflict } });
    if (!conflict) delete order.external.conflict;
    // A metadata-only refresh must preserve the original business date,
    // operator, transaction order and receipt, even after a night audit.
    if (!samePayment)
      order.transactions = [...(order.transactions || []).filter(t => !t.external), ...payment.map(t => ({ ...t, at: (order.transactions || []).find(x => x.id === t.id && x.amount === t.amount)?.at || t.at }))];
    if (order.status === 'cancelled') order.cancelReason ??= label + ' 已取消'; else delete order.cancelReason;
    if (order.status === 'checked_out') order.completedAt ??= c.at;
    const after = JSON.stringify([externalMirror(order), payment.map(t => t.amount)]);
    (before === after ? result.unchanged : result.updated).push(order.id);
  }
  const changed = result.created.length + result.updated.length;
  // 没有任何变化就不推进版本、不写审计：定时同步大多数时候应当是"无事发生"。
  if (!changed) reject('external_unchanged');
  // Validate the final sibling set atomically. Existing unrelated anomalies
  // remain visible for review without invalidating a safe arrival elsewhere.
  if(arrivals.length){
    const conflicts=inHouseConflicts(next,propertyId,localDay(c.at)||c.date);
    if(arrivals.some(id=>conflicts.has(id)))reject('external_in_house');
  }
  // Check all siblings together, including any newly occupied nights, before
  // returning a candidate state to either the offline or shared caller.
  if (checkSegments) planCurrentInventory(next, propertyId);
  next.externalSyncs = [{ id: c.id, propertyId, provider: P, orderNum: c.orderNum, runId: typeof c.runId === 'string' ? c.runId.slice(0, 64) : null, at: c.at, created: result.created.length, updated: result.updated.length, unchanged: result.unchanged.length }, ...(next.externalSyncs || [])].slice(0, 200);
  next.audit = [{ id: c.id, propertyId, type: c.type, provider: P, orderNum: c.orderNum, created: result.created, updated: result.updated, changed, actor: c.actor || 'local', at: c.at }, ...(next.audit || [])];
  return next;
}
const externalMirror = o => ({ conflict:o.external?.conflict, parentReferences:o.external?.parentReferences, guest: o.guest, email: o.email, phone: o.phone, arrivalTime:o.arrivalTime, departureTime:o.departureTime, start: o.start, end: o.end, status: o.status, resourceId: o.resourceId, roomSegments: o.roomSegments, roomTypeId: o.roomTypeId, productId: o.productId, gender: o.gender, nightly: o.nightly, nightlyRates: o.nightlyRates, source: o.source, channelOrderId: o.channelOrderId, collection: o.collection, notes: o.notes });
export function externalSyncLog(state, propertyId) { return (state.externalSyncs || []).filter(r => r.propertyId === propertyId); }
const importKindList = ['roomTypes', 'rooms', 'customers', 'corporates', 'bookings'];
const importSubTypeList = ['room_type_save', 'physical_room_save', 'directory_entry_save', 'create', 'payment', 'checkin'];
export function importLog(state, propertyId) { return (state.imports || []).filter(r => r.propertyId === propertyId).slice().reverse().map(r => ({ ...r, undoable: r.undoable ?? (state.importUndo?.importId === r.id && !r.rolledBack) })); }
export function taxSettings(state,propertyId){const t=state.properties?.find(p=>p.id===propertyId)?.displayPreferences?.taxes||{};return {sst:{enabled:false,rateBp:800,mode:'added',registrationNo:'',...(t.sst||{})},tourism:{enabled:false,amount:1000,exemptCountries:['MY'],platformCollected:[],...(t.tourism||{})}};}
// Who owes Malaysia tourism tax on a stay: 'hotel' (we collect), 'platform' (the booking
// channel already collected it), 'exempt' (Malaysian / PR or exempted with a reason), or null when off.
// Contact records can contain the directory code or its displayed name.
// Compare exactly within the configured exemption list. Never rewrite contacts.
const countryDirectoryLabels=new Map();
function matchesExemption(value,codes){
  const lookup=value.toUpperCase();
  return codes.some(code=>{
    if(code===lookup)return true;
    if(!/^[A-Z]{2}$/.test(code)||typeof Intl.DisplayNames!=='function')return false;
    if(!countryDirectoryLabels.has(code)){
      countryDirectoryLabels.set(code,['zh','en','ms'].map(locale=>
        new Intl.DisplayNames([locale],{type:'region',fallback:'none'}).of(code)?.toUpperCase()));
    }
    return countryDirectoryLabels.get(code).includes(lookup);
  });
}
export function tourismTaxStatus(state,order){
 const t=taxSettings(state,order.propertyId).tourism;if(!t.enabled||order.hourly)return null;
 if(order.tourismTaxExempt)return 'exempt';
 const country=String(order.country||'').trim();
 if(!country||matchesExemption(country,t.exemptCountries))return country?'exempt':'unknown';
 const source=(order.id&&state.reservations?.find(r=>r.propertyId===order.propertyId&&r.stayIds?.includes(order.id))?.source)||order.source||'direct';
 return t.platformCollected.includes(source)?'platform':'hotel';
}
export function arrivalTaxQuote(state,order){
 const status=tourismTaxStatus(state,order);
 if(status!=='hotel'||order.extraCharges?.some(x=>x.taxType==='tourism'))return {status,amount:0};
 const nights=Math.round((Date.parse(order.end)-Date.parse(order.start))/86400000);
 const unitAmount=taxSettings(state,order.propertyId).tourism.amount;
 return {status,nights,unitAmount,amount:nights*unitAmount};
}
function postTourismTax(state,order,command){
 const {amount:total,nights,unitAmount:amount}=arrivalTaxQuote(state,order);
 if(!total)return;
 // Check the resulting charge, not check-in itself. An exempt arrival, or
 // one that already has its tax, does not alter the original settlement.
 if(order.folioClosed)reject('folio_closed');
 if(order.splitBills||order.arItemId||order.arMoves?.length)reject('bill_state');
 (order.extraCharges??=[]).push({id:`${command.id}-ttx`,kind:'charge',name:'旅游税 Tourism tax',quantity:nights,unitAmount:amount,businessDate:state.businessDate,at:command.at,actor:command.actor||'local',taxType:'tourism',note:'RM'+(amount/100)+' × '+nights});
}
export function frontDeskRules(state,propertyId){const r=state.properties?.find(p=>p.id===propertyId)?.displayPreferences?.frontDeskRules||{};return {blockDirtyCheckin:r.blockDirtyCheckin===true,stayoverDirty:r.stayoverDirty===true,channelOrderNo:r.channelOrderNo!==false,cleaningNote:r.cleaningNote===true,closedInMetrics:r.closedInMetrics===true,hourlyAsNight:r.hourlyAsNight!==false,lateCheckoutMinutes:Number.isInteger(r.lateCheckoutMinutes)?r.lateCheckoutMinutes:0};}
// 延迟退房判定: minutes past the default check-out time (front-desk settings) on the departure day,
// counted only once the grace period set in the switches has passed. 0 = not late or rule off.
export function lateCheckoutMinutes(state,propertyId,order,at,date){
 const grace=frontDeskRules(state,propertyId).lateCheckoutMinutes;if(!grace||!order||order.hourly||date!==order.end)return 0;
 const instant=Date.parse(at);if(!Number.isFinite(instant))return 0;
 const local=new Date(instant+8*3600000),day=local.toISOString().slice(0,10);if(day!==date)return day>date?24*60:0;
 const time=deskSettings(state,propertyId).frontdesk?.values?.checkoutTime||'12:00',due=Number(time.slice(0,2))*60+Number(time.slice(3,5));
 const now=local.getUTCHours()*60+local.getUTCMinutes();return now>due+grace?now-due:0;
}
function settleFolio(order, command, batchId) {
  const totals=folio(order);
  if(order.folioClosed)reject('folio_closed');
  if(totals.due!==0||totals.deposit!==0)reject('balance');
  order.folioClosed=true;
  (order.folioEvents??=[]).push({
    type:'settle',at:command.at,actor:command.actor||'local',
    charge:totals.charge,paid:totals.paid,deposit:totals.deposit,...(batchId?{batchId}:{})
  });
}
// Reuse the exact amendment rules on a shallow copy. The calculation only
// replaces dates, the base price and (when changed) the nightly array.
export function previewStayAmendment(state,order,command){
  if(order.hourly)reject('hourly_state');
  if(order.folioClosed)reject('folio_closed');
  if(order.splitBills)reject('bill_state');
  const copy={...order};
  amendStayPrice(state,copy,command);
  if(occupiesInventory(copy)&&(copy.start!==order.start||copy.end!==order.end)){
    const pid=order.propertyId;
    const draft={...state,orders:state.orders.map(o=>o.propertyId===pid&&o.id===order.id?copy:o)};
    preview(guardedChange(draft,pid,order,copy,inventoryBusinessDate(state,pid,command.date)),pid);
  }
  return folio(copy);
}
function amendStayPrice(state,order,command){
  const lastClosed=lastAudit(state)?.businessDate;
  if (['checked_out','cancelled'].includes(order.status)) reject('state');
  if (order.status === 'checked_in' && command.start !== order.start) reject('state');
  if(order.roomSegments&&(command.start!==order.start||command.end!==order.end))reject('segmented_stay');
  if(lastClosed&&command.auditOverride!==true&&(
    (command.start!==order.start||command.arrivalTime!==undefined&&command.arrivalTime!==order.arrivalTime)&&command.start<lastClosed||
    (command.end!==order.end||command.departureTime!==undefined&&command.departureTime!==order.departureTime)&&command.end<=lastClosed))reject('audited');
  amendNightlyRates(state,order,command);
  order.start = command.start; order.end = command.end;
  order.nightly = money(command.nightly);
}
function amendNightlyRates(state,order,command) {
  validRange(command.start,command.end);
  const nightly=money(command.nightly);
  const oldDays=stayDays(order.start,order.end);
  const days=stayDays(command.start,command.end);
  const prior=new Map((order.nightlyRates||oldDays.map(date=>({date,amount:order.nightly||0}))).map(row=>[row.date,row.amount]));
  const nextDays=new Set(days);
  const audited=date=>command.auditOverride!==true&&isAudited(state,date);
  if(oldDays.some(date=>audited(date)&&!nextDays.has(date))||days.some(date=>audited(date)&&!prior.has(date)))reject('audited');
  if(command.source!==order.source&&(oldDays.some(audited)||(order.extraCharges||[]).some(row=>audited(row.businessDate))))reject('audited');
  const repricing=nightly!==order.nightly;
  if(repricing&&days.every(audited))reject('audited');
  if(!repricing&&command.start===order.start&&command.end===order.end)return;
  const rates=days.map(date=>({
    date,amount:prior.has(date)&&(audited(date)||!repricing)?prior.get(date):nightly
  }));
  money(rates.reduce((sum,row)=>sum+row.amount,0)+(order.extraCharges||[]).reduce((sum,row)=>sum+signedFolioExtra(row),0));
  order.nightlyRates=rates;
}
function roomChargeFor(order, nights) {
  return order.nightlyRates?order.nightlyRates.reduce((n,r)=>n+r.amount,0):nights*(order.nightly||0);
}
const signedFolioExtra = row => (row.kind==='charge'?1:-1)*row.quantity*row.unitAmount;
export function folio(order) {
  const nights = Math.round((Date.parse(order.end)-Date.parse(order.start))/86400000);
  const roomCharge=roomChargeFor(order,nights);
  const extras=(order.extraCharges||[]).reduce((n,r)=>n+signedFolioExtra(r),0);
  const charge = order.status==='confirmed'&&isBoxed(order)?0:order.finalCharge??roomCharge+extras;
  const transactions = order.transactions || [];
  const sum = kind => transactions.filter(t=>t.kind===kind).reduce((n,t)=>n+t.amount,0);
  const paid = sum('payment')-sum('refund');
  const transferred = (order.arMoves||[]).reduce((sum,row)=>sum+row.amount,0);
  const folioCredit=folioTransferCredit(order);
  return { nights, charge, paid, ...(transferred?{transferred}:{}), ...(folioCredit?{folioCredit}:{}), due: charge-paid-transferred-folioCredit, deposit:sum('deposit_in')-sum('deposit_out') };
}

export function folioTransferCredit(order, include=()=>true) {
  return (order.folioTransfers||[]).filter(entry=>include(entry.businessDate)).reduce((sum,entry)=>sum+entry.amount,0);
}

export function folioSplitLines(order) {
  const totals=folio(order);
  const lines=[
    {key:'room',kind:'room',amount:roomChargeFor(order,totals.nights)},
    ...(order.extraCharges||[]).map((row,index)=>({key:'extra:'+index,kind:row.kind,name:row.name,amount:signedFolioExtra(row)}))
  ].filter(line=>line.amount!==0);
  return lines.length>=2 && lines.every(line=>Number.isSafeInteger(line.amount)) &&
    lines.reduce((sum,line)=>sum+line.amount,0)===totals.charge ? lines : [];
}

// A closure ends on the first open day. Use the same period list for
// review and commit. Never silently widen a filtered request into a range.
export function blockPeriods(command){
  if(command.ranges===undefined&&command.weekdays===undefined){
    validRange(command.start,command.end);
    return [{start:command.start,end:command.end}];
  }
  const {ranges,weekdays}=command;
  if(command.type!=='bulk_block'||command.start!==undefined||command.end!==undefined||
     !Array.isArray(ranges)||!ranges.length||ranges.length>20||
     !Array.isArray(weekdays)||!weekdays.length||weekdays.length>7||
     weekdays.some(n=>!Number.isInteger(n)||n<1||n>7))reject('date_range');
  const selected=new Set(weekdays),nights=new Set();
  for(const range of ranges){
    validRange(range?.start,range?.end);
    for(let time=Date.parse(range.start);time<Date.parse(range.end);time+=86400000){
      if(selected.has(new Date(time).getUTCDay()||7))nights.add(time);
      if(nights.size>366)reject('date_range');
    }
  }
  if(!nights.size)reject('date_range');
  const periods=[];
  for(const time of [...nights].sort((a,b)=>a-b)){
    const start=new Date(time).toISOString().slice(0,10);
    const end=new Date(time+86400000).toISOString().slice(0,10);
    const prior=periods.at(-1);
    if(prior?.end===start)prior.end=end;
    else periods.push({start,end});
  }
  return periods;
}
function validRange(start,end){
  const valid=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v+'T00:00:00Z'))&&new Date(v+'T00:00:00Z').toISOString().slice(0,10)===v;
  if(!valid(start)||!valid(end)||end<=start||(Date.parse(end)-Date.parse(start))/86400000>366)reject('date_range');
}
function guestFields(command,prior={}){
  const fields={};
  for(const [name,max] of Object.entries({email:254,phone:40,country:80,guestLanguage:40,channelOrderId:100,channelNotes:2000}))fields[name]=text(command[name]??prior[name]??'',max);
  if(fields.email&&fields.email!==prior.email&&!validContactEmail(fields.email))reject('invalid_email');
  fields.color=command.color??prior.color??'';
  if(!['','peach','blue','green','violet'].includes(fields.color))reject('input');
  // Who collects the guest's money: the hotel itself or the channel (OTA prepaid / virtual card).
  fields.collection=command.collection??prior.collection??'hotel';
  if(!['hotel','channel'].includes(fields.collection))reject('input');
  return fields;
}

function changeSplitBills(order, command) {
  const {type,id,at,billId} = command;
  const event = {type,id,at,actor:command.actor || 'local'};
  const totals = folio(order);
  if (type === 'settle_split') {
    if (order.splitBills || order.folioClosed || order.folioTransfers?.length || isBoxed(order)) reject('bill_state');
    if (!Array.isArray(command.bills) || command.bills.length < 2 || command.bills.length > 20) reject('bill_total');
    const byLine = command.mode === 'lines';
    if (command.mode !== undefined && !byLine) reject('bill_total');
    const remaining = new Map(byLine ? folioSplitLines(order).map(line=>[line.key,line]) : []);
    const bills = command.bills.map((row, index) => {
      const label = text(row?.label,120).trim();
      if (!label) reject('bill_total');
      if (byLine && (!Array.isArray(row.lineKeys)||!row.lineKeys.length)) reject('bill_total');
      const lines = byLine ? row.lineKeys.map(key=>{
        const line=remaining.get(key);
        if (!line) reject('bill_total');
        remaining.delete(key);
        return line;
      }) : null;
      const charge=lines ? lines.reduce((sum,line)=>sum+line.amount,0) : row.charge;
      if (lines && charge<0) reject('bill_total');
      return {id:id+':'+index,label,charge:money(charge),paid:money(row.paid),closedBy:null,...(lines?{lines}:{})};
    });
    if (remaining.size || bills.reduce((sum,b) => sum+b.charge,0) !== totals.charge ||
        bills.reduce((sum,b) => sum+b.paid,0) !== totals.paid) reject('bill_total');
    order.splitBills = bills;
    event.bills = structuredClone(bills);
  } else {
    if (!order.splitBills) reject('bill_state');
    if (type === 'settle_unsplit') {
      if (order.splitBills.some(b => b.closedBy)) reject('bill_state');
      event.reason = text(command.reason || '',500).trim();
      if (!event.reason) reject('reason');
      event.bills = order.splitBills;
      delete order.splitBills;
    } else {
      const bill = order.splitBills.find(b => b.id === billId);
      if (!bill) reject('bill_state');
      event.billId = bill.id;
      if (type === 'settle_bill') {
        if (bill.closedBy) reject('bill_state');
        if (bill.charge !== bill.paid || totals.deposit !== 0) reject('balance');
        bill.closedBy = id;
        event.charge = bill.charge;
        event.paid = bill.paid;
      } else {
        if (!bill.closedBy) reject('bill_state');
        if (bill.arItemId) reject('ar_state');
        event.reason = text(command.reason || '',500).trim();
        if (!event.reason) reject('reason');
        event.reverses = bill.closedBy;
        bill.closedBy = null;
      }
    }
  }
  order.folioClosed = Boolean(order.splitBills?.every(b => b.closedBy));
  (order.folioEvents ??= []).push(event);
}

function changeReceivables(state, order, command) {
  const {id,propertyId,accountId,at} = command;
  const businessDate = state.businessDate;
  const correction=command.type==='ar_close_month'&&command.periodId!==undefined;
  const type=correction?'ar_adjust':command.type;
  if(type==='ar_close_month'){closeReceivableMonth(state,command);return;}
  const last=(state.arPeriods||[]).filter(row=>row.propertyId===propertyId).at(-1);
  if(last && type!=='ar_account_save' && businessDate<=last.to)reject('ar_period');
  const accounts = state.arAccounts ??= [];
  const items = state.arItems ??= [];
  const events = state.arEvents ??= [];
  const account = accounts.find(a=>a.id===accountId&&a.propertyId===propertyId);
  const event = {id,type,propertyId,accountId,at,businessDate,actor:command.actor||'local'};
  const reason = () => {
    const value = text(command.reason||'',500).trim();
    if (!value) reject('reason');
    return value;
  };
  if (type === 'ar_account_save') {
    const name = text(command.name,120).trim();
    if (!name || accounts.some(a=>a.propertyId===propertyId&&a.id!==accountId&&a.name.toLowerCase()===name.toLowerCase())) reject('ar_input');
    if (accountId && !account) reject('scope');
    event.accountId = account?.id || id;
    event.before = account?.name ?? null;
    event.name = name;
    if (account) account.name = name;
    else accounts.push({id,propertyId,name});
  } else {
    if (!account) reject('scope');
    if (!isDate(businessDate)) reject('ar_business_date');
    const item = items.find(x=>x.id===command.itemId&&x.accountId===accountId&&x.propertyId===propertyId&&!x.reversedBy);
    if(correction){
      const period=(state.arPeriods||[]).find(row=>row.propertyId===propertyId&&row.id===command.periodId);
      if(!period||!period.balances.some(row=>row.accountId===accountId))reject('ar_period');
      if(command.direction==='credit'&&(!item||item.businessDate>period.to))reject('ar_state');
      Object.assign(event,{correctsPeriodId:period.id,correctsMonth:period.month});
    }
    if (type === 'ar_post') {
      if (order.folioClosed || order.status!=='cancelled'&&order.end>businessDate || !isDate(command.dueDate) || command.dueDate<businessDate) reject('ar_state');
      const totals = folio(order);
      const bill = order.splitBills?.find(b=>b.id===command.billId);
      if (order.splitBills ? !bill || bill.closedBy : Boolean(command.billId)) reject('bill_state');
      const amount = bill ? bill.charge-bill.paid : totals.due;
      if (totals.deposit!==0 || amount<=0) reject('balance');
      money(amount);
      const target = bill || order;
      target.arItemId = id;
      if (bill) { bill.closedBy=id; bill.arAmount=amount; }
      order.folioClosed = bill ? order.splitBills.every(b=>b.closedBy) : true;
      (order.arMoves ??= []).push({id,amount,businessDate});
      (order.folioEvents ??= []).push({id,type,at,actor:event.actor,billId:bill?.id,amount});
      items.push({id,propertyId,accountId,orderId:order.id,billId:bill?.id||null,dueDate:command.dueDate,businessDate,amount,open:amount});
      Object.assign(event,{itemId:id,orderId:order.id,billId:bill?.id,amount,dueDate:command.dueDate});
    } else if (type === 'ar_adjust') {
      const amount=money(command.amount);
      const direction=command.direction;
      if(!amount||!['debit','credit'].includes(direction))reject('ar_input');
      Object.assign(event,{direction,reason:reason(),amount:direction==='debit'?amount:-amount});
      if(direction==='debit'){
        if(!isDate(command.dueDate)||command.dueDate<businessDate)reject('ar_input');
        const row={id,propertyId,accountId,orderId:null,origin:'adjustment',businessDate,dueDate:command.dueDate,amount,open:amount};
        items.push(row);
        Object.assign(event,{itemId:id,dueDate:row.dueDate});
      }else{
        if(!item||amount>item.open)reject('ar_state');
        item.open-=amount;
        event.itemId=item.id;
      }
    } else if (type === 'ar_undo_adjust') {
      const original=events.find(e=>e.id===command.adjustmentId&&e.type==='ar_adjust'&&e.accountId===accountId&&e.propertyId===propertyId);
      if(!original||original.correctsPeriodId||events.some(e=>e.type===type&&e.reverses===original.id))reject('ar_state');
      const target=items.find(x=>x.id===original.itemId&&x.accountId===accountId&&x.propertyId===propertyId&&!x.reversedBy);
      if(!target)reject('ar_state');
      event.reason=reason();
      if(original.direction==='debit'){
        if(target.open!==target.amount)reject('ar_state');
        target.open=0;
        target.reversedBy=id;
      }else{
        if(target.open-original.amount>target.amount)reject('ar_state');
        target.open-=original.amount;
      }
      Object.assign(event,{itemId:target.id,direction:original.direction,amount:-original.amount,reverses:original.id});
    } else if (type === 'ar_write_off') {
      const amount = money(command.amount);
      if (!amount || !['cash','bank','card','ota'].includes(command.method)) reject('ar_input');
      const candidates = items.filter(x=>x.propertyId===propertyId&&x.accountId===accountId&&!x.reversedBy&&x.open>0)
        .sort((a,b)=>a.dueDate.localeCompare(b.dueDate)||a.businessDate.localeCompare(b.businessDate)||a.id.localeCompare(b.id));
      let remaining = amount;
      const allocations = command.allocations ?? candidates.flatMap(x=>{
        const used=Math.min(x.open,remaining);
        remaining-=used;
        return used ? [{itemId:x.id,amount:used}] : [];
      });
      if (!Array.isArray(allocations) || !allocations.length || new Set(allocations.map(x=>x?.itemId)).size!==allocations.length) reject('ar_input');
      let allocated=0;
      const resolved=allocations.map(row=>{
        const target=candidates.find(x=>x.id===row.itemId);
        const used=money(row.amount);
        if (!target || !used || used>target.open) reject('ar_state');
        allocated+=used;
        return [target,used];
      });
      if (allocated!==amount) reject('ar_total');
      for(const [target,used] of resolved) target.open-=used;
      Object.assign(event,{amount,method:command.method,reference:text(command.reference||'',120).trim(),allocations:resolved.map(([x,used])=>({itemId:x.id,amount:used}))});
    } else if (type === 'ar_undo_write_off') {
      const receipt=events.find(e=>e.id===command.receiptId&&e.type==='ar_write_off'&&e.propertyId===propertyId&&e.accountId===accountId);
      if (!receipt || events.some(e=>e.type===type&&e.reverses===receipt.id)) reject('ar_state');
      event.reason=reason();
      for(const row of receipt.allocations) {
        const target=items.find(x=>x.id===row.itemId&&x.accountId===accountId&&x.propertyId===propertyId&&!x.reversedBy);
        if (!target || target.open+row.amount>target.amount) reject('ar_state');
        target.open+=row.amount;
      }
      Object.assign(event,{reverses:receipt.id,amount:receipt.amount,method:receipt.method,allocations:receipt.allocations});
    } else if (type === 'ar_transfer' || type === 'ar_undo_post') {
      if (!item || item.origin==='adjustment' || item.open!==item.amount) reject('ar_state');
      Object.assign(event,{itemId:item.id,amount:item.amount,reason:reason()});
      if (type === 'ar_transfer') {
        const target=accounts.find(a=>a.id===command.targetId&&a.propertyId===propertyId&&a.id!==accountId);
        if (!target) reject('scope');
        item.accountId=target.id;
        event.targetId=target.id;
      } else {
        const stay=state.orders.find(o=>o.id===item.orderId&&o.propertyId===propertyId);
        const bill=item.billId&&stay?.splitBills?.find(b=>b.id===item.billId);
        const target=item.billId ? bill : stay;
        if (target?.arItemId!==item.id) reject('ar_state');
        delete target.arItemId;
        if (bill) { delete bill.arAmount; bill.closedBy=null; }
        stay.folioClosed=false;
        stay.arMoves.push({id,amount:-item.amount,businessDate});
        stay.folioEvents.push({id,type,at,actor:event.actor,reverses:item.id,billId:item.billId,amount:-item.amount,reason:event.reason});
        item.open=0;
        item.reversedBy=id;
        event.reverses=item.id;
      }
    } else reject('input');
  }
  events.push(event);
}

export function replayReceivables(state,q) {
  if (!q || !isDate(q.from) || !isDate(q.to) || q.from>q.to) reject('report_input');
  const amount=value=>{if(!Number.isSafeInteger(value))reject('report_amount');return value;};
  const localDay=value=>{const time=Date.parse(value);return Number.isFinite(time)?new Date(time+8*3600000).toISOString().slice(0,10):'';};
  const accounts=new Map(), items=new Map(), opening=new Map();
  const postings=[], allocations=[], receipts=[], adjustments=[];
  const events=(state.arEvents||[]).filter(e=>e.propertyId===q.propertyId);
  const add=(map,key,value)=>map.set(key,(map.get(key)||0)+value);
  for(const event of events){
    const date=event.businessDate||localDay(event.at);
    if(date>q.to)continue;
    const {type,accountId,itemId,orderId,amount:value}=event;
    if(type==='ar_account_save'){accounts.set(accountId,event.name);continue;}
    if(!isDate(date))throw Error('report_input');
    const row={...event,date};
    const inPeriod=date>=q.from;
    const movement=(account,delta)=>{if(!inPeriod)add(opening,account,delta);};
    if(type==='ar_post'){
      items.set(itemId,{itemId,accountId,orderId,dueDate:event.dueDate,open:amount(value)});
      movement(accountId,value);
      if(inPeriod)postings.push(row);
    }else if(type==='ar_adjust'||type==='ar_undo_adjust'){
      const delta=amount(value);
      if(type==='ar_adjust'&&event.direction==='debit'){
        items.set(itemId,{itemId,accountId,orderId:null,dueDate:event.dueDate,open:delta});
      }else{
        const item=items.get(itemId);
        if(!item||item.accountId!==accountId||item.open+delta<0)throw Error('report_amount');
        item.open+=delta;
      }
      movement(accountId,delta);
      if(inPeriod)adjustments.push(row);
    }else if(type==='ar_transfer'){
      const item=items.get(itemId);
      if(!item||item.accountId!==accountId||item.open!==value)throw Error('report_amount');
      item.accountId=event.targetId;
      movement(accountId,-value);
      movement(event.targetId,value);
      if(inPeriod)adjustments.push(row);
    }else if(type==='ar_undo_post'){
      const item=items.get(itemId);
      if(!item||item.accountId!==accountId||item.open!==value)throw Error('report_amount');
      item.open=0;
      movement(accountId,-value);
      if(inPeriod)adjustments.push({...row,amount:-value});
    }else if(type==='ar_write_off'||type==='ar_undo_write_off'){
      const sign=type==='ar_write_off'?1:-1;
      movement(accountId,-sign*amount(value));
      if(inPeriod)receipts.push({...row,amount:sign*value});
      for(const allocation of event.allocations||[]){
        const item=items.get(allocation.itemId);
        if(!item||item.accountId!==accountId)throw Error('report_amount');
        item.open-=sign*amount(allocation.amount);
        if(item.open<0)throw Error('report_amount');
        if(inPeriod)allocations.push({...row,itemId:item.itemId,orderId:item.orderId,amount:sign*allocation.amount});
      }
    }
  }
  const balances=[...accounts].map(([accountId,name])=>{
    const closing=[...items.values()].filter(i=>i.accountId===accountId).reduce((sum,i)=>sum+i.open,0);
    const initial=opening.get(accountId)||0;
    return {accountId,name,opening:initial,change:closing-initial,closing};
  });
  const aging=[...items.values()].filter(i=>i.open>0).map(i=>{
    if(!isDate(i.dueDate))throw Error('report_input');
    const days=Math.round((Date.parse(q.to)-Date.parse(i.dueDate))/86400000);
    const band=days<=0?'arCurrent':days<=30?'arDays30':days<=60?'arDays60':days<=90?'arDays90':'arDaysOver90';
    return {...i,days,band};
  }).sort((a,b)=>a.dueDate.localeCompare(b.dueDate)||a.itemId.localeCompare(b.itemId));
  return {accounts,balances,aging,postings,allocations,receipts,adjustments};
}

function closeReceivableMonth(state,command){
  const {id,propertyId,month,at}=command;
  const from=typeof month==='string'?month+'-01':'';
  if(!isDate(from)||!isDate(state.businessDate))reject('ar_period');
  const end=new Date(from+'T00:00:00Z');
  end.setUTCMonth(end.getUTCMonth()+1,0);
  const to=end.toISOString().slice(0,10);
  const periods=state.arPeriods??=[];
  const prior=periods.filter(row=>row.propertyId===propertyId).at(-1);
  if(to>=state.businessDate||prior&&nextDay(prior.to)!==from)reject('ar_period');
  const report=replayReceivables(state,{propertyId,from,to});
  const balances=report.balances;
  const totals={opening:0,change:0,closing:0};
  for(const row of balances)for(const key of Object.keys(totals))totals[key]+=row[key];
  const corrections=(state.arEvents||[]).filter(event=>event.propertyId===propertyId&&event.correctsPeriodId&&event.businessDate>=from&&event.businessDate<=to);
  periods.push({id,propertyId,month,from,to,at,actor:command.actor||'local',balances,totals,...(corrections.length?{corrections:structuredClone(corrections)}:{})});
}

export function commissionPeriod(entry){
  if(isDate(entry?.period+'-01'))return entry.period;
  const at=Date.parse(entry?.at);
  return Number.isFinite(at)?new Date(at+8*3600000).toISOString().slice(0,7):null;
}

function isCommissionClosed(state,propertyId,period){
  return Boolean(period)&&(state.commissionPeriods||[]).some(row=>row.propertyId===propertyId&&period<=row.month);
}

function closeCommissionMonth(state,command){
  const {id,propertyId,month,at}=command;
  const from=typeof month==='string'?month+'-01':'';
  if(!isDate(from)||!isDate(state.businessDate))reject('commission_period');
  const end=new Date(from+'T00:00:00Z');
  end.setUTCMonth(end.getUTCMonth()+1,0);
  const to=end.toISOString().slice(0,10);
  const periods=state.commissionPeriods??=[];
  const prior=periods.filter(row=>row.propertyId===propertyId).at(-1);
  if(to>=state.businessDate||prior&&nextDay(prior.to)!==from)reject('commission_period');
  const recorded=state.orders.filter(o=>o.propertyId===propertyId&&o.commission);
  if(recorded.some(o=>!commissionPeriod(o.commission)))reject('commission_pending');
  if(!prior&&recorded.some(o=>commissionPeriod(o.commission)<month))reject('commission_period');
  const entries=recorded.filter(o=>commissionPeriod(o.commission)===month).map(o=>({
    orderId:o.id,source:o.source||'direct',reference:o.commission.reference,amount:o.commission.amount,businessDate:o.commission.businessDate||null,expected:o.commission.expected||null,
    settledAt:o.commission.settledAt,settledBy:o.commission.settledBy
  }));
  if(entries.some(e=>!e.settledAt))reject('commission_pending');
  for(const order of recorded){
    for(const row of order.commissionCorrections||[]){
      if(row.period===month)entries.push({...row,orderId:order.id,source:order.source||'direct'});
    }
  }
  const grouped=new Map();
  let total=0;
  for(const e of entries){
    money(e.originalPeriod?Math.abs(e.amount):e.amount);
    if(!grouped.has(e.source))grouped.set(e.source,{source:e.source,count:0,amount:0});
    const row=grouped.get(e.source);
    row.count++;
    row.amount+=e.amount;
    total+=e.amount;
  }
  if(!Number.isSafeInteger(total))reject('amount');
  periods.push({id,propertyId,month,from,to,at,actor:command.actor||'local',total,entries,channels:[...grouped.values()]});
}

// Internal operations batch: property body is the source in both local and SQLite modes.
export const batchActions=['notice_scope_save','notice_send','notice_withdraw','commission_rate_save','listing_draft_save','booking_content_save'];
const batchText=(value,max=2000)=>typeof value==='string'&&value.trim().length<=max?value.trim():'';
export function expectedCommission(state,order,date){
 const rate=(state.commissionRates||[]).filter(r=>r.propertyId===order.propertyId&&r.source===(order.source||'direct')&&r.effectiveFrom<=date)
  .sort((a,b)=>b.effectiveFrom.localeCompare(a.effectiveFrom)||b.at.localeCompare(a.at))[0];
 const basis=folio(order).charge;
 return {basis,rate:rate?.percent??null,amount:rate?Math.round(basis*rate.percent/100):null,rateId:rate?.id??null};
}
export function scopedReminder(state,notice,{username,shiftId}={}){
 const latest=new Map();for(const rule of state.noticeScopes||[])latest.set([rule.propertyId,rule.kind,rule.username,rule.shiftId].join(':'),rule);
 const rules=[...latest.values()].filter(r=>r.propertyId===notice.propertyId&&r.kind===notice.kind&&
  (!r.username||r.username===username)&&(!r.shiftId||r.shiftId===shiftId));
 const rank={routine:0,attention:1,urgent:2};
 return rules.reduce((n,r)=>rank[r.level]>rank[n.severity||'routine']?{...n,severity:r.level}:n,notice);
}
function changeBatchState(state,c){
 const {propertyId,id,at,actor='local',type}=c;
 if(type==='notice_scope_save'){
  if(!noticeKinds.includes(c.kind)||!noticeLevels.includes(c.level)||!batchText(c.username,64)&&!batchText(c.shiftId,100))reject('input');
  if(c.shiftId&&!(state.shiftTypes||[]).some(r=>r.id===c.shiftId))reject('scope');
  const rows=state.noticeScopes??=[];
  rows.push({id,propertyId,at,actor,kind:c.kind,level:c.level,username:batchText(c.username,64),shiftId:batchText(c.shiftId,100)});
 }else if(type==='notice_send'){
  if(!batchText(c.text,1000)||!isDate(state.businessDate))reject('input');
  (state.staffNotices??=[]).push({id,propertyId,at,actor,text:c.text.trim(),businessDate:state.businessDate,recipient:batchText(c.recipient,64)});
 }else if(type==='notice_withdraw'){
  const original=(state.staffNotices||[]).find(n=>n.id===c.noticeId&&n.propertyId===propertyId);
  if(!original||original.actor!==actor||(state.noticeWithdrawals||[]).some(n=>n.noticeId===c.noticeId))reject('scope');
  if(!batchText(c.reason,500)||!isDate(state.businessDate))reject('input');
  (state.noticeWithdrawals??=[]).push({id,propertyId,at,actor,noticeId:c.noticeId,reason:c.reason.trim(),businessDate:state.businessDate});
 }else if(type==='commission_rate_save'){
  if(!['direct','booking','agoda','airbnb','expedia','tripcom','traveloka','tiket','chinesesite','rednote','neppan','hostelworld','tujia','vrbo','xiaozhu','temairazu','rakuten','klook','walkin','bookingengine','other'].includes(c.source)||!Number.isFinite(c.percent)||c.percent<0||c.percent>100||Math.round(c.percent*100)/100!==c.percent||!isDate(c.effectiveFrom))reject('input');
  if(isCommissionClosed(state,propertyId,c.effectiveFrom.slice(0,7)))reject('commission_period');
  if((state.commissionRates||[]).some(r=>r.propertyId===propertyId&&r.source===c.source&&r.effectiveFrom===c.effectiveFrom))reject('input');
  (state.commissionRates??=[]).push({id,propertyId,at,actor,source:c.source,percent:c.percent,effectiveFrom:c.effectiveFrom});
 }else if(type==='listing_draft_save'){
  if(c.confirmed!==true||!batchText(c.title,200)||!safePublicUrl(c.url))reject('input');
  const capacity=c.capacity==null?null:Number(c.capacity);
  if(capacity!==null&&(!Number.isSafeInteger(capacity)||capacity<1||capacity>100))reject('input');
  const photos=cleanPhotoUrls(c.photos||[]);
  (state.listingDrafts??=[]).push({id,propertyId,at,actor,url:c.url,title:c.title.trim(),capacity,photos,description:batchText(c.description),kind:'room_type',sourceSnapshot:{url:c.url,title:c.title.trim(),capacity,photos:[...photos],description:batchText(c.description)},status:'draft'});
 }else if(type==='booking_content_save'){
  const target=c.draftId?(state.listingDrafts||[]).find(r=>r.id===c.draftId&&r.propertyId===propertyId):c.roomTypeId?state.roomTypes.find(r=>r.id===c.roomTypeId&&r.propertyId===propertyId):state.physicalRooms.find(r=>r.id===c.physicalRoomId&&r.propertyId===propertyId);
  if(!target)reject('scope');
  const descriptions={};for(const lang of ['zh','en','ms']){if(typeof c.descriptions?.[lang]!=='string'||c.descriptions[lang].length>2000)reject('input');descriptions[lang]=c.descriptions[lang].trim();}
  const photos=cleanPhotoUrls(c.photos||[]);
  if(c.cover&&!photos.includes(c.cover))reject('input');
  const before={title:target.title??null,capacity:target.capacity??null,photos:target.photos||[],cover:target.cover||'',descriptions:target.descriptions||{}};
  Object.assign(target,{photos,cover:c.cover||photos[0]||'',descriptions});
  if(c.draftId){if(!batchText(c.title,200)||c.capacity!==null&&(!Number.isSafeInteger(c.capacity)||c.capacity<1||c.capacity>100))reject('input');target.title=c.title.trim();target.capacity=c.capacity;}
  (state.contentHistory??=[]).push({id,propertyId,at,actor,targetId:target.id,before,after:{title:target.title??null,capacity:target.capacity??null,photos,cover:target.cover,descriptions}});
 }
}
export function safePublicUrl(value){try{const u=new URL(value);return u.protocol==='https:'&&!u.username&&!u.password&&u.hostname.includes('.')&&!/^(localhost|127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.)/i.test(u.hostname);}catch{return false;}}
function cleanPhotoUrls(values){if(!Array.isArray(values)||values.length>20||values.some(v=>!safePublicUrl(v)||v.length>2048))reject('input');return [...new Set(values)];}
export function operationsReports(state,propertyId,from,to){
 const within=d=>isDate(d)&&d>=from&&d<=to;
 const channel=[];
 for(const o of state.orders.filter(o=>o.propertyId===propertyId)){
  const invoice=o.commission;if(!invoice)continue;
  const date=invoice.businessDate;
  if(within(date)){const expected=invoice.expected||{amount:null,rate:null};channel.push({businessDate:date,source:o.source||'direct',orderId:o.id,reference:invoice.reference,basis:expected.basis??null,rate:expected.rate,expected:expected.amount,actual:invoice.amount,variance:expected.amount===null?null:invoice.amount-expected.amount});}
  for(const r of o.commissionCorrections||[])if(within(r.businessDate))channel.push({businessDate:r.businessDate,source:o.source||'direct',orderId:o.id,reference:r.reference,actual:r.amount,originalPeriod:r.originalPeriod});
 }
 const reminders=[...(state.staffNotices||[]).map(n=>({...n,action:'sent'})),...(state.noticeWithdrawals||[]).map(n=>({...n,action:'withdrawn'}))].filter(n=>n.propertyId===propertyId&&within(n.businessDate));
 const grouped=new Map();
 for(const row of channel){
  const group=grouped.get(row.source)||{from,to,source:row.source,bills:0,corrections:0,expected:0,actual:0,variance:null,unknownRates:0};
  if(row.originalPeriod)group.corrections++;else{group.bills++;if(row.expected==null)group.unknownRates++;else group.expected+=row.expected;}
  group.actual+=row.actual;grouped.set(row.source,group);
 }
 const channelSummary=[...grouped.values()].map(g=>({...g,expected:g.unknownRates?null:g.expected,variance:g.unknownRates?null:g.actual-g.expected}));
 return {channel,channelSummary,reminders,unallocatedCorrections:state.orders.filter(o=>o.propertyId===propertyId).flatMap(o=>o.commissionCorrections||[]).filter(r=>!isDate(r.businessDate)).length,unallocated:state.orders.filter(o=>o.propertyId===propertyId&&o.commission&&!o.commission.businessDate).length};
}
export function reminderForAccount(state,notice,username,at=new Date().toISOString()){
 const instant=Date.parse(at);if(!Number.isFinite(instant))return notice;
 const d=new Date(instant+8*3600000),minute=d.getUTCHours()*60+d.getUTCMinutes(),m=v=>Number(v.slice(0,2))*60+Number(v.slice(3));
 const shift=(state.shiftTypes||[]).filter(r=>!r.propertyId||r.propertyId===notice.propertyId).find(r=>{const a=m(r.start),b=m(r.end);return a<b?minute>=a&&minute<b:minute>=a||minute<b;});
 return scopedReminder(state,notice,{username,shiftId:shift?.id});
}

// Append-only internal directories. These definitions never price an existing
// stay or create meal entitlements, hourly bookings, charges or AR postings.
export const directoryKinds=['tagGroup','tag','corporate','meal','item','hourly','holiday','inspectionItem','mealCategory','customer','quickCategory','invoiceTemplate','noteItem','promoCode','cashierCurrency','consumable','paymentMethod'];
export function directoryEntries(state,propertyId,kind){
 const latest=new Map();for(const row of state.directoryHistory||[])if(row.propertyId===propertyId&&(!kind||row.kind===kind))latest.set(row.entryId,row);return [...latest.values()];
}
function changeDirectory(state,c){
 const {propertyId,id,at,actor='local'}=c;
 if(c.type==='customer_tag_set'){
  if(!state.orders.some(o=>o.id===c.orderId&&o.propertyId===propertyId)||!directoryEntries(state,propertyId,'tag').some(t=>t.entryId===c.tagId)||typeof c.active!=='boolean')reject('scope');
  (state.customerTagHistory??=[]).push({id,propertyId,at,actor,orderId:c.orderId,tagId:c.tagId,active:c.active});return;
 }
 if(!directoryKinds.includes(c.kind)||typeof c.name!=='string'||!c.name.trim()||c.name.length>100)reject('input');
 const rows=directoryEntries(state,propertyId),before=c.entryId?rows.find(r=>r.entryId===c.entryId&&r.kind===c.kind):null;
 if(c.entryId&&!before)reject('scope');
 const entryId=before?.entryId||id;
 if(c.kind!=='customer'&&rows.some(r=>r.kind===c.kind&&r.entryId!==entryId&&r.name.toLowerCase()===c.name.trim().toLowerCase()))reject('input');
 const row={id,entryId,propertyId,at,actor,kind:c.kind,name:c.name.trim()};
 if(c.kind==='customer'){
  for(const key of ['phone','email','country','guestLanguage','birthday','documentHint','note']){const value=c[key]??'';if(typeof value!=='string'||value.length>(key==='note'?500:100))reject('input');row[key]=value.trim();}
  if(row.birthday&&!isDate(row.birthday)||row.email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(row.email)||row.documentHint&&!/^[A-Za-z0-9]{1,4}$/.test(row.documentHint))reject('input');
  if(typeof c.active!=='boolean')reject('input');row.active=c.active;
 }
 if(c.kind==='quickCategory'){if(!['payment','refund'].includes(c.direction)||typeof c.active!=='boolean')reject('input');Object.assign(row,{direction:c.direction,active:c.active});}
 // 记一笔 income / expense items (store bookkeeping, not part of any guest bill).
 // 收银汇率 (reference: 渠道 → 收银汇率): 1 unit of a foreign cash/card currency = rate MYR,
 // up to 6 decimals, stored as an integer in millionths. A change applies to later payments only.
 if(c.kind==='cashierCurrency'){
  if(!/^[A-Z]{3}$/.test(c.name.trim())||c.name.trim()==='MYR'||!Number.isSafeInteger(c.rateMicro)||c.rateMicro<1||c.rateMicro>1000000000000||typeof c.active!=='boolean')reject('input');
  Object.assign(row,{rateMicro:c.rateMicro,active:c.active});
 }
 // 促销码 (reference: 设置 → 促销码). The code itself is the name; matching is case-insensitive.
 if(c.kind==='promoCode'){
  if(!/^[A-Za-z0-9]{6,12}$/.test(c.name.trim())||!['percent','amount'].includes(c.discountType)||!Number.isSafeInteger(c.value)||c.value<1)reject('input');
  if(c.discountType==='percent'&&c.value>100)reject('input');if(c.discountType==='amount'&&c.value>100000000)reject('input');
  for(const k of ['bookFrom','bookTo','stayFrom','stayTo'])if(c[k]&&!isDate(c[k]))reject('input');
  if(c.bookFrom&&c.bookTo&&c.bookFrom>c.bookTo||c.stayFrom&&c.stayTo&&c.stayFrom>c.stayTo)reject('input');
  if(c.maxUses!==undefined&&c.maxUses!==null&&(!Number.isSafeInteger(c.maxUses)||c.maxUses<1||c.maxUses>100000))reject('input');
  const roomTypeIds=Array.isArray(c.roomTypeIds)?c.roomTypeIds:[];if(roomTypeIds.some(id=>!state.roomTypes.some(r=>r.propertyId===propertyId&&r.id===id)))reject('scope');
  if(typeof c.campaign!=='string'&&c.campaign!==undefined||String(c.campaign||'').length>60||typeof c.active!=='boolean')reject('input');
  // Reference rule: once saved, only the campaign name, added room types and on/off can change.
  if(before){const keep=['name','discountType','value','bookFrom','bookTo','stayFrom','stayTo','maxUses'];const next={name:c.name.trim().toUpperCase(),discountType:c.discountType,value:c.value,bookFrom:c.bookFrom||'',bookTo:c.bookTo||'',stayFrom:c.stayFrom||'',stayTo:c.stayTo||'',maxUses:c.maxUses??null};if(keep.some(k=>next[k]!==before[k])||before.roomTypeIds.length&&(!roomTypeIds.length||before.roomTypeIds.some(id=>!roomTypeIds.includes(id))))reject('promo_locked');}
  Object.assign(row,{name:c.name.trim().toUpperCase(),campaign:String(c.campaign||'').trim(),discountType:c.discountType,value:c.value,bookFrom:c.bookFrom||'',bookTo:c.bookTo||'',stayFrom:c.stayFrom||'',stayTo:c.stayTo||'',maxUses:c.maxUses??null,roomTypeIds,active:c.active});
 }
 if(c.kind==='consumable'){if(c.active!==undefined&&typeof c.active!=='boolean')reject('input');row.active=c.active??true;}
 if(c.kind==='noteItem'){if(!['income','expense'].includes(c.direction)||typeof c.active!=='boolean')reject('input');Object.assign(row,{direction:c.direction,active:c.active});}
 if(c.kind==='invoiceTemplate'){for(const key of ['heading','footer']){if(typeof c[key]!=='string'||c[key].length>500||/[<>]/.test(c[key]))reject('input');row[key]=c[key];}if(typeof c.active!=='boolean')reject('input');row.active=c.active;}
 if(c.kind==='tag'){
  if(c.groupId&&!rows.some(r=>r.entryId===c.groupId&&r.kind==='tagGroup'))reject('scope');row.groupId=c.groupId||'';
 }
 // 收款方式 (reference: 财务设置 → 收款方式设置): a named method such as “Airbnb代收” or “DuitNow QR”,
 // booked as one of the four base methods so cash counts, banking and OTA reconciliation stay intact.
 if(c.kind==='paymentMethod'){if(c.name.trim().length>40||!['cash','bank','card','ota'].includes(c.base)||typeof c.active!=='boolean')reject('input');Object.assign(row,{base:c.base,active:c.active});}
 if(c.kind==='corporate'){
  for(const key of ['contact','phone']){if(c[key]!==undefined&&(typeof c[key]!=='string'||c[key].length>100))reject('input');row[key]=c[key]||'';}
  // 企业客户 profile (reference: 客户 → 企业客户). All optional so older saves stay valid.
  const corpType=c.corpType||'company';if(!['agency','company','other'].includes(corpType))reject('input');row.corpType=corpType;
  for(const [key,max] of [['code',20],['address',80],['note',200]]){if(c[key]!==undefined&&(typeof c[key]!=='string'||c[key].length>max))reject('input');row[key]=(c[key]||'').trim();}
  row.creditAllowed=c.creditAllowed===true;
  if(c.creditLimit!==undefined&&c.creditLimit!==null&&(!Number.isSafeInteger(c.creditLimit)||c.creditLimit<0||c.creditLimit>1000000000))reject('input');row.creditLimit=row.creditAllowed?(c.creditLimit??null):null;
  for(const key of ['validFrom','validTo'])if(c[key]&&!isDate(c[key]))reject('input');
  if(c.validFrom&&c.validTo&&c.validFrom>c.validTo)reject('input');row.validFrom=c.validFrom||'';row.validTo=c.validTo||'';
  if(c.arAccountId&&!(state.arAccounts||[]).some(r=>r.propertyId===propertyId&&r.id===c.arAccountId))reject('scope');row.arAccountId=c.arAccountId||'';
 }
 if(['meal','item','hourly'].includes(c.kind)){
  if(!Number.isSafeInteger(c.unitAmount)||c.unitAmount<0||c.unitAmount>100000000)reject('amount');row.unitAmount=c.unitAmount;
 }
 if(c.kind==='meal'){
  if(c.categoryId&&!rows.some(r=>r.kind==='mealCategory'&&r.entryId===c.categoryId))reject('scope');
  const pricingMethod=c.pricingMethod||'unit';if(!['unit','person','room'].includes(pricingMethod)||c.active!==undefined&&typeof c.active!=='boolean')reject('input');
  Object.assign(row,{categoryId:c.categoryId||'',pricingMethod,consumptionTiming:'usage_date',active:c.active??true});
 }
 if(c.kind==='hourly'){
  if(!state.roomTypes.some(r=>r.propertyId===propertyId&&r.id===c.roomTypeId&&!r.archived))reject('scope');
  for(const key of ['minHours','unitHours','maxHours'])if(!Number.isSafeInteger(c[key])||c[key]<1||c[key]>24)reject('input');
  if(c.minHours>c.maxHours||c.unitHours>c.maxHours||!Number.isSafeInteger(c.baseAmount)||c.baseAmount<0||c.baseAmount>100000000)reject('input');
  Object.assign(row,{roomTypeId:c.roomTypeId,minHours:c.minHours,unitHours:c.unitHours,maxHours:c.maxHours,baseAmount:c.baseAmount});
 }
 if(c.kind==='holiday'){
  if(!isDate(c.date)||!['holiday','event'].includes(c.eventType)||!['low','medium','high'].includes(c.heat)||typeof c.active!=='boolean')reject('input');
  Object.assign(row,{date:c.date,eventType:c.eventType,heat:c.heat,active:c.active,source:'manual'});
 }
 if(c.kind==='inspectionItem'){if(typeof c.active!=='boolean')reject('input');if(c.roomTypeId&&!state.roomTypes.some(r=>r.propertyId===propertyId&&r.id===c.roomTypeId&&!r.archived))reject('scope');Object.assign(row,{active:c.active,roomTypeId:c.roomTypeId||''});}
 (state.directoryHistory??=[]).push(row);
}

// Internal operations: append-only entitlements, reversals and inspection evidence.
export const operationsActions=['meal_grant','meal_redeem','meal_reverse','inspection_record','housekeeping_task','reservation_failure_record','cash_note','cash_note_void','corporate_topup','corporate_topup_refund','invoice_issue','invoice_void'];
// 企业储值: top-ups and top-up refunds live in the operations log; deductions are folio
// payments with method 'corporate'. Balance = top-ups - top-up refunds - deductions + refunds to stored value.
export function corporateLedger(state,propertyId,corporateId){if(state.roomScopeLimited?.includes(propertyId))return [];const rows=[];for(const r of state.operationsHistory||[])if(r.propertyId===propertyId&&r.corporateId===corporateId&&['corporate_topup','corporate_topup_refund'].includes(r.type))rows.push({at:r.at,businessDate:r.businessDate,kind:r.type==='corporate_topup'?'topup':'topup_refund',amount:r.amount,method:r.method,note:r.note,actor:r.actor});for(const o of state.orders||[])if(o.propertyId===propertyId)for(const t of o.transactions||[])if(t.method==='corporate'&&t.corporateId===corporateId)rows.push({at:t.at,businessDate:t.businessDate,kind:t.kind==='payment'?'deduct':'deduct_refund',amount:t.amount,method:'corporate',note:t.note,actor:t.actor,orderId:o.id,guest:o.guest});rows.sort((a,b)=>a.at.localeCompare(b.at));let balance=0;for(const r of rows){balance+=(r.kind==='topup'||r.kind==='deduct_refund'?1:-1)*r.amount;r.balance=balance;}return rows;}
export function corporateBalance(state,propertyId,corporateId){if(state.roomScopeLimited?.includes(propertyId))return null;const rows=corporateLedger(state,propertyId,corporateId);return rows.length?rows.at(-1).balance:0;}
// 记一笔: store-level income and expense entries. They never touch a guest folio and are
// reported separately from accommodation revenue. Voiding keeps the original row.
// Apply a promo code to a nightly price list. Returns null when the code does not apply.
// Percent: every night is reduced and rounded to the cent. Amount: taken off the stay
// total, first night first, never below zero.
export function promoQuote(state,propertyId,{code,roomTypeId,from,to,today,nightly,used=0}){
 const promo=directoryEntries(state,propertyId,'promoCode').find(r=>r.name===String(code||'').trim().toUpperCase());
 if(!promo||!promo.active||!Array.isArray(nightly)||!nightly.length)return null;
 if(promo.bookFrom&&today<promo.bookFrom||promo.bookTo&&today>promo.bookTo)return null;
 if(promo.stayFrom&&from<promo.stayFrom||promo.stayTo&&to>nextDay(promo.stayTo))return null;
 if(promo.roomTypeIds?.length&&!promo.roomTypeIds.includes(roomTypeId))return null;
 if(promo.maxUses!=null&&used>=promo.maxUses)return null;
 let rest=promo.discountType==='amount'?promo.value:0;
 const after=nightly.map(n=>{if(promo.discountType==='percent')return Math.round(n*(100-promo.value)/100);const cut=Math.min(n,rest);rest-=cut;return n-cut;});
 return {code:promo.name,entryId:promo.entryId,nightly:after,discount:nightly.reduce((a,b)=>a+b,0)-after.reduce((a,b)=>a+b,0)};
}
// MYR amount for a foreign-currency payment, rounded to the sen.
export function convertToMyr(foreignAmount,rateMicro){return Math.round(foreignAmount*rateMicro/1000000);}
export function cashNotes(state,propertyId){const rows=state.operationsHistory||[];return rows.filter(r=>r.propertyId===propertyId&&r.type==='cash_note').map(r=>{const v=rows.find(x=>x.type==='cash_note_void'&&x.noteId===r.id&&x.propertyId===propertyId);return {...r,voided:!!v,voidReason:v?.reason||'',voidedAt:v?.at||'',voidedBy:v?.actor||''};});}
export function mealEntitlements(state,propertyId){
 return (state.operationsHistory||[]).filter(r=>r.propertyId===propertyId&&r.type==='meal_grant').map(r=>{
 const events=(state.operationsHistory||[]).filter(e=>e.propertyId===propertyId&&e.entitlementId===r.id);
 const redeemed=events.filter(e=>e.type==='meal_redeem'&&!events.some(v=>v.type==='meal_reverse'&&v.redemptionId===e.id)).reduce((n,e)=>n+e.quantity,0);
 return {...r,redeemed,remaining:r.quantity-redeemed};
 });
}
function changeOperations(state,c){
 const row={id:c.id,propertyId:c.propertyId,at:c.at,actor:c.actor||'local',type:c.type,businessDate:state.businessDate||null};
 if(c.type==='meal_grant'){
 const o=state.orders.find(o=>o.propertyId===c.propertyId&&o.id===c.orderId);
 const meal=directoryEntries(state,c.propertyId,'meal').find(m=>m.entryId===c.mealId);
 if(!o||!meal||meal.active===false||o.status==='cancelled'||isBoxed(o))reject('scope');
 if(!isDate(c.usageDate)||c.usageDate<o.start||c.usageDate>=o.end||!Number.isSafeInteger(c.quantity)||c.quantity<1||c.quantity>1000)reject('input');
 Object.assign(row,{orderId:o.id,mealId:meal.entryId,name:meal.name,category:directoryEntries(state,c.propertyId,'mealCategory').find(r=>r.entryId===meal.categoryId)?.name||'',pricingMethod:meal.pricingMethod||'unit',consumptionTiming:'usage_date',unitAmount:meal.unitAmount,usageDate:c.usageDate,quantity:c.quantity});
 }else if(c.type==='meal_redeem'){
 const e=mealEntitlements(state,c.propertyId).find(e=>e.id===c.entitlementId),o=state.orders.find(o=>o.id===e?.orderId&&o.propertyId===c.propertyId);
 if(!e||!o||o.status==='cancelled'||isBoxed(o))reject('scope');
 if(e.planIncluded&&(e.usageDate<o.start||e.usageDate>=o.end))reject('input');
 if(e.usageDate!==localDay(c.at)||!Number.isSafeInteger(c.quantity)||c.quantity<1||c.quantity>e.remaining)reject('input');
 Object.assign(row,{entitlementId:e.id,orderId:e.orderId,usageDate:e.usageDate,quantity:c.quantity});
 }else if(c.type==='meal_reverse'){
 const r=(state.operationsHistory||[]).find(r=>r.propertyId===c.propertyId&&r.id===c.redemptionId&&r.type==='meal_redeem');
 if(!r||(state.operationsHistory||[]).some(e=>e.redemptionId===r.id))reject('scope');
 if(typeof c.reason!=='string'||!c.reason.trim()||c.reason.length>500)reject('input');
 Object.assign(row,{redemptionId:r.id,entitlementId:r.entitlementId,orderId:r.orderId,usageDate:r.usageDate,reason:c.reason.trim()});
 }else if(c.type==='cash_note'){
 const item=directoryEntries(state,c.propertyId,'noteItem').find(r=>r.entryId===c.itemId);
 if(!item||item.active===false||item.direction!==c.direction)reject('scope');
 if(!isDate(c.date)||!Number.isSafeInteger(c.amount)||c.amount<1||c.amount>100000000||typeof c.method!=='string'||!c.method.trim()||c.method.length>60)reject('input');
 for(const key of ['note','voucher'])if(c[key]!==undefined&&(typeof c[key]!=='string'||c[key].length>(key==='note'?500:200)))reject('input');
 if(c.resourceId&&!state.resources.some(r=>r.propertyId===c.propertyId&&r.id===c.resourceId))reject('scope');
 Object.assign(row,{direction:c.direction,itemId:item.entryId,itemName:item.name,date:c.date,amount:c.amount,method:c.method.trim(),resourceId:c.resourceId||'',note:(c.note||'').trim(),voucher:(c.voucher||'').trim()});
 }else if(c.type==='corporate_topup'||c.type==='corporate_topup_refund'){
 const corp=directoryEntries(state,c.propertyId,'corporate').find(r=>r.entryId===c.corporateId);if(!corp)reject('scope');
 if(!Number.isSafeInteger(c.amount)||c.amount<1||c.amount>100000000||!['cash','bank','card'].includes(c.method)||c.note!==undefined&&(typeof c.note!=='string'||c.note.length>200))reject('input');
 if(c.type==='corporate_topup_refund'&&c.amount>corporateBalance(state,c.propertyId,corp.entryId))reject('corporate_balance');
 Object.assign(row,{corporateId:corp.entryId,amount:c.amount,method:c.method,note:(c.note||'').trim()});
 }else if(c.type==='invoice_issue'){
 const cfg=invoiceSettings(state,c.propertyId);if(!cfg.enabled)reject('invoice_disabled');
 const o=state.orders.find(o=>o.propertyId===c.propertyId&&o.id===c.orderId);
 if(!o||o.status==='cancelled'||isBoxed(o))reject('scope');
 if(invoices(state,c.propertyId).some(r=>r.orderId===o.id&&!r.voided))reject('invoice_exists');
 const buyer={};for(const [k,max] of [['buyerName',120],['buyerCompanyNo',40],['buyerTaxNo',40],['buyerAddress',300],['buyerEmail',120]]){const x=c[k]??'';if(typeof x!=='string'||x.length>max||/[<>]/.test(x))reject('input');buyer[k]=x.trim();}
 if(!buyer.buyerName)buyer.buyerName=o.guest||'';
 const f=folio(o),nights=f.nights,date=isDate(c.date)?c.date:(state.businessDate||localDay(c.at));
 const lines=[{kind:'room',name:'',quantity:nights,amount:roomChargeFor(o,nights)},...(o.extraCharges||[]).map(x=>({kind:x.kind,taxType:x.taxType||'',name:x.name||'',quantity:x.quantity,amount:signedFolioExtra(x)}))].filter(l=>l.amount!==0);
 const charge=f.charge,tax=taxSettings(state,c.propertyId),rate=tax.sst.enabled?tax.sst.rateBp:0,ttx=lines.filter(l=>l.taxType==='tourism').reduce((n,l)=>n+l.amount,0),base=charge-ttx;
 const sst=!rate?0:tax.sst.mode==='included'?Math.round(base*rate/(10000+rate)):Math.round(base*rate/10000);
 const total=charge+(rate&&tax.sst.mode==='added'?sst:0),num=nextInvoiceNumber(state,c.propertyId,date);
 Object.assign(row,{orderId:o.id,number:num.number,seq:num.seq,year:num.year,prefix:cfg.prefix,resetYearly:cfg.resetYearly,date,...buyer,
  seller:{name:cfg.sellerName,companyNo:cfg.companyNo,taxNo:cfg.taxNo||tax.sst.registrationNo,address:cfg.address,phone:cfg.phone,email:cfg.email},
  stay:{guest:o.guest,start:o.start,end:o.end,nights,room:state.resources.find(r=>r.id===o.resourceId)?.label||''},
  lines,subtotal:charge,sst:{rateBp:rate,mode:tax.sst.mode,amount:sst},tourismTax:ttx,total,paid:f.paid,due:total-f.paid-(f.transferred||0)-(f.folioCredit||0),showTax:cfg.showTax,notes:cfg.notes});
 }else if(c.type==='invoice_void'){
 const inv=invoices(state,c.propertyId).find(r=>r.id===c.invoiceId);if(!inv)reject('scope');if(inv.voided)reject('state');
 if(typeof c.reason!=='string'||!c.reason.trim()||c.reason.length>500)reject('input');
 Object.assign(row,{invoiceId:inv.id,orderId:inv.orderId,number:inv.number,reason:c.reason.trim()});
 }else if(c.type==='cash_note_void'){
 const rows=state.operationsHistory||[],note=rows.find(r=>r.propertyId===c.propertyId&&r.type==='cash_note'&&r.id===c.noteId);
 if(!note)reject('scope');if(rows.some(r=>r.type==='cash_note_void'&&r.noteId===note.id))reject('state');
 if(typeof c.reason!=='string'||!c.reason.trim()||c.reason.length>500)reject('input');
 Object.assign(row,{noteId:note.id,reason:c.reason.trim()});
 }else if(c.type==='reservation_failure_record'){
 if(!isDate(c.date)||typeof c.reason!=='string'||!c.reason.trim()||c.reason.length>500||typeof c.reference!=='string'||!c.reference.trim()||c.reference.length>100)reject('input');
 Object.assign(row,{date:c.date,reason:c.reason.trim(),reference:c.reference.trim(),source:'internal',status:'failed'});
 }else if(c.type==='housekeeping_task'){
 if(!state.resources.some(r=>r.propertyId===c.propertyId&&r.id===c.resourceId&&!r.archived)||!isDate(c.date)||!['open','in_progress','done','cancelled'].includes(c.status)||typeof c.note!=='string'||c.note.length>500||typeof c.assignee!=='string'||c.assignee.length>100)reject('input');
 const before=c.taskId?housekeepingTasks(state,c.propertyId).find(t=>t.taskId===c.taskId):null;
 if(c.taskId&&!before)reject('scope');
 if(before&&['done','cancelled'].includes(before.status)||!before&&c.status!=='open')reject('state');
 // 保洁任务类型 (退房清洁 / 续住清洁 / 其他) and 易耗品 used, recorded when the task is done.
 const taskType=c.taskType??before?.taskType??'other';if(!['checkout','stayover','other'].includes(taskType))reject('input');
 // Manual and historic work orders remain independent. Generated work
 // follows a room/day/type, not a guest. An obsolete task can be retired
 // explicitly, but never re-labelled, reassigned or completed in place.
 if(c.scheduleSource!==undefined&&(!['arrival','calendar'].includes(c.scheduleSource)||
    before&&before.scheduleSource!==c.scheduleSource))reject('input');
 const source=before?.scheduleSource??c.scheduleSource;
 if(source){
   if(before){
     if(before.date!==c.date||before.resourceId!==c.resourceId||before.taskType!==taskType||
        before.scheduleReview&&(c.status!=='cancelled'||c.note!==before.note||
          c.assignee!==''&&c.assignee!==before.assignee))reject('state');
   }else{
     const slot=housekeepingSlots(state,c.propertyId,c.date).get(c.resourceId);
     if(!matchesCleaningSlot(slot,{taskType,scheduleSource:source})||
        housekeepingTasks(state,c.propertyId).some(t=>t.resourceId===c.resourceId&&t.date===c.date&&t.status!=='cancelled'))reject('state');
   }
   row.scheduleSource=source;
 }
 // Only completion can record items. A cancellation is not stock usage.
 if(c.consumables!==undefined&&c.status!=='done')reject('state');
 let consumables=before?.consumables||[];
 if(c.consumables!==undefined){if(!Array.isArray(c.consumables)||c.consumables.length>50)reject('input');const items=directoryEntries(state,c.propertyId,'consumable');consumables=c.consumables.map(x=>{if(!items.some(i=>i.entryId===x.itemId)||!Number.isSafeInteger(x.quantity)||x.quantity<1||x.quantity>1000)reject('input');return {itemId:x.itemId,name:items.find(i=>i.entryId===x.itemId).name,quantity:x.quantity};});}
 Object.assign(row,{taskId:before?.taskId||c.id,resourceId:c.resourceId,date:c.date,status:c.status,note:c.note,assignee:c.assignee,taskType,consumables});
 }else{
 if(!state.resources.some(r=>r.propertyId===c.propertyId&&r.id===c.resourceId&&!r.archived))reject('scope');
 const resource=state.resources.find(r=>r.propertyId===c.propertyId&&r.id===c.resourceId);
 const items=directoryEntries(state,c.propertyId,'inspectionItem').filter(r=>r.active!==false&&(!r.roomTypeId||r.roomTypeId===resource.roomTypeId));
 if(!items.length||!Array.isArray(c.results)||c.results.length!==items.length||new Set(c.results.map(r=>r.itemId)).size!==items.length)reject('input');
 for(const item of items)if(!c.results.some(r=>r.itemId===item.entryId&&typeof r.passed==='boolean'))reject('input');
 if(typeof c.note!=='string'||c.note.length>500)reject('input');
 Object.assign(row,{resourceId:c.resourceId,note:c.note,results:items.map(i=>({itemId:i.entryId,name:i.name,passed:c.results.find(r=>r.itemId===i.entryId).passed}))});
 }
 (state.operationsHistory??=[]).push(row);
}

export function housekeepingTasks(state,propertyId){
  const tasks=new Map(),days=new Map();
  for(const row of state.operationsHistory||[]){
    if(row.propertyId===propertyId&&row.type==='housekeeping_task')tasks.set(row.taskId,row);
  }
  return [...tasks.values()].map(task=>{
    if(!task.scheduleSource||!['open','in_progress'].includes(task.status))return task;
    // A scoped desk may not see an entire split stay. Use the server's check
    // for that room only, never infer its other rooms or copy a guest onto a task.
    if(state.roomScopeLimited?.includes(propertyId)&&typeof task.scheduleReview==='boolean')return task;
    if(!days.has(task.date))days.set(task.date,housekeepingSlots(state,propertyId,task.date));
    const slot=days.get(task.date).get(task.resourceId);
    return {...task,scheduleReview:!matchesCleaningSlot(slot,task)};
  });
}

// Projections for the housekeeping desk. Never transfer a stay's identity or
// notes to task history. The last room is used on departure (end is exclusive).
export function housekeepingStays(state,propertyId,date){
  if(!isDate(date))return [];
  const allowed=new Set(state.resources.filter(r=>r.propertyId===propertyId&&!r.archived).map(r=>r.id));
  const result=[];
  for(const order of state.orders){
    if(order.propertyId!==propertyId||!order.resourceId||isBoxed(order)||
       !['confirmed','checked_in','checked_out'].includes(order.status))continue;
    const start=order.hourly?.usageDate||order.start,end=order.hourly?start:order.end;
    if(date<start||date>end)continue;
    const segments=order.roomSegments;
    const room=date===end?unitOn(order,date):segments?.length?segments.find(s=>s.start<=date&&date<s.end)?.resourceId:order.resourceId;
    if(!allowed.has(room))continue;
    result.push({resourceId:room,start,end,hourly:Boolean(order.hourly),status:order.status});
  }
  return result;
}
function housekeepingSlots(state,propertyId,date){
  const jobs=new Map();
  for(const {resourceId,start,end,hourly,status} of housekeepingStays(state,propertyId,date)){
    if(hourly)continue;
    if(end===date)jobs.set(resourceId,{taskType:'checkout',arrived:status!=='confirmed'||!!jobs.get(resourceId)?.arrived});
    else if(start<date&&status!=='checked_out'&&!jobs.has(resourceId))jobs.set(resourceId,{taskType:'stayover'});
  }
  return jobs;
}
function matchesCleaningSlot(slot,task){
  return slot?.taskType===task.taskType&&(task.scheduleSource!=='arrival'||slot.arrived===true);
}
export function housekeepingSchedule(state,propertyId,date){
  const jobs=housekeepingSlots(state,propertyId,date);
  for(const task of housekeepingTasks(state,propertyId)){
    if(task.date===date&&task.status!=='cancelled')jobs.delete(task.resourceId);
  }
  return [...jobs].map(([resourceId,{taskType}])=>({resourceId,taskType}));
}

// Completion batch: explicit identity links and attributed financial shortcuts.
export const completionActions=['customer_link','quick_entry','item_charge','create_hourly'];
export function customerLinks(state,propertyId){const map=new Map();for(const r of state.completionHistory||[])if(r.propertyId===propertyId&&r.type==='customer_link')map.set(r.orderId,r.customerId);return map;}
function changeCompletion(state,c){
 if(c.type==='create_hourly'){
  const plan=directoryEntries(state,c.propertyId,'hourly').find(r=>r.entryId===c.hourlyId),resource=state.resources.find(r=>r.id===c.resourceId&&r.propertyId===c.propertyId&&!r.archived);
  if(!plan||!resource||resource.roomTypeId!==plan.roomTypeId)reject('scope');
  if(state.orders.some(o=>o.propertyId===c.propertyId&&o.status==='checked_in'&&departureDate(o)<=state.businessDate&&state.resources.find(r=>r.id===o.resourceId)?.atoms.some(a=>resource.atoms.includes(a))))reject('occupied');
  if(!isDate(c.usageDate)||typeof c.startTime!=='string'||!/^([01]\d|2[0-3]):00$/.test(c.startTime)||!Number.isSafeInteger(c.hours)||c.hours<plan.minHours||c.hours>plan.maxHours||Number(c.startTime.slice(0,2))+c.hours>24)reject('input');
  const amount=money(plan.baseAmount+Math.ceil((c.hours-plan.minHours)/plan.unitHours)*plan.unitAmount),end=new Date(Date.parse(c.usageDate+'T00:00:00Z')+86400000).toISOString().slice(0,10);
  if(state.orders.some(o=>o.id===c.id))reject('duplicate');
  // Hourly stays are direct. Check all slots before filtering out other
  // hourly orders for the separate, time-specific inventory validation.
  if (text(c.channelOrderId??'',100).trim()){
    if(c.source&&c.source!=='direct')reject('input');
    checkedChannelReference(state,c);
  }
  const result=apply({...state,orders:state.orders.filter(o=>!o.hourly)},{...c,type:'create',start:c.usageDate,end,nightly:amount,roomTypeId:resource.roomTypeId,productId:resource.productId,gender:resource.gender||'any',source:'direct'});
  const order=result.orders.find(o=>o.id===c.id);order.hourly={planId:plan.entryId,name:plan.name,minHours:plan.minHours,unitHours:plan.unitHours,baseAmount:plan.baseAmount,unitAmount:plan.unitAmount,hours:c.hours,startTime:c.startTime,endTime:String(Number(c.startTime.slice(0,2))+c.hours).padStart(2,'0')+':00',usageDate:c.usageDate,inventoryPolicy:'hour_slots'};
  state.orders=[...state.orders,order];(state.completionHistory??=[]).push({id:c.id,propertyId:c.propertyId,type:c.type,orderId:c.id,at:c.at,actor:c.actor||'local',businessDate:state.businessDate||null,amount,...order.hourly});return;
 }
 const o=state.orders.find(o=>o.id===c.orderId&&o.propertyId===c.propertyId);if(!o)reject('scope');
 const row={id:c.id,propertyId:c.propertyId,at:c.at,actor:c.actor||'local',type:c.type,orderId:o.id,businessDate:state.businessDate||null};
 if(c.type==='customer_link'){
  if(c.customerId&&!directoryEntries(state,c.propertyId,'customer').some(r=>r.entryId===c.customerId&&r.active))reject('scope');
  Object.assign(row,{customerId:c.customerId||'',reason:text(c.reason||'',500).trim()});if(!row.reason)reject('reason');
 }else{
  if(o.folioClosed||o.splitBills||o.arMoves?.length||isBoxed(o)||o.status==='cancelled')reject('bill_state');
  if(!isDate(state.businessDate)||isAudited(state,state.businessDate))reject('business_date');
  if(c.type==='quick_entry'){
   const category=directoryEntries(state,c.propertyId,'quickCategory').find(r=>r.entryId===c.categoryId&&r.active);if(!category)reject('scope');
   const note=text(c.note||'',500).trim();if(!note)reject('reason');
   const result=apply(state,{...c,type:'payment',kind:category.direction,note});
   state.orders=result.orders;
   Object.assign(row,{categoryId:category.entryId,name:category.name,kind:category.direction,amount:money(c.amount),method:c.method,note});
  }else{
   const item=directoryEntries(state,c.propertyId,'item').find(r=>r.entryId===c.itemId);if(!item)reject('scope');
   if(!Number.isSafeInteger(c.quantity)||c.quantity<1||c.quantity>100||!String(c.note||'').trim())reject('input');
   const extra={id:c.id,kind:'charge',name:item.name,quantity:c.quantity,unitAmount:item.unitAmount,businessDate:state.businessDate,at:c.at,actor:c.actor||'local',itemId:item.entryId,note:text(c.note,500)};
   money(folio(o).charge+extra.quantity*extra.unitAmount);(o.extraCharges??=[]).push(extra);Object.assign(row,extra,{type:c.type,amount:extra.quantity*extra.unitAmount});
  }
 }
 (state.completionHistory??=[]).push(row);
}

// Property-scoped internal front desk workspace. No network, timers or provider writes.
export const deskActions=['channel_source_save','message_draft_save','desk_setting_save','ical_import','ical_revoke','corporate_link','desk_task_save'];
export const deskSettingFields={
 property:['displayName','address','phone','email','description','arrivalInstructions'],
 frontdesk:['checkinTime','checkoutTime','welcome','checklist'],
 quickReply:['name','text'],notification:['name','text'],channel:['name','text'],
 print:['heading','footer']
};
export function deskSettings(state,propertyId){const out={};for(const r of state.deskHistory||[])if(r.propertyId===propertyId&&r.type==='desk_setting_save')out[r.section]=r;return out;}
export function deskReplies(state,propertyId){const out=new Map();for(const r of state.deskHistory||[])if(r.propertyId===propertyId&&r.type==='desk_setting_save'&&r.section==='quickReply')out.set(r.entryId||r.id,r);return [...out.values()];}
export function deskTasks(state,propertyId){const out=new Map();for(const r of state.deskHistory||[])if(r.propertyId===propertyId&&r.type==='desk_task_save')out.set(r.taskId,r);return [...out.values()];}
export function channelSources(state,propertyId){const rows=new Map();for(const r of state.deskHistory||[])if(r.propertyId===propertyId&&r.type==='channel_source_save')rows.set(r.sourceId,r);return [...rows.values()];}
export function messageDrafts(state,propertyId){const rows=new Map();for(const r of state.deskHistory||[])if(r.propertyId===propertyId&&r.type==='message_draft_save')rows.set(r.draftId,r);return [...rows.values()];}
function changeDesk(state,c){
 const text=(v,max=1000)=>{if(typeof v!=='string'||v.length>max||/[<>\x00-\x08]/.test(v))reject('input');return v.trim();};
 const row={id:c.id,propertyId:c.propertyId,type:c.type,actor:c.actor||'local',at:c.at,businessDate:state.businessDate||null};
 if(c.type==='channel_source_save'){
  validSource(c.sourceId);if(typeof c.active!=='boolean')reject('input');
  Object.assign(row,{sourceId:c.sourceId,name:text(c.name,100),note:text(c.note||'',500),active:c.active,reason:text(c.reason,200)});
  if(!row.name||!row.reason)reject('input');
 }else if(c.type==='message_draft_save'){
  const prior=c.draftId?messageDrafts(state,c.propertyId).find(r=>r.draftId===c.draftId):null;
  if(c.draftId&&!prior)reject('scope');
  if(!state.orders.some(o=>o.id===c.orderId&&o.propertyId===c.propertyId)||!isDate(c.dueDate)||!['draft','done','cancelled'].includes(c.status))reject('scope');
  Object.assign(row,{draftId:prior?.draftId||c.id,orderId:c.orderId,dueDate:c.dueDate,title:text(c.title,100),text:text(c.text),status:c.status,reason:text(c.reason,200)});
  if(!row.title||!row.text||!row.reason)reject('input');
 }else if(c.type==='desk_setting_save'){
  if(!Object.hasOwn(deskSettingFields,c.section))reject('input');row.section=c.section;row.values={};
  for(const k of deskSettingFields[c.section])row.values[k]=text(c[k]??'');
  if(c.section==='quickReply'){const prior=c.entryId?deskReplies(state,c.propertyId).find(r=>(r.entryId||r.id)===c.entryId):null;if(c.entryId&&!prior)reject('scope');if(c.active!==undefined&&typeof c.active!=='boolean')reject('input');row.entryId=prior?.entryId||prior?.id||c.id;row.active=c.active??true;}
  for(const k of ['checkinTime','checkoutTime'])if(row.values[k]&&!/^([01]\d|2[0-3]):[0-5]\d$/.test(row.values[k]))reject('input');
 }else if(c.type==='ical_import'){
  const resource=state.resources.find(r=>r.id===c.resourceId&&r.propertyId===c.propertyId&&!r.archived);if(!resource)reject('scope');
  if(state.orders.some(o=>o.propertyId===c.propertyId&&o.status==='checked_in'&&departureDate(o)<=state.businessDate&&state.resources.find(r=>r.id===o.resourceId)?.atoms.some(a=>resource.atoms.includes(a))))reject('occupied');
  const intervals=previewIcal(c.ics);if(!intervals.length)reject('input');
  row.reason=text(c.reason,200);if(!row.reason)reject('input');row.resourceId=resource.id;row.intervals=intervals;row.blockIds=[];
  for(const [i,r] of intervals.entries()){
   if((Date.parse(r.end)-Date.parse(r.start))/86400000>366||lastAudit(state)?.businessDate>=r.start)reject('audited');
   if(state.blocks.some(b=>b.propertyId===c.propertyId&&b.icalImportId&&b.start===r.start&&b.end===r.end&&b.atoms.some(a=>resource.atoms.includes(a))))reject('duplicate');
   const id=c.id+':ical:'+i;row.blockIds.push(id);state.blocks.push({id,propertyId:c.propertyId,atoms:[...resource.atoms],...r,blockType:'hold',reason:row.reason,createdAt:c.at,actor:c.actor,icalImportId:c.id});
  }
 }else if(c.type==='ical_revoke'){
  const entry=(state.deskHistory||[]).find(r=>r.id===c.importId&&r.type==='ical_import'&&r.propertyId===c.propertyId);
  if(!entry)reject('scope');if((state.deskHistory||[]).some(r=>r.type==='ical_revoke'&&r.importId===entry.id))reject('duplicate');
  row.reason=text(c.reason,200);if(!row.reason)reject('input');
  if(entry.intervals.some(r=>lastAudit(state)?.businessDate>=r.start))reject('audited');
  row.importId=entry.id;state.blocks=state.blocks.filter(b=>b.icalImportId!==entry.id||b.propertyId!==c.propertyId);
 }else if(c.type==='corporate_link'){
  const o=state.orders.find(o=>o.id===c.orderId&&o.propertyId===c.propertyId);if(!o)reject('scope');
  const company=c.companyId?directoryEntries(state,c.propertyId,'corporate').find(r=>r.entryId===c.companyId):null;if(c.companyId&&!company)reject('scope');
  row.reason=text(c.reason,200);if(!row.reason)reject('input');row.orderId=o.id;row.companyId=company?.entryId||null;row.companyName=company?.name||null;
  // Internal relationship only; never rewrite agreed stay, AR or price snapshots.
 }else{
  const prior=c.taskId?deskTasks(state,c.propertyId).find(r=>r.taskId===c.taskId):null;if(c.taskId&&!prior)reject('scope');
  row.taskId=prior?.taskId||c.id;row.orderId=c.orderId||null;
  if(row.orderId&&!state.orders.some(o=>o.id===row.orderId&&o.propertyId===c.propertyId))reject('scope');
  if(!isDate(c.dueDate)||!['open','done','cancelled'].includes(c.status))reject('input');
  row.title=text(c.title,100);row.note=text(c.note||'');if(!row.title)reject('input');row.dueDate=c.dueDate;row.status=c.status;
 }
 (state.deskHistory??=[]).push(row);
}

// Pure whole-hour inventory; no clock inference and no hidden turnover.
export function hourlyInventory(state,propertyId,usageDate,resourceId){
 if(!isDate(usageDate))reject('date');
 const resource=saleResources(state,propertyId).find(r=>r.id===resourceId);if(!resource)reject('scope');
 const touches=atoms=>atoms.some(a=>resource.atoms.includes(a));
 const sameUnit=preview(state,propertyId).filter(p=>touches(p.atoms));
 const plans=sameUnit.filter(p=>p.start<=usageDate&&usageDate<p.end);
 // A timed departure can overlap a morning slot on the next inventory date.
 // Internal room moves have no departure clock. Anonymous shared occupancy
 // only carries the clock of the actual final segment.
 const ends=new Map(state.orders.filter(o=>o.propertyId===propertyId&&o.end===usageDate&&!o.hourly).map(o=>[o.id,o.departureTime]));
 const leaving=sameUnit.filter(p=>p.end===usageDate&&!p.hourly).map(p=>p.demandId?ends.get(p.demandId):p.departureTime)
   .filter(time=>typeof time==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(time));
 const blocked=state.blocks.some(b=>b.propertyId===propertyId&&b.start<=usageDate&&usageDate<b.end&&touches(b.atoms));
 const inHouse=state.orders.some(o=>o.propertyId===propertyId&&o.status==='checked_in'&&departureDate(o)<=usageDate&&touches(state.resources.find(r=>r.id===o.resourceId)?.atoms||[]));
 return Array.from({length:24},(_,hour)=>{const startTime=String(hour).padStart(2,'0')+':00',endTime=String(hour+1).padStart(2,'0')+':00';return {usageDate,resourceId,startTime,endTime,status:inHouse?'occupied':blocked?'blocked':leaving.some(time=>startTime<time)||plans.some(p=>p.hourly?.inventoryPolicy!=='hour_slots'||p.hourly.startTime<endTime&&startTime<p.hourly.endTime)?'reserved':'available',cleaning:resource.cleaning||'unknown'};});
}
