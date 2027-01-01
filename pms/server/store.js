import {releaseBlock} from './smartorder-sync.js';
import { propertyOpsStatus } from '../src/ops-status.js';
import { hotelLedgerExport, LedgerInputError } from '../src/hotel-ledger.js';
import {smartLockActions,wholeDeskAction,housekeepingTasks,validSource} from '../src/demo-store.js';
import {channelSourcesOverlap,orderReferences,referenceSource,validStayAmount} from '../src/reservations.js';
import {SelfCheckin,checkinPermissions} from './self-checkin.js';
import {GuestMessages,guestPermissions} from './guest-messages.js';
import {SupportDesk,supportPermissions} from './support.js';
import { DatabaseSync } from 'node:sqlite';
import { randomBytes, randomUUID, scryptSync, timingSafeEqual, createHash, createHmac } from 'node:crypto';
import { promoQuote, isDate, isAudited } from '../src/demo-store.js';
import { MOVEMENTS } from '../src/financial-reports.js';
import { seed, apply, preview, folio, nightAuditExceptions, severityOf, severityRank, cleanNoticeLevels, cleanNoticeRules, escalateSeverity, reminderForAccount } from '../src/demo-store.js';
export { severityOf } from '../src/demo-store.js';
import { InventoryConflict } from '../src/inventory.js';
import { upgradeCatalog, saleResources } from '../src/catalog.js';
import { calendarInventory, canFitSelection, rateAvailability, withOverdueHolds } from '../src/rate-availability.js';
import { activeDefaultPlan, createRatePlanReader, quoteRateStay, rateChangeInProperty } from '../src/rates.js';
import { localDay } from '../src/dashboard.js';
import { isBoxed, occupiesInventory } from '../src/inventory-actions.js';
// Room types a command changed: stays added, removed or edited (their room type before and
// after), rooms whose state changed, holds added or removed, and room types edited.
// Only a single properties table row can supply the owner of a legacy plan.
// Never infer it from a combined desk view, a request, or a matching plan code.
function propertyCatalog(row){
  const body=upgradeCatalog(JSON.parse(row.body));
  for(const plan of body.ratePlans)if(plan.propertyId===undefined)plan.propertyId=row.id;
  return body;
}
function touchedRoomTypes(before,next,propertyId){
  const out=new Set(),key=o=>JSON.stringify(o);
  const typeOfResource=(body,id)=>body.resources.find(r=>r.id===id)?.roomTypeId;
  const orderTypes=(body,o)=>[o.roomTypeId,typeOfResource(body,o.resourceId),...(o.roomSegments||[]).map(p=>typeOfResource(body,p.resourceId))];
  const byId=list=>new Map((list||[]).filter(x=>x.propertyId===propertyId).map(x=>[x.id,x]));
  const diff=(a,b,each)=>{const A=byId(a),B=byId(b);for(const [id,x] of A){const y=B.get(id);if(!y||key(x)!==key(y)){each(before,x);if(y)each(next,y);}}for(const [id,y] of B)if(!A.has(id))each(next,y);};
  diff(before.orders,next.orders,(body,o)=>orderTypes(body,o).forEach(t=>t&&out.add(t)));
  diff(before.resources,next.resources,(body,r)=>r.roomTypeId&&out.add(r.roomTypeId));
  diff(before.roomTypes,next.roomTypes,(body,t)=>out.add(t.id));
  diff(before.blocks,next.blocks,(body,b)=>body.resources.filter(r=>r.propertyId===propertyId&&r.atoms?.some(a=>b.atoms?.includes(a))).forEach(r=>out.add(r.roomTypeId)));
  return [...out];
}
// Only the two intentional empty encodings mean unrestricted. A broken role
// must not be rendered or saved as an unchecked, property-wide grant.
function storedRoomTypes(value){
  if(value==='')return [];
  try{
    const ids=JSON.parse(value);
    if(Array.isArray(ids)&&ids.length<=200&&new Set(ids).size===ids.length&&
       ids.every(id=>typeof id==='string'&&id.trim()))return ids;
  }catch{}
  return null;
}
// A room-type restriction is local to one membership. Derive a fresh view from
// the authoritative property snapshot; never alter the ledger or saved audit.
function roomScopeView(body,propertyId,scope){
  if(!scope)return null;
  const local=key=>(body[key]||[]).filter(row=>row.propertyId===propertyId);
  const units=local('resources').filter(r=>scope.has(r.roomTypeId));
  const resources=new Set(units.map(r=>r.id));
  const atoms=new Set(units.flatMap(r=>r.atoms));
  const rooms=new Set(units.map(r=>r.roomId).filter(Boolean));
  const orders=new Set(local('orders').filter(o=>
    (o.roomTypeId?scope.has(o.roomTypeId):resources.has(o.resourceId))&&
    (!o.resourceId||resources.has(o.resourceId))&&
    (o.roomSegments||[]).every(p=>(!p.resourceId||resources.has(p.resourceId))&&(!p.roomTypeId||scope.has(p.roomTypeId)))
  ).map(o=>o.id));
  const reservations=new Set(),partial=new Set();
  for(const r of local('reservations')){
    const ids=r.stayIds||[];
    if(!ids.some(id=>orders.has(id)))continue;
    reservations.add(r.id);
    if(!ids.every(id=>orders.has(id)))partial.add(r.id);
  }
  const allowedRef=r=>(!r.orderId||orders.has(r.orderId))&&(!r.reservationId||reservations.has(r.reservationId))&&
    (!r.resourceId||resources.has(r.resourceId))&&(!r.roomTypeId||scope.has(r.roomTypeId))&&(!r.physicalRoomId||rooms.has(r.physicalRoomId));
  const ownedIds=(collection,type)=>new Set(local(collection).filter(r=>r.type===type&&allowedRef(r)).map(r=>r.id));
  const notes=new Set(local('operationsHistory').filter(r=>r.type==='cash_note'&&resources.has(r.resourceId)&&allowedRef(r)).map(r=>r.id));
  const imports=ownedIds('deskHistory','ical_import');
  // Resolve a task's current room before projecting its history. Otherwise a
  // move out of scope makes the last visible version look actionable again.
  const tasks=new Map(housekeepingTasks(body,propertyId).filter(r=>resources.has(r.resourceId)).map(r=>[r.taskId,r]));
  // Scope follows the latest explicit link per stay, including unlinks. Names,
  // previous links and payment references never grant access to a profile.
  function currentLinks(collection,type,key){
    const latest=new Map();
    for(const row of local(collection)){
      if(row.type!==type||!orders.has(row.orderId))continue;
      if(row[key])latest.set(row.orderId,row);
      else latest.delete(row.orderId);
    }
    return {latest,ids:new Set([...latest.values()].map(r=>r[key]))};
  }
  const customers=currentLinks('completionHistory','customer_link','customerId');
  const companies=currentLinks('deskHistory','corporate_link','companyId');
  const profiles=new Map();
  for(const row of local('directoryHistory')){
    if(row.kind==='customer'&&customers.ids.has(row.entryId)||row.kind==='corporate'&&companies.ids.has(row.entryId))
      profiles.set(row.entryId,row.id);
  }
  function history(row){
    if(row.type==='housekeeping_task'&&(!tasks.has(row.taskId)||!resources.has(row.resourceId)))return null;
    if(row.type==='housekeeping_task'){
      const current=tasks.get(row.taskId);
      if(current.id===row.id&&typeof current.scheduleReview==='boolean')row={...row,scheduleReview:current.scheduleReview};
    }
    if(row.type==='cash_note'&&!notes.has(row.id))return null;
    if(!allowedRef(row)||row.type==='cash_note_void'&&!notes.has(row.noteId)||row.type==='ical_revoke'&&!imports.has(row.importId))return null;
    if(row.type==='corporate_topup'||row.type==='corporate_topup_refund')return null;
    if(row.type==='customer_link'&&(!row.id||customers.latest.get(row.orderId)?.id!==row.id))return null;
    if(row.type==='corporate_link'&&(!row.id||companies.latest.get(row.orderId)?.id!==row.id))return null;
    if(row.kind==='customer'||row.kind==='corporate'){
      if(!row.id||profiles.get(row.entryId)!==row.id)return null;
      if(row.kind==='corporate'){
        const {arAccountId,...company}=row;
        return company;
      }
    }
    if(row.roomTypeIds?.length){
      const roomTypeIds=row.roomTypeIds.filter(id=>scope.has(id));
      if(!roomTypeIds.length)return null;
      return {...row,roomTypeIds};
    }
    return row;
  }
  function block(row){
    const subset=(row.atoms||[]).filter(a=>atoms.has(a));
    if(!subset.length)return null;
    return subset.length===row.atoms.length?row:{id:row.id,propertyId,atoms:subset,start:row.start,end:row.end,blockType:row.blockType,partialScope:true};
  }
  function order(row){
    // A guest moving into a visible room does not grant the new team access
    // to a previous room or the reasons recorded against that assignment.
    if(row.history?.length){
      const history=row.history.filter(move=>(!move.from||resources.has(move.from))&&(!move.to||resources.has(move.to)));
      if(history.length!==row.history.length)row={...row,history};
    }
    // Keep the posting and its amount on the folio, without disclosing the
    // identity of a corporate payer outside the permitted directory.
    if(row.transactions?.some(tx=>tx.corporateId&&!companies.ids.has(tx.corporateId))){
      row={...row,transactions:row.transactions.map(tx=>{
        if(!tx.corporateId||companies.ids.has(tx.corporateId))return tx;
        const {corporateId,...posting}=tx;
        return posting;
      })};
    }
    if(!row.folioTransfers?.length)return row;
    // The visible side is still owed/credited exactly its posted amount.
    return {...row,folioTransfers:row.folioTransfers.map(t=>orders.has(t.fromId)&&orders.has(t.toId)?t:{
      id:t.id,at:t.at,amount:t.amount,businessDate:t.businessDate,reverses:t.reverses,
      fromId:orders.has(t.fromId)?t.fromId:null,toId:orders.has(t.toId)?t.toId:null,partialScope:true
    })};
  }
  function property(p){
    if(!p.displayPreferences)return p;
    const settings={...p.displayPreferences};
    if(settings.roomTypeOrder)settings.roomTypeOrder=settings.roomTypeOrder.filter(id=>scope.has(id));
    if(settings.roomOrder)settings.roomOrder=settings.roomOrder.filter(id=>rooms.has(id));
    if(settings.groups){
      settings.groups=settings.groups.map(g=>({...g,roomIds:g.roomIds.filter(id=>rooms.has(id))})).filter(g=>g.roomIds.length);
      if(settings.groupOrder)settings.groupOrder=settings.groupOrder.filter(id=>settings.groups.some(g=>g.id===id));
    }
    return {...p,displayPreferences:settings};
  }
  function nightAudit(row){
    const exceptions=(row.exceptions||[]).filter(allowedRef);
    const {id,at,actor,businessDate,nextDate,mode,forced,undone,batchId}=row;
    return {id,at,actor,businessDate,nextDate,mode,forced,batchId,propertyId,exceptions,
      ...(undone?{undone:{at:undone.at,actor:undone.actor}}:{}),blocking:exceptions.filter(e=>e.severity==='required').length};
  }
  return {propertyId,scope,resources,rooms,atoms,orders,reservations,partial,allowedRef,history,block,order,property,nightAudit};
}

// Preserve the effect of a hidden whole-room/bed or suite booking on the
// visible inventory. No booking, room reference or charge is sent with it.
function sharedOccupancy(body,view,clockDate=body.businessDate){
  const {propertyId,resources,orders,atoms}=view;
  if(!body.orders.some(o=>o.propertyId===propertyId&&!orders.has(o.id)))return [];
  const overlapping=body.resources.some(r=>r.propertyId===propertyId&&!resources.has(r.id)&&r.atoms.some(a=>atoms.has(a)));
  const segments=body.orders.some(o=>o.propertyId===propertyId&&!orders.has(o.id)&&
    (resources.has(o.resourceId)||o.roomSegments?.some(p=>resources.has(p.resourceId))));
  if(!overlapping&&!segments)return [];
  const rows=[];
  const stays=new Map(body.orders.filter(o=>o.propertyId===propertyId).map(o=>[o.id,o]));
  const clock=value=>typeof value==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(value);
  // The ordinary provisional assignment may have landed entirely outside
  // this role. Resolve missed checkouts before reducing to visible atoms,
  // otherwise the alternative suite can appear available to one desk only.
  const floating=body.orders.filter(o=>o.propertyId===propertyId&&!o.resourceId&&occupiesInventory(o));
  const dates=floating.flatMap(o=>[o.start,o.end]).sort();
  const plan=clockDate&&dates.length
    ?calendarInventory(body,propertyId,dates[0],dates.at(-1),clockDate)
    :preview(body,propertyId);
  for(const item of plan){
    // No guest, stay, room or hidden candidate references leave this scope.
    const common=item.atoms.filter(a=>atoms.has(a));
    if(!common.length)continue;
    if(item.allocationConflict){
      rows.push({propertyId,start:item.start,end:item.end,atoms:common,provisional:true,allocationConflict:true});
      continue;
    }
    if(!item.demandId||orders.has(item.demandId))continue;
    const {start,end,hourly}=item;
    const row={propertyId,start,end,atoms:common};
    const stay=stays.get(item.demandId);
    if(!stay?.resourceId)row.provisional=true;
    if(stay?.status==='checked_in'&&stay.end===end)row.inHouse=true;
    if(hourly?.inventoryPolicy==='hour_slots')row.hourly={inventoryPolicy:'hour_slots',usageDate:start,startTime:hourly.startTime,endTime:hourly.endTime};
    // Only expose validated clocks at actual stay boundaries. A segment cut
    // is an internal room move and has no separate arrival or departure time.
    if(!hourly&&stay){
      if(start===stay.start&&clock(stay.arrivalTime))row.arrivalTime=stay.arrivalTime;
      if(end===stay.end&&clock(stay.departureTime))row.departureTime=stay.departureTime;
    }
    rows.push(row);
  }
  return rows;
}

// Where the desk supplies the clock, a single snapshot can be viewed on
// both sides of a missed checkout. Only return changes to provisional
// placements on visible atoms. Never send the hidden alternatives or IDs.
function sharedRoomPlans(body,view,slots){
  if(body.businessDate)return [];
  const {propertyId,orders}=view;
  const hidden=body.orders.filter(o=>o.propertyId===propertyId&&!orders.has(o.id)&&!o.resourceId&&occupiesInventory(o));
  if(!hidden.length)return [];
  const until=hidden.map(o=>o.end).sort().at(-1);
  const dates=new Set(body.orders.filter(o=>o.propertyId===propertyId&&o.status==='checked_in'&&o.end<until).map(o=>o.end));
  const plans=[];
  let previous=JSON.stringify(slots.filter(p=>p.provisional));
  for(const since of [...dates].sort()){
    const next=sharedOccupancy(body,view,since).filter(p=>p.provisional);
    const key=JSON.stringify(next);
    if(key!==previous)plans.push({propertyId,since,slots:next});
    previous=key;
  }
  return plans;
}

// A tentative placement is one feasible plan, not a fixed assignment. Compute
// sellable quantities with the whole property's planner, so a different suite
// can absorb a pending stay. Return counts only, never the other candidates.
// Inventory changes only at stay/block boundaries and business-day checkouts.
function sharedAvailability(body,view,slots){
  const pending=slots.filter(s=>s.provisional);
  if(!pending.length)return [];
  const {propertyId,resources}=view;
  const live=body.orders.filter(o=>o.propertyId===propertyId&&occupiesInventory(o));
  const periods=live.flatMap(o=>o.roomSegments||[o]).concat(body.blocks.filter(b=>b.propertyId===propertyId));
  const edges=[...new Set(periods.flatMap(p=>[p.start,p.end]))].sort();
  const departures=[...new Set(live.filter(o=>o.status==='checked_in').map(o=>o.end))].sort();
  const units=saleResources(body,propertyId).filter(r=>resources.has(r.id));
  const totals=[],previous=new Map();
  for(let i=0;i<edges.length-1;i++){
    const start=edges[i],end=edges[i+1];
    const affected=new Set(pending.filter(p=>p.start<=start&&p.end>start).flatMap(p=>p.atoms));
    if(!affected.size)continue;
    const types=new Set(units.filter(r=>r.atoms.some(a=>affected.has(a))).map(r=>r.roomTypeId));
    for(const roomTypeId of types){
      const counts=[];
      for(const since of ['',...departures.filter(d=>d<=start)]){
        const free=rateAvailability(body,propertyId,roomTypeId,start,since||'0001-01-01');
        if(free!==counts.at(-1)?.free)counts.push({since,free});
      }
      const last=previous.get(roomTypeId);
      if(last?.end===start&&JSON.stringify(last.counts)===JSON.stringify(counts))last.end=end;
      else{
        const row={propertyId,roomTypeId,start,end,counts};
        totals.push(row);
        previous.set(roomTypeId,row);
      }
    }
  }
  return totals;
}

// Preserve the time window for shift reports. Never turn a partial tally
// into a copy of an operator's signed handover or recount a closed period.
function handoverWindowOnly({id,at,actor,businessDate,shiftTypeId,shiftName,from,to,operator},propertyId){
  return {id,at,actor,businessDate,shiftTypeId,shiftName,from,to,operator,propertyId,partialScope:true};
}

function roomScopeAudit(row,view,permissions){
  if(row.type.startsWith('ar_')&&(view||!permissions.includes('ar_report_view')))return null;
  if(view&&['commission_close_month','shift_handover','cash_variance_approve','import_batch','import_rollback','external_sync'].includes(row.type))return null;
  if(!view)return row;
  if(row.type==='corporate_topup'||row.type==='corporate_topup_refund')return null;
  const {orders,resources,rooms,scope,allowedRef}=view;
  if(!allowedRef(row)||row.purged)return null;
  if(row.fromId&&!orders.has(row.fromId)||row.toId&&!orders.has(row.toId))return null;
  // A batch receipt has a single authoritative total. Never relabel a partial
  // sum as the original receipt. Per-stay allocations remain on visible folios.
  if(row.allocations?.some(x=>!orders.has(x.orderId)))return null;
  if(view.partial.has(row.reservationId)&&['undo_reservation_payment','settle_reservation'].includes(row.type))return null;
  const result={...row};
  for(const key of ['operationsChange','completionChange','deskChange','directoryChange']){
    if(!row[key])continue;
    result[key]=view.history(row[key]);
    if(!result[key])return null;
  }
  for(const key of ['stayIds','settledStayIds','resourceIds','roomStatusRows','handledAuditOrders']){
    if(!Array.isArray(row[key]))continue;
    const visible=key==='resourceIds'?id=>resources.has(id):key==='stayIds'||key==='settledStayIds'?id=>orders.has(id):allowedRef;
    result[key]=row[key].filter(visible);
    if(row[key].length&&!result[key].length)return null;
    if(row[key].length!==result[key].length)result.partialScope=true;
  }
  if(row.inventoryChange){
    const project=list=>(list||[]).filter(r=>orders.has(r.id)&&allowedRef(r));
    result.inventoryChange={before:project(row.inventoryChange.before),after:project(row.inventoryChange.after)};
    if(!result.inventoryChange.before.length&&!result.inventoryChange.after.length)return null;
    if(!result.partialScope)result.inventoryChange.reason=row.inventoryChange.reason;
  }
  if(row.blockChange){
    const project=list=>(list||[]).map(view.block).filter(Boolean);
    result.blockChange={before:project(row.blockChange.before),after:project(row.blockChange.after)};
    if(!result.blockChange.before.length&&!result.blockChange.after.length)return null;
  }
  for(const side of ['before','after']){
    const stay=row.stayChange?.[side];
    if(stay&&(!allowedRef(stay)||stay.occupiedResourceId&&!resources.has(stay.occupiedResourceId)||stay.roomSegments?.some(p=>!allowedRef(p))))return null;
    const item=row.catalogChange?.[side];
    if(!item)continue;
    if(row.type==='room_type_save'&&!scope.has(item.id))return null;
    if(row.type==='physical_room_save'&&!rooms.has(item.id))return null;
    if(item.roomTypeId&&(!resources.has(item.id)||!scope.has(item.roomTypeId)))return null;
    if(item.componentRoomIds?.some(id=>!rooms.has(id)))return null;
  }
  return result;
}
export class ServiceError extends Error {
  constructor(status, code) { super(code); this.status = status; }
}
const error = (status, code) => { throw new ServiceError(status, code); };
// Nightly is a per-room quote. Only the individual lines can express it when
// there is more than one type. A missing price is not a zero-price offer.
function selectionQuote(lines){
  return {
    rooms:lines.reduce((n,line)=>n+line.rooms,0),
    quotedTotal:lines.some(line=>line.total==null)?null:lines.reduce((sum,line)=>sum+line.total,0),
    quotedNightly:lines.length===1?lines[0].nightly??null:null
  };
}
function savedRequestQuote(row){
  // Older requests stored the first line's count and undiscounted nightly
  // prices on the parent. Use the original selected lines without repricing.
  if(row.selections){
    const selections=JSON.parse(row.selections);
    return {selections,...selectionQuote(selections)};
  }
  return {selections:null,rooms:row.rooms||1,quotedTotal:row.quoted_total??null,
    quotedNightly:row.quoted_nightly?JSON.parse(row.quoted_nightly):null};
}
// Display the complete original selection even when the old append-only
// message recorded only the first room type. Leave the source records intact.
function requestSummary(row,summary){
  if(!row.selections)return summary;
  const {rooms,quotedTotal}=savedRequestQuote(row);
  return {...summary,rooms,quotedTotal};
}
const hash = value => createHash('sha256').update(value).digest('hex');
// This is a change detector, never authorisation, a source of prices or a
// hold. An eligible promotion can bring an over-limit stay within range,
// so compare those nights too, without publishing the unadjusted amounts.
function publicQuoteTag(site,row){
  return hash(JSON.stringify(['public-quote-v1',site.propertyId,site.slug,site.from,site.to,site.guests,
    row.id,row.productId,row.gender,row.maxGuests,row.fitsGuests,!row.unknown&&row.available>0,row.nightly]));
}
const stayTypes=['undo_checkin','undo_checkout','restore_cancel','edit','assign','checkin','checkout','cancel','lock'];
// Defaults and override validation live in src/demo-store.js, which both the shared
// backend and the desk page import, so a level can never mean one thing in the list
// and another in the settings form. The list is read by what is waiting on a person:
// somebody who should be here comes first, housekeeping comes last.
const staySnapshot=(body,id)=>{const order=(body?.orders||[]).find(o=>o.id===id);return order?{start:order.start,end:order.end,
  nightly:order.nightly,roomSegments:order.roomSegments||null,resourceId:order.resourceId,status:order.status,productId:order.productId,finalCharge:order.finalCharge??null,charge:folio(order).charge}:null;};

const changedBlocks = (before,after) => {
  const a=new Map(before.map(b=>[b.id,JSON.stringify(b)])),b=new Map(after.map(b=>[b.id,JSON.stringify(b)]));
  return {before:before.filter(row=>b.get(row.id)!==a.get(row.id)),after:after.filter(row=>a.get(row.id)!==b.get(row.id))};
};
const roleTypes = {
  admin: [...smartLockActions,'smart_lock_passcodes','display_preferences_save','commission_close_month','ar_adjust','ar_undo_adjust','ar_close_month','ar_report_view','ar_account_save','ar_post','ar_write_off','ar_undo_write_off','ar_transfer','ar_undo_post','settle_split','settle_bill','settle_undo','settle_unsplit','transfer_folio_credit','undo_reservation_payment','payment_reservation','settle_reservation','settle','reopen_folio','rate_plan_save','rate_plan_archive','rate_plan_update','rates_bulk_update','box_stays','restore_stays','create_reservation','memo_save','create','assign','edit','lock','payment','cancel','checkin','checkout','clean','block','unblock','bulk_clean','bulk_block','bulk_unblock','room_type_save','physical_room_save','suite_save','resource_update','resource_archive','business_date_init','night_audit','night_audit_handle_all','shift_save','shift_delete','shift_handover','shift_mode_save','cash_variance_approve','member_save','role_save','role_delete','member_permission_save','site_save','notice_severity_save','notice_rule_save','purge_test_orders','booking_request_decision','commission_save'],
  operations: ['smart_lock_passcodes','settle','box_stays','restore_stays','create_reservation','memo_save','create','assign','edit','lock','payment','cancel','checkin','checkout','clean','block','unblock','bulk_clean','bulk_block','bulk_unblock','night_audit','night_audit_handle_all','shift_handover','booking_request_decision'],
  finance: ['ar_adjust','ar_undo_adjust','ar_report_view','ar_account_save','ar_post','ar_write_off','ar_undo_write_off','ar_transfer','ar_undo_post','settle_split','settle_bill','settle_undo','settle_unsplit','transfer_folio_credit','undo_reservation_payment','payment_reservation','settle_reservation','settle','payment','commission_save'], viewer: []
};
// A role is a set of actions, exactly like the reference product's Account Role page:
// an operator ticks what the role may do, then hands the role to an account. The
// groups below exist so the settings page can draw that matrix module by module;
// they are a view of the flat action list, never a second source of truth.
export const actionModules = {
  reservations: ['create_reservation','create','edit','assign','lock','memo_save','cancel','box_stays','restore_stays','booking_request_decision'],
  frontDesk: ['smart_lock_passcodes','checkin','checkout'],
  housekeeping: ['clean','block','unblock','bulk_clean','bulk_block','bulk_unblock'],
  money: ['commission_close_month','ar_adjust','ar_undo_adjust','ar_close_month','ar_report_view','ar_account_save','ar_post','ar_write_off','ar_undo_write_off','ar_transfer','ar_undo_post','settle_split','settle_bill','settle_undo','settle_unsplit','transfer_folio_credit','undo_reservation_payment','payment_reservation','settle_reservation','settle','reopen_folio','payment','cash_variance_approve','commission_save'],
  catalog: ['smart_lock_connect','smart_lock_bind','smart_lock_remove','smart_lock_settings','display_preferences_save','room_type_save','physical_room_save','suite_save','resource_update','resource_archive','rate_plan_save','rate_plan_archive','rate_plan_update','rates_bulk_update'],
  operationsDay: ['business_date_init','night_audit','night_audit_handle_all','shift_save','shift_delete','shift_handover','shift_mode_save'],
  access: ['member_save','role_save','role_delete','member_permission_save'],
  site: ['site_save'],
  notice: ['notice_severity_save','notice_rule_save'],
  data: ['purge_test_orders'],
  guest: ['guest_read','guest_sync','guest_send','guest_note','guest_handled','guest_bind','guest_reconcile'],
  selfCheckin: ['sc_read','sc_invite','sc_revoke','sc_review','sc_document','sc_checkin','sc_policy_save','sc_purge_identity'],
  support: ['support_create','support_reply','support_status','support_contact_save']
};
// The whole catalogue is derived from the built-in administrator set, so an action
// can never be grantable through a custom role without also being known here.
export const allActions = [...new Set([...roleTypes.admin, ...supportPermissions('admin'), ...guestPermissions('admin'), ...checkinPermissions('admin')])];
const rolePrefix = 'role-';
export class Store {
  constructor(path,{messagesAdapter,selfCheckin={}}={}) {
    if(process.env.PMS_ADMIN_TOTP_KEYS){
      let keys;
      try{keys=JSON.parse(process.env.PMS_ADMIN_TOTP_KEYS);}catch{keys=null;}
      this.configureAdminMfa(keys);
    }
    this.db = new DatabaseSync(path);
    // Persistent triggers reject writes from an older runtime after a code rollback.
    // Registration belongs to this connection; old code cannot accidentally inherit it.
    this.db.function('jovian_writer_generation', { deterministic: true }, () => 10);
    this.db.exec(`PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000;
      CREATE TABLE IF NOT EXISTS schema_version (version INTEGER PRIMARY KEY);
      INSERT OR IGNORE INTO schema_version VALUES(1);
      CREATE TABLE IF NOT EXISTS properties (id TEXT PRIMARY KEY, revision INTEGER NOT NULL, body TEXT NOT NULL);
      CREATE TRIGGER IF NOT EXISTS properties_runtime_guard BEFORE UPDATE OF body ON properties
        WHEN jovian_writer_generation() < 6 BEGIN SELECT RAISE(ABORT,'incompatible_runtime'); END;
      CREATE TRIGGER IF NOT EXISTS properties_runtime_guard_v7 BEFORE UPDATE OF body ON properties
        WHEN jovian_writer_generation() < 7 BEGIN SELECT RAISE(ABORT,'incompatible_runtime'); END;
      CREATE TRIGGER IF NOT EXISTS properties_runtime_guard_v8 BEFORE UPDATE OF body ON properties
        WHEN jovian_writer_generation() < 8 BEGIN SELECT RAISE(ABORT,'incompatible_runtime'); END;
      CREATE TRIGGER IF NOT EXISTS properties_runtime_guard_v9 BEFORE UPDATE OF body ON properties
        WHEN jovian_writer_generation() < 9 BEGIN SELECT RAISE(ABORT,'incompatible_runtime'); END;
      CREATE TRIGGER IF NOT EXISTS properties_runtime_guard_v10 BEFORE UPDATE OF body ON properties
        WHEN jovian_writer_generation() < 10 BEGIN SELECT RAISE(ABORT,'incompatible_runtime'); END;
      CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY, username TEXT UNIQUE NOT NULL, salt TEXT NOT NULL, password_hash TEXT NOT NULL,
        role TEXT NOT NULL CHECK(role IN ('admin','operations','finance','viewer')), active INTEGER NOT NULL DEFAULT 1);
      CREATE TABLE IF NOT EXISTS user_properties (user_id TEXT NOT NULL REFERENCES users(id), property_id TEXT NOT NULL REFERENCES properties(id),
        PRIMARY KEY(user_id,property_id));
      CREATE TABLE IF NOT EXISTS distribution_drafts (
        user_id TEXT NOT NULL REFERENCES users(id), property_id TEXT NOT NULL REFERENCES properties(id),
        revision INTEGER NOT NULL, body TEXT NOT NULL, PRIMARY KEY(user_id,property_id)
      );
      CREATE TABLE IF NOT EXISTS used_recovery_tokens (id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id), used_at TEXT NOT NULL);
      CREATE TRIGGER IF NOT EXISTS recovery_no_delete BEFORE DELETE ON used_recovery_tokens BEGIN SELECT RAISE(ABORT,'recovery_append_only'); END;
      CREATE TRIGGER IF NOT EXISTS recovery_no_update BEFORE UPDATE ON used_recovery_tokens BEGIN SELECT RAISE(ABORT,'recovery_append_only'); END;
      CREATE TABLE IF NOT EXISTS member_audit (id TEXT PRIMARY KEY, actor_id TEXT NOT NULL REFERENCES users(id), target_id TEXT NOT NULL REFERENCES users(id),
        action TEXT NOT NULL, at TEXT NOT NULL, summary TEXT NOT NULL);
      CREATE TRIGGER IF NOT EXISTS member_audit_no_update BEFORE UPDATE ON member_audit BEGIN SELECT RAISE(ABORT,'member_audit_append_only'); END;
      CREATE TRIGGER IF NOT EXISTS member_audit_no_delete BEFORE DELETE ON member_audit BEGIN SELECT RAISE(ABORT,'member_audit_append_only'); END;
      -- A published site is public content, so publishing it is recorded like any
      -- other access change: who published what, and what it replaced.
      CREATE TABLE IF NOT EXISTS property_sites (property_id TEXT PRIMARY KEY REFERENCES properties(id),
        slug TEXT UNIQUE, enabled INTEGER NOT NULL DEFAULT 0, body TEXT NOT NULL, updated_at TEXT NOT NULL, updated_by TEXT NOT NULL REFERENCES users(id));
      CREATE TABLE IF NOT EXISTS site_audit (id TEXT PRIMARY KEY, actor_id TEXT NOT NULL REFERENCES users(id), property_id TEXT NOT NULL REFERENCES properties(id),
        action TEXT NOT NULL, at TEXT NOT NULL, summary TEXT NOT NULL);
      CREATE TRIGGER IF NOT EXISTS site_audit_no_update BEFORE UPDATE ON site_audit BEGIN SELECT RAISE(ABORT,'site_audit_append_only'); END;
      CREATE TRIGGER IF NOT EXISTS site_audit_no_delete BEFORE DELETE ON site_audit BEGIN SELECT RAISE(ABORT,'site_audit_append_only'); END;
      -- A published site collects a request, never a booking: it is stored for the front
      -- desk to decide on, and nothing is charged, confirmed or held until then.
      CREATE TABLE IF NOT EXISTS booking_requests (id TEXT PRIMARY KEY, property_id TEXT NOT NULL REFERENCES properties(id),
        slug TEXT NOT NULL, status TEXT NOT NULL CHECK(status IN ('pending','accepted','declined')),
        guest_name TEXT NOT NULL, contact TEXT NOT NULL, stay_from TEXT NOT NULL, stay_to TEXT NOT NULL,
        guests INTEGER NOT NULL, rooms INTEGER NOT NULL DEFAULT 1, room_type_id TEXT NOT NULL, note TEXT NOT NULL, language TEXT NOT NULL,
        quoted_total INTEGER, quoted_nightly TEXT, created_at TEXT NOT NULL,
        decided_at TEXT, decided_by TEXT REFERENCES users(id), decision_note TEXT, reservation_id TEXT, order_id TEXT,
        withdrawn_at TEXT);
      CREATE INDEX IF NOT EXISTS booking_requests_property ON booking_requests(property_id,status,created_at);
      CREATE TABLE IF NOT EXISTS booking_request_events (id TEXT PRIMARY KEY, request_id TEXT NOT NULL, actor TEXT NOT NULL,
        action TEXT NOT NULL, at TEXT NOT NULL, summary TEXT NOT NULL);
      CREATE TRIGGER IF NOT EXISTS booking_request_events_no_update BEFORE UPDATE ON booking_request_events BEGIN SELECT RAISE(ABORT,'booking_request_events_append_only'); END;
      CREATE TRIGGER IF NOT EXISTS booking_request_events_no_delete BEFORE DELETE ON booking_request_events BEGIN SELECT RAISE(ABORT,'booking_request_events_append_only'); END;
      -- Something happened that a person has to know about. A notification points at it;
      -- it never acts on it. Nothing here is sent anywhere: no email, no SMS, no push,
      -- because no delivery channel is connected, so these are only seen by signing in.
      CREATE TABLE IF NOT EXISTS notifications (id TEXT PRIMARY KEY, property_id TEXT NOT NULL REFERENCES properties(id),
        user_id TEXT NOT NULL REFERENCES users(id), kind TEXT NOT NULL, at TEXT NOT NULL, summary TEXT NOT NULL);
      CREATE INDEX IF NOT EXISTS notifications_user ON notifications(user_id,at DESC);
      CREATE TRIGGER IF NOT EXISTS notifications_no_update BEFORE UPDATE ON notifications BEGIN SELECT RAISE(ABORT,'notifications_append_only'); END;
      -- Read state is a separate append-only row, so reading never rewrites the notice
      -- and there is no way to quietly undo having seen something.
      CREATE TABLE IF NOT EXISTS notification_reads (notification_id TEXT NOT NULL, user_id TEXT NOT NULL, at TEXT NOT NULL,
        PRIMARY KEY(notification_id,user_id));
      CREATE TRIGGER IF NOT EXISTS notification_reads_no_update BEFORE UPDATE ON notification_reads BEGIN SELECT RAISE(ABORT,'notification_reads_append_only'); END;
      CREATE TRIGGER IF NOT EXISTS notification_reads_no_delete BEFORE DELETE ON notification_reads BEGIN SELECT RAISE(ABORT,'notification_reads_append_only'); END;
      -- How much each kind of notice matters is a property's own choice. It is a
      -- setting, not business state, so it lives apart from the property body and
      -- never advances a revision someone else is working to. Only the overrides
      -- are stored: a level left at the default follows the system rule.
      CREATE TABLE IF NOT EXISTS notice_settings (property_id TEXT PRIMARY KEY REFERENCES properties(id),
        body TEXT NOT NULL, updated_at TEXT NOT NULL, updated_by TEXT NOT NULL REFERENCES users(id));
      CREATE TABLE IF NOT EXISTS notice_settings_audit (id TEXT PRIMARY KEY, actor_id TEXT NOT NULL REFERENCES users(id),
        property_id TEXT NOT NULL REFERENCES properties(id), at TEXT NOT NULL, summary TEXT NOT NULL);
      CREATE TRIGGER IF NOT EXISTS notice_settings_audit_no_update BEFORE UPDATE ON notice_settings_audit BEGIN SELECT RAISE(ABORT,'notice_settings_audit_append_only'); END;
      CREATE TRIGGER IF NOT EXISTS notice_settings_audit_no_delete BEFORE DELETE ON notice_settings_audit BEGIN SELECT RAISE(ABORT,'notice_settings_audit_append_only'); END;
      -- A conditional rule is also a property's own choice, not business state. It says
      -- how big a standing fact must be before the list reads it as more urgent. Like the
      -- priority setting it is stored and audited apart from the property body, so
      -- changing it never advances a revision somebody else is working to.
      CREATE TABLE IF NOT EXISTS notice_rules (property_id TEXT PRIMARY KEY REFERENCES properties(id),
        body TEXT NOT NULL, updated_at TEXT NOT NULL, updated_by TEXT NOT NULL REFERENCES users(id));
      CREATE TABLE IF NOT EXISTS notice_rules_audit (id TEXT PRIMARY KEY, actor_id TEXT NOT NULL REFERENCES users(id),
        property_id TEXT NOT NULL REFERENCES properties(id), at TEXT NOT NULL, summary TEXT NOT NULL);
      CREATE TRIGGER IF NOT EXISTS notice_rules_audit_no_update BEFORE UPDATE ON notice_rules_audit BEGIN SELECT RAISE(ABORT,'notice_rules_audit_append_only'); END;
      CREATE TRIGGER IF NOT EXISTS notice_rules_audit_no_delete BEFORE DELETE ON notice_rules_audit BEGIN SELECT RAISE(ABORT,'notice_rules_audit_append_only'); END;
      CREATE TABLE IF NOT EXISTS sessions (token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id), csrf TEXT NOT NULL, expires INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS admin_mfa_steps (user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, step INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS admin_mfa_sessions (token_hash TEXT PRIMARY KEY REFERENCES sessions(token_hash) ON DELETE CASCADE, key_id TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS receipts (user_id TEXT NOT NULL REFERENCES users(id), request_key TEXT NOT NULL, fingerprint TEXT NOT NULL,
        response TEXT NOT NULL, PRIMARY KEY(user_id,request_key));
      CREATE TABLE IF NOT EXISTS claims (property_id TEXT NOT NULL REFERENCES properties(id), atom TEXT NOT NULL, night TEXT NOT NULL,
        owner TEXT NOT NULL, PRIMARY KEY(property_id,atom,night));
      CREATE TABLE IF NOT EXISTS audit (id TEXT PRIMARY KEY, property_id TEXT NOT NULL REFERENCES properties(id), actor_id TEXT NOT NULL REFERENCES users(id),
        action TEXT NOT NULL, at TEXT NOT NULL, revision INTEGER NOT NULL, summary TEXT NOT NULL);
      CREATE TRIGGER IF NOT EXISTS audit_no_update BEFORE UPDATE ON audit BEGIN SELECT RAISE(ABORT,'audit_append_only'); END;
      CREATE TRIGGER IF NOT EXISTS audit_no_delete BEFORE DELETE ON audit BEGIN SELECT RAISE(ABORT,'audit_append_only'); END;`);
    // Access is modelled the way the reference product does it: a property owns named
    // roles, each role is a list of actions, and an account either takes a role or is
    // granted extra actions on top. Roles live beside the built-in four rather than
    // replacing them, so existing accounts keep exactly the access they had.
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS role_definitions (property_id TEXT NOT NULL REFERENCES properties(id), id TEXT NOT NULL,
        name TEXT NOT NULL, actions TEXT NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL,
        updated_by TEXT NOT NULL REFERENCES users(id), PRIMARY KEY(property_id,id));
      CREATE TABLE IF NOT EXISTS member_permissions (user_id TEXT NOT NULL REFERENCES users(id),
        property_id TEXT NOT NULL REFERENCES properties(id), action TEXT NOT NULL,
        granted_by TEXT NOT NULL REFERENCES users(id), granted_at TEXT NOT NULL, PRIMARY KEY(user_id,property_id,action));`);
    // A property can override the account's role, so one person can run operations
    // in one property and only read in another. Older databases predate the column
    // and are widened here rather than being recreated.
    if(!this.db.prepare('PRAGMA table_info(user_properties)').all().some(c=>c.name==='role'))
      this.db.exec('ALTER TABLE user_properties ADD COLUMN role TEXT');
    // 角色房型范围: a custom role may be limited to some room types ('' = every room type).
    if(!this.db.prepare('PRAGMA table_info(role_definitions)').all().some(c=>c.name==='room_types'))
      this.db.exec("ALTER TABLE role_definitions ADD COLUMN room_types TEXT NOT NULL DEFAULT ''");
    // Requests gained a room count and a guest-side withdrawal marker after the first
    // release. Older databases are widened here; the status column keeps its original
    // three values, so a withdrawal is a declined request with its own marker rather
    // than a reason to rebuild the table and rewrite existing data.
    const requestColumns=this.db.prepare('PRAGMA table_info(booking_requests)').all().map(c=>c.name);
    if(!requestColumns.includes('selections'))this.db.exec('ALTER TABLE booking_requests ADD COLUMN selections TEXT');
    if(!requestColumns.includes('rooms'))this.db.exec('ALTER TABLE booking_requests ADD COLUMN rooms INTEGER NOT NULL DEFAULT 1');
    if(!requestColumns.includes('withdrawn_at'))this.db.exec('ALTER TABLE booking_requests ADD COLUMN withdrawn_at TEXT');
    // Self-serve signups must never be able to grow past one store, but they are still
    // administrators of their own property. The origin column marks where an account
    // came from without inventing a new role or rebuilding the users table.
    if(!this.db.prepare('PRAGMA table_info(users)').all().some(c=>c.name==='origin'))
      this.db.exec("ALTER TABLE users ADD COLUMN origin TEXT NOT NULL DEFAULT 'staff'");
    this.support=new SupportDesk(this);
    this.guest=new GuestMessages(this,messagesAdapter);
    this.checkin=new SelfCheckin(this,selfCheckin);
  }
  close() { this.db.close(); }
  transaction(fn) {
    this.db.exec('BEGIN IMMEDIATE');
    try { const value = fn(); this.db.exec('COMMIT'); return value; }
    catch (e) { this.db.exec('ROLLBACK'); throw e; }
  }
  // One authorised property per request. There is no implicit all-property query.
  readonlyOps(propertyId) {
    if (typeof propertyId !== 'string' || !/^[A-Za-z0-9_-]{1,40}$/.test(propertyId)) error(400, 'input');
    const rows = this.db.prepare('SELECT body FROM properties WHERE id=?').all(propertyId);
    return {
      data: 'test-only',
      timezone: 'Asia/Shanghai',
      properties: rows.map(({ body }) => {
        const state = JSON.parse(body);
        return propertyOpsStatus(state, state.properties[0]);
      }),
    };
  }
  // Hotel-ledger trial export. Separate from readonlyOps: it can include amounts.
  hotelLedger(propertyId, query = {}) {
    if (typeof propertyId !== 'string' || !/^[A-Za-z0-9_-]{1,40}$/.test(propertyId)) error(400, 'input');
    const row = this.db.prepare('SELECT body FROM properties WHERE id=?').get(propertyId);
    if (!row) error(404, 'not_found');
    let state;
    try { state = JSON.parse(row.body); }
    catch { error(500, 'internal_error'); }
    try { return hotelLedgerExport(state, { ...query, propertyId }); }
    catch (e) { if (e instanceof LedgerInputError) error(400, 'input'); throw e; }
  }
  seedTestProperties() {
    return this.transaction(() => {
      const s = seed();
      for (const p of s.properties) {
        const body = { ...s, properties: [p], resources: s.resources.filter(r=>r.propertyId===p.id),
          roomTypes:s.roomTypes.filter(r=>r.propertyId===p.id),physicalRooms:s.physicalRooms.filter(r=>r.propertyId===p.id),orders: [], blocks: [], audit: [] };
        this.db.prepare('INSERT OR IGNORE INTO properties VALUES (?,0,?)').run(p.id, JSON.stringify(body));
      }
    });
  }
  createUser({ username, password, role, propertyIds }) {
    if (!/^[a-zA-Z0-9._-]{3,64}$/.test(username||'') || typeof password !== 'string' || password.length<10 || password.length>256 ||
      !Object.hasOwn(roleTypes,role) || !Array.isArray(propertyIds) || new Set(propertyIds).size!==propertyIds.length) error(400,'user_input');
    // Every role still needs at least one property, except an administrator setting up a
    // fresh installation: there is no property to grant yet, and they must be able to log
    // in to create the first one. Nothing is readable with an empty scope.
    if(!propertyIds.length&&role!=='admin')error(400,'user_input');
    const salt=randomBytes(16).toString('hex'), passwordHash=scryptSync(password,salt,64).toString('hex');
    return this.transaction(()=>{
      if(this.db.prepare('SELECT 1 FROM users WHERE username=?').get(username)) error(409,'username_taken');
      for(const p of propertyIds) if(!this.db.prepare('SELECT 1 FROM properties WHERE id=?').get(p)) error(400,'scope');
      const id=randomUUID();
      this.db.prepare('INSERT INTO users (id,username,salt,password_hash,role) VALUES(?,?,?,?,?)').run(id,username,salt,passwordHash,role);
      for(const p of propertyIds)this.db.prepare('INSERT INTO user_properties (user_id,property_id) VALUES(?,?)').run(id,p);
      return {id,username,role,propertyIds};
    });
  }
  #adminKeys;
  // Provision by immutable user ID, outside the account editor. An invalid or
  // incomplete configuration never silently falls back to a password for admins.
  configureAdminMfa(keys){
    this.#adminKeys=new Map();
    if(!keys||typeof keys!=='object'||Array.isArray(keys))return;
    const seen=new Set(),parsed=new Map();
    for(const [id,encoded] of Object.entries(keys)){
      if(typeof encoded!=='string'||!/^[A-Z2-7]{32}$/.test(encoded)||seen.has(encoded))return;
      seen.add(encoded);
      const secret=Buffer.alloc(20);
      let bits=0,value=0,index=0;
      for(const ch of encoded){
        value=(value<<5)|'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'.indexOf(ch);
        bits+=5;
        if(bits>=8){bits-=8;secret[index++]=(value>>>bits)&255;}
      }
      parsed.set(id,{secret,keyId:hash(secret)});
    }
    this.#adminKeys=parsed;
  }
  #mfaFor(user){
    if(!this.#adminKeys)return null;
    const key=this.#adminKeys.get(user.id);
    if(key)return key;
    if(user.role==='admin'||this.db.prepare("SELECT 1 FROM user_properties WHERE user_id=? AND role='admin'").get(user.id))
      error(401,'mfa_unavailable');
    return null;
  }
  #verifyOtp(user,key,otp){
    if(otp===undefined||otp==='')error(401,'mfa_required');
    if(typeof otp!=='string'||!/^\d{6}$/.test(otp))error(401,'mfa_invalid');
    // RFC 6238. Reject replay even across workers/restarts. This runs inside
    // the same IMMEDIATE transaction that creates the authenticated session.
    const current=Math.floor(Date.now()/30000);
    let matched=-1;
    for(const step of [current-1,current,current+1]){
      if(step<0)continue;
      const bytes=Buffer.alloc(8);
      bytes.writeBigUInt64BE(BigInt(step));
      const digest=createHmac('sha1',key.secret).update(bytes).digest();
      const n=digest.readUInt32BE(digest[19]&15)&0x7fffffff;
      const expected=String(n%1000000).padStart(6,'0');
      if(timingSafeEqual(Buffer.from(expected),Buffer.from(otp)))matched=step;
    }
    if(matched<0||!this.db.prepare(`INSERT INTO admin_mfa_steps(user_id,step) VALUES(?,?)
      ON CONFLICT(user_id) DO UPDATE SET step=excluded.step WHERE excluded.step>admin_mfa_steps.step`).run(user.id,matched).changes)
      error(401,'mfa_invalid');
  }
  login(username,password,otp) {
    if(typeof username!=='string'||typeof password!=='string'||username.length>64||password.length>256)error(401,'credentials');
    const user=this.db.prepare('SELECT * FROM users WHERE username=? AND active=1').get(username);
    const candidate=scryptSync(password,user?.salt||'00000000000000000000000000000000',64);
    if(!user||!timingSafeEqual(candidate,Buffer.from(user.password_hash,'hex')))error(401,'credentials');
    return this.transaction(()=>{
      // A reset or promotion may have raced the password check in another process.
      const current=this.db.prepare('SELECT * FROM users WHERE id=? AND active=1').get(user.id);
      if(!current||current.password_hash!==user.password_hash)error(401,'credentials');
      const key=this.#mfaFor(current);
      if(key)this.#verifyOtp(current,key,otp);
      const token=randomBytes(32).toString('hex'), csrf=randomBytes(32).toString('hex');
      this.db.prepare('DELETE FROM sessions WHERE expires<?').run(Date.now());
      this.db.prepare('INSERT INTO sessions VALUES(?,?,?,?)').run(hash(token),current.id,csrf,Date.now()+8*60*60*1000);
      if(key)this.db.prepare('INSERT INTO admin_mfa_sessions VALUES(?,?)').run(hash(token),key.keyId);
      return { token, csrf, user:this.publicUser(current) };
    });
  }
  recoverPassword(config, token, password, now=Date.now()) {
    const denied=()=>error(400,'recovery_invalid');
    if(!config || typeof token!=='string' || !/^[a-f0-9]{64}$/.test(token) ||
      typeof config.id!=='string' || !/^[a-zA-Z0-9_-]{8,100}$/.test(config.id) ||
      typeof config.username!=='string' || typeof config.tokenHash!=='string' || !/^[a-f0-9]{64}$/.test(config.tokenHash) ||
      !Number.isSafeInteger(config.issuedAt) || !Number.isSafeInteger(config.expiresAt) ||
      config.expiresAt<=config.issuedAt || config.expiresAt-config.issuedAt>86400000 || now<config.issuedAt || now>=config.expiresAt ||
      !timingSafeEqual(Buffer.from(hash(token),'hex'),Buffer.from(config.tokenHash,'hex')))denied();
    if(typeof password!=='string'||password.length<10||password.length>256)error(400,'password_length');
    return this.transaction(()=>{
      const user=this.db.prepare("SELECT * FROM users WHERE username=? AND role='admin' AND active=1").get(config.username);
      if(!user || this.db.prepare('SELECT 1 FROM used_recovery_tokens WHERE id=?').get(config.id))denied();
      const salt=randomBytes(16).toString('hex'),passwordHash=scryptSync(password,salt,64).toString('hex');
      this.db.prepare('UPDATE users SET salt=?,password_hash=? WHERE id=?').run(salt,passwordHash,user.id);
      this.db.prepare('DELETE FROM sessions WHERE user_id=?').run(user.id);
      this.db.prepare('INSERT INTO used_recovery_tokens VALUES(?,?,?)').run(config.id,user.id,new Date(now).toISOString());
      return {ok:true,username:user.username};
    });
  }
  // Everything an account may do comes from one place, so the page that explains
  // permissions and the check that enforces them can never drift apart.
  actionsFor(role){
    const base=roleTypes[role]||[];
    return [...new Set([...base,...supportPermissions(role),...guestPermissions(role),...checkinPermissions(role)])];
  }
  // A role held in a property may be one of the four built-ins or a role this property
  // defined itself. Only the built-ins carry subsystem defaults; a custom role is
  // exactly the list of actions that was ticked for it, nothing implied.
  actionsForRole(role,propertyId){
    if(Object.hasOwn(roleTypes,role))return this.actionsFor(role);
    if(typeof role!=='string'||!role.startsWith(rolePrefix))return [];
    const row=this.db.prepare('SELECT actions FROM role_definitions WHERE property_id=? AND id=?').get(propertyId,role);
    if(!row)return [];
    try{ const list=JSON.parse(row.actions); return Array.isArray(list)?list.filter(action=>allActions.includes(action)):[]; }
    catch{ return []; }
  }
  // What the account may actually do here: its role in this property, plus any single
  // actions granted to it on top of that role.
  permissionsFor(user,propertyId){
    if(!user||typeof propertyId!=='string')return [];
    // Holding a role means holding it somewhere: without membership in this property
    // the account has no access here, whatever its account-level role says.
    if(!this.db.prepare('SELECT 1 FROM user_properties WHERE user_id=? AND property_id=?').get(user.id,propertyId))return [];
    const granted=this.db.prepare('SELECT action FROM member_permissions WHERE user_id=? AND property_id=?').all(user.id,propertyId).map(r=>r.action);
    return [...new Set([...this.actionsForRole(this.propertyRole(user,propertyId),propertyId),...granted])];
  }
  // The room types this account may work on here, or null for all of them. Only a custom
  // role can be limited; built-in roles and administrators always cover every room type.
  roomTypeScope(user,propertyId){
    if(!user||user.role==='admin')return null;
    const role=this.propertyRole(user,propertyId);
    if(typeof role!=='string'||!role.startsWith(rolePrefix))return null;
    const row=this.db.prepare('SELECT room_types FROM role_definitions WHERE property_id=? AND id=?').get(propertyId,role);
    const list=storedRoomTypes(row?.room_types);
    return list?.length===0?null:new Set(list);
  }
  roleExists(propertyId,roleId){
    if(Object.hasOwn(roleTypes,roleId))return true;
    return !!this.db.prepare('SELECT 1 FROM role_definitions WHERE property_id=? AND id=?').get(propertyId,roleId);
  }
  // Roles are listed with their actions so the settings page can draw the same matrix
  // an administrator edits, and so an account can be shown where its access comes from.
  roleVersion(row){
    return hash(JSON.stringify([row.id,row.property_id,row.updated_at,row.name,row.actions,row.room_types]));
  }
  visibleRoles(user){
    const ids=this.db.prepare('SELECT property_id FROM user_properties WHERE user_id=? ORDER BY property_id').all(user.id).map(p=>p.property_id);
    if(!ids.length)return [];
    const keep=ids.map(()=>'?').join(',');
    return this.db.prepare(`SELECT * FROM role_definitions WHERE property_id IN (${keep}) ORDER BY property_id,name`).all(...ids)
      .map(row=>{
        const ids=storedRoomTypes(row.room_types);
        return {propertyId:row.property_id,id:row.id,name:row.name,actions:this.actionsForRole(row.id,row.property_id),
          roomTypeIds:ids??[],...(ids===null?{invalidRoomScope:true}:{}),
          createdAt:row.created_at,updatedAt:row.updated_at,roleVersion:this.roleVersion(row)};
      });
  }
  // A property override wins over the account role; with no override the account
  // role applies everywhere it is scoped.
  propertyRole(user,propertyId){
    if(!user)return null;
    const row=this.db.prepare('SELECT role FROM user_properties WHERE user_id=? AND property_id=?').get(user.id,propertyId);
    return row?.role||user.role;
  }
  propertyRoles(user){
    const rows=this.db.prepare('SELECT property_id,role FROM user_properties WHERE user_id=? ORDER BY property_id').all(user.id);
    const out={};
    for(const row of rows)if(row.role)out[row.property_id]=row.role;
    return out;
  }
  publicUser(user) {
    const roles=this.propertyRoles(user);
    const ids=this.db.prepare('SELECT property_id FROM user_properties WHERE user_id=? ORDER BY property_id').all(user.id).map(p=>p.property_id);
    const byProperty={};
    for(const id of ids)byProperty[id]=this.permissionsFor(user,id);
    return { id:user.id,username:user.username,role:user.role,origin:user.origin||'staff',allowedActions:this.actionsFor(user.role),
      allowedActionsByProperty:byProperty,propertyRoles:roles,propertyIds:ids };
  }
  // Members are only visible to an administrator, and only inside the properties
  // that administrator is themselves scoped to: an administrator of one property
  // never sees the staff of another.
  // Access management follows the same rule as every other module: the action that
  // opens the page is member_save, held either through a built-in role or a role this
  // property defined itself. An account without it sees no team at all.
  manageScope(user){
    const ids=this.db.prepare('SELECT property_id FROM user_properties WHERE user_id=? ORDER BY property_id').all(user.id).map(p=>p.property_id);
    return ids.filter(id=>this.permissionsFor(user,id).includes('member_save'));
  }
  // Team changes deliberately leave the booking revision alone. Use the last
  // append-only change for this member to detect a second manager's edits.
  memberVersion(userId){
    return this.db.prepare(`SELECT id FROM member_audit WHERE target_id=?
      AND action IN ('member_save','member_permission_save') ORDER BY rowid DESC LIMIT 1`).get(userId)?.id??userId;
  }
  memberSnapshot(user){
    const memberships=this.db.prepare('SELECT property_id,role FROM user_properties WHERE user_id=? ORDER BY property_id').all(user.id);
    const extraPermissions=Object.create(null);
    for(const row of this.db.prepare('SELECT property_id,action FROM member_permissions WHERE user_id=? ORDER BY action').all(user.id))
      (extraPermissions[row.property_id]??=[]).push(row.action);
    return {propertyIds:memberships.map(r=>r.property_id),
      propertyRoles:Object.fromEntries(memberships.filter(r=>r.role).map(r=>[r.property_id,r.role])),
      extraPermissions:{...extraPermissions}};
  }
  visibleMembers(user){
    const scope=this.manageScope(user);
    if(!scope.length)return [];
    const keep=scope.map(()=>'?').join(',');
    const rows=this.db.prepare(`SELECT u.id,u.username,u.role,u.active,p.property_id,p.role override,
      EXISTS(SELECT 1 FROM user_properties x WHERE x.user_id=u.id AND x.property_id NOT IN (${keep})) partial
      FROM users u JOIN user_properties p ON p.user_id=u.id
      WHERE p.property_id IN (${keep}) ORDER BY u.username,p.property_id`).all(...scope,...scope);
    const members=new Map();
    for(const row of rows){
      if(!members.has(row.id))members.set(row.id,{id:row.id,username:row.username,role:row.role,active:!!row.active,
        memberVersion:this.memberVersion(row.id),accountEditable:user.role==='admin'&&!row.partial&&row.id!==user.id,
        propertyIds:[],propertyRoles:{},extraPermissions:{}});
      const m=members.get(row.id);
      m.propertyIds.push(row.property_id);
      if(row.override)m.propertyRoles[row.property_id]=row.override;
    }
    for(const g of this.db.prepare(`SELECT user_id,property_id,action FROM member_permissions WHERE property_id IN (${keep}) ORDER BY action`).all(...scope)){
      const m=members.get(g.user_id);
      if(m?.propertyIds.includes(g.property_id))(m.extraPermissions[g.property_id]??=[]).push(g.action);
    }
    return [...members.values()];
  }
  visibleMemberAudit(user){
    const scope=new Set(this.manageScope(user));
    if(!scope.size)return [];
    // Project both sides of an audit record. The append-only source is untouched.
    const project=record=>{
      for(const key of ['propertyIds','removedPropertyIds','changedPropertyIds']){
        if(Array.isArray(record[key]))record[key]=record[key].filter(id=>scope.has(id));
      }
      for(const key of ['propertyRoles','extraPermissions']){
        if(record[key])record[key]=Object.fromEntries(Object.entries(record[key]).filter(([id])=>scope.has(id)));
      }
    };
    const visible=[];
    for(const row of this.db.prepare(`SELECT m.*,a.username actor,t.username target FROM member_audit m
        JOIN users a ON a.id=m.actor_id JOIN users t ON t.id=m.target_id ORDER BY m.at DESC,m.rowid DESC`).iterate()){
      const data=JSON.parse(row.summary);
      const touched=data.changedPropertyIds??[...(data.propertyIds||[]),...(data.previous?.propertyIds||[])];
      if(!touched.some(id=>scope.has(id)))continue;
      project(data);
      if(data.previous&&!Array.isArray(data.previous))project(data.previous);
      visible.push({id:row.id,actor:row.actor,target:row.target,action:row.action,at:row.at,...data});
      if(visible.length===100)break;
    }
    return visible;
  }
  // Creating a property cannot go through authorize(): the account does not hold the
  // property yet, which is the whole point. It is limited to an active administrator and
  // gives them the property at once, so a brand-new property is usable without a second
  // step. The body starts genuinely empty: no room type, no room, no bed, no order. The
  // layout is the operator's to describe, and inventing one would silently decide how
  // many rooms a property sells.
  createProperty(actor,command,key,fingerprint){
    if(actor.role!=='admin')error(403,'forbidden');
    // A trial account exists to try one store. Growing past it would turn the open
    // signup into free multi-tenant hosting, so it is refused here where the session
    // is already resolved, not merely hidden in the page.
    if(actor.origin==='trial')error(403,'forbidden');
    const id=typeof command.newPropertyId==='string'?command.newPropertyId.trim():'';
    if(!/^[a-zA-Z0-9_-]{2,40}$/.test(id))error(400,'property_input');
    const name=typeof command.name==='string'?command.name.trim():'';
    if(!name||name.length>80)error(400,'property_input');
    const prior=this.db.prepare('SELECT * FROM receipts WHERE user_id=? AND request_key=?').get(actor.id,key);
    if(prior){if(prior.fingerprint!==fingerprint)error(409,'idempotency_mismatch');return {...JSON.parse(prior.response),replayed:true};}
    if(this.db.prepare('SELECT 1 FROM properties WHERE id=?').get(id))error(409,'property_exists');
    const body={version:1,properties:[{id,name}],resources:[],roomTypes:[],physicalRooms:[],ratePlans:[],rateCells:[],
      orders:[],blocks:[],audit:[],notifications:[],noticeSettings:[],noticeRules:[],businessDate:null,
      nightAudits:[],shiftTypes:[],handovers:[]};
    this.db.prepare('INSERT INTO properties VALUES(?,0,?)').run(id,JSON.stringify(body));
    this.db.prepare('INSERT INTO user_properties (user_id,property_id) VALUES(?,?)').run(actor.id,id);
    this.db.prepare('INSERT INTO audit VALUES(?,?,?,?,?,?,?)').run(randomUUID(),id,actor.id,'property_create',new Date().toISOString(),0,
      JSON.stringify({propertyId:id,name,createdBy:actor.username,starterInventory:'empty'}));
    const response={id,propertyId:id,revision:0};
    this.db.prepare('INSERT INTO receipts VALUES(?,?,?,?)').run(actor.id,key,fingerprint,JSON.stringify(response));
    return response;
  }
  // A trial account is created by a stranger on the open internet, so it is validated
  // here rather than by a session, and its powers stop at its own single property.
  // The store is created with the same empty body as property_create: nothing is
  // invented about how many rooms it has. The cap keeps the shared test database from
  // being filled by a loop; reaching it is a service decision, not a user error.
  static trialStoreCap = 500;
  signup({username,password,propertyId,name}){
    if(typeof username!=='string'||!/^[a-zA-Z0-9._-]{3,64}$/.test(username))error(400,'signup_input');
    if(typeof password!=='string'||password.length<10||password.length>256)error(400,'password_length');
    if(typeof propertyId!=='string'||!/^[a-zA-Z0-9_-]{2,40}$/.test(propertyId))error(400,'signup_input');
    if(typeof name!=='string'||!name.trim()||name.trim().length>80)error(400,'signup_input');
    const storeId=propertyId.trim(),storeName=name.trim();
    if(this.db.prepare("SELECT COUNT(*) n FROM users WHERE origin='trial'").get().n>=Store.trialStoreCap)error(403,'signup_closed');
    return this.transaction(()=>{
      if(this.db.prepare('SELECT 1 FROM users WHERE username=?').get(username))error(409,'username_taken');
      if(this.db.prepare('SELECT 1 FROM properties WHERE id=?').get(storeId))error(409,'property_exists');
      const salt=randomBytes(16).toString('hex'),passwordHash=scryptSync(password,salt,64).toString('hex');
      const userId=randomUUID();
      this.db.prepare("INSERT INTO users (id,username,salt,password_hash,role,active,origin) VALUES(?,?,?,?,'admin',1,'trial')").run(userId,username,salt,passwordHash);
      const body={version:1,properties:[{id:storeId,name:storeName}],resources:[],roomTypes:[],physicalRooms:[],ratePlans:[],rateCells:[],
        orders:[],blocks:[],audit:[],notifications:[],noticeSettings:[],noticeRules:[],businessDate:null,
        nightAudits:[],shiftTypes:[],handovers:[]};
      this.db.prepare('INSERT INTO properties VALUES(?,0,?)').run(storeId,JSON.stringify(body));
      this.db.prepare('INSERT INTO user_properties (user_id,property_id) VALUES(?,?)').run(userId,storeId);
      this.db.prepare('INSERT INTO audit VALUES(?,?,?,?,?,?,?)').run(randomUUID(),storeId,userId,'property_create',new Date().toISOString(),0,
        JSON.stringify({propertyId:storeId,name:storeName,createdBy:username,starterInventory:'empty',origin:'trial'}));
      return {username,propertyId:storeId};
    });
  }
  // Team access. This writes the user tables, not a property body, so it is handled
  // before the property reducer and never advances a property revision.
  saveMember(actor,command,key,fingerprint){
    if(!this.permissionsFor(actor,command.propertyId).includes('member_save'))error(403,'forbidden');
    const username=command.username;
    if(typeof username!=='string'||!/^[a-zA-Z0-9._-]{3,64}$/.test(username))error(400,'member_input');
    if(actor.username===username)error(400,'member_self');
    const scope=this.manageScope(actor);
    const inScope=id=>scope.includes(id);
    const cleanIds=value=>{
      if(!Array.isArray(value)||!value.length||new Set(value).size!==value.length||!value.every(id=>typeof id==='string'))error(400,'member_scope');
      if(!value.every(inScope))error(403,'member_scope');
      return value;
    };
    const cleanRoles=value=>{
      if(value===undefined||value===null)return null;
      if(typeof value!=='object'||Array.isArray(value))error(400,'member_input');
      const out=Object.create(null);
      for(const [id,role] of Object.entries(value)){
        if(!inScope(id))error(403,'member_scope');
        // A property may hand out one of its own roles, not only the built-in four.
        if(role!==null&&!this.roleExists(id,role))error(400,'member_input');
        out[id]=role;
      }
      return out;
    };
    const target=this.db.prepare('SELECT * FROM users WHERE username=?').get(username);
    const before=target?{role:target.role,active:!!target.active,...this.memberSnapshot(target)}:null;
    if(target&&!before.propertyIds.some(inScope))error(403,'member_scope');
    const role=command.role===undefined?null:command.role;
    if(role!==null&&!Object.hasOwn(roleTypes,role))error(400,'member_input');
    const propertyIds=command.propertyIds===undefined?null:cleanIds(command.propertyIds);
    const propertyRoles=cleanRoles(command.propertyRoles);
    const removed=command.removePropertyIds===undefined?[]:cleanIds(command.removePropertyIds);
    const active=command.active===undefined?null:command.active;
    if(active!==null&&typeof active!=='boolean')error(400,'member_input');
    const password=command.password===undefined?null:command.password;
    if(password!==null&&(typeof password!=='string'||password.length<10||password.length>256))error(400,'password_length');
    // A property-defined role may hold member_save and hand out roles inside this
    // property, but the account row itself (its system role, password, existence) is
    // shared by every property this person touches and stays with account administrators.
    const globalChange=role!==null||password!==null||active!==null||propertyIds!==null||removed.length>0;
    if(actor.role!=='admin'&&(globalChange||!target))error(403,'forbidden');
    const existing=before?.propertyIds||[];
    if(!target&&(password===null||propertyIds===null||role===null))error(400,'member_input');
    // Account-wide changes affect every membership, even those omitted from the form.
    const memberships=new Set([...existing,...(propertyIds||[])]);
    if(globalChange)for(const p of memberships){
      if(!inScope(p)||this.propertyRole(actor,p)!=='admin')error(403,'member_scope');
    }
    for(const [p,override] of Object.entries(propertyRoles||{})){
      if(!memberships.has(p))error(400,'member_scope');
      // Clearing an override is itself a grant of the fallback role.
      const next=override??role??target.role;
      const mine=this.permissionsFor(actor,p);
      if(!mine.includes('member_save')||(next==='admin'&&this.propertyRole(actor,p)!=='admin')||
         this.actionsForRole(next,p).some(action=>!mine.includes(action)))error(403,'forbidden');
      const scope=this.roomTypeScope(actor,p);
      const types=Object.hasOwn(roleTypes,next)?[]:storedRoomTypes(this.db.prepare(
        'SELECT room_types FROM role_definitions WHERE property_id=? AND id=?').get(p,next)?.room_types);
      if(!types||scope&&(target?.role==='admin'||!types.length||types.some(id=>!scope.has(id))))error(403,'room_type_scope');
    }
    // Losing the last active administrator would lock the team out of its own access
    // page, so the change is refused rather than applied and discovered afterwards.
    const demoting=(role!==null&&role!=='admin')||(active===false);
    if(target&&target.role==='admin'&&target.active===1&&demoting){
      const others=this.db.prepare("SELECT 1 FROM users WHERE role='admin' AND active=1 AND id<>?").get(target.id);
      if(!others)error(400,'member_last_admin');
    }
    const prior=this.db.prepare('SELECT * FROM receipts WHERE user_id=? AND request_key=?').get(actor.id,key);
    if(prior){if(prior.fingerprint!==fingerprint)error(409,'idempotency_mismatch');return {...JSON.parse(prior.response),replayed:true};}
    // A repeated POST with the original key was handled above. A separate
    // Add member operation must never act as an edit, even after a race.
    if(command.createOnly===true&&target)error(409,'member_exists');
    const at=new Date().toISOString(),id=randomUUID();
    // Adding a property never implies removal of others. Removal requires
    // the explicit list and the member version that the administrator saw.
    if((removed.length||command.expectedMemberVersion!==undefined)&&
        (!target||command.expectedMemberVersion!==this.memberVersion(target.id)))error(409,'member_stale');
    if(removed.some(p=>!before?.propertyIds.includes(p)||propertyIds?.includes(p)))error(400,'member_scope');
    const retained=new Set([...(before?.propertyIds||[]),...(propertyIds||[])]);
    for(const p of removed)retained.delete(p);
    if(!retained.size||Object.keys(propertyRoles||{}).some(p=>!retained.has(p)))error(400,'member_scope');
    let userId=target?.id;
    if(!target){
      const salt=randomBytes(16).toString('hex'),passwordHash=scryptSync(password,salt,64).toString('hex');
      userId=randomUUID();
      // A member created by a trial administrator inherits the trial origin, otherwise
      // an invited "admin" could simply create a second property and defeat the cap.
      this.db.prepare('INSERT INTO users (id,username,salt,password_hash,role,active,origin) VALUES(?,?,?,?,?,?,?)').run(userId,username,salt,passwordHash,role,active===false?0:1,actor.origin||'staff');
      for(const p of propertyIds)this.db.prepare('INSERT INTO user_properties (user_id,property_id) VALUES(?,?)').run(userId,p);
    }else{
      if(role!==null)this.db.prepare('UPDATE users SET role=? WHERE id=?').run(role,userId);
      if(active!==null)this.db.prepare('UPDATE users SET active=? WHERE id=?').run(active?1:0,userId);
      if(password!==null){
        const salt=randomBytes(16).toString('hex'),passwordHash=scryptSync(password,salt,64).toString('hex');
        this.db.prepare('UPDATE users SET salt=?,password_hash=? WHERE id=?').run(salt,passwordHash,userId);
        // A changed password ends every existing session for that account at once.
        this.db.prepare('DELETE FROM sessions WHERE user_id=?').run(userId);
      }
      if(active===false)this.db.prepare('DELETE FROM sessions WHERE user_id=?').run(userId);
      for(const p of removed){
        this.db.prepare('DELETE FROM member_permissions WHERE user_id=? AND property_id=?').run(userId,p);
        this.db.prepare('DELETE FROM user_properties WHERE user_id=? AND property_id=?').run(userId,p);
      }
      for(const p of propertyIds||[])if(!before.propertyIds.includes(p)){
        // Discard orphaned grants left by old data before adding a membership.
        this.db.prepare('DELETE FROM member_permissions WHERE user_id=? AND property_id=?').run(userId,p);
        this.db.prepare('INSERT INTO user_properties (user_id,property_id) VALUES(?,?)').run(userId,p);
      }
    }
    if(propertyRoles)for(const [p,r] of Object.entries(propertyRoles))
      this.db.prepare('UPDATE user_properties SET role=? WHERE user_id=? AND property_id=?').run(r,userId,p);
    const current=this.memberSnapshot({id:userId});
    const affected=new Set([...(propertyIds||[]),...removed,...Object.keys(propertyRoles||{})]);
    if(!target||password!==null||active!==null&&active!==before.active||role!==null&&role!==before.role)
      for(const p of current.propertyIds)affected.add(p);
    const summary={username,role:role??before?.role,active:active??(before?.active??true),...current,
      changedPropertyIds:affected.size?[...affected]:current.propertyIds,removedPropertyIds:removed,
      passwordChanged:password!==null,previous:before,created:!target};
    this.db.prepare('INSERT INTO member_audit VALUES(?,?,?,?,?,?)').run(id,actor.id,userId,'member_save',at,JSON.stringify(summary));
    const response={id,username,created:!target};
    this.db.prepare('INSERT INTO receipts VALUES(?,?,?,?)').run(actor.id,key,fingerprint,JSON.stringify(response));
    return response;
  }
  // Call only after checking the active actor, property and current action scope.
  // Match the original command (including propertyId), before checking mutable
  // facts like whether a previously deleted role still exists.
  #replayReceipt(actor,key,fingerprint,canReplay=true){
    const prior=this.db.prepare('SELECT fingerprint,response FROM receipts WHERE user_id=? AND request_key=?').get(actor.id,key);
    if(!prior)return null;
    if(!canReplay)error(403,'forbidden');
    if(prior.fingerprint!==fingerprint)error(409,'idempotency_mismatch');
    return {...JSON.parse(prior.response),replayed:true};
  }
  // A role is a name plus the actions ticked for it. Editing a role changes what every
  // account holding it may do here, which is why it is audited like a membership change
  // and why the roles in use cannot simply be deleted out from under those accounts.
  saveRole(actor,command,key,fingerprint){
    const propertyId=command.propertyId;
    if(!this.permissionsFor(actor,propertyId).includes('role_save'))error(403,'forbidden');
    const prior=this.#replayReceipt(actor,key,fingerprint);
    if(prior)return prior;
    const name=typeof command.name==='string'?command.name.replace(/\s+/g,' ').trim():'';
    if(name.length<1||name.length>40)error(400,'role_input');
    if(!Array.isArray(command.actions)||command.actions.length>allActions.length||
      new Set(command.actions).size!==command.actions.length||
      !command.actions.every(action=>typeof action==='string'&&allActions.includes(action)))error(400,'role_input');
    const actions=[...command.actions].sort();
    // Room-type scope: omitted or empty means every room type; otherwise each id must be a room type of this property.
    let roomTypes='';
    if(command.roomTypeIds!==undefined&&command.roomTypeIds!==null){
      const ids=command.roomTypeIds,body=JSON.parse(this.db.prepare('SELECT body FROM properties WHERE id=?').get(propertyId)?.body||'{}');
      if(!Array.isArray(ids)||ids.length>200||new Set(ids).size!==ids.length||!ids.every(id=>(body.roomTypes||[]).some(t=>t.id===id&&t.propertyId===propertyId)))error(400,'role_input');
      roomTypes=ids.length?JSON.stringify([...ids].sort()):'';
    }
    const roleId=command.roleId===undefined||command.roleId===null?null:String(command.roleId);
    const existing=roleId===null?null:this.db.prepare('SELECT * FROM role_definitions WHERE property_id=? AND id=?').get(propertyId,roleId);
    if(roleId!==null&&!existing)error(404,'not_found');
    if(roleId!==null&&Object.hasOwn(roleTypes,roleId))error(400,'role_input');
    if(command.expectedRoleVersion!==undefined&&(!existing||command.expectedRoleVersion!==this.roleVersion(existing)))error(409,'member_stale');
    const previousTypes=existing?storedRoomTypes(existing.room_types):[];
    if(!previousTypes)error(403,'room_type_scope');
    const scope=this.roomTypeScope(actor,propertyId);
    if(scope){
      // An unchecked list denotes every type. A partial form cannot express that scope.
      if(!roomTypes||command.roomTypeIds.some(id=>!scope.has(id))||
         existing&&(!previousTypes.length||previousTypes.some(id=>!scope.has(id))))error(403,'room_type_scope');
    }
    // Editing a role can change every holder's effective grants, including the editor's.
    const mine=this.permissionsFor(actor,propertyId);
    if(!mine.includes('member_save')||actions.some(action=>!mine.includes(action)))error(403,'forbidden');
    const sameName=this.db.prepare('SELECT id FROM role_definitions WHERE property_id=? AND name=?').get(propertyId,name);
    if(sameName&&sameName.id!==existing?.id)error(409,'role_name_taken');
    if(!existing&&this.db.prepare('SELECT COUNT(*) n FROM role_definitions WHERE property_id=?').get(propertyId).n>=50)error(403,'role_limit');
    const at=new Date().toISOString(),id=existing?existing.id:`${rolePrefix}${randomUUID()}`;
    const before=existing?{name:existing.name,actions:this.actionsForRole(existing.id,propertyId),roomTypeIds:previousTypes}:null;
    if(existing)this.db.prepare('UPDATE role_definitions SET name=?,actions=?,room_types=?,updated_at=?,updated_by=? WHERE property_id=? AND id=?')
      .run(name,JSON.stringify(actions),roomTypes,at,actor.id,propertyId,id);
    else this.db.prepare('INSERT INTO role_definitions (property_id,id,name,actions,created_at,updated_at,updated_by,room_types) VALUES(?,?,?,?,?,?,?,?)').run(propertyId,id,name,JSON.stringify(actions),at,at,actor.id,roomTypes);
    this.db.prepare('INSERT INTO member_audit VALUES(?,?,?,?,?,?)').run(randomUUID(),actor.id,actor.id,'role_save',at,
      JSON.stringify({propertyIds:[propertyId],roleId:id,name,actions,roomTypeIds:roomTypes?JSON.parse(roomTypes):[],previous:before}));
    const response={id,name,actions,roomTypeIds:roomTypes?JSON.parse(roomTypes):[],created:!existing};
    this.db.prepare('INSERT INTO receipts VALUES(?,?,?,?)').run(actor.id,key,fingerprint,JSON.stringify(response));
    return response;
  }
  // A role that somebody still holds is refused rather than silently stripping that
  // person of every action the role carried.
  deleteRole(actor,command,key,fingerprint){
    const propertyId=command.propertyId;
    if(!this.permissionsFor(actor,propertyId).includes('role_delete'))error(403,'forbidden');
    const prior=this.#replayReceipt(actor,key,fingerprint);
    if(prior)return prior;
    const row=this.db.prepare('SELECT * FROM role_definitions WHERE property_id=? AND id=?').get(propertyId,command.roleId);
    if(!row)error(404,'not_found');
    if(command.expectedRoleVersion!==undefined&&command.expectedRoleVersion!==this.roleVersion(row))error(409,'member_stale');
    const roomTypeIds=storedRoomTypes(row.room_types);
    if(!roomTypeIds)error(403,'room_type_scope');
    const scope=this.roomTypeScope(actor,propertyId);
    if(scope&&(!roomTypeIds.length||roomTypeIds.some(id=>!scope.has(id))))error(403,'room_type_scope');
    const holders=this.db.prepare('SELECT COUNT(*) n FROM user_properties WHERE property_id=? AND role=?').get(propertyId,row.id).n;
    if(holders)error(409,'role_in_use');
    const at=new Date().toISOString();
    const actions=this.actionsForRole(row.id,propertyId);
    this.db.prepare('DELETE FROM role_definitions WHERE property_id=? AND id=?').run(propertyId,row.id);
    this.db.prepare('INSERT INTO member_audit VALUES(?,?,?,?,?,?)').run(randomUUID(),actor.id,actor.id,'role_delete',at,
      JSON.stringify({propertyIds:[propertyId],roleId:row.id,name:row.name,actions,roomTypeIds}));
    const response={id:row.id,deleted:true};
    this.db.prepare('INSERT INTO receipts VALUES(?,?,?,?)').run(actor.id,key,fingerprint,JSON.stringify(response));
    return response;
  }
  // The reference product lets an account carry a role *and* a few extra permissions.
  // The same is offered here, but nobody can hand out an action they do not hold
  // themselves, so an extra grant can never be a way to climb past one's own role.
  saveMemberPermissions(actor,command,key,fingerprint){
    const propertyId=command.propertyId;
    const mine=this.permissionsFor(actor,propertyId);
    if(!mine.includes('member_save')||!mine.includes('member_permission_save'))error(403,'forbidden');
    const scope=this.roomTypeScope(actor,propertyId);
    const target=this.db.prepare('SELECT * FROM users WHERE username=?').get(command.username);
    if(!target||!this.db.prepare('SELECT 1 FROM user_properties WHERE user_id=? AND property_id=?').get(target.id,propertyId))error(404,'not_found');
    if(scope){
      const theirs=this.roomTypeScope(target,propertyId);
      if(!theirs?.size||[...theirs].some(id=>!scope.has(id)))error(403,'room_type_scope');
    }
    if(!Array.isArray(command.actions)||command.actions.length>allActions.length||
      new Set(command.actions).size!==command.actions.length||
      !command.actions.every(action=>typeof action==='string'&&allActions.includes(action)))error(400,'member_input');
    if(command.actions.some(action=>!mine.includes(action)))error(403,'forbidden');
    const prior=this.db.prepare('SELECT * FROM receipts WHERE user_id=? AND request_key=?').get(actor.id,key);
    if(prior){if(prior.fingerprint!==fingerprint)error(409,'idempotency_mismatch');return {...JSON.parse(prior.response),replayed:true};}
    const at=new Date().toISOString();
    if(command.expectedMemberVersion!==undefined&&command.expectedMemberVersion!==this.memberVersion(target.id))error(409,'member_stale');
    const before=this.db.prepare('SELECT action FROM member_permissions WHERE user_id=? AND property_id=? ORDER BY action').all(target.id,propertyId).map(r=>r.action);
    this.db.prepare('DELETE FROM member_permissions WHERE user_id=? AND property_id=?').run(target.id,propertyId);
    for(const action of [...command.actions].sort())
      this.db.prepare('INSERT INTO member_permissions VALUES(?,?,?,?,?)').run(target.id,propertyId,action,actor.id,at);
    this.db.prepare('INSERT INTO member_audit VALUES(?,?,?,?,?,?)').run(randomUUID(),actor.id,target.id,'member_permission_save',at,
      JSON.stringify({propertyIds:[propertyId],username:target.username,actions:[...command.actions].sort(),previous:before}));
    const response={username:target.username,actions:[...command.actions].sort()};
    this.db.prepare('INSERT INTO receipts VALUES(?,?,?,?)').run(actor.id,key,fingerprint,JSON.stringify(response));
    return response;
  }
  // A published property site is public content. It is stored and audited apart from
  // property state, so publishing never advances a property revision and can never
  // be mixed into the operational audit a night audit or a handover reads.
  siteText(value,max){
    const out={};
    for(const language of ['zh','en','ms']){
      const raw=value&&typeof value[language]==='string'?value[language]:'';
      out[language]=raw.replace(/\s+/g,' ').trim().slice(0,max);
    }
    return out;
  }
  saveSite(actor,command,key,fingerprint){
    const propertyId=command.propertyId;
    // Publishing is decided by the site_save action within the property itself, so a
    // property-defined role can be trusted with it without becoming an administrator.
    if(!this.permissionsFor(actor,propertyId).includes('site_save')||!this.db.prepare('SELECT 1 FROM user_properties WHERE user_id=? AND property_id=?').get(actor.id,propertyId))error(403,'forbidden');
    const prior=this.#replayReceipt(actor,key,fingerprint);
    if(prior)return prior;
    const slug=command.slug===undefined?null:command.slug;
    if(slug!==null&&(typeof slug!=='string'||!/^[a-z0-9](?:[a-z0-9-]{0,46}[a-z0-9])?$/.test(slug)))error(400,'site_slug');
    const enabled=command.enabled===true;
    if(enabled&&!slug)error(400,'site_slug');
    if(slug){const clash=this.db.prepare('SELECT property_id FROM property_sites WHERE slug=? AND property_id<>?').get(slug,propertyId);if(clash)error(409,'site_slug_taken');}
    const row=this.db.prepare('SELECT * FROM properties WHERE id=?').get(propertyId);
    if(!row)error(404,'not_found');
    const body=propertyCatalog(row);
    // Only this property's own live room types and rate plans can be published, so a
    // site can never advertise a type or a plan from somewhere else.
    const ids=command.roomTypeIds,codes=command.planCodes;
    if(ids!==undefined&&ids!==null){if(!Array.isArray(ids)||new Set(ids).size!==ids.length)error(400,'site_input');
      for(const id of ids)if(!body.roomTypes.some(t=>t.propertyId===propertyId&&t.id===id&&!t.archived))error(400,'site_input');}
    if(codes!==undefined&&codes!==null){if(!Array.isArray(codes)||new Set(codes).size!==codes.length)error(400,'site_input');
      for(const code of codes)if(!body.ratePlans.some(p=>p.propertyId===propertyId&&p.code===code&&!p.archived))error(400,'site_input');}
    const before=this.db.prepare('SELECT * FROM property_sites WHERE property_id=?').get(propertyId);
    const previous=before?{...JSON.parse(before.body),enabled:!!before.enabled,slug:before.slug}:null;
    const blank={zh:'',en:'',ms:''};
    const keep=(value,fallback,max)=>value===undefined||value===null?fallback:this.siteText(value,max);
    const next={title:keep(command.title,previous?.title??blank,120),description:keep(command.description,previous?.description??blank,2000),
      contact:keep(command.contact,previous?.contact??blank,500),bookingNote:keep(command.bookingNote,previous?.bookingNote??blank,500),
      roomTypeIds:ids??previous?.roomTypeIds??[],planCodes:codes??previous?.planCodes??[]};
    const at=new Date().toISOString(),id=randomUUID();
    this.db.prepare(`INSERT INTO property_sites VALUES(?,?,?,?,?,?) ON CONFLICT(property_id) DO UPDATE SET
      slug=excluded.slug,enabled=excluded.enabled,body=excluded.body,updated_at=excluded.updated_at,updated_by=excluded.updated_by`)
      .run(propertyId,slug??before?.slug??null,enabled?1:0,JSON.stringify(next),at,actor.id);
    this.db.prepare('INSERT INTO site_audit VALUES(?,?,?,?,?,?)').run(id,actor.id,propertyId,'site_save',at,
      JSON.stringify({slug:slug??before?.slug??null,enabled,previous,next}));
    const response={id,propertyId,slug:slug??before?.slug??null,enabled};
    this.db.prepare('INSERT INTO receipts VALUES(?,?,?,?)').run(actor.id,key,fingerprint,JSON.stringify(response));
    return response;
  }
  visibleSites(user){
    const scope=this.db.prepare('SELECT property_id FROM user_properties WHERE user_id=?').all(user.id).map(p=>p.property_id);
    return this.db.prepare('SELECT * FROM property_sites').all()
      .filter(row=>scope.includes(row.property_id))
      .map(row=>({propertyId:row.property_id,slug:row.slug,enabled:!!row.enabled,updatedAt:row.updated_at,
        ...JSON.parse(row.body)}));
  }
  visibleSiteAudit(user){
    const scope=this.db.prepare('SELECT property_id FROM user_properties WHERE user_id=?').all(user.id).map(p=>p.property_id);
    // Two entries written in the same millisecond must still come back in the order
    // they happened, so the newest change is never shown as an older one.
    return this.db.prepare(`SELECT s.*,u.username actor FROM site_audit s JOIN users u ON u.id=s.actor_id ORDER BY s.at DESC, s.rowid DESC LIMIT 200`).all()
      .filter(row=>scope.includes(row.property_id))
      .map(row=>{const summary=JSON.parse(row.summary);return {id:row.id,at:row.at,actor:row.actor,propertyId:row.property_id,
        slug:summary.slug,enabled:!!summary.enabled,previous:summary.previous,next:summary.next};});
  }
  // A web request is decided as one unit. The first room type alone
  // cannot establish visibility for multi-type submissions.
  requestInRoomScope(types,row){
    if(!types)return true;
    if(!types.has(row.room_type_id))return false;
    if(row.selections==null)return true;
    try{
      const items=JSON.parse(row.selections);
      return Array.isArray(items)&&items.length>0&&items.every(item=>types.has(item?.roomTypeId));
    }catch{return false;}
  }
  requestScopes(user){
    const ids=this.db.prepare('SELECT property_id FROM user_properties WHERE user_id=?').all(user.id);
    return new Map(ids.map(({property_id:id})=>[id,this.roomTypeScope(user,id)]));
  }
  // Requests raised from a published site. They are read like any other operational
  // list: only the properties this account is scoped to, never another property's mail.
  visibleBookingRequests(user){
    const scopes=this.requestScopes(user);
    // Undecided requests are the ones someone has to act on, so they come first.
    const rank=status=>({pending:0,accepted:1,declined:2}[status]??3);
    return this.db.prepare('SELECT * FROM booking_requests').all()
      .filter(row=>scopes.has(row.property_id)&&this.requestInRoomScope(scopes.get(row.property_id),row))
      .sort((a,b)=>rank(a.status)-rank(b.status)||(a.created_at<b.created_at?1:a.created_at>b.created_at?-1:0))
      .map(row=>({id:row.id,propertyId:row.property_id,slug:row.slug,status:row.status,guest:row.guest_name,contact:row.contact,
        start:row.stay_from,end:row.stay_to,guests:row.guests,...savedRequestQuote(row),
        roomTypeId:row.room_type_id,note:row.note,language:row.language,
        createdAt:row.created_at,decidedAt:row.decided_at,decidedBy:row.decided_by,decisionNote:row.decision_note,
        withdrawnAt:row.withdrawn_at||null,reservationId:row.reservation_id,orderId:row.order_id}));
  }
  visibleBookingRequestEvents(user){
    const scopes=this.requestScopes(user),visible=[];
    // Apply the limit to visible events so out-of-scope requests cannot
    // displace this desk's own activity from the history.
    const events=this.db.prepare(`SELECT e.*,r.property_id,r.room_type_id,r.selections,u.username FROM booking_request_events e
      JOIN booking_requests r ON r.id=e.request_id LEFT JOIN users u ON u.id=e.actor
      JOIN user_properties p ON p.property_id=r.property_id AND p.user_id=?
      ORDER BY e.at DESC, e.rowid DESC`).iterate(user.id);
    for(const row of events){
      if(!scopes.has(row.property_id)||!this.requestInRoomScope(scopes.get(row.property_id),row))continue;
      const summary=JSON.parse(row.summary);
      visible.push({id:row.id,requestId:row.request_id,actor:row.actor==='public'?'public':(row.username||row.actor),
        action:row.action,at:row.at,...(['submit','withdraw'].includes(row.action)?requestSummary(row,summary):summary)});
      if(visible.length>=200)break;
    }
    return visible;
  }
  // Accepting a request rewrites it into the reservation it becomes, so the booking a
  // guest asked for is taken through the same inventory, revision and audit rules as
  // one taken at the desk. The price used is the one that was quoted, never a new one.
  // A notice is only raised for the people who can actually act on it, so nobody is
  // woken by something they have no way to deal with. It is stored, never delivered:
  // with no email, SMS or push connected, it is seen by signing in and not before.
  notifyProperty(propertyId,kind,summary,{action=null,roomTypeIds=null}={}){
    const at=new Date().toISOString();
    const people=this.db.prepare('SELECT u.* FROM users u JOIN user_properties p ON p.user_id=u.id WHERE u.active=1 AND p.property_id=?').all(propertyId);
    let raised=0;
    for(const person of people){
      if(action&&!this.permissionsFor(person,propertyId).includes(action))continue;
      const types=this.roomTypeScope(person,propertyId);
      if(types&&summary.roomTypeId&&!types.has(summary.roomTypeId))continue;
      if(types&&roomTypeIds?.some(id=>!types.has(id)))continue;
      this.db.prepare('INSERT INTO notifications VALUES(?,?,?,?,?,?)').run(randomUUID(),propertyId,person.id,kind,at,JSON.stringify(summary));
      raised++;
    }
    return raised;
  }
  // A property's own priority for each kind of notice. It is a setting, not business
  // state: it is stored and audited apart from the property body, so changing it never
  // advances a revision somebody else is working to. Only explicit overrides are kept,
  // so a level left at the default keeps following the current system rule.
  saveNoticeSettings(actor,command,key,fingerprint){
    const propertyId=command.propertyId;
    // An administrator of this property decides how its list is read. A property-level
    // role override counts here exactly as it does for every other action.
    if(!this.permissionsFor(actor,propertyId).includes('notice_severity_save'))error(403,'forbidden');
    const levels=cleanNoticeLevels(command.levels);
    if(!levels)error(400,'notice_levels');
    const prior=this.db.prepare('SELECT * FROM receipts WHERE user_id=? AND request_key=?').get(actor.id,key);
    if(prior){if(prior.fingerprint!==fingerprint)error(409,'idempotency_mismatch');return {...JSON.parse(prior.response),replayed:true};}
    const before=this.db.prepare('SELECT * FROM notice_settings WHERE property_id=?').get(propertyId);
    const previous=before?JSON.parse(before.body):{};
    const at=new Date().toISOString(),id=randomUUID();
    this.db.prepare(`INSERT INTO notice_settings VALUES(?,?,?,?) ON CONFLICT(property_id) DO UPDATE SET
      body=excluded.body,updated_at=excluded.updated_at,updated_by=excluded.updated_by`)
      .run(propertyId,JSON.stringify(levels),at,actor.id);
    this.db.prepare('INSERT INTO notice_settings_audit VALUES(?,?,?,?,?)').run(id,actor.id,propertyId,at,
      JSON.stringify({previous,next:levels}));
    const response={id,propertyId,levels};
    this.db.prepare('INSERT INTO receipts VALUES(?,?,?,?)').run(actor.id,key,fingerprint,JSON.stringify(response));
    return response;
  }
  visibleNoticeSettings(user){
    const scope=this.db.prepare('SELECT property_id FROM user_properties WHERE user_id=?').all(user.id).map(p=>p.property_id);
    return this.db.prepare('SELECT * FROM notice_settings').all().filter(row=>scope.includes(row.property_id))
      .map(row=>({propertyId:row.property_id,levels:JSON.parse(row.body),updatedAt:row.updated_at,updatedBy:row.updated_by}));
  }
  visibleNoticeSettingsAudit(user){
    const scope=this.db.prepare('SELECT property_id FROM user_properties WHERE user_id=?').all(user.id).map(p=>p.property_id);
    return this.db.prepare(`SELECT a.*,u.username actor FROM notice_settings_audit a JOIN users u ON u.id=a.actor_id
      ORDER BY a.at DESC, a.rowid DESC LIMIT 200`).all()
      .filter(row=>scope.includes(row.property_id))
      .map(row=>{const summary=JSON.parse(row.summary);return {id:row.id,at:row.at,actor:row.actor,
        propertyId:row.property_id,previous:summary.previous,next:summary.next};});
  }
  // The same shape as the priority setting, for the conditional rules. An administrator
  // of this property decides them; nothing about a rule is business state, so it is
  // answered from here and never advances a revision or raises a notice of its own.
  saveNoticeRules(actor,command,key,fingerprint){
    const propertyId=command.propertyId;
    if(!this.permissionsFor(actor,propertyId).includes('notice_rule_save'))error(403,'forbidden');
    const rules=cleanNoticeRules(command.rules);
    if(!rules)error(400,'notice_rules');
    const prior=this.db.prepare('SELECT * FROM receipts WHERE user_id=? AND request_key=?').get(actor.id,key);
    if(prior){if(prior.fingerprint!==fingerprint)error(409,'idempotency_mismatch');return {...JSON.parse(prior.response),replayed:true};}
    const before=this.db.prepare('SELECT * FROM notice_rules WHERE property_id=?').get(propertyId);
    const previous=before?JSON.parse(before.body):{};
    const at=new Date().toISOString(),id=randomUUID();
    this.db.prepare(`INSERT INTO notice_rules VALUES(?,?,?,?) ON CONFLICT(property_id) DO UPDATE SET
      body=excluded.body,updated_at=excluded.updated_at,updated_by=excluded.updated_by`)
      .run(propertyId,JSON.stringify(rules),at,actor.id);
    this.db.prepare('INSERT INTO notice_rules_audit VALUES(?,?,?,?,?)').run(id,actor.id,propertyId,at,
      JSON.stringify({previous,next:rules}));
    const response={id,propertyId,rules};
    this.db.prepare('INSERT INTO receipts VALUES(?,?,?,?)').run(actor.id,key,fingerprint,JSON.stringify(response));
    return response;
  }
  visibleNoticeRules(user){
    const scope=this.db.prepare('SELECT property_id FROM user_properties WHERE user_id=?').all(user.id).map(p=>p.property_id);
    return this.db.prepare('SELECT * FROM notice_rules').all().filter(row=>scope.includes(row.property_id))
      .map(row=>({propertyId:row.property_id,rules:JSON.parse(row.body),updatedAt:row.updated_at,updatedBy:row.updated_by}));
  }
  visibleNoticeRulesAudit(user){
    const scope=this.db.prepare('SELECT property_id FROM user_properties WHERE user_id=?').all(user.id).map(p=>p.property_id);
    return this.db.prepare(`SELECT a.*,u.username actor FROM notice_rules_audit a JOIN users u ON u.id=a.actor_id
      ORDER BY a.at DESC, a.rowid DESC LIMIT 200`).all()
      .filter(row=>scope.includes(row.property_id))
      .map(row=>{const summary=JSON.parse(row.summary);return {id:row.id,at:row.at,actor:row.actor,
        propertyId:row.property_id,previous:summary.previous,next:summary.next};});
  }
  // Build one fresh view per property, shared by the dashboard, bell and read markers.
  noticeContexts(user){
    const contexts=new Map();
    for(const [propertyId,types] of this.requestScopes(user)){
      const row=this.db.prepare('SELECT body FROM properties WHERE id=?').get(propertyId);
      if(!row)continue;
      const body=upgradeCatalog(JSON.parse(row.body));
      const view=roomScopeView(body,propertyId,types);
      const actions=new Set(this.permissionsFor(user,propertyId));
      // Request notifications are initially stored with the first room type.
      // Always check the final selection, even for old notices after a role change.
      const requests=view?new Set(this.db.prepare('SELECT id,room_type_id,selections FROM booking_requests WHERE property_id=?')
        .all(propertyId).filter(r=>this.requestInRoomScope(types,r)).map(r=>r.id)):null;
      contexts.set(propertyId,{body,view,actions,requests});
    }
    return contexts;
  }
  visibleStoredNotice(contexts,row){
    const context=contexts.get(row.property_id);if(!context)return null;
    const {view,actions,requests}=context,notice=JSON.parse(row.summary);
    if(row.kind==='booking_request'&&!actions.has('booking_request_decision'))return null;
    if(view&&(!view.allowedRef(notice)||view.partial.has(notice.reservationId)||
      ((row.kind==='booking_request'||notice.requestId)&&!requests.has(notice.requestId))))return null;
    return {...notice,id:row.id,propertyId:row.property_id,kind:row.kind,at:row.at};
  }
  // Only the notices addressed to this account, and only for properties it is scoped to.
  // Stored events and standing facts are put together here so the desk sees one list.
  visibleNotifications(user,contexts=this.noticeContexts(user)){
    const reads=new Map(this.db.prepare('SELECT notification_id id,at FROM notification_reads WHERE user_id=?').all(user.id).map(r=>[r.id,r.at]));
    const stored=[];
    const messages=this.db.prepare(`SELECT n.*,r.selections FROM notifications n
      LEFT JOIN booking_requests r ON n.kind='booking_request' AND r.property_id=n.property_id
      AND r.id=json_extract(n.summary,'$.requestId') WHERE n.user_id=? ORDER BY n.at DESC`).iterate(user.id);
    for(const row of messages){
      const notice=this.visibleStoredNotice(contexts,row);
      if(notice)stored.push(requestSummary(row,notice));
      if(stored.length===500)break;
    }
    // An override and a conditional rule both belong to the property that raised the
    // notice, so one property's choice can never reorder another property's list. The
    // rule is applied after the base level, and can only raise a standing fact towards
    // the top when that fact has grown large enough to warrant it.
    const overrides=new Map(this.visibleNoticeSettings(user).map(s=>[s.propertyId,s.levels]));
    const rules=new Map(this.visibleNoticeRules(user).map(s=>[s.propertyId,s.rules]));
    const staff=[...contexts.values()].flatMap(({body:b})=>(b.staffNotices||[])
      .filter(n=>(!n.recipient||n.recipient===user.username||n.actor===user.username)&&!(b.noticeWithdrawals||[]).some(w=>w.noticeId===n.id))
      .map(n=>({...n,kind:'staff_notice'})));
    const all=[...staff,...stored,...this.derivedNotifications(user,contexts)].map(n=>{
      const base=severityOf(n.kind,overrides.get(n.propertyId));
      const severity=escalateSeverity(n.kind,base,n.magnitude,rules.get(n.propertyId));
      const {body}=contexts.get(n.propertyId);
      return reminderForAccount(body,{...n,readAt:reads.get(n.id)??null,severity,escalated:severity!==base},user.username);
    });
    // What is waiting on a person comes first, then what they have not seen, then the
    // newest. A guest standing outside the door outranks a room that needs cleaning, and
    // notices from the same moment keep a stable order. A property may change that order.
    return all.sort((a,b)=>severityRank[a.severity]-severityRank[b.severity]||(a.readAt?1:0)-(b.readAt?1:0)||(a.at<b.at?1:a.at>b.at?-1:0)||(a.id<b.id?-1:1));
  }
  // Notices that are not events but facts still standing: a guest who should have arrived,
  // one who should have left, a room nobody has been given. They are worked out from the
  // property each time instead of being stored, so one that has been dealt with disappears
  // by itself rather than lingering as a message about something already done. Only
  // required night-audit exceptions are raised; advisory ones would only add noise.
  derivedNotifications(user,contexts=this.noticeContexts(user)){
    const isDate=value=>typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value);
    const today=localDay(new Date().toISOString());
    const out=[];
    for(const [propertyId,{body,view,actions,requests}] of contexts){
      const on=body.businessDate;
      const orders=(body.orders||[]).filter(o=>o.propertyId===propertyId&&(!view||view.orders.has(o.id)));
      // The same rule as a stored notice: only somebody who can act on it is told.
      const allowed=action=>actions.has(action);
      const add=(kind,action,notice)=>{
        if(!allowed(action))return;
        out.push({id:`derived:${kind}:${notice.orderId||notice.requestId||propertyId}:${notice.due}`,kind,propertyId,
          at:`${notice.due}T00:00:00.000Z`,...notice});
      };
      if(isDate(on)){
        for(const item of nightAuditExceptions({orders},on,o=>isBoxed(o))){
          if(item.kind==='no_show')add('no_show','edit',{orderId:item.orderId,guest:item.guest,due:item.date,date:item.date});
          else if(item.kind==='overdue_checkout')add('overdue_checkout','edit',{orderId:item.orderId,guest:item.guest,due:item.date,date:item.date});
        }
        // Arriving today with no room yet: as things stand they cannot be let in.
        for(const order of orders.filter(o=>o.status==='confirmed'&&!o.resourceId&&!isBoxed(o)&&o.start<=on&&o.end>on))
          add('unassigned_arrival','assign',{orderId:order.id,guest:order.guest,due:on,date:on});
        const dirty=saleResources(body,propertyId).filter(r=>r.cleaning==='dirty'&&(!view||view.resources.has(r.id))).length;
        if(dirty)add('rooms_to_clean','clean',{due:on,date:on,count:dirty,magnitude:dirty});
      }
      // A request nobody has answered is the one thing the site itself cannot chase.
      // The magnitude is how many are being left waiting at once, so a property can
      // say that a growing backlog deserves to be read sooner than a single one.
      const waiting=this.db.prepare("SELECT * FROM booking_requests WHERE property_id=? AND status='pending'").all(propertyId)
        .filter(request=>(!requests||requests.has(request.id))&&Date.now()-Date.parse(request.created_at)>=24*60*60*1000);
      for(const request of waiting)
        add('request_waiting','booking_request_decision',{requestId:request.id,guest:request.guest_name,due:today,date:today,
          magnitude:waiting.length});
      // Somebody has handed in their identity details and is standing behind a person's
      // decision: until it is reviewed they cannot be let in, and nothing is sent to
      // anybody to say so. Approved or rejected, the fact stops and so does the notice.
      // Self-registration switched off means nobody is waiting on it any more.
      if(this.checkin?.policy(propertyId).enabled){
        const pending=this.db.prepare("SELECT * FROM sc_grants WHERE property_id=? AND status='active' AND review='pending' AND submission IS NOT NULL").all(propertyId)
          .filter(grant=>orders.some(o=>o.id===grant.order_id));
        for(const grant of pending){
          const order=orders.find(o=>o.id===grant.order_id);
          add('checkin_review','sc_review',{orderId:order.id,grantId:grant.id,guest:order.guest,due:today,date:today,
            magnitude:pending.length});
        }
      }
    }
    return out;
  }
  // A small feed for the bell in the header: how much is still unread, and the newest
  // few. Polling this is cheap next to reading the whole state, so the desk can be told
  // something arrived without reloading the page they are working on.
  notificationFeed(user){
    // The account is read from the table rather than taken on trust, so what may be done
    // here is decided by the stored role and not by whatever the caller passed in.
    const fresh=this.db.prepare('SELECT * FROM users WHERE id=? AND active=1').get(user?.id);
    if(!fresh)error(401,'login_required');
    const all=this.visibleNotifications(fresh);
    return {unread:all.filter(n=>!n.readAt).length,items:all.slice(0,20)};
  }
  // Reading is personal and changes nothing else: no revision moves, no inventory is
  // touched, and the notice itself is never rewritten.
  readNotifications(actor,command,key,fingerprint){
    const prior=this.db.prepare('SELECT * FROM receipts WHERE user_id=? AND request_key=?').get(actor.id,key);
    if(prior){if(prior.fingerprint!==fingerprint)error(409,'idempotency_mismatch');return {...JSON.parse(prior.response),replayed:true};}
    const propertyId=command.propertyId;
    const read=new Set(this.db.prepare('SELECT notification_id id FROM notification_reads WHERE user_id=?').all(actor.id).map(r=>r.id));
    // A standing fact has no stored row, so its id is only readable if this account is
    // actually being shown it: anything else is answered as absent.
    const contexts=this.noticeContexts(actor);
    const factual=new Set(this.visibleNotifications(actor,contexts).filter(n=>n.propertyId===propertyId).map(n=>n.id));
    let ids;
    if(command.all===true){
      const stored=this.db.prepare('SELECT * FROM notifications WHERE user_id=? AND property_id=?').all(actor.id,propertyId)
        .filter(r=>!read.has(r.id)&&this.visibleStoredNotice(contexts,r)).map(r=>r.id);
      ids=[...new Set([...stored,...[...factual].filter(id=>!read.has(id))])];
    }
    else{
      const single=this.db.prepare('SELECT * FROM notifications WHERE id=?').get(command.notificationId);
      // A notice addressed to somebody else is not readable, and is treated as absent.
      if(single){if(single.user_id!==actor.id||single.property_id!==propertyId||!this.visibleStoredNotice(contexts,single))error(404,'not_found');}
      else if(!factual.has(command.notificationId))error(404,'not_found');
      ids=[command.notificationId];
    }
    const at=new Date().toISOString();
    for(const id of ids)this.db.prepare('INSERT OR IGNORE INTO notification_reads VALUES(?,?,?)').run(id,actor.id,at);
    const response={read:ids.length,propertyId};
    this.db.prepare('INSERT INTO receipts VALUES(?,?,?,?)').run(actor.id,key,fingerprint,JSON.stringify(response));
    return response;
  }
  bookingRequestCommand(row){
    const property=this.db.prepare('SELECT * FROM properties WHERE id=?').get(row.property_id);
    const body=upgradeCatalog(JSON.parse(property.body));
    const typeFor=id=>{
      const type=body.roomTypes.find(t=>t.propertyId===row.property_id&&t.id===id&&!t.archived);
      if(!type)error(409,'site_input');
      return type;
    };
    const type=typeFor(row.room_type_id);
    const days=[];for(let day=row.stay_from;day<row.stay_to;day=new Date(Date.parse(day+'T00:00:00Z')+86400000).toISOString().slice(0,10))days.push(day);
    const {quotedNightly:quoted,selections,rooms}=savedRequestQuote(row);
    const rates=quoted&&quoted.length===days.length?days.map((date,i)=>({date,amount:quoted[i]})):null;
    const email=/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(row.contact);
    const longContact=!email&&row.contact.length>40?`Contact: ${row.contact}`:'';
    const roomCount=Math.min(30,Math.max(1,Number(rooms)||1));
    // Every room gets its own stay, so accepting a request for several rooms goes
    // through exactly the same inventory and folio rules as any other multi-room stay.
    const stay=(selected,nightlyRates)=>({productId:selected.productId,roomTypeId:selected.id,gender:selected.gender||'any',
      start:row.stay_from,end:row.stay_to,group:'',
      nightly:nightlyRates?.[0]?.amount??0,...(nightlyRates?{nightlyRates}:{}),
      adults:row.guests,children:0,infants:0,
      occupants:Array.from({length:row.guests},()=>({name:'',gender:selected.gender||'any'}))});
    const date=body.businessDate||localDay(new Date());
    const stays=selections?selections.flatMap(line=>{
      const selected=typeFor(line.roomTypeId);
      const prices=line.nightly?days.map((date,i)=>({date,amount:line.nightly[i]})):null;
      return Array.from({length:line.rooms},()=>stay(selected,prices));
    }):Array.from({length:roomCount},()=>stay(type,rates));
    // The ordinary reservation planner rechecks current inventory (including
    // late departures) after the revision check, using the stored quote.
    return {type:'create_reservation',propertyId:row.property_id,bookingRequestId:row.id,
      mode:'reserve',bookingKind:'individual',autoAssign:false,source:'bookingengine',
      guest:row.guest_name,notes:[row.note,longContact,roomCount>1?`${roomCount} rooms requested`:'']
        .filter(Boolean).join(' — ').slice(0,2048),
      date,stays,
      ...(email?{email:row.contact}:row.contact.length<=40?{phone:row.contact}:{})};
  }
  // Declining keeps the request and the reason together: no inventory is touched, no
  // revision moves, and what the guest asked for stays on the record.
  decideBookingRequest(actor,command,key,fingerprint){
    const propertyId=command.propertyId;
    const row=this.db.prepare('SELECT * FROM booking_requests WHERE id=?').get(command.requestId);
    if(!row||row.property_id!==propertyId)error(404,'not_found');
    const prior=this.#replayReceipt(actor,key,fingerprint);
    if(prior)return prior;
    if(row.status!=='pending')error(409,'request_state');
    if(command.decision!=='decline')error(400,'request_input');
    const reason=String(command.reason??'').trim();
    if(!reason||reason.length>500)error(400,'request_reason');
    const at=new Date().toISOString(),id=randomUUID();
    const changed=this.db.prepare(`UPDATE booking_requests SET status=?,decided_at=?,decided_by=?,decision_note=? WHERE id=? AND status='pending'`)
      .run('declined',at,actor.id,reason,row.id);
    if(!changed.changes)error(409,'request_state');
    this.db.prepare('INSERT INTO booking_request_events VALUES(?,?,?,?,?,?)').run(id,row.id,actor.id,'decline',at,
      JSON.stringify({reason,actor:actor.username,guest:row.guest_name,from:row.stay_from,to:row.stay_to}));
    const response={id,requestId:row.id,propertyId,status:'declined'};
    this.db.prepare('INSERT INTO receipts VALUES(?,?,?,?)').run(actor.id,key,fingerprint,JSON.stringify(response));
    return response;
  }
  // Everything below is public: it answers without a session, and only for a site
  // that has actually been published.
  publicSite(slug){
    if(typeof slug!=='string'||!/^[a-z0-9](?:[a-z0-9-]{0,46}[a-z0-9])?$/.test(slug))error(404,'not_found');
    const row=this.db.prepare('SELECT * FROM property_sites WHERE slug=? AND enabled=1').get(slug);
    if(!row)error(404,'not_found');
    const property=this.db.prepare('SELECT * FROM properties WHERE id=?').get(row.property_id);
    if(!property)error(404,'not_found');
    const body=upgradeCatalog(JSON.parse(property.body)),site=JSON.parse(row.body);
    const types=body.roomTypes.filter(t=>!t.archived&&t.propertyId===row.property_id&&(!site.roomTypeIds.length||site.roomTypeIds.includes(t.id)));
    return {propertyId:row.property_id,slug,enabled:true,updatedAt:row.updated_at,
      propertyName:body.properties.find(p=>p.id===row.property_id)?.name||row.property_id,
      title:site.title,description:site.description,contact:site.contact,bookingNote:site.bookingNote,planCodes:site.planCodes,
      roomTypes:types.map(type=>({id:type.id,names:type.names||{},productId:type.productId,gender:type.gender||'any',
        photos:type.photos||[],cover:type.cover||'',descriptions:type.descriptions||{},roomDescriptions:body.physicalRooms.filter(r=>r.propertyId===row.property_id&&body.resources.some(unit=>unit.roomId===r.id&&unit.roomTypeId===type.id&&!unit.archived)&&!r.archived).map(r=>({label:r.label,descriptions:r.descriptions||{}})),
        maxGuests:type.maxGuests||1,
        units:saleResources(body,row.property_id).filter(r=>r.roomTypeId===type.id).length}))};
  }
  // Availability is read from the same inventory the front desk sells from, and a
  // price is only ever reported when a published rate plan actually has one.
  publicAvailability(input){
    const {site}=this.#availabilitySnapshot(input);
    // Keep the original nightly breakdown private for applying a promotion.
    // An over-limit stay is distinct from a legitimate unpriced inquiry.
    const roomTypes=site.roomTypes.map(r=>{
      const quoteTag=publicQuoteTag(site,r);
      return r.total===null||validStayAmount(r.total)?{...r,quoteTag}:
        {...r,quoteTag,overStayLimit:true,total:null,nightly:null,nightlyFrom:null};
    });
    return {...site,roomTypes,priceKnown:roomTypes.some(r=>r.total!==null)};
  }
  #availabilitySnapshot({slug,from,to,guests}={}){
    const site=this.publicSite(slug);
    const valid=day=>typeof day==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(day)&&Number.isFinite(Date.parse(day+'T00:00:00Z'))&&
      new Date(day+'T00:00:00Z').toISOString().slice(0,10)===day;
    if(!valid(from)||!valid(to)||to<=from||(Date.parse(to)-Date.parse(from))/86400000>31)error(400,'date_range');
    const count=Number(guests);if(!Number.isSafeInteger(count)||count<1||count>20)error(400,'guest_count');
    const property=this.db.prepare('SELECT * FROM properties WHERE id=?').get(site.propertyId);
    const body=propertyCatalog(property);
    // Match the desk's backdating guard on both search and submission. An
    // opening date alone is not an audit, and a guest cannot override one.
    if(isAudited(body,from)&&body.nightAudits?.some(r=>!r.propertyId||r.propertyId===site.propertyId))error(400,'audited');
    const businessDate=body.businessDate||localDay(new Date());
    const nights=[];for(let day=from;day<to;day=new Date(Date.parse(day+'T00:00:00Z')+86400000).toISOString().slice(0,10))nights.push(day);
    // Only explicit dated prices are public. Legacy plans may omit the property
    // on the plan itself. Include departure for CTD, never as a charged night.
    // Check the full local catalog before hiding inactive plans. Archived codes
    // also own historical cells and cannot be reused as a new public price.
    const catalog=body.ratePlans.filter(p=>p.propertyId===site.propertyId);
    const active=createRatePlanReader({ratePlans:catalog},site.propertyId);
    // An unpublished parent can back a listed child. Keep its mapping for
    // validation, without exposing it for sale or using its default price.
    const ratePlans=catalog.filter(p=>active(p.code)===p)
      .map(({code,roomTypeIds,inclusions,kind,parentCode,cancellationPolicy})=>
        ({propertyId:site.propertyId,code,roomTypeIds,inclusions,kind,parentCode,cancellationPolicy}));
    const listed=ratePlans.filter(p=>site.planCodes.includes(p.code));
    const rateCells=(body.rateCells||[]).filter(c=>c.propertyId===site.propertyId&&c.date>=from&&c.date<=to);
    // Check meal availability and cancellation terms as at the desk.
    // Only prices leave the quote, never the policy or entitlements.
    const directoryHistory=(body.directoryHistory||[]).filter(r=>r.propertyId===site.propertyId&&r.kind==='meal');
    const stayPrice=roomTypeId=>{
      let best=null;
      for(const plan of listed){
        if(!Array.isArray(plan.roomTypeIds)||!plan.roomTypeIds.includes(roomTypeId))continue;
        let quote;
        try{
          quote=quoteRateStay({ratePlans,rateCells,directoryHistory,roomTypes:body.roomTypes},site.propertyId,{roomTypeId,ratePlanCode:plan.code,start:from,end:to});
        }catch(e){
          if(['rate_missing','rate_closed','rate_arrival','rate_departure','rate_length','rate_meal_unavailable','rate_cell_conflict','rate_input','rate_plan','rate_parent','policy_input'].includes(e.message))continue;
          throw e;
        }
        const nightly=quote.nightlyRates.map(r=>r.amount);
        if(nightly.some(n=>!Number.isSafeInteger(n)||n<0))continue;
        // Compare whole plans, never a combination of unrelated nightly minima.
        const total=nightly.reduce((sum,n)=>sum+n,0);
        if(Number.isSafeInteger(total)&&(!best||total<best.total))best={nightly,total};
      }
      return best;
    };
    const roomTypes=site.roomTypes.map(type=>{
      let available=null,error_=null;
      try{
        available=rateAvailability(body,site.propertyId,type.id,from,businessDate,to);
      }catch(e){error_='availability_unavailable';}
      const price=stayPrice(type.id);
      return {...type,id:type.id,names:type.names,productId:type.productId,maxGuests:type.maxGuests,units:type.units,
        available:error_?null:available,unknown:!!error_,
        fitsGuests:type.maxGuests>=count,
        nightlyFrom:price?Math.min(...price.nightly):null,
        total:price?.total??null,
        nightly:price?.nightly??null,
        nights:nights.length};
    });
    return {body,site:{...site,nights:nights.length,from,to,guests:count,businessDate,
      // A price is only trustworthy when every night of the stay actually has one.
      priceKnown:roomTypes.some(t=>t.total!==null),
      roomTypes}};
  }
  // What a published site collects instead of a booking. It answers without a session,
  // stores the request as undecided, and quotes without charging, holding or
  // confirming anything: only the front desk can turn it into a stay.
  // 促销码: uses are counted from requests that carried the code and were not rejected or withdrawn.
  promoUses(propertyId,code){
    return this.db.prepare(`SELECT COUNT(*) n FROM booking_request_events e JOIN booking_requests r ON r.id=e.request_id
      WHERE r.property_id=? AND e.action='promo' AND json_extract(e.summary,'$.code')=? AND r.status NOT IN ('rejected','declined','withdrawn')`).get(propertyId,code).n;
  }
  applyPromo(propertyId,{promoCode,roomTypeId,from,to,nightly}){
    const property=this.db.prepare('SELECT * FROM properties WHERE id=?').get(propertyId);
    const body=JSON.parse(property.body),code=String(promoCode).trim().toUpperCase();
    const result=promoQuote(body,propertyId,{code,roomTypeId,from,to,today:body.businessDate||localDay(new Date()),nightly,used:this.promoUses(propertyId,code)});
    if(!result)error(400,'promo_code');
    return result;
  }
  submitBookingRequest(input){
    // Reserve promo usage and persist the quote, history and notices as one
    // operation. Nothing about a partial selection may escape to the desk.
    return this.transaction(()=>this.#recordBookingRequest(input));
  }
  #recordBookingRequest({slug,roomTypeId,from,to,guests,rooms=1,name,contact,note,language,selections,promoCode,quoteTags}={}){
    const selected=selections!==undefined;
    const requested=selected?selections:[{roomTypeId,rooms:rooms??1}];
    if(!Array.isArray(requested)||!requested.length||requested.length>8||
      new Set(requested.map(r=>r?.roomTypeId)).size!==requested.length)error(400,'room_count');
    const {site,body}=this.#availabilitySnapshot({slug,from,to,guests});
    const {guests:count,nights}=site;
    const lines=requested.map(item=>{
      const quote=site.roomTypes.find(t=>t.id===item?.roomTypeId);
      // Older pages supplied no tags. New pages must match every selected
      // type in this transaction, even if the sum stayed the same.
      if(quoteTags!==undefined&&(!quote||quote.unknown||!(quote.available>0)||
        !quoteTags||typeof quoteTags!=='object'||Array.isArray(quoteTags)||!Object.hasOwn(quoteTags,quote.id)||
        quoteTags[quote.id]!==publicQuoteTag(site,quote)))error(400,'quote_changed');
      if(!quote)error(400,selected?'room_count':'site_input');
      if(!quote.fitsGuests||quote.productId==='bed'&&count!==1)error(400,selected?'room_count':'guest_count');
      const n=Number(item.rooms);
      // Legacy single-room inquiries are allowed even with no availability.
      // The desk still performs the inventory check when it accepts a request.
      if(!Number.isSafeInteger(n)||n<1||n>8||
        (selected||n>1)&&Number.isSafeInteger(quote.available)&&n>quote.available)error(400,'room_count');
      if(promoCode&&!quote.nightly)error(400,'promo_code');
      const promo=promoCode?this.applyPromo(site.propertyId,{promoCode,roomTypeId:quote.id,from,to,nightly:quote.nightly}):null;
      const nightly=promo?.nightly??quote.nightly;
      const perStay=nightly?nightly.reduce((sum,v)=>sum+v,0):null;
      if(perStay!==null&&!validStayAmount(perStay))error(400,'amount');
      return {roomTypeId:quote.id,rooms:n,nightly,total:perStay===null?null:perStay*n,
        ...(promo?{promo:{code:promo.code,discount:promo.discount*n}}:{})};
    });
    const {rooms:roomCount,quotedTotal,quotedNightly}=selectionQuote(lines);
    if(roomCount>8)error(400,'room_count');
    // Each type was counted independently. Try mixed types together before
    // recording a request, a discount use or a notification. Never reserve here.
    if(lines.length>1&&!canFitSelection(body,site.propertyId,lines,from,to,site.businessDate))error(400,'room_count');
    roomTypeId=lines[0].roomTypeId;
    const guestName=String(name??'').replace(/\s+/g,' ').trim();
    if(!guestName||guestName.length>100)error(400,'guest_name');
    const contactText=String(contact??'').replace(/\s+/g,' ').trim();
    if(!contactText||contactText.length>254)error(400,'contact');
    // Notes are the one free-text field a bot fills with links. Three is already more
    // than a guest arranging a stay needs, and refusing it writes nothing at all.
    if((String(note??'').match(/https?:\/\//gi)||[]).length>3)error(400,'site_input');
    const noteText=String(note??'').trim().slice(0,2000);
    const lang=['zh','en','ms'].includes(language)?language:'en';
    const id=randomUUID(),at=new Date().toISOString();
    this.db.prepare(`INSERT INTO booking_requests
      (id,property_id,slug,status,guest_name,contact,stay_from,stay_to,guests,rooms,room_type_id,note,language,
       quoted_total,quoted_nightly,created_at,selections)
      VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`)
      .run(id,site.propertyId,slug,'pending',guestName,contactText,from,to,count,roomCount,roomTypeId,noteText,lang,
        quotedTotal,quotedNightly?JSON.stringify(quotedNightly):null,at,selected?JSON.stringify(lines):null);
    const event=this.db.prepare('INSERT INTO booking_request_events VALUES(?,?,?,?,?,?)');
    const summary={slug,roomTypeId,from,to,guests:count,rooms:roomCount,nights,quotedTotal};
    event.run(randomUUID(),id,'public','submit',at,JSON.stringify({...summary,language:lang}));
    if(selected)event.run(randomUUID(),id,'public','selection',at,JSON.stringify({selections:lines}));
    if(promoCode)event.run(randomUUID(),id,'public','promo',at,JSON.stringify({
      code:lines[0].promo.code,discount:lines.reduce((sum,line)=>sum+line.promo.discount,0)}));
    this.notifyProperty(site.propertyId,'booking_request',{requestId:id,guest:guestName,...summary},
      {action:'booking_request_decision',roomTypeIds:lines.map(line=>line.roomTypeId)});
    return {id,reference:id.slice(0,8).toUpperCase(),status:'pending',nights,rooms:roomCount,quotedTotal,quotedNightly,
      ...(selected?{selections:lines}:{})};
  }
  // A reference is short enough to guess, so it is not a secret. Looking a request up
  // or withdrawing it also asks for the exact contact details left with it, so one
  // guest can neither read nor cancel another's request. Only public facts are returned:
  // no account, no internal audit note, no other guest.
  normalizeContact(value){return String(value??'').trim().toLowerCase().replace(/\s+/g,'');}
  findBookingRequest({slug,reference,contact}={}){
    const ref=String(reference??'').trim().toUpperCase();
    if(!/^[0-9A-F]{8}$/.test(ref))error(404,'site_input');
    const row=this.db.prepare('SELECT * FROM booking_requests WHERE slug=? AND substr(upper(id),1,8)=?').get(slug,ref);
    const contactKey=this.normalizeContact(contact);
    if(!contactKey||!row||this.normalizeContact(row.contact)!==contactKey)error(404,'site_input');
    return row;
  }
  lookupBookingRequest(input){
    const row=this.findBookingRequest(input);
    const property=this.db.prepare('SELECT body FROM properties WHERE id=?').get(row.property_id);
    const types=property?upgradeCatalog(JSON.parse(property.body)).roomTypes:[];
    const names=id=>types.find(t=>t.id===id&&t.propertyId===row.property_id)?.names||{};
    const {rooms,quotedTotal,selections}=savedRequestQuote(row);
    return {reference:String(row.id).slice(0,8).toUpperCase(),status:row.status,withdrawn:!!row.withdrawn_at,
      start:row.stay_from,end:row.stay_to,guests:row.guests,rooms,
      roomType:names(row.room_type_id),roomTypeId:row.room_type_id,quotedTotal,
      ...(selections?{selections:selections.map(line=>({roomType:names(line.roomTypeId),rooms:line.rooms,
        nightly:line.nightly??null,total:line.total??null}))}:{}),
      createdAt:row.created_at,decidedAt:row.decided_at,
      decisionNote:row.withdrawn_at?null:(row.decision_note||null),
      canWithdraw:row.status==='pending'};
  }
  withdrawBookingRequest(input){
    return this.transaction(()=>this.#withdrawBookingRequest(input));
  }
  #withdrawBookingRequest(input){
    const row=this.findBookingRequest(input);
    if(row.status!=='pending'||row.withdrawn_at)error(409,'request_state');
    const at=new Date().toISOString();
    // The status column keeps its original three values, so a guest withdrawal is a
    // declined request with its own marker and an append-only event. No table is
    // rebuilt, no booking is touched and no business revision moves.
    const changed=this.db.prepare(`UPDATE booking_requests SET status='declined',decided_at=?,decided_by=NULL,
      decision_note='withdrawn_by_guest',withdrawn_at=? WHERE id=? AND status='pending'`).run(at,at,row.id);
    if(!changed.changes)error(409,'request_state');
    const {rooms,quotedTotal}=savedRequestQuote(row);
    this.db.prepare('INSERT INTO booking_request_events VALUES(?,?,?,?,?,?)').run(randomUUID(),row.id,'guest','withdraw',at,
      JSON.stringify({reference:String(row.id).slice(0,8).toUpperCase(),from:row.stay_from,to:row.stay_to,rooms,quotedTotal}));
    return this.lookupBookingRequest(input);
  }
  session(token) {
    if(typeof token!=='string'||!/^[a-f0-9]{64}$/.test(token))error(401,'login_required');
    const row=this.db.prepare(`SELECT u.*,s.csrf FROM sessions s JOIN users u ON u.id=s.user_id WHERE token_hash=? AND expires>? AND u.active=1`).get(hash(token),Date.now());
    if(!row)error(401,'login_required');
    const key=this.#mfaFor(row);
    if(key&&!this.db.prepare('SELECT 1 FROM admin_mfa_sessions WHERE token_hash=? AND key_id=?').get(hash(token),key.keyId))
      error(401,'login_required');
    return {user:this.publicUser(row),csrf:row.csrf};
  }
  logout(token) { this.db.prepare('DELETE FROM sessions WHERE token_hash=?').run(hash(token)); }
  authorize(user,propertyId) {
    // Always re-read authorization, including on idempotency retries.
    if(!this.db.prepare('SELECT 1 FROM users WHERE id=? AND active=1').get(user.id)||
       !this.db.prepare('SELECT 1 FROM user_properties WHERE user_id=? AND property_id=?').get(user.id,propertyId))error(403,'forbidden');
  }
  // Read only a single purpose at a time. Recheck both membership and room
  // scope for every page, including the anchor. No extra copy of the ledger.
  auditHistory(user,params={}){
    const {propertyId,kind,from,to,orderId,cursor,revision}=params;
    const actions={
      movement:MOVEMENTS,
      roomStatus:['block','unblock','bulk_block','bulk_unblock','clean','bulk_clean'],
      finance:['undo_checkout','settle_undo','settle_unsplit','reopen_folio','ar_undo_post','ar_undo_write_off','ar_undo_adjust','undo_reservation_payment','restore_cancel'],
      reception:['create','create_reservation','create_hourly','checkin','checkout','cancel','undo_checkin','undo_checkout','restore_cancel'],
      commission:['commission_save'],property:null,stay:null,reservation:null
    };
    const bad=()=>error(400,'report_input');
    if(!Object.hasOwn(actions,kind)||typeof propertyId!=='string'||!propertyId||
       !/^(0|[1-9]\d*)$/.test(String(revision))||!Number.isSafeInteger(Number(revision)))bad();
    const dated=['finance','reception','movement'].includes(kind);
    if(dated||from!=null||to!=null){
      if((!dated&&kind!=='roomStatus')||!isDate(from)||!isDate(to)||from>to)bad();
    }
    const linked=kind==='stay'||kind==='reservation';
    if(linked?typeof orderId!=='string'||!orderId:orderId!=null)bad();
    if(cursor!=null&&(typeof cursor!=='string'||!cursor||cursor.length>200))bad();
    this.authorize(user,propertyId);
    const actor=this.db.prepare('SELECT id,role FROM users WHERE active=1 AND id=?').get(user.id);
    if(!actor)error(403,'forbidden');
    const scope=this.roomTypeScope(actor,propertyId);
    const prop=this.db.prepare(scope||linked?'SELECT revision,body FROM properties WHERE id=?':
      'SELECT revision FROM properties WHERE id=?').get(propertyId);
    if(!prop)error(403,'forbidden');
    if(prop.revision!==Number(revision))error(409,'stale_revision');
    const body=scope?upgradeCatalog(JSON.parse(prop.body)):linked?JSON.parse(prop.body):null;
    const view=scope?roomScopeView(body,propertyId,scope):null;
    const permissions=this.permissionsFor(actor,propertyId);
    let related,parent;
    if(linked){
      const visible=body.orders.filter(o=>o.propertyId===propertyId&&(!view||view.orders.has(o.id)));
      const order=visible.find(o=>o.id===orderId);
      if(!order)error(404,'not_found');
      parent=kind==='reservation'?order.reservationId:null;
      related=new Set(visible.filter(o=>o.id===orderId||parent&&o.reservationId===parent).map(o=>o.id));
    }
    const fields=(row,names)=>Object.fromEntries(names.filter(key=>row[key]!=null).map(key=>[key,row[key]]));
    const allowed=actions[kind];
    // Same Malaysia calendar as localDay. Keep the formatter local to this
    // page and reuse the result for tied timestamps in a batch.
    let formatter,lastAt,lastDay;
    const operationDay=at=>{
      if(at===lastAt)return lastDay;
      lastAt=at;
      const date=new Date(at);
      formatter??=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kuala_Lumpur',year:'numeric',month:'2-digit',day:'2-digit'});
      lastDay=Number.isFinite(date.getTime())?formatter.format(date):'';
      return lastDay;
    };
    const project=a=>{
      if(allowed&&!allowed.includes(a.action))return null;
      const row=roomScopeAudit({...JSON.parse(a.summary),id:a.id,propertyId,type:a.action,actor:a.actor,at:a.at,revision:a.revision},view,permissions);
      if(!row)return null;

      if(from){
        const day=kind==='finance'?row.businessDate||row.postingBusinessDate||operationDay(a.at):
          kind==='reception'?row.postingBusinessDate:operationDay(a.at);
        if(!day||day<from||day>to)return null;
      }
      if(linked&&!(parent&&parent===row.reservationId)&&!related.has(row.orderId)&&
         !related.has(row.fromId)&&!related.has(row.toId)&&!row.stayIds?.some(id=>related.has(id))&&
         !row.settledStayIds?.some(id=>related.has(id))&&!row.allocations?.some(m=>related.has(m.orderId))&&
         !row.handledAuditOrders?.some(m=>related.has(m.orderId)))return null;
      const base=fields(row,['id','propertyId','type','at','actor','revision','orderId']);
      if(kind==='movement'){
        const snapshot=s=>s?fields(s,['resourceId','occupiedResourceId','start','end','nightly','charge','status','finalCharge']):null;
        const change=row.stayChange;
        if(change)base.stayChange={before:snapshot(change.before),after:snapshot(change.after),reason:change.reason};
        if(row.fields?.includes('dragDate'))base.fields=['dragDate'];
        if(row.stayIds)base.stayIds=row.stayIds;
        if(row.inventoryChange){
          const {before,after,reason}=row.inventoryChange;
          const members=list=>(list||[]).map(r=>fields(r,['id','inventoryStatus','resourceId']));
          base.inventoryChange={before:members(before),after:members(after),reason};
        }
      }else if(kind==='roomStatus'){
        Object.assign(base,fields(row,['resourceId','resourceIds','cleaning','start','end','roomStatusRows','blockChange']));
      }else if(kind==='commission'){
        const part=x=>x?fields(x,['amount','reference','settledAt']):null;
        base.commissionChange={before:part(row.commissionChange?.before),after:part(row.commissionChange?.after)};
      }else if(kind==='finance')Object.assign(base,fields(row,['businessDate','postingBusinessDate','reason']));
      else if(kind==='reception')Object.assign(base,fields(row,['reservationId','postingBusinessDate','source','resourceId']));
      else if(kind==='property'&&row.resourceId)base.resourceId=row.resourceId;
      return base;
    };
    // Page by the same (operation time, insertion order) pair as the initial
    // view. Identical timestamps are common for batch operations.
    const select='SELECT a.*,a.rowid seq,u.username actor FROM audit a JOIN users u ON u.id=a.actor_id WHERE a.property_id=?';
    const args=[propertyId];let sql=select;
    if(cursor){
      const anchor=this.db.prepare(select+' AND a.id=?').get(propertyId,cursor);
      if(!anchor||!project(anchor))bad();
      sql+=' AND (a.at,a.rowid)<(?,?)';args.push(anchor.at,anchor.seq);
    }
    if(allowed){sql+=' AND a.action IN ('+allowed.map(()=>'?').join(',')+')';args.push(...allowed);}
    // Prune distant UTC timestamps before sorting or reading the JSON. Keep
    // a day on each side and all legacy formats for the exact local check.
    // A finance/reception posting date can be far from the operation time.
    if(from&&(kind==='movement'||kind==='roomStatus')){
      sql+=` AND (a.at NOT GLOB '????-??-??T??:??:??.???Z'
        OR coalesce(substr(a.at,1,10) BETWEEN date(?,'-1 day') AND date(?,'+1 day'),1))`;
      args.push(from,to);
    }
    const items=[];let nextCursor=null;
    for(const a of this.db.prepare(sql+' ORDER BY a.at DESC,a.rowid DESC').iterate(...args)){
      const entry=project(a);if(!entry)continue;
      if(items.length===100){nextCursor=items.at(-1).id;break;}
      items.push(entry);
      if(kind==='commission'&&items.length===50)break;
    }
    return {propertyId,kind,revision:prop.revision,items,nextCursor};
  }
  // The desk lost its response. Return no order identifiers, command body,
  // fingerprint, payment details or credentials, even to the original author.
  deskReceipt(user,propertyId,key) {
    if(typeof key!=='string'||!/^[a-zA-Z0-9_-]{8,100}$/.test(key)||
        typeof propertyId!=='string'||!propertyId||propertyId.length>100)error(400,'input');
    const row=this.db.prepare(`SELECT r.response FROM receipts r
      JOIN users u ON u.id=r.user_id AND u.active=1
      JOIN user_properties p ON p.user_id=u.id AND p.property_id=?
      WHERE r.user_id=? AND r.request_key=?`).get(propertyId,user.id,key);
    const result=row&&JSON.parse(row.response);
    if(result?.propertyId!==propertyId||!Number.isSafeInteger(result.revision))return {saved:false};
    return {saved:true,revision:result.revision};
  }
  read(user) {
    const fresh=this.db.prepare('SELECT * FROM users WHERE id=? AND active=1').get(user.id);
    if(!fresh)error(401,'login_required');
    // An administrator with no property yet still needs to load the workspace to reach
    // the control that creates the first one. Nothing is disclosed: with no property
    // scope there is no property row to read, and every command still needs authorize().
    const {role,allowedActions,propertyIds:ids,propertyRoles,allowedActionsByProperty}=this.publicUser(fresh);
    // Global menus and property actions must come from the same account read.
    const deskAccess={role,allowedActions,propertyIds:ids,propertyRoles,allowedActionsByProperty};
    if(fresh.role==='admin'&&!ids.length)
      return {ratePlans:[],rateCells:[],rateChanges:[],version:1,properties:[],resources:[],roomTypes:[],physicalRooms:[],
        reservations:[],orders:[],blocks:[],audit:[],revisions:{},businessDates:{},nightAudits:[],shiftTypes:[],handovers:[],
        members:this.visibleMembers(fresh),memberAudit:this.visibleMemberAudit(fresh),roles:[],sites:[],siteAudit:[],
        bookingRequests:[],bookingRequestEvents:[],notifications:[],noticeSettings:[],noticeSettingsAudit:[],
        noticeRules:[],noticeRulesAudit:[],noPropertyYet:true,deskAccess};

    const result={commissionPeriods:[],arPeriods:[],arAccounts:[],arItems:[],arEvents:[],ratePlans:[],rateCells:[],rateChanges:[],version:1,properties:[],resources:[],roomTypes:[],physicalRooms:[],reservations:[],orders:[],blocks:[],audit:[],revisions:{},businessDates:{},nightAudits:[],shiftTypes:[],handovers:[],members:[],memberAudit:[],roles:[],sites:[],siteAudit:[],bookingRequests:[],bookingRequestEvents:[],notifications:[],noticeSettings:[],noticeSettingsAudit:[],noticeRules:[],noticeRulesAudit:[]};
    result.deskAccess=deskAccess;
    const roomViews=new Map();
    for(const id of ids){
      const row=this.db.prepare('SELECT * FROM properties WHERE id=?').get(id);
      const body=propertyCatalog(row);
      // Secondary booking references are a server-side duplicate guard, not
      // contact details for a particular stay. Do not include them in /api/state.
      for(const o of body.orders)if(o.external)delete o.external.parentReferences;
      const scope=this.roomTypeScope(fresh,id),view=roomScopeView(body,id,scope);
      if(view){
        roomViews.set(id,view);
        (result.roomScopeLimited??=[]).push(id);
        const slots=sharedOccupancy(body,view);
        (result.sharedOccupancy??=[]).push(...slots);
        const variants=sharedRoomPlans(body,view,slots);
        if(variants.length)(result.sharedRoomPlans??=[]).push(...variants);
        const allSlots=slots.concat(variants.flatMap(p=>p.slots));
        (result.sharedAvailability??=[]).push(...sharedAvailability(body,view,allSlots));
      }
      const allowed=allowedActionsByProperty[id];

      if (!view&&allowed.includes('ar_report_view')) {
        for (const field of ['arAccounts','arItems','arEvents','arPeriods']) result[field].push(...(body[field]||[]).filter(item=>item.propertyId===id));
      }
      const closed=(body.commissionPeriods||[]).filter(entry=>entry.propertyId===id);
      if(allowed.includes('commission_save')||allowed.includes('commission_close_month')){
        if(!view)result.commissionPeriods.push(...closed);
        else if(closed.length)(result.commissionClosedThrough??={})[id]=closed.at(-1).month;
      }
      result.businessDates[id]=body.businessDate ?? null;
      result.nightAudits.push(...(body.nightAudits||[]).map(entry=>view?view.nightAudit(entry):({...entry,propertyId:id})));
      result.shiftTypes.push(...(body.shiftTypes||[]).map(entry=>({...entry,propertyId:id})));
      result.handovers.push(...(body.handovers||[]).map(entry=>view?handoverWindowOnly(entry,id):({...entry,propertyId:id})));
      const visibleNotice=n=>fresh.role==='admin'||!n.recipient||n.recipient===fresh.username||n.actor===fresh.username;
      for(const field of ['deskHistory','receptionHistory','completionHistory','operationsHistory','directoryHistory','customerTagHistory','memoHistory','noticeScopes','staffNotices','noticeWithdrawals','commissionRates','listingDrafts','contentHistory']){
        result[field]??=[];
        for(const row of body[field]||[]){
          if(row.propertyId!==id||field==='staffNotices'&&!visibleNotice(row))continue;
          if(field==='noticeWithdrawals'&&!(body.staffNotices||[]).some(n=>n.id===row.noticeId&&visibleNotice(n)))continue;
          const record=view?view.history(row):row;
          if(record)result[field].push(record);
        }
      }
      // Dropping an out-of-scope definition must not make its code unique.
      // Preserve just the constraints on visible plans, never hidden names,
      // prices, room bindings or even the code of a malformed child.
      const ratePlan=view&&createRatePlanReader(body,id);
      const brokenLinks=view&&new Set(body.ratePlans.filter(p=>p.propertyId===id&&!p.archived&&
        p.kind==='derived'&&!Array.isArray(p.roomTypeIds)).map(p=>p.parentCode));
      for(const field of ['ratePlans','rateCells','rateChanges','properties','resources','roomTypes','physicalRooms','reservations','orders','blocks']){
        for(const item of body[field]){
          if(field==='rateChanges'&&!rateChangeInProperty(item,id))continue;
          if((field==='properties'?item.id:item.propertyId)!==id)continue;
          if(!view){result[field].push(item);continue;}
          switch(field){
            case 'properties': result.properties.push(view.property(item));break;
            case 'roomTypes': if(scope.has(item.id))result.roomTypes.push(item);break;
            case 'resources':
              if(view.resources.has(item.id)){
                if(item.productId==='suite'){
                  const available=saleResources(body,id).some(r=>r.id===item.id);
                  result.resources.push({...item,archived:!available,componentRoomIds:(item.componentRoomIds||[]).filter(x=>view.rooms.has(x))});
                }else result.resources.push(item);
              }
              break;
            case 'physicalRooms':
              if(view.rooms.has(item.id))result.physicalRooms.push({...item,atoms:item.atoms.filter(a=>view.atoms.has(a))});
              break;
            case 'orders': if(view.orders.has(item.id))result.orders.push(view.order(item));break;
            case 'reservations':
              if(view.reservations.has(item.id))result.reservations.push(view.partial.has(item.id)?
                {...item,stayIds:item.stayIds.filter(x=>view.orders.has(x)),partialScope:true}:item);
              break;
            case 'blocks': {
              const row=view.block(item);if(row)result.blocks.push(row);
              break;
            }
            case 'rateCells': if(scope.has(item.roomTypeId))result.rateCells.push(item);break;
            case 'rateChanges':
              if(scope.has(item.after?.roomTypeId)&&(!item.before||scope.has(item.before.roomTypeId)))result.rateChanges.push(item);
              break;
            case 'ratePlans': {
              if(!Array.isArray(item.roomTypeIds))break;
              const plan=view.history(item);if(plan?.roomTypeIds.length)
                result.ratePlans.push({...plan,
                  ...(plan.roomTypeIds.length<item.roomTypeIds.length?{partialScope:true}:{}),
                  ...(ratePlan(item.code)===null?{codeConflict:true}:{}),
                  ...(brokenLinks.has(item.code)?{linkedConflict:true}:{})});
              break;
            }
          }
        }
      }
      result.imports??=[];if(!view)result.imports.push(...(body.imports||[]).filter(r=>r.propertyId===id).map(r=>({...r,undoable:body.importUndo?.importId===r.id&&!r.rolledBack})));
      result.externalSyncs??=[];if(!view)result.externalSyncs.push(...(body.externalSyncs||[]).filter(r=>r.propertyId===id).slice(0,50));
      result.revisions[id]=row.revision;
    }
    // Cap the result, not the unfiltered stream. Hidden activity must not
    // evict the desk's own history from the most recent 500 entries.
    const audit=this.db.prepare(`SELECT a.*,u.username actor FROM audit a JOIN users u ON u.id=a.actor_id
      JOIN user_properties p ON p.user_id=? AND p.property_id=a.property_id
      ORDER BY a.at DESC, a.rowid DESC`).iterate(fresh.id);
    for(const a of audit){
      const row=roomScopeAudit({...JSON.parse(a.summary),id:a.id,propertyId:a.property_id,type:a.action,
        at:a.at,actor:a.actor,revision:a.revision},roomViews.get(a.property_id),allowedActionsByProperty[a.property_id]);
      if(!row)continue;
      if(result.audit.length===500){result.auditTruncated=true;break;}
      result.audit.push(row);
    }
    result.members=this.visibleMembers(fresh);
    result.memberAudit=this.visibleMemberAudit(fresh);
    result.roles=this.visibleRoles(fresh);
    result.sites=this.visibleSites(fresh);
    result.siteAudit=this.visibleSiteAudit(fresh);
    result.bookingRequests=this.visibleBookingRequests(fresh);
    result.bookingRequestEvents=this.visibleBookingRequestEvents(fresh);
    // 促销码 use counts, per property and code, so the settings page can show 已用次数.
    {const scope=this.db.prepare('SELECT property_id FROM user_properties WHERE user_id=?').all(fresh.id).map(p=>p.property_id);
     result.promoUses=this.db.prepare(`SELECT r.property_id propertyId,json_extract(e.summary,'$.code') code,COUNT(*) used FROM booking_request_events e JOIN booking_requests r ON r.id=e.request_id
       WHERE e.action='promo' AND r.status NOT IN ('rejected','declined','withdrawn') GROUP BY r.property_id,code`).all().filter(r=>scope.includes(r.propertyId)).map(r=>({...r}));}
    result.notifications=this.visibleNotifications(fresh);
    result.noticeSettings=this.visibleNoticeSettings(fresh);
    result.noticeSettingsAudit=this.visibleNoticeSettingsAudit(fresh);
    result.noticeRules=this.visibleNoticeRules(fresh);
    result.noticeRulesAudit=this.visibleNoticeRulesAudit(fresh);
    return result;
  }
  // Check one chunk of the file's reference numbers under the same property
  // grant and revision as import_batch. No new receipt, row or contact data.
  checkImportReferences(user,input) {
    const {propertyId,expectedRevision,rows}=input||{};
    if(typeof propertyId!=='string'||!Number.isSafeInteger(expectedRevision)||expectedRevision<0||
       !Array.isArray(rows)||!rows.length||rows.length>500)error(400,'input');
    this.authorize(user,propertyId);
    const fresh=this.db.prepare('SELECT id,role FROM users WHERE id=? AND active=1').get(user.id);
    if(!fresh)error(401,'login_required');
    if(this.roomTypeScope(fresh,propertyId))error(403,'room_type_scope');
    if(!this.permissionsFor(fresh,propertyId).includes('business_date_init'))error(403,'forbidden');
    const record=this.db.prepare('SELECT revision,body FROM properties WHERE id=?').get(propertyId);
    if(!record||record.revision!==expectedRevision)error(409,'stale_revision');
    const existing=new Map();
    const add=(ref,source)=>{
      if(!existing.has(ref))existing.set(ref,new Set());
      existing.get(ref).add(source);
    };
    for(const o of JSON.parse(record.body).orders)if(o.propertyId===propertyId)
      for(const ref of orderReferences(o))add(ref,referenceSource(o));
    for(const item of rows){
      if(!item||Object.keys(item).some(k=>!['row','source','channelOrderId'].includes(k))||
         !Number.isSafeInteger(item.row)||item.row<2||typeof item.channelOrderId!=='string'||
         !item.channelOrderId.trim()||item.channelOrderId.length>100)error(400,'input');
      try{validSource(item.source);}catch{error(400,'input');}
      const ref=item.channelOrderId.trim();
      for(const source of existing.get(ref)||[])if(channelSourcesOverlap(source,item.source))
        error(400,'import_row:'+item.row+':duplicate_channel');
      add(ref,item.source);
    }
    return {checked:rows.length,revision:record.revision};
  }
  command(user,{key,expectedRevision,command},{beforeApply}={}) {
    if(typeof key!=='string'||!/^[a-zA-Z0-9_-]{8,100}$/.test(key)||!command||typeof command!=='object'||Array.isArray(command)||
       !Number.isSafeInteger(expectedRevision)||expectedRevision<0)error(400,'input');
    // Multi-period closures have no outer start/end: apply() validates each
    // exclusive range and the exact union in the same property transaction.
    const multiple=command.type==='bulk_block'&&command.ranges!==undefined;
    if (!multiple&&['create','edit','block','bulk_block','bulk_unblock'].includes(command.type)) {
      const {start,end}=command;
      const valid=value=>typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value)&&Number.isFinite(Date.parse(value+'T00:00:00Z'))&&new Date(Date.parse(value+'T00:00:00Z')).toISOString().slice(0,10)===value;
      if(!valid(start)||!valid(end)||end<=start||(Date.parse(end)-Date.parse(start))/86400000>366)error(400,'date_range');
    }
    const fingerprint=hash(JSON.stringify(command));
    return this.transaction(()=>{
      const rowUser=this.db.prepare('SELECT * FROM users WHERE id=? AND active=1').get(user.id);
      if(!rowUser)error(401,'login_required');
      const propertyId=command.propertyId;
      if(typeof propertyId!=='string')error(400,'input');
      // A new property is created before authorize(): the caller cannot hold a property
      // that does not exist yet. createProperty() re-checks the administrator role itself.
      if(command.type==='property_create')return this.createProperty(rowUser,command,key,fingerprint);
      this.authorize(user,propertyId);
      let requestRow=null;
      // Team access is not a property business command: it writes the user tables and
      // is answered here instead of being folded into a property revision.
      if(command.type==='member_save')return this.saveMember(rowUser,command,key,fingerprint);
      // Roles and single-action grants are access control too: they write the user
      // tables, are audited with the other access changes, and never touch a revision.
      if(command.type==='role_save')return this.saveRole(rowUser,command,key,fingerprint);
      if(command.type==='role_delete')return this.deleteRole(rowUser,command,key,fingerprint);
      if(command.type==='member_permission_save')return this.saveMemberPermissions(rowUser,command,key,fingerprint);
      // Publishing a property site writes public content, not property state.
      if(command.type==='site_save')return this.saveSite(rowUser,command,key,fingerprint);
      // A property's choice of notice priority, and of the conditional rules that raise
      // a big enough fact, are settings rather than property business commands. They are
      // answered here so neither ever advances a revision someone else is using.
      if(command.type==='notice_severity_save')return this.saveNoticeSettings(rowUser,command,key,fingerprint);
      if(command.type==='notice_rule_save')return this.saveNoticeRules(rowUser,command,key,fingerprint);
      // Marking a notice read is personal housekeeping, not a property business command:
      // it is answered here so it never advances a revision someone else is working to.
      if(command.type==='notification_read')return this.readNotifications(rowUser,command,key,fingerprint);
      // A property override decides what this account may do here, not its account role.
      const allowed=this.permissionsFor(rowUser,propertyId);
      const scope=this.roomTypeScope(rowUser,propertyId);
      // Declines have their own receipt path. Acceptance becomes a reservation
      // only on first delivery, after checking the original decision envelope.
      if(command.type==='booking_request_decision'){
        requestRow=this.db.prepare('SELECT * FROM booking_requests WHERE id=?').get(command.requestId);
        if(!requestRow||requestRow.property_id!==propertyId)error(404,'not_found');
        if(!allowed.includes('booking_request_decision'))error(403,'forbidden');
        if(!this.requestInRoomScope(scope,requestRow))error(403,'room_type_scope');
        if(command.decision==='decline')return this.decideBookingRequest(rowUser,command,key,fingerprint);
        if(command.decision!=='accept')error(400,'request_input');
        // The original booking ID also requires today's grant to create a reservation.
        const prior=this.#replayReceipt(rowUser,key,fingerprint,allowed.includes('create_reservation'));
        if(prior)return prior;
        if(requestRow.status!=='pending'||requestRow.withdrawn_at)error(409,'request_state');
        command=this.bookingRequestCommand(requestRow);
      }
      if(scope&&(command.type==='corporate_topup'||command.type==='corporate_topup_refund'||
        command.method==='corporate'&&['payment','quick_entry'].includes(command.type)||
        command.type==='payment'&&Array.isArray(command.lines)&&command.lines.some(line=>line?.method==='corporate')))error(403,'room_type_scope');
      if(scope&&(wholeDeskAction(command.type)||command.type==='commission_save'&&command.correction===true))error(403,'room_type_scope');
      if(smartLockActions.includes(command.type)&&this.propertyRole(rowUser,propertyId)!=='admin')error(403,'forbidden');
      const batchAdmin=['external_release','channel_source_save','message_draft_save','desk_setting_save','ical_import','ical_revoke','corporate_link','customer_link','meal_grant','meal_reverse','directory_entry_save','customer_tag_set','commission_close_month','notice_scope_save','commission_rate_save','listing_draft_save','booking_content_save'];
      if(batchAdmin.includes(command.type)&&rowUser.role!=='admin')error(403,'forbidden');
      // 转为本地订单前必须先关掉自动同步，否则下一轮又会把 SmartOrder 的新单写进来。
      if(command.type==='external_release'&&this.db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='smartorder_config'").get()&&this.db.prepare('SELECT 1 FROM smartorder_config WHERE property_id=? AND enabled=1').get(propertyId))error(409,'sync_enabled');
      if(['notice_scope_save','notice_send'].includes(command.type)){const account=command.username||command.recipient;if(account&&!this.db.prepare('SELECT 1 FROM users u JOIN user_properties p ON p.user_id=u.id WHERE u.username=? AND p.property_id=? AND u.active=1').get(account,propertyId))error(400,'scope');}
      if(command.type==='commission_save'&&command.correction===true&&!allowed.includes('commission_close_month'))error(403,'forbidden');
      if(command.type==='create_reservation'&&command.mode==='checkin'&&!allowed.includes('checkin'))error(403,'forbidden');
      // Rewriting nights already closed by a night audit stays an administrator-only override.
      if(command.auditOverride===true&&rowUser.role!=='admin')error(403,'forbidden');
      if(!allowed.includes(({channel_source_save:'display_preferences_save',message_draft_save:'room_type_save',desk_setting_save:'room_type_save',ical_import:'block',ical_revoke:'unblock',corporate_link:'room_type_save',desk_task_save:'memo_save',create_hourly:'create',customer_link:'room_type_save',quick_entry:'payment',cash_note:'payment',cash_note_void:'payment',invoice_issue:'payment',invoice_void:'settle_undo',night_audit_undo:'business_date_init',night_audit_batch:'night_audit',external_sync:'business_date_init',external_release:'business_date_init',import_batch:'business_date_init',import_rollback:'business_date_init',corporate_topup:'payment',corporate_topup_refund:'payment',tourism_tax_set:'payment',item_charge:'edit',housekeeping_task:'clean',reservation_failure_record:'create',meal_grant:'room_type_save',meal_redeem:'checkin',meal_reverse:'room_type_save',inspection_record:'clean',directory_entry_save:'room_type_save',customer_tag_set:'room_type_save',notice_scope_save:'notice_rule_save',commission_rate_save:'commission_close_month',listing_draft_save:'room_type_save',booking_content_save:'site_save',notice_send:'memo_save',notice_withdraw:'memo_save',undo_checkin:'checkin',undo_checkout:'checkout',restore_cancel:'cancel'})[command.type]||command.type)||command.type.startsWith('ar_')&&!allowed.includes('ar_report_view'))error(403,'forbidden');
      const prior=requestRow?null:this.#replayReceipt(rowUser,key,fingerprint);
      if(prior)return prior;
      const row=this.db.prepare('SELECT * FROM properties WHERE id=?').get(propertyId);
      if(row.revision!==expectedRevision)error(409,'stale_revision');
      if(command.type==='external_release'){
        const reason=releaseBlock(this,propertyId,row.revision);
        if(reason)error(409,reason);
      }
      // Never accept browser-created timestamps, command IDs or an actor identity.
      const cmd={...command,id:randomUUID(),at:new Date().toISOString(),actor:rowUser.username};
      const before=propertyCatalog(row);
      if(scope&&cmd.type==='cancel'){
        const visible=roomScopeView(before,propertyId,scope).orders;
        if(!visible.has(cmd.orderId)||Array.isArray(cmd.orderIds)&&cmd.orderIds.some(id=>!visible.has(id)))
          error(403,'room_type_scope');
      }

      if(scope&&cmd.type==='meal_redeem'){
        // Redemption appends a history event without changing the stay. Resolve
        // its actual stay from the grant, never from optional form fields.
        const grant=(before.operationsHistory||[]).find(r=>
          r.propertyId===propertyId&&r.type==='meal_grant'&&r.id===cmd.entitlementId);
        if(!grant||!roomScopeView(before,propertyId,scope).orders.has(grant.orderId))error(403,'room_type_scope');
      }
      if(cmd.type==='housekeeping_task'){
        // Task events do not mutate room records. Check both sides of a move
        // explicitly, after receipt replay and against this property's revision.
        const unit=id=>before.resources.find(r=>r.propertyId===propertyId&&r.id===id);
        const target=unit(cmd.resourceId);
        if(scope){
          const saved=cmd.taskId&&housekeepingTasks(before,propertyId).find(t=>t.taskId===cmd.taskId);
          if(saved&&!scope.has(unit(saved.resourceId)?.roomTypeId)||target&&!scope.has(target.roomTypeId))
            error(403,'room_type_scope');
        }
        if(cmd.assignee){
          if(typeof cmd.assignee!=='string')error(400,'input');
          const cleaner=this.db.prepare('SELECT id,role FROM users WHERE username=? AND active=1').get(cmd.assignee);
          if(!cleaner||!this.permissionsFor(cleaner,propertyId).includes('clean'))error(400,'scope');
          const types=this.roomTypeScope(cleaner,propertyId);
          if(types&&!types.has(target?.roomTypeId))error(400,'scope');
        }
      }
      if(scope&&['cash_note','cash_note_void'].includes(cmd.type)){
        const note=cmd.type==='cash_note'?cmd:(before.operationsHistory||[]).find(r=>
          r.propertyId===propertyId&&r.type==='cash_note'&&r.id===cmd.noteId);
        if(!note?.resourceId||!before.resources.some(r=>r.propertyId===propertyId&&r.id===note.resourceId&&scope.has(r.roomTypeId)))
          error(403,'room_type_scope');
      }
      // A room type's default may be shared. Editing weekday prices changes
      // the whole plan, even if the form only names one of its room types.
      if(scope&&cmd.type==='room_type_save'&&cmd.roomTypeId&&
         (cmd.defaultRate!==undefined||cmd.weekdayRates!==undefined)){
        const type=before.roomTypes.find(t=>t.propertyId===propertyId&&t.id===cmd.roomTypeId);
        const plan=activeDefaultPlan(before,propertyId,type);
        if(plan?.roomTypeIds.some(id=>!scope.has(id)))error(403,'room_type_scope');
      }
      if(scope&&['rates_bulk_update','rate_plan_save','rate_plan_update','rate_plan_archive'].includes(cmd.type)){
        const ids=Array.isArray(cmd.roomTypeIds)?[...cmd.roomTypeIds]:[];
        if(cmd.type==='rates_bulk_update'&&Array.isArray(cmd.targets)){
          for(const t of cmd.targets)ids.push(t?.roomTypeId);
        }
        if(['rate_plan_update','rate_plan_archive'].includes(cmd.type)){
          const plan=before.ratePlans?.find(p=>p.propertyId===propertyId&&p.code===cmd.planCode);
          if(plan&&(!Array.isArray(plan.roomTypeIds)||!plan.roomTypeIds.length))error(403,'room_type_scope');
          ids.push(...(plan?.roomTypeIds||[]));
        }
        if(ids.some(id=>!scope.has(id)))error(403,'room_type_scope');
      }
      let next;
      if(beforeApply)beforeApply(before);
      try{
        next=apply(before,cmd);
        // The legacy single-room form does not pass through create_reservation.
        if(cmd.type==='create'){
          const proposed=next.orders.filter(o=>o.propertyId===propertyId&&o.id===cmd.id);
          const guarded=withOverdueHolds(next,propertyId,proposed,before.businessDate||cmd.date||localDay(cmd.at));
          if(guarded!==next)preview(guarded,propertyId);
        }
      }
      catch(e){ if(e instanceof InventoryConflict)error(409,'inventory_conflict');error(400,e.message||'input'); }
      // 角色房型范围: a limited role may only change stays, rooms, holds and room types of its own room types.
      if(scope){
        const target=new Set(touchedRoomTypes(before,next,propertyId)),res=id=>before.resources.find(r=>r.id===id&&r.propertyId===propertyId);
        for(const id of [cmd.resourceId,...(Array.isArray(cmd.resourceIds)?cmd.resourceIds:[])])if(res(id)?.roomTypeId)target.add(res(id).roomTypeId);
        const o=before.orders.find(x=>x.id===cmd.orderId&&x.propertyId===propertyId);if(o){target.add(o.roomTypeId||res(o.resourceId)?.roomTypeId);}
        if(cmd.roomTypeId)target.add(cmd.roomTypeId);
        if([...target].some(id=>id&&!scope.has(id)))error(403,'room_type_scope');
      }
      this.checkin.onOrderChange(before,next,rowUser);
      // Database occupancy constraints include internal, unassigned reservations.
      this.db.prepare('DELETE FROM claims WHERE property_id=?').run(propertyId);
      const insert=this.db.prepare('INSERT INTO claims VALUES(?,?,?,?)');
      const add=(atoms,start,end,owner,hourly)=>{
        for(let day=start;day<end;day=new Date(Date.parse(day+'T00:00:00Z')+86400000).toISOString().slice(0,10))
          for(const atom of atoms)for(let hour=hourly?.inventoryPolicy==='hour_slots'?Number(hourly.startTime.slice(0,2)):0;hour<(hourly?.inventoryPolicy==='hour_slots'?Number(hourly.endTime.slice(0,2)):24);hour++)insert.run(propertyId,atom,day+'@'+String(hour).padStart(2,'0'),owner);
      };
      for(const p of preview(next,propertyId))add(p.atoms,p.start,p.end,p.demandId,p.hourly);
      // Overlapping operational blocks are allowed, but cannot overlap a reservation.
      for(const b of next.blocks)for(let day=b.start;day<b.end;day=new Date(Date.parse(day+'T00:00:00Z')+86400000).toISOString().slice(0,10))for(const atom of b.atoms)for(let hour=0;hour<24;hour++){
        const slot=day+'@'+String(hour).padStart(2,'0');
        const prior=this.db.prepare('SELECT owner FROM claims WHERE property_id=? AND atom=? AND night=?').get(propertyId,atom,slot);
        if(prior&&!prior.owner.startsWith('block:'))error(409,'inventory_conflict');
        if(!prior)insert.run(propertyId,atom,slot,`block:${b.id}`);
      }
      const revision=row.revision+1;
      const localAudit=next.audit[0];
      const cancelled=cmd.type==='cancel'&&cmd.orderIds?next.audit.slice(0,cmd.orderIds.length):null;
      next.audit=[]; // Durable audit is stored separately, never trusted from the browser.
      this.db.prepare('UPDATE properties SET revision=?,body=? WHERE id=?').run(revision,JSON.stringify(next),propertyId);
      this.checkin.syncSmartLocks(propertyId);
      const catalogEntity = body => cmd.type==='room_type_save' ? body.roomTypes.find(t=>t.id===(cmd.roomTypeId||cmd.id)) :
        cmd.type==='physical_room_save' ? body.physicalRooms.find(r=>r.id===(cmd.physicalRoomId||`${cmd.id}-space`)) :
        body.resources.find(r=>r.id===(cmd.resourceId||cmd.id));
      const created=cmd.type==='create_reservation'?next.reservations.find(r=>r.id===cmd.id):null;
      const summary={postingBusinessDate:next.businessDate||null,operationsChange:localAudit.operationsChange,completionChange:localAudit.completionChange,...(created?{reservationId:cmd.id,stayIds:created.stayIds}:{}),
        ...(cmd.type==='external_release'?{provider:cmd.provider,released:localAudit.released}:{}),
        ...(cmd.bookingRequestId?{bookingRequestId:cmd.bookingRequestId}:{}),
        // A purge is destructive, so the audit keeps what was removed: which stays, whose
        // names, which nights and what state they were in. The orders themselves are gone.
        ...(cmd.type==='purge_test_orders'?{purged:before.orders.filter(o=>!next.orders.some(n=>n.id===o.id))
          .map(o=>({id:o.id,guest:o.guest,start:o.start,end:o.end,status:o.status,reservationId:o.reservationId||null})),
          prefix:typeof cmd.prefix==='string'?cmd.prefix:null}:{}),orderId:['create','create_hourly'].includes(cmd.type)?cmd.id:cmd.orderId||null,
        ...(cmd.type==='assign'?{stayChange:localAudit.stayChange}:stayTypes.includes(cmd.type)?
          {stayChange:{before:staySnapshot(before,cmd.orderId),after:staySnapshot(next,cmd.orderId),reason:typeof cmd.reason==='string'?cmd.reason.trim():null}}:{}),
        ...(cmd.type==='create'?{stayChange:{before:null,after:staySnapshot(next,cmd.id),reason:null}}:{}),resourceId:cmd.resourceId||null,
        ...(cmd.roomTypeId?{roomTypeId:cmd.roomTypeId}:{}),
        ...(cmd.physicalRoomId?{physicalRoomId:cmd.physicalRoomId}:{}),
        ...(['room_type_save','physical_room_save','suite_save','resource_update','resource_archive'].includes(cmd.type)?{catalogChange:{
          before:catalogEntity(before)||null,after:catalogEntity(next)||null}}:{}),
        ...(cmd.resourceIds?{resourceIds:cmd.resourceIds,cleaning:cmd.cleaning||null,start:cmd.start||null,end:cmd.end||null}:{}),
        ...(['box_stays','restore_stays'].includes(cmd.type)?{stayIds:cmd.orderIds,inventoryChange:{before:before.orders.filter(o=>cmd.orderIds.includes(o.id)).map(o=>({id:o.id,inventoryStatus:o.inventoryStatus||'reserved',resourceId:o.resourceId})),after:next.orders.filter(o=>cmd.orderIds.includes(o.id)).map(o=>({id:o.id,inventoryStatus:o.inventoryStatus,resourceId:o.resourceId})),reason:cmd.reason}}:{}),
        ...(['block','unblock','bulk_block','bulk_unblock'].includes(cmd.type)?{blockChange:changedBlocks(before.blocks,next.blocks)}:{}),
        ...(['notice_scope_save','notice_send','notice_withdraw','commission_rate_save','listing_draft_save','booking_content_save'].includes(cmd.type)?{internalChange:localAudit,recordId:cmd.id}:{}),
        fields:Object.keys(command).filter(k=>!['type','propertyId'].includes(k)),
        ...(['directory_entry_save','customer_tag_set'].includes(cmd.type)?{directoryChange:localAudit.directoryChange}:{}),
        ...(localAudit?.deskChange?{deskChange:localAudit.deskChange}:{}),
        ...(cmd.type==='memo_save'?{memoChange:localAudit.memoChange}:{}),
        ...(cmd.type==='payment'?(cmd.lines?{cashierBatchId:cmd.id,lines:localAudit.lines}:
          {kind:cmd.kind,amount:cmd.amount,method:cmd.method}):{}),
        ...(cmd.type.startsWith('ar_')?{arEventId:cmd.id}:{}),
        ...(cmd.type==='shift_mode_save'?{handoverMode:cmd.mode}:{}),
        ...(cmd.type==='night_audit_handle_all'?{handledAuditOrders:localAudit?.handledAuditOrders}:{}),
        ...(localAudit?.roomStatusRows?.length?{roomStatusRows:localAudit.roomStatusRows}:{}),
        ...(cmd.type==='ar_close_month'&&cmd.periodId===undefined?{arPeriod:{month:cmd.month,id:cmd.id}}:{}),
        ...(cmd.type==='ar_close_month'&&cmd.periodId!==undefined?{arCorrection:next.arEvents.find(event=>event.id===cmd.id)}:{}),
        ...(['settle_split','settle_bill','settle_undo','settle_unsplit'].includes(cmd.type)?{billEvent:next.orders.find(o=>o.id===cmd.orderId)?.folioEvents?.at(-1)}:{}),
        ...(cmd.type==='transfer_folio_credit'?{reservationId:cmd.reservationId,fromId:cmd.fromId,toId:cmd.toId,amount:next.orders.find(o=>o.id===cmd.toId)?.folioTransfers?.at(-1)?.amount,reverses:cmd.reverses,reason:cmd.reason.trim()}:{}),
        ...(cmd.type==='undo_reservation_payment'?{reservationId:cmd.reservationId,reversesBatchId:cmd.batchId,reason:cmd.reason.trim()}:{}),
        ...(cmd.type==='payment_reservation'?{reservationId:cmd.reservationId,amount:cmd.amount,method:cmd.method,allocations:cmd.allocations.map(({orderId,amount})=>({orderId,amount}))}:{}),
        ...(cmd.type==='settle_reservation'?{reservationId:cmd.reservationId,settledStayIds:next.orders.filter(o=>o.folioEvents?.at(-1)?.batchId===cmd.id).map(o=>o.id)}:{}),
        ...(cmd.type==='commission_close_month'?{commissionPeriod:{id:cmd.id,month:cmd.month}}:{}),
        ...(cmd.type==='commission_save'&&cmd.correction===true?{commissionCorrection:next.orders.find(o=>o.id===cmd.orderId)?.commissionCorrections?.at(-1)}:{}),
        ...(cmd.type==='commission_save'?{commissionChange:{before:before.orders.find(o=>o.id===cmd.orderId)?.commission||null,after:next.orders.find(o=>o.id===cmd.orderId)?.commission||null}}:{}),
        // A handover's cash count and a variance approval are business facts, so the
        // durable audit keeps the figures and the reason. It never carries a guest name.
        ...(cmd.type==='shift_handover'&&cmd.countedCash!==undefined?{handoverCash:{counted:cmd.countedCash,expected:next.handovers.find(h=>h.id===cmd.id)?.cashCount?.expected??null}}:{}),
        ...(cmd.type==='cash_variance_approve'?{handoverId:cmd.handoverId,variance:next.handovers.find(h=>h.id===cmd.handoverId)?.cashCount?.variance??null,reason:cmd.reason}:{})};
      const insertAudit=this.db.prepare('INSERT INTO audit VALUES(?,?,?,?,?,?,?)');
      if(cancelled){
        // Newest-first reads use (at, rowid). Insert the first selected stay
        // last to match the local reducer. Never expose the other rooms here.
        for(const event of cancelled.reverse()){
          const {orderId,stayChange,postingBusinessDate,cancelBatchId}=event;
          insertAudit.run(event.id,propertyId,user.id,cmd.type,cmd.at,revision,
            JSON.stringify({postingBusinessDate,orderId,stayChange,cancelBatchId,fields:summary.fields}));
        }
      }else insertAudit.run(cmd.id,propertyId,user.id,cmd.type,cmd.at,revision,JSON.stringify(summary));
      if(requestRow){
        const stayIds=created?.stayIds||[];
        this.db.prepare(`UPDATE booking_requests SET status='accepted',decided_at=?,decided_by=?,reservation_id=?,order_id=? WHERE id=? AND status='pending'`)
          .run(cmd.at,user.id,cmd.id,stayIds[0]||null,requestRow.id);
        this.db.prepare('INSERT INTO booking_request_events VALUES(?,?,?,?,?,?)').run(randomUUID(),requestRow.id,user.id,'accept',cmd.at,
          JSON.stringify({actor:rowUser.username,reservationId:cmd.id,orderId:stayIds[0]||null,guest:requestRow.guest_name,
            from:requestRow.stay_from,to:requestRow.stay_to}));
      }
      const response={id:cmd.id,propertyId,revision,...(requestRow?{bookingRequestId:requestRow.id,requestStatus:'accepted'}:{})};
      this.db.prepare('INSERT INTO receipts VALUES(?,?,?,?)').run(user.id,key,fingerprint,JSON.stringify(response));
      return response;
    });
  }
}
