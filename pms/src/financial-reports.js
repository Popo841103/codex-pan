import {mealEntitlements,housekeepingTasks,unitOn} from './demo-store.js';
import {isBoxed} from './inventory-actions.js';
import {replayReceivables,commissionPeriod,folioTransferCredit,cashNotes} from './demo-store.js';
import {localDay,comparisonDay,addDays,departureDate} from './dashboard.js';
import {stayDays} from './reservations.js';
import {rateItemChanged,createRateDisplayReader,rateHistoryBefore,rateChangeInProperty} from './rates.js';
import {validRateDate,rateOperationStamp} from './rate-dates.js';
const validDate=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d+'T00:00:00Z'))&&new Date(d+'T00:00:00Z').toISOString().slice(0,10)===d;
function scope(state,q){if(!q||typeof q.propertyId!=='string'||!q.propertyId.trim()||!validDate(q.from)||!validDate(q.to)||q.from>q.to)throw Error('report_input');return state.orders.filter(o=>o.propertyId===q.propertyId&&(!q.source||q.source==='all'||o.source===q.source));}
const roomAt=(o,date)=>o.roomSegments?.find(p=>p.start<=date&&p.end>date)?.resourceId||o.resourceId;
const amount=v=>{if(!Number.isSafeInteger(v))throw Error('report_amount');return v;};
const inRange=(d,q)=>d>=q.from&&d<=q.to;
// Guest-period queries include checkout. An hourly stay ends on its usage day,
// even at 24:00. Availability and charge posting still use the exclusive end.
const inGuestPeriod=(o,q)=>o.start<=q.to&&departureDate(o)>=q.from;
export function accommodationReport(state,q){const orders=scope(state,q),rows=[],unallocatedCharges=[];for(const o of orders){const {lines,unallocated}=orderChargeLines(o);for(const line of lines)if(inRange(line.date,q))rows.push(line);unallocatedCharges.push(...unallocated);}rows.sort((a,b)=>a.date.localeCompare(b.date)||a.orderId.localeCompare(b.orderId));const grouped=new Map();for(const row of rows)grouped.set(row.date,(grouped.get(row.date)||0)+row.amount);return {rows,total:rows.reduce((n,r)=>n+r.amount,0),daily:[...grouped].map(([date,amount])=>({date,amount})),unallocatedCharges};}
// A charge posts to the business date on which it is earned: a room night to its own
// night, an extra to the business date stored with it, and a cancellation penalty to
// the business date recorded when the cancellation happened. Anything without a
// business date is reported as unallocated instead of being assigned to a convenient day.
export function orderChargeLines(order){
  const base={orderId:order.id,reservationId:order.reservationId||null,guest:order.guest||'',source:order.source||'direct',roomTypeId:order.roomTypeId||'unspecified',productId:order.productId||'unspecified'};
  const lines=[],unallocated=[];
  if(order.status==='confirmed'&&isBoxed(order))return {lines,unallocated};
  if(order.status==='cancelled'){
    if(order.finalCharge!==undefined&&order.finalCharge!==null){
      const value=amount(order.finalCharge),date=order.cancelBusinessDate;
      if(validDate(date))lines.push({...base,date,kind:'cancellation',amount:value});
      else unallocated.push({...base,amount:value,reason:'posting_date_missing'});
    }
    return {lines,unallocated};
  }
  if(order.finalCharge!==undefined&&order.finalCharge!==null){
    unallocated.push({...base,amount:amount(order.finalCharge),reason:'posting_date_missing'});
    return {lines,unallocated};
  }
  for(const rate of order.nightlyRates||stayDays(order.start,order.end).map(date=>({date,amount:order.nightly||0}))){
    const value=amount(rate.amount);
    if(!validDate(rate.date)){unallocated.push({...base,amount:value,reason:'posting_date_missing'});continue;}
    lines.push({...base,date:rate.date,kind:order.hourly?'hourly':'room',amount:value});
  }
  for(const extra of order.extraCharges||[]){
    const value=amount(extra.quantity*extra.unitAmount)*(extra.kind==='discount'?-1:1);
    if(!validDate(extra.businessDate)){unallocated.push({...base,amount:value,reason:'posting_date_missing'});continue;}
    lines.push({...base,date:extra.businessDate,kind:extra.kind,name:extra.name,amount:value});
  }
  return {lines,unallocated};
}
const previousDay=date=>new Date(Date.parse(date+'T00:00:00Z')-86400000).toISOString().slice(0,10);
const emptyBalance=()=>({charge:0,paid:0,deposit:0,due:0});
const addBalance=(a,b)=>({charge:a.charge+b.charge,paid:a.paid+b.paid,deposit:a.deposit+b.deposit,due:a.due+b.due});
// Charges are cut on the business date because that is when they are earned; receipts
// are cut on the Malaysian transaction day because that is when the money moved. The
// report names both clocks rather than quietly mixing them into one column.
export function orderBalanceAt(order,date,inclusive=true){
  const cut=inclusive?(day=>day<=date):(day=>day<date);
  const balance=emptyBalance();
  for(const line of orderChargeLines(order).lines)if(cut(line.date))balance.charge+=line.amount;
  for(const tr of order.transactions||[]){
    if(!['payment','refund','deposit_in','deposit_out'].includes(tr.kind))continue;
    const day=tr.businessDate||localDay(tr.at);if(!day||!cut(day))continue;
    const value=amount(tr.amount);if(value<0)throw Error('report_amount');
    if(tr.kind==='payment')balance.paid+=value;
    else if(tr.kind==='refund')balance.paid-=value;
    else if(tr.kind==='deposit_in')balance.deposit+=value;
    else balance.deposit-=value;
  }
  const transferred=(order.arMoves||[]).filter(m=>cut(m.businessDate)).reduce((sum,m)=>sum+amount(m.amount),0);
  balance.due=balance.charge-balance.paid-transferred-folioTransferCredit(order,cut);
  return balance;
}
export function guestLedger(state,q){
  if(!q||typeof q.propertyId!=='string'||!q.propertyId.trim()||!validDate(q.date))throw Error('report_input');
  const orders=(state.orders||[]).filter(o=>o.propertyId===q.propertyId&&(!q.source||q.source==='all'||o.source===q.source));
  const rows=[];
  for(const order of orders){
    const balance=orderBalanceAt(order,q.date,true);
    if(!balance.charge&&!balance.paid&&!balance.deposit&&!balance.due)continue;
    rows.push({orderId:order.id,reservationId:order.reservationId||null,guest:order.guest||'',source:order.source||'direct',channelOrderId:order.channelOrderId||'',roomTypeId:order.roomTypeId||'unspecified',status:order.status,start:order.start||'',end:departureDate(order)||'',outstanding:balance.due>0?balance.due:0,overpaid:balance.due<0?-balance.due:0,depositHeld:balance.deposit,...balance});
  }
  rows.sort((a,b)=>Math.abs(b.due)-Math.abs(a.due)||a.orderId.localeCompare(b.orderId));
  const totals=rows.reduce((a,r)=>addBalance(a,r),emptyBalance());
  const buckets={outstanding:{count:0,amount:0},overpaid:{count:0,amount:0},depositHeld:{count:0,amount:0},settled:{count:0,amount:0}};
  for(const r of rows){
    if(r.outstanding){buckets.outstanding.count++;buckets.outstanding.amount+=r.outstanding;}
    if(r.overpaid){buckets.overpaid.count++;buckets.overpaid.amount+=r.overpaid;}
    if(r.depositHeld){buckets.depositHeld.count++;buckets.depositHeld.amount+=r.depositHeld;}
    if(!r.due&&!r.depositHeld)buckets.settled.count++;
  }
  return {date:q.date,rows,totals,buckets};
}
export function dailyOperations(state,q){
  if(!q||typeof q.propertyId!=='string'||!q.propertyId.trim()||!validDate(q.date))throw Error('report_input');
  const orders=(state.orders||[]).filter(o=>o.propertyId===q.propertyId&&(!q.source||q.source==='all'||o.source===q.source));
  const opening=orders.reduce((a,o)=>addBalance(a,orderBalanceAt(o,previousDay(q.date),true)),emptyBalance());
  const closing=orders.reduce((a,o)=>addBalance(a,orderBalanceAt(o,q.date,true)),emptyBalance());
  const charges={room:0,extras:0,cancellation:0,total:0},unallocated=[],chargeLines=[];
  for(const order of orders){const {lines,unallocated:missing}=orderChargeLines(order);for(const line of lines){if(line.date!==q.date)continue;chargeLines.push(line);charges.total+=line.amount;if(['room','hourly'].includes(line.kind))charges.room+=line.amount;else if(line.kind==='cancellation')charges.cancellation+=line.amount;else charges.extras+=line.amount;}unallocated.push(...missing);}
  const settlements={payment:0,refund:0,deposit_in:0,deposit_out:0,net:0,depositNet:0,count:0};
  for(const order of orders)for(const tr of order.transactions||[]){
    if(!['payment','refund','deposit_in','deposit_out'].includes(tr.kind))continue;
    if((tr.businessDate||localDay(tr.at))!==q.date)continue;
    const value=amount(tr.amount);if(value<0)throw Error('report_amount');
    settlements[tr.kind]+=value;settlements.count++;
  }
  const arNet=orders.flatMap(o=>o.arMoves||[]).filter(m=>m.businessDate===q.date).reduce((sum,m)=>sum+amount(m.amount),0);
  const folioCreditNet=orders.reduce((sum,order)=>sum+folioTransferCredit(order,date=>date===q.date),0);
  settlements.net=settlements.payment-settlements.refund;
  settlements.depositNet=settlements.deposit_in-settlements.deposit_out;
  const metrics={arrivals:orders.filter(o=>!isBoxed(o)&&o.status==='confirmed'&&o.start===q.date).length,departures:orders.filter(o=>!isBoxed(o)&&o.status==='checked_in'&&departureDate(o)===q.date).length,inHouse:orders.filter(o=>o.status==='checked_in'&&o.start<=q.date&&o.end>q.date).length,expectedArrivals:orders.filter(o=>o.status==='confirmed'&&o.start===q.date).length};
  // The day's own movements must rebuild the closing balance from the opening one. If
  // they do not, the page says the day is unreconciled instead of showing a total that
  // no longer ties back to the guest ledger.
  const expected={charge:opening.charge+charges.total,paid:opening.paid+settlements.net,deposit:opening.deposit+settlements.depositNet};
  const balanced=expected.charge===closing.charge&&expected.paid===closing.paid&&expected.deposit===closing.deposit&&opening.due+charges.total-settlements.net-arNet-folioCreditNet===closing.due;
  const businessDate=state.businessDates?.[q.propertyId]??state.businessDate??null;
  return {date:q.date,opening,closing,charges,settlements,arNet,...(folioCreditNet?{folioCreditNet}:{}),chargeLines,unallocated,metrics,expected,balanced,orderCount:orders.length,businessDate,businessDateSet:BusinessDate(businessDate)};
}
const BusinessDate=value=>typeof value==='string'&&validDate(value);
export function managerDailyReport(state,q){
  if(!q||typeof q.propertyId!=='string'||!q.propertyId.trim()||!validDate(q.date))throw Error('report_input');
  const current=dailyOperations(state,q),periods={},changes={};
  for(const key of ['month','year']){
    const date=key==='month'?comparisonDay(q.date,-1):comparisonDay(q.date,0,-1);
    periods[key]={date,operations:dailyOperations(state,{...q,date})};
  }
  for(const key of ['month','year']){
    const before=periods[key].operations;
    changes[key]={};
    for(const [metric,now,was] of [['charges',current.charges.total,before.charges.total],['receipts',current.settlements.net,before.settlements.net],['due',current.closing.due,before.closing.due]]){
      changes[key][metric]={now,was,delta:now-was,percent:was===0?null:(now-was)/Math.abs(was)*100};
    }
  }
  return {date:q.date,current,periods,changes};
}
// ---------------------------------------------------------------------------
// Accommodation reports. Rooms, suites and beds are counted separately because a
// dorm bed and a whole room are not the same product. A suite occupies the atoms of
// the rooms and beds inside it, so those units are removed from supply for that night
// instead of being counted twice: once as the suite and again as its own parts.
// ---------------------------------------------------------------------------
import { occupiesInventory, excludesCapacity } from './inventory-actions.js';
const nextDay=date=>new Date(Date.parse(date+'T00:00:00Z')+86400000).toISOString().slice(0,10);
const nightPrice=(order,date)=>{const rate=(order.nightlyRates||[]).find(r=>r.date===date);return amount(rate?rate.amount:order.nightly||0);};
const PRODUCTS=['room','bed','suite'];
const zeroProducts=()=>({room:0,bed:0,suite:0});
const addProducts=(a,b)=>({room:a.room+(b.room||0),bed:a.bed+(b.bed||0),suite:a.suite+(b.suite||0)});

// Which units can actually be sold on one night. A unit under maintenance or out of
// service is not sellable, and a unit inside a suite that is already sold is not
// sellable either, because selling it again would count the same space twice.
function sellableUnits(state,propertyId,date){
  const resources=(state.resources||[]).filter(r=>r.propertyId===propertyId&&!r.archived&&PRODUCTS.includes(r.productId));
  const blockedAtoms=new Set();
  for(const b of (state.blocks||[]))if(b.propertyId===propertyId&&excludesCapacity(b)&&date>=b.start&&date<b.end)for(const a of b.atoms||[])blockedAtoms.add(a);
  const suiteAtoms=new Set();
  for(const o of (state.orders||[])){
    if(o.propertyId!==propertyId||o.productId!=='suite'||!o.resourceId||!occupiesInventory(o))continue;
    if(!o.start||!o.end||!(date>=o.start&&date<o.end))continue;
    const id=unitOn(o,date),res=resources.find(r=>r.id===id);
    if(res)for(const a of res.atoms||[])suiteAtoms.add(a);
  }
  const sellable=[],outOfService=[],insideSuite=[];
  for(const r of resources){
    if((r.atoms||[]).some(a=>blockedAtoms.has(a))){outOfService.push(r);continue;}
    if(r.productId!=='suite'&&(r.atoms||[]).some(a=>suiteAtoms.has(a))){insideSuite.push(r);continue;}
    sellable.push(r);
  }
  return {resources,sellable,outOfService,insideSuite};
}

export function nightInventory(state,propertyId,date){
  const {sellable,outOfService,insideSuite}=sellableUnits(state,propertyId,date);
  const sold=zeroProducts(),revenue=zeroProducts(),unassigned=zeroProducts(),supply=zeroProducts();
  for(const r of sellable)supply[r.productId]++;
  const blocked=zeroProducts(),withinSuite=zeroProducts();
  for(const r of outOfService)blocked[r.productId]++;
  for(const r of insideSuite)withinSuite[r.productId]++;
  for(const o of (state.orders||[])){
    if(o.propertyId!==propertyId||!occupiesInventory(o)||o.hourly)continue;
    if(!o.start||!o.end||!(date>=o.start&&date<o.end))continue;
    const pid=PRODUCTS.includes(o.productId)?o.productId:'room',value=nightPrice(o,date);
    const unitId=o.resourceId&&unitOn(o,date);
    const res=unitId&&(sellable.find(r=>r.id===unitId)||(state.resources||[]).find(r=>r.propertyId===propertyId&&r.id===unitId));
    if(res)sold[pid]++;else unassigned[pid]++;
    revenue[pid]+=value;
  }
  return {date,supply,outOfService:blocked,insideSuite:withinSuite,sold,unassigned,revenue};
}

const sumProducts=o=>PRODUCTS.reduce((n,k)=>n+(o[k]||0),0);
const ratio=(a,b)=>b===0?null:a/b;
const label=(state,list,id,field='name')=>{const row=(state[list]||[]).find(r=>r.id===id);return row?row[field]||row.label||id:null;};

// All three stay detail reports use the same property-scoped labels and search.
// Build options from the period/source before narrowing the individual rows.
function stayDetailFilters(state,q){
  const index=list=>new Map((list||[]).filter(r=>r.propertyId===q.propertyId).map(r=>[r.id,r]));
  const types=index(state.roomTypes),resources=index(state.resources);
  const roomTypes=new Map(),actors=new Set(),itemNames=new Set(),chargeTypes=new Set();
  const term=String(q.query||'').trim().toLowerCase();
  const matches=(selected,value)=>!selected||selected==='all'||selected===value;
  function fields(o,date){
    const resource=resources.get(roomAt(o,date));
    const roomTypeId=o.roomTypeId||resource?.roomTypeId||'unspecified',type=types.get(roomTypeId);
    const roomTypeName=type?.names?.[q.lang]||type?.names?.en||type?.names?.zh||type?.names?.ms||type?.name||type?.label||null;
    return {channelOrderId:o.channelOrderId||'',roomTypeId,roomTypeName,resourceLabel:resource?.label||null,
      stayType:o.hourly?'hourly':'normal'};
  }
  function include(o,row,{actor,itemName,chargeType,collect=true}={}){
    if(collect){
      roomTypes.set(row.roomTypeId,row.roomTypeName||row.roomTypeId);
      if(actor)actors.add(actor);
      if(itemName)itemNames.add(itemName);
      if(chargeType)chargeTypes.add(chargeType);
    }
    return matches(q.stayType,row.stayType)&&matches(q.roomTypeId,row.roomTypeId)
      &&matches(q.actor,actor)&&matches(q.itemName,itemName)&&matches(q.chargeType,chargeType)
      &&(!term||[o.id,o.reservationId,o.channelOrderId,o.phone,o.guest].some(value=>String(value||'').toLowerCase().includes(term)));
  }
  const choices=()=>({roomTypes:[...roomTypes].map(([id,name])=>({id,name})).sort((a,b)=>a.name.localeCompare(b.name)),
    actors:[...actors].sort(),itemNames:[...itemNames].sort(),chargeTypes:[...chargeTypes].sort()});
  return {fields,include,choices};
}

export function roomChargeDetail(state,q){
  const orders=scope(state,q),rows=[],filter=stayDetailFilters(state,q);
  for(const o of orders){
    for(const line of orderChargeLines(o).lines){
      if(!['room','hourly'].includes(line.kind)||!inRange(line.date,q))continue;
      const fields=filter.fields(o,line.date);
      if(!filter.include(o,fields,{chargeType:line.kind}))continue;
      // The following date on an hourly order is the inventory boundary, not another night.
      const hourly=line.kind==='hourly';
      rows.push({...line,...fields,start:o.start||'',end:hourly?o.hourly.usageDate||o.start||'':o.end||'',
        startTime:o.hourly?.startTime||null,endTime:o.hourly?.endTime||null,nights:hourly?0:1,
        ratePlanCode:o.ratePlanCode||null,ratePlanId:o.ratePlanId||o.hourly?.planId||null,ratePlanName:o.hourly?.name||null});
    }
  }
  rows.sort((a,b)=>a.date.localeCompare(b.date)||a.orderId.localeCompare(b.orderId));
  let roomTotal=0,hourlyTotal=0,nightCount=0,hourlyCount=0;
  for(const row of rows){
    if(row.kind==='hourly'){hourlyTotal+=row.amount;hourlyCount++;}
    else{roomTotal+=row.amount;nightCount++;}
  }
  return {rows,choices:filter.choices(),total:roomTotal+hourlyTotal,roomTotal,hourlyTotal,hourlyCount,nightCount,adr:ratio(roomTotal,nightCount)};
}

// Inventory belongs to the property, not to a booking channel, so no channel owns a
// share of sellable unit-nights. For the source dimension occupancy and RevPAR are
// reported as unavailable instead of being split by some invented rule.
const dimensionOfUnit=(dimension,unit,date)=>{
  if(dimension==='date')return date;
  if(dimension==='roomType')return unit.roomTypeId||'unspecified';
  if(dimension==='product')return unit.productId;
  if(dimension==='room')return unit.roomId||unit.id;
  return null;
};
export function roomBusinessSummary(state,q){
  const orders=scope(state,q),dimension=q.dimension||'date';
  if(!['date','roomType','product','source','room'].includes(dimension))throw Error('report_input');
  const keyOf=(order,resource,date)=>{
    if(dimension==='date')return date;
    if(dimension==='source')return order.source||'direct';
    const unit=resource||{productId:order.productId,roomTypeId:order.roomTypeId};
    return dimensionOfUnit(dimension,unit,date);
  };
  const buckets=new Map();
  const blank=()=>({sold:zeroProducts(),revenue:zeroProducts(),unassigned:zeroProducts(),supply:zeroProducts(),nights:0});
  const bucketFor=key=>{if(!buckets.has(key))buckets.set(key,{key,...blank()});return buckets.get(key);};
  for(const date of stayDays(q.from,nextDay(q.to))){
    const {sellable}=sellableUnits(state,q.propertyId,date);
    for(const o of orders){
      if(o.hourly||q.selectedIds&&!q.selectedIds.includes(o.id)||q.roomTypeId&&o.roomTypeId!==q.roomTypeId||!occupiesInventory(o)||!o.start||!o.end||!(date>=o.start&&date<o.end))continue;
      const resource=(state.resources||[]).find(r=>r.id===roomAt(o,date))||null;
      const bucket=bucketFor(keyOf(o,resource,date));
      const pid=PRODUCTS.includes(o.productId)?o.productId:'room',value=nightPrice(o,date);
      if(resource&&resource.propertyId===q.propertyId)bucket.sold[pid]++;else bucket.unassigned[pid]++;
      bucket.revenue[pid]+=value;
    }
    if(dimension==='source')continue; // no unit can be attributed to a channel
    for(const unit of sellable){
      if(q.roomTypeId&&unit.roomTypeId!==q.roomTypeId)continue;
      const key=dimensionOfUnit(dimension,unit,date);
      if(key===null)continue;
      const bucket=bucketFor(key);
      bucket.supply[unit.productId]++;
      bucket.nights++;
    }
  }
  const rows=[...buckets.values()].map(b=>{
    const revenue=sumProducts(b.revenue),sold=sumProducts(b.sold),unassigned=sumProducts(b.unassigned);
    const supplyNights=sumProducts(b.supply),available=dimension!=='source'&&(!q.source||q.source==='all')&&!q.planCode&&!q.customerId&&!q.createdFrom&&!q.createdTo&&!q.completedFrom&&!q.completedTo;
    return {key:b.key,revenue,sold,unassigned,totalSold:sold+unassigned,
      byProduct:PRODUCTS.map(pid=>({productId:pid,revenue:b.revenue[pid],sold:b.sold[pid],unassigned:b.unassigned[pid],
        supplyNights:b.supply[pid],adr:ratio(b.revenue[pid],b.sold[pid]+b.unassigned[pid]),
        occ:available?ratio(b.sold[pid]+b.unassigned[pid],b.supply[pid]):null,
        revpar:available?ratio(b.revenue[pid],b.supply[pid]):null})),
      adr:ratio(revenue,sold+unassigned),occ:available?ratio(sold+unassigned,supplyNights):null,
      revpar:available?ratio(revenue,supplyNights):null,supplyNights};
  }).sort((a,b)=>String(a.key).localeCompare(String(b.key)));
  const revenue=rows.reduce((n,r)=>n+r.revenue,0),sold=rows.reduce((n,r)=>n+r.totalSold,0);
  const supplyNights=rows.reduce((n,r)=>n+r.supplyNights,0),available=dimension!=='source';
  return {dimension,rows,occupancyAvailable:available,unassignedNights:rows.reduce((n,r)=>n+r.unassigned,0),
    totals:{revenue,sold,adr:ratio(revenue,sold),occ:available?ratio(sold,supplyNights):null,revpar:available?ratio(revenue,supplyNights):null,supplyNights}};
}

export const MOVEMENTS=['create','assign','edit','lock','checkin','checkout','cancel','box_stays','restore_stays','undo_checkin','undo_checkout','restore_cancel'];
function classify(a){
  const b=a.stayChange?.before||null,after=a.stayChange?.after||null;
  if(a.type==='assign'){
    if(!b?.resourceId||!after?.resourceId||b.resourceId===after.resourceId)return 'assign';
    if(Array.isArray(a.fields)&&a.fields.includes('dragDate'))return 'drag_room';
    return b.status==='checked_in'?'in_house_room_change':'room_change';
  }
  if(a.type==='checkout'&&b?.end&&after?.end&&after.end<b.end)return 'early_departure';
  if(a.type==='edit'){
    if(b&&after&&b.start!==after.start)return 'date_change';
    if(b&&after&&b.end&&after.end&&after.end<b.end)return 'early_departure';
    if(b&&after&&b.end&&after.end&&after.end>b.end)return 'late_departure';
    if(b&&after&&b.nightly!==after.nightly)return 'price_change';
    return 'edit';
  }
  if(a.type==='box_stays')return 'boxed';
  if(a.type==='restore_stays')return 'restored';
  return a.type;
}
// Legacy movement snapshots contain dates but no indication of hourly usage.
// Only project a known matching stay. Never fill missing audit fields or
// replace dates from an earlier period with the current booking's dates.
function movementDeparture(snapshot,order){
  if(!snapshot?.end)return null;
  return order?.hourly&&validDate(snapshot.start)&&validDate(snapshot.end)&&
    snapshot.start===order.start&&snapshot.end===order.end
    ?departureDate(order):snapshot.end;
}
export function roomMovementLog(state,q){
  if(!q||typeof q.propertyId!=='string'||!q.propertyId.trim()||!validDate(q.from)||!validDate(q.to)||q.from>q.to)throw Error('report_input');
  const scopedIndex=list=>new Map((list||[]).filter(r=>r.propertyId===q.propertyId).map(r=>[r.id,r]));
  const orders=scopedIndex(state.orders),resources=scopedIndex(state.resources);
  const matches=(filter,value)=>!filter||filter==='all'||filter===value;
  const entries=[];
  for(const a of (state.audit||[])){
    if(a.propertyId!==q.propertyId||!MOVEMENTS.includes(a.type))continue;
    const day=localDay(a.at);if(!day||day<q.from||day>q.to)continue;
    const movement=classify(a);
    function append(orderId,before,after,reason){
      const order=orders.get(orderId),source=order?(order.source||'direct'):null;
      // Shared audit summaries can outlive a stay or refer to a stay outside this user's room types.
      if(a.revision!=null&&orderId&&!order)return;
      if(!matches(q.source,source))return;
      // Preserve legacy move snapshots. Only a recorded departure unit can
      // override the last planned room of a stay with several segments.
      const fromId=movement==='in_house_room_change'?before?.occupiedResourceId??before?.resourceId:before?.resourceId;
      const from=resources.get(fromId),to=resources.get(after?.resourceId);
      entries.push({at:a.at,day,actor:a.actor||null,type:a.type,movement,orderId:orderId||null,hasOrder:!!order,
        guest:order?.guest||'',source,channelOrderId:order?.channelOrderId||'',
        beforeRoom:from?.label||from?.id||null,afterRoom:to?.label||to?.id||null,
        // The audit only records the assigned resource. A room type is a current catalog lookup.
        beforeRoomType:from?.roomTypeId||null,afterRoomType:to?.roomTypeId||null,
        beforeStart:before?.start||null,beforeEnd:movementDeparture(before,order),afterStart:after?.start||null,afterEnd:movementDeparture(after,order),
        beforeNightly:before?.nightly??null,afterNightly:after?.nightly??null,
        beforeCharge:before?.charge??null,afterCharge:after?.charge??null,
        beforeStatus:before?.status||before?.inventoryStatus||null,afterStatus:after?.status||after?.inventoryStatus||null,
        penalty:a.type==='cancel'?(after?.finalCharge??null):null,reason:reason||null});
    }
    if(movement==='boxed'||movement==='restored'){
      // Batch order and snapshot order can differ. Never pair by index or infer missing stays by time.
      const change=a.inventoryChange;
      const byId=list=>new Map((list||[]).map(item=>[item.id,item]));
      const before=byId(change?.before),after=byId(change?.after);
      const ids=new Set([...(a.stayIds||[]),...before.keys(),...after.keys()]);
      if(ids.size){
        for(const id of ids)append(id,before.get(id),after.get(id),change?.reason||a.stayChange?.reason);
        continue;
      }
    }
    const change=a.stayChange;
    const localCreation=a.type==='create'&&a.revision==null&&change?.after&&orders.has(a.id);
    append(a.orderId||(localCreation?a.id:null),change?.before,change?.after,change?.reason);
  }
  const rows=entries.filter(r=>matches(q.movement,r.movement)&&matches(q.operator,r.actor)&&
    matches(q.beforeRoomType,r.beforeRoomType)&&matches(q.afterRoomType,r.afterRoomType));
  rows.sort((x,y)=>Date.parse(y.at)-Date.parse(x.at));
  const counts={};for(const r of rows)counts[r.movement]=(counts[r.movement]||0)+1;
  const options=field=>[...new Set(entries.map(r=>r[field]).filter(Boolean))].sort();
  return {rows,counts,types:options('movement'),operators:options('actor'),
    beforeRoomTypes:options('beforeRoomType'),afterRoomTypes:options('afterRoomType')};
}
// ---------------------------------------------------------------------------
// Other (non-room) charges and cancellation penalties. Both are earned on a
// business date, so both are cut on it; anything without one is unallocated
// instead of being pushed onto a day it did not happen.
// ---------------------------------------------------------------------------
const signedExtra=extra=>amount(extra.quantity*extra.unitAmount)*(extra.kind==='discount'?-1:1);
// A cancelled order, or one carrying a final charge, no longer bills its extra
// lines: the final charge replaced them. Listing them again would charge the
// same stay twice, so those orders are counted as superseded and named on the page.
const extrasBillable=order=>!isBoxed(order)&&order.status!=='cancelled'&&(order.finalCharge===undefined||order.finalCharge===null);
const emptyExtras=()=>({charge:0,discount:0,net:0,count:0});

export function extraChargeDetail(state,q){
  const orders=scope(state,q),rows=[],unallocated=[],byName=new Map(),daily=new Map(),filter=stayDetailFilters(state,q);
  let superseded=0;
  for(const o of orders){
    const billable=extrasBillable(o);
    for(const extra of o.extraCharges||[]){
      const date=validDate(extra.businessDate)?extra.businessDate:null;
      if(date&&!inRange(date,q))continue;
      const fields=filter.fields(o,date);
      if(!filter.include(o,fields,{actor:extra.actor,itemName:extra.name,collect:billable}))continue;
      if(!billable){superseded++;break;}
      const value=signedExtra(extra),quantity=amount(extra.quantity),unit=amount(extra.unitAmount);
      const row={orderId:o.id,reservationId:o.reservationId||null,guest:o.guest||'',source:o.source||'direct',
        ...fields,productId:o.productId||'unspecified',actor:extra.actor||null,at:extra.at||null,
        name:extra.name||'',kind:extra.kind==='discount'?'discount':'charge',
        quantity,unitAmount:unit,amount:value,date};
      if(!row.date){unallocated.push({...row,reason:'posting_date_missing'});continue;}
      rows.push(row);
      daily.set(row.date,(daily.get(row.date)||0)+value);
      const bucket=byName.get(row.name)||{name:row.name,chargeCount:0,charge:0,discountCount:0,discount:0,net:0,quantity:0};
      if(row.kind==='discount'){bucket.discountCount++;bucket.discount+=-value;bucket.quantity-=quantity;}
      else{bucket.chargeCount++;bucket.charge+=value;bucket.quantity+=quantity;}
      bucket.net+=value;
      byName.set(row.name,bucket);
    }
  }
  rows.sort((a,b)=>a.date.localeCompare(b.date)||a.name.localeCompare(b.name)||a.orderId.localeCompare(b.orderId));
  const totals=emptyExtras();
  for(const r of rows){totals.count++;if(r.kind==='discount')totals.discount+=-r.amount;else totals.charge+=r.amount;}
  totals.net=totals.charge-totals.discount;
  return {rows,unallocated,superseded,totals,choices:filter.choices(),
    daily:[...daily].map(([date,value])=>({date,amount:value})).sort((a,b)=>a.date.localeCompare(b.date)),
    names:[...byName.values()].sort((a,b)=>a.name.localeCompare(b.name))};
}

// What the stay would have cost if it had not been cancelled. It is the booked
// room nights plus the booked extras, never the penalty itself, so the share a
// penalty takes of the booking can be shown without inventing a policy outcome.
// Dates on old records are not always complete, so a missing range degrades to a
// blank total instead of throwing a reservation error from inside a report.
const nightCount=order=>Array.isArray(order.nightlyRates)&&order.nightlyRates.length?order.nightlyRates.length
  :validDate(order.start)&&validDate(order.end)&&order.end>order.start?Math.round((Date.parse(order.end)-Date.parse(order.start))/86400000):0;
// The bill can carry a charge for an hourly slot without an overnight stay.
const overnightNights=o=>o.hourly?0:nightCount(o);
const bookedTotal=order=>{
  const room=Array.isArray(order.nightlyRates)&&order.nightlyRates.length
    ?order.nightlyRates.reduce((n,r)=>n+amount(r.amount),0)
    :nightCount(order)*(order.nightly||0);
  const extras=(order.extraCharges||[]).reduce((n,e)=>n+signedExtra(e),0);
  return {room,extras,total:room+extras};
};
// The policy snapshot describes the booking. Only the posted final charge is
// authoritative, even when the time of cancellation is available.
export function policySnapshot(order){
  const p=order?.cancellationPolicy;
  if(!p||typeof p!=='object')return {kind:null,percent:null,basis:null,days:null,time:null,deadline:null};
  if(!['manual','free','nonrefundable','partial','flexible'].includes(p.kind))return {kind:null,percent:null,basis:null,days:null,time:null,deadline:null};
  const out={kind:p.kind,percent:Number.isInteger(p.percent)?p.percent:null,
    basis:p.basis==='firstNight'||p.basis==='total'?p.basis:null,
    days:Number.isInteger(p.days)?p.days:null,
    time:typeof p.time==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(p.time)?p.time:null,deadline:null};
  if(out.kind==='flexible'&&out.days!==null&&out.time&&validDate(order.start)){
    const date=new Date(Date.parse(order.start+'T00:00:00Z')-out.days*86400000).toISOString().slice(0,10);
    out.deadline=`${date}T${out.time}:00+08:00`;
  }
  return out;
}
function cancellationEvents(state,orders,propertyId){
  const cancelled=new Map(orders.filter(o=>o.status==='cancelled').map(o=>[o.id,o])),events=new Map();
  function take(event){
    if(event.propertyId!==propertyId||event.type!=='cancel'||events.has(event.orderId))return;
    const order=cancelled.get(event.orderId);
    // A restored stay may be cancelled again. Do not credit an earlier operator.
    if(order&&(!order.cancelledAt||order.cancelledAt===event.at))events.set(order.id,event);
  }
  // Audit is newest first. Reception records are appended and survive audit rotation.
  for(const event of state.audit||[])take(event);
  const history=state.receptionHistory||[];
  for(let i=history.length-1;i>=0;i--)take(history[i]);
  return events;
}

export function cancellationPenaltyDetail(state,q){
  const orders=scope(state,q),rows=[],unallocated=[],bySource=new Map(),daily=new Map(),filter=stayDetailFilters(state,q);
  const events=cancellationEvents(state,orders,q.propertyId);
  for(const o of orders){
    if(o.status!=='cancelled')continue;
    if(o.finalCharge===undefined||o.finalCharge===null)continue;
    const date=validDate(o.cancelBusinessDate)?o.cancelBusinessDate:null;
    if(date&&!inRange(date,q))continue;
    const fields=filter.fields(o,date),event=events.get(o.id),actor=event?.actor||null;
    if(!filter.include(o,fields,{actor}))continue;
    const penalty=amount(o.finalCharge),booked=bookedTotal(o);
    const received=(o.transactions||[]).reduce((n,t)=>n+(t.kind==='payment'?amount(t.amount):t.kind==='refund'?-amount(t.amount):0),0);
    const row={orderId:o.id,reservationId:o.reservationId||null,guest:o.guest||'',source:o.source||'direct',
      ...fields,start:o.start||'',end:o.hourly?o.hourly.usageDate||o.start||'':o.end||'',nights:overnightNights(o),
      booked:booked.total,bookedRoom:booked.room,bookedExtras:booked.extras,penalty,
      share:booked.total===0?null:penalty/booked.total,
      received,reason:o.cancelReason||'',actor,at:o.cancelledAt||event?.at||null,
      policy:policySnapshot(o),date};
    if(!row.date){unallocated.push({...row,reason:'posting_date_missing'});continue;}
    rows.push(row);
    daily.set(row.date,(daily.get(row.date)||0)+penalty);
    const bucket=bySource.get(row.source)||{source:row.source,count:0,penalty:0,booked:0};
    bucket.count++;bucket.penalty+=penalty;bucket.booked+=booked.total;
    bySource.set(row.source,bucket);
  }
  rows.sort((a,b)=>a.date.localeCompare(b.date)||a.orderId.localeCompare(b.orderId));
  const total=rows.reduce((n,r)=>n+r.penalty,0),booked=rows.reduce((n,r)=>n+r.booked,0);
  return {rows,unallocated,total,count:rows.length,booked,share:booked===0?null:total/booked,choices:filter.choices(),
    daily:[...daily].map(([date,value])=>({date,amount:value})).sort((a,b)=>a.date.localeCompare(b.date)),
    sources:[...bySource.values()].sort((a,b)=>a.source.localeCompare(b.source))};
}
// ---------------------------------------------------------------------------
// Occupants, registration completeness and channel commission.
// The occupant and registration pages read the stay records themselves: the
// booking contact, every name carried on the stay, and whether a room was ever
// assigned. The commission page has nothing to read. Orders carry no commission
// amount, no channel rate is configured anywhere and no settlement is ever
// received, so this page reports the gap - what was booked, what was received -
// and refuses to multiply revenue by a percentage nobody entered.
const GENDERS=['female','male','any'];
const occupantName=person=>typeof person==='object'&&person!==null&&typeof person.name==='string'?person.name.trim():'';
const genderOf=person=>GENDERS.includes(person?.gender)?person.gender:'any';
const paidOnOrder=order=>(order.transactions||[]).reduce((n,t)=>n+(t.kind==='payment'?amount(t.amount):t.kind==='refund'?-amount(t.amount):0),0);
// A stay occupies the nights in [start, end), so it touches the window when it
// starts no later than the last day and ends strictly after the first day.
const stayOverlaps=(order,q)=>validDate(order.start)&&validDate(order.end)&&order.start<=q.to&&order.end>q.from;
// These pages are about people, not money. Nothing here is earned on a business
// date that a night audit would move, so the stay carries its own booking dates
// and the window selects by arrival or by any night in the period.
const stayBasis=(order,q,basis)=>{
  if(basis==='overlap')return stayOverlaps(order,q)?(order.start<q.from?q.from:order.start):null;
  return validDate(order.start)&&inRange(order.start,q)?order.start:null;
};

export function roomOccupantDetail(state,q,{basis='arrival'}={}){
  if(!['arrival','overlap'].includes(basis))throw Error('report_input');
  const orders=scope(state,q),rows=[],byDay=new Map(),byGender=new Map(),byRoomType=new Map(),stayIds=new Set();
  let unnamed=0,nights=0;
  for(const o of orders){
    if(o.status==='cancelled')continue;
    const date=stayBasis(o,q,basis);
    if(!date)continue;
    const people=Array.isArray(o.occupants)?o.occupants:[];
    const counted=people.length?people:[{}];
    const resourceLabel=label(state,'resources',o.resourceId,'label');
    for(const person of counted){
      const name=occupantName(person);
      if(!name)unnamed++;
      const gender=genderOf(person);
      rows.push({orderId:o.id,reservationId:o.reservationId||null,guest:o.guest||'',occupant:name,
        gender,source:o.source||'direct',channelOrderId:o.channelOrderId||'',
        roomTypeId:o.roomTypeId||'unspecified',roomTypeName:label(state,'roomTypes',o.roomTypeId),
        resourceLabel,productId:o.productId||'unspecified',stayType:PRODUCTS.includes(o.productId)?o.productId:'room',
        status:o.status||'reserved',start:o.start||'',end:departureDate(o)||'',nights:overnightNights(o),party:people.length,date});
      byDay.set(date,(byDay.get(date)||0)+1);
      byGender.set(gender,(byGender.get(gender)||0)+1);
    }
    const key=o.roomTypeId||'unspecified';
    let bucket=byRoomType.get(key);
    if(!bucket){bucket={key,roomTypeName:label(state,'roomTypes',o.roomTypeId),people:0,stays:0};byRoomType.set(key,bucket);}
    bucket.people+=counted.length;bucket.stays++;
    stayIds.add(o.id);nights+=overnightNights(o);
  }
  rows.sort((a,b)=>a.date.localeCompare(b.date)||a.guest.localeCompare(b.guest)||a.occupant.localeCompare(b.occupant)||a.orderId.localeCompare(b.orderId));
  return {basis,rows,unnamed,totals:{people:rows.length,stays:stayIds.size,nights,unnamed},
    daily:[...byDay].map(([date,people])=>({date,people})).sort((a,b)=>a.date.localeCompare(b.date)),
    genders:[...byGender].map(([gender,people])=>({gender,people})).sort((a,b)=>b.people-a.people||a.gender.localeCompare(b.gender)),
    roomTypes:[...byRoomType.values()].sort((a,b)=>b.people-a.people||a.key.localeCompare(b.key))};
}

// Identity documents are encrypted on the server and are never decrypted into a
// report, so "registered" here can only ever mean what the stay record itself
// holds: a name was written down for that occupant. A missing name is reported
// as missing, not filled in from another stay.
export function registrationRecord(state,q,{basis='arrival'}={}){
  if(!['arrival','overlap'].includes(basis))throw Error('report_input');
  const orders=scope(state,q),rows=[];
  for(const o of orders){
    if(o.status==='cancelled')continue;
    const date=stayBasis(o,q,basis);
    if(!date)continue;
    const people=Array.isArray(o.occupants)?o.occupants:[];
    const expected=people.length,registered=people.filter(p=>occupantName(p)).length;
    rows.push({orderId:o.id,reservationId:o.reservationId||null,guest:o.guest||'',source:o.source||'direct',
      channelOrderId:o.channelOrderId||'',roomTypeId:o.roomTypeId||'unspecified',
      roomTypeName:label(state,'roomTypes',o.roomTypeId),
      resourceLabel:label(state,'resources',o.resourceId,'label'),
      productId:o.productId||'unspecified',stayType:PRODUCTS.includes(o.productId)?o.productId:'room',
      status:o.status||'reserved',start:o.start||'',end:departureDate(o)||'',nights:overnightNights(o),date,
      expected,registered,missing:expected-registered,assigned:Boolean(o.resourceId),
      complete:expected>0&&registered===expected});
  }
  rows.sort((a,b)=>a.date.localeCompare(b.date)||a.guest.localeCompare(b.guest)||a.orderId.localeCompare(b.orderId));
  const totals=rows.reduce((t,r)=>({stays:t.stays+1,expected:t.expected+r.expected,registered:t.registered+r.registered,
    missing:t.missing+r.missing,incomplete:t.incomplete+(r.complete?0:1),unassigned:t.unassigned+(r.assigned?0:1)}),
    {stays:0,expected:0,registered:0,missing:0,incomplete:0,unassigned:0});
  return {basis,rows,totals};
}

// A channel commission is what the channel actually billed, recorded by finance
// from that invoice. No rate is configured and none is ever inferred: a stay with
// no recorded commission keeps its figures empty, so the page never prints a zero
// that would look like a real reconciliation.
export function commissionDetail(state,q){
  const orders=scope(state,q),rows=[],channels=new Map();
  let unallocated=0,recorded=0,commissionTotal=0;
  const recordedOn=o=>{const c=o.commission;return c&&Number.isSafeInteger(c.amount)&&c.amount>=0?c:null;};
  for(const o of orders){
    if(!validDate(o.start)||!inRange(o.start,q))continue;
    const {lines,unallocated:lost}=orderChargeLines(o);
    const pick=kind=>lines.filter(l=>l.kind===kind).reduce((n,l)=>n+l.amount,0);
    const room=pick('room'),penalty=pick('cancellation');
    const extras=lines.filter(l=>l.kind!=='room'&&l.kind!=='cancellation').reduce((n,l)=>n+l.amount,0);
    const charge=room+extras+penalty,paid=paidOnOrder(o);
    unallocated+=lost.reduce((n,l)=>n+l.amount,0);
    const entry=recordedOn(o),commission=entry?amount(entry.amount):null;
    if(commission!==null){recorded++;commissionTotal+=commission;}
    const row={orderId:o.id,reservationId:o.reservationId||null,guest:o.guest||'',source:o.source||'direct',
      channelOrderId:o.channelOrderId||'',roomTypeId:o.roomTypeId||'unspecified',
      roomTypeName:label(state,'roomTypes',o.roomTypeId),
      resourceLabel:label(state,'resources',o.resourceId,'label'),
      status:o.status||'reserved',start:o.start||'',end:departureDate(o)||'',nights:overnightNights(o),
      room,extras,penalty,charge,paid,outstanding:charge-paid-folioTransferCredit(o),
      commission,commissionRecorded:commission!==null,
      settlement:entry?(entry.settledAt?'settled':'recorded'):'unrecorded',
      commissionReference:entry?.reference||'',commissionNote:entry?.note||'',commissionAt:entry?.at||'',commissionPeriod:commissionPeriod(entry)};
    rows.push(row);
    let bucket=channels.get(row.source);
    if(!bucket){bucket={source:row.source,orders:0,nights:0,room:0,charge:0,paid:0,outstanding:0,commission:null,recorded:0,unrecorded:0,settled:0};channels.set(row.source,bucket);}
    bucket.orders++;bucket.nights+=row.nights;bucket.room+=room;bucket.charge+=charge;
    bucket.paid+=paid;bucket.outstanding+=row.outstanding;
    if(commission!==null){bucket.commission=(bucket.commission||0)+commission;bucket.recorded++;if(row.settlement==='settled')bucket.settled++;}
    else bucket.unrecorded++;
  }
  rows.sort((a,b)=>a.start.localeCompare(b.start)||a.guest.localeCompare(b.guest)||a.orderId.localeCompare(b.orderId));
  const totals=rows.reduce((t,r)=>({orders:t.orders+1,nights:t.nights+r.nights,room:t.room+r.room,charge:t.charge+r.charge,
    paid:t.paid+r.paid,outstanding:t.outstanding+r.outstanding}),{orders:0,nights:0,room:0,charge:0,paid:0,outstanding:0});
  totals.commission=recorded?commissionTotal:null;
  return {rows,channels:[...channels.values()].sort((a,b)=>a.source.localeCompare(b.source)),
    totals,recorded,unrecorded:rows.length-recorded,unallocated};
}
export function cashflowReport(state,q,includeRow=null){
  if(!q)throw Error('report_input');
  if(q.operator!==undefined&&q.operator!=='all'&&q.operator!=='unknown'&&!(typeof q.operator==='string'&&q.operator.startsWith('actor:')&&q.operator.length>6&&q.operator.length<=512))throw Error('report_input');
  const kinds=['payment','refund','deposit_in','deposit_out'];
  if(q.transactionKind&&q.transactionKind!=='all'&&!kinds.includes(q.transactionKind))throw Error('report_input');
  if(q.dateType!==undefined&&q.dateType!==''&&!['transaction','start','end','created'].includes(q.dateType))throw Error('report_input');
  // Only the detail report can select a stay cohort. The receipt itself always
  // belongs to its Malaysian operation day, independent of the audit clock.
  const basis=q.kind==='transactionDetail'&&q.dateType||'transaction';
  const empty=()=>({payment:0,refund:0,deposit_in:0,deposit_out:0});
  const counts=empty(),totals=empty(),byMethod=new Map(),rows=[];
  let unallocated=0;
  for(const o of scope(state,q)){
    const start=o.start,end=departureDate(o);
    const createdDate=q.kind==='transactionDetail'&&o.createdAt?localDay(o.createdAt):'';
    for(const tr of o.transactions||[]){
      if(!kinds.includes(tr.kind))continue;
      if(q.operator==='unknown'&&tr.actor||q.operator?.startsWith('actor:')&&tr.actor!==q.operator.slice(6))continue;
      if(q.actor&&q.actor!==tr.actor)continue;
      if(q.lineKind&&q.lineKind!=='all'&&q.lineKind!==tr.kind)continue;
      if(q.transactionKind&&q.transactionKind!=='all'&&tr.kind!==q.transactionKind)continue;
      const method=tr.method||'unspecified';
      if(q.method&&q.method!=='all'&&method!==q.method)continue;
      const date=tr.at?localDay(tr.at):'';
      const row={...tr,orderId:o.id,reservationId:o.reservationId||null,guest:o.guest||'',source:o.source||'direct',
        roomTypeId:o.roomTypeId,resourceId:o.resourceId,start,end,createdDate,method,date,localDate:date};
      if(includeRow&&!includeRow(row))continue;
      const selectedDate={start,end,created:createdDate,transaction:date}[basis];
      if(!validDate(selectedDate)){unallocated++;continue;}
      if(!inRange(selectedDate,q))continue;
      if(!validDate(date)){unallocated++;continue;}
      const value=amount(tr.amount);
      if(value<0)throw Error('report_amount');
      rows.push(row);
      totals[tr.kind]=amount(totals[tr.kind]+value);
      counts[tr.kind]++;
      if(!byMethod.has(method))byMethod.set(method,{method,counts:empty(),...empty()});
      const group=byMethod.get(method);
      group[tr.kind]+=value;
      group.counts[tr.kind]++;
    }
  }
  for(const t of [totals,...byMethod.values()]){
    t.netAccommodation=t.payment-t.refund;
    t.netDeposit=t.deposit_in-t.deposit_out;
  }
  rows.sort((a,b)=>String(a.at).localeCompare(String(b.at)));
  return {rows,totals,counts,unallocated,methods:[...byMethod.values()].sort((a,b)=>a.method.localeCompare(b.method))};
}

export function accommodationBreakdown(state,q,dimension='date'){if(!['date','source','roomTypeId'].includes(dimension))throw Error('report_dimension');const report=accommodationReport(state,q),groups=new Map();for(const r of report.rows){const key=r[dimension]||'unspecified';if(!groups.has(key))groups.set(key,{key,total:0,roomFee:0,extras:0,unitNights:0,orderIds:[]});const g=groups.get(key);g.total+=r.amount;if(r.kind==='room'){g.roomFee+=r.amount;g.unitNights++;}else g.extras+=r.amount;if(!g.orderIds.includes(r.orderId))g.orderIds.push(r.orderId);}return {...report,dimension,groups:[...groups.values()].sort((a,b)=>a.key.localeCompare(b.key))};}

export function classifyOverviewLine(line){
  if(!line||typeof line!=='object')throw Error('report_input');
  if(line.kind==='room'||line.kind==='hourly')return 'roomFee';
  if(line.kind==='cancellation')return 'penalty';
  if(line.kind==='discount')return 'discount';
  return 'consumption';
}
export function overviewPresetRange(preset,today){
  if(!validDate(today))throw Error('report_input');
  if(preset==='today')return {from:today,to:today};
  if(preset==='yesterday'){const day=addDays(today,-1);return {from:day,to:day};}
  if(preset==='last7')return {from:addDays(today,-6),to:today};
  if(preset==='month')return {from:today.slice(0,8)+'01',to:today};
  throw Error('report_input');
}
export function matchOverviewPreset(from,to,today){
  if(!validDate(from)||!validDate(to)||from>to||!validDate(today))throw Error('report_input');
  for(const preset of ['today','yesterday','last7','month']){
    const range=overviewPresetRange(preset,today);
    if(range.from===from&&range.to===to)return preset;
  }
  return 'custom';
}
export function overviewTrendRange(from,to){
  if(!validDate(from)||!validDate(to)||from>to)throw Error('report_input');
  const span=(Date.parse(to+'T00:00:00Z')-Date.parse(from+'T00:00:00Z'))/86400000+1;
  if(span>=7)return {from:span>31?addDays(to,-30):from,to};
  return {from:addDays(to,-6),to};
}
function emptyOverviewBuckets(){return {roomFee:0,penalty:0,consumption:0,discount:0,commission:0};}
function recordedCommission(order){
  const entry=order?.commission;
  if(!entry||!Number.isSafeInteger(entry.amount)||entry.amount<0)return null;
  return entry;
}
function commissionPostedOn(entry){
  if(validDate(entry.businessDate))return entry.businessDate;
  const day=localDay(entry.at);
  return validDate(day)?day:null;
}
function orderCreatedOn(order){
  if(validDate(order.createdBusinessDate))return order.createdBusinessDate;
  const day=localDay(order.createdAt);
  return validDate(day)?day:null;
}

// Data-centre turnover uses stay business dates for room, penalty and other
// consumption, and only recorded channel commission invoices. Deposits and
// unposted charges stay out of the totals; discounts are kept visible but
// excluded from 住宿总营业额 / 消费总计.
export function turnoverOverview(state,q){
  scope(state,q);
  const trend=overviewTrendRange(q.from,q.to);
  const wide={propertyId:q.propertyId,source:q.source||'all',from:trend.from<q.from?trend.from:q.from,to:trend.to>q.to?trend.to:q.to};
  const report=accommodationReport(state,wide);
  const period=emptyOverviewBuckets(),daily=new Map();
  for(let day=wide.from;day<=wide.to;day=nextDay(day))daily.set(day,{date:day,...emptyOverviewBuckets()});
  for(const row of report.rows){
    const key=classifyOverviewLine(row),bucket=daily.get(row.date);
    if(bucket)bucket[key]+=row.amount;
    if(inRange(row.date,q))period[key]+=row.amount;
  }
  let unallocatedCommission=0;
  for(const order of scope(state,wide)){
    const entry=recordedCommission(order);if(!entry)continue;
    const value=amount(entry.amount),date=commissionPostedOn(entry);
    if(!date){unallocatedCommission+=value;continue;}
    const bucket=daily.get(date);if(bucket)bucket.commission+=value;
    if(inRange(date,q))period.commission+=value;
  }
  const stayTurnover=period.roomFee+period.penalty+period.consumption;
  const periodRows=report.rows.filter(row=>inRange(row.date,q));
  return {
    from:q.from,to:q.to,trend,
    roomFee:period.roomFee,penalty:period.penalty,consumption:period.consumption,
    discount:period.discount,commission:period.commission,stayTurnover,
    consumptionTotal:stayTurnover,
    unallocatedCharges:report.unallocatedCharges,unallocatedCommission,
    daily:[...daily.values()].filter(row=>row.date>=trend.from&&row.date<=trend.to),
    rows:periodRows
  };
}

// P09 follows actual movements of funds. P19 and the folio summary continue
// to show how a stay was paid, including the use/return of existing credit.
// A stored-value deduction is already represented by its original funding.
// Do not add batch headers, quick-entry mirrors, AR allocations or snapshots.
export function transactionSources(state,query,can=()=>false){
  const {propertyId,from,to,method=''}=query||{};
  if(typeof method!=='string'||method==='method:')throw Error('report_input');
  const target=method.startsWith('method:')?method.slice(7):method==='all'?'':method;
  const matches=key=>!target||target===key;
  const limited=state.roomScopeLimited?.includes(propertyId);
  const sources=['regular','ar','stored','note'];
  const restricted=sources.slice(1).filter(key=>limited||!can(key==='ar'?'ar_report_view':'payment'));
  const empty=()=>{
    const row={totalCount:0,totalAmount:0};
    for(const key of sources){
      row[key+'Count']=row[key+'Amount']=restricted.includes(key)?null:0;
    }
    return row;
  };
  const totals=empty(),groups=new Map(),entries=[];
  const period={propertyId,from,to};
  // The store projects only the current user's visible stays. A partially
  // visible group contributes its own payment rows, never the parent total.
  const cash=cashflowReport(state,period,row=>
    ['payment','refund'].includes(row.kind)&&row.method!=='corporate'&&matches(row.method));
  let unallocated=cash.unallocated;
  function add(source,row,kind,sign,date){
    const method=row.method||'unspecified';
    if(!matches(method))return;
    if(!validDate(date)){unallocated++;return;}
    if(!inRange(date,period))return;
    const value=amount(row.amount);
    if(value<0)throw Error('report_amount');
    const signed=value*sign;
    const item={source,method,kind,date,actor:row.actor||'',amount:signed};
    if(source==='regular')item.orderId=row.orderId;
    entries.push(item);
    if(!groups.has(method))groups.set(method,{method,...empty()});
    for(const result of [groups.get(method),totals]){
      result[source+'Count']++;
      result[source+'Amount']=amount(result[source+'Amount']+signed);
      result.totalCount++;
      result.totalAmount=amount(result.totalAmount+signed);
    }
  }
  for(const row of cash.rows)add('regular',row,row.kind,row.kind==='payment'?1:-1,row.date);
  // Only the receipt event represents money received. Reversal belongs to
  // the date of the reversing operation even if it references an old period.
  if(!restricted.includes('ar'))for(const row of state.arEvents||[]){
    if(row.propertyId!==propertyId||!['ar_write_off','ar_undo_write_off'].includes(row.type))continue;
    add('ar',row,row.type,row.type==='ar_write_off'?1:-1,row.at?localDay(row.at):'');
  }
  if(!restricted.includes('stored'))for(const row of state.operationsHistory||[]){
    if(row.propertyId!==propertyId||!['corporate_topup','corporate_topup_refund'].includes(row.type))continue;
    add('stored',row,row.type,row.type==='corporate_topup'?1:-1,row.at?localDay(row.at):'');
  }
  if(!restricted.includes('note'))for(const row of cashNotes(state,propertyId)){
    if(row.voided||!['income','expense'].includes(row.direction))continue;
    add('note',row,row.direction,row.direction==='income'?1:-1,row.date);
  }
  const rows=[...groups.values()].sort((a,b)=>a.method.localeCompare(b.method));
  entries.sort((a,b)=>a.date.localeCompare(b.date)||a.method.localeCompare(b.method));
  return {rows,totals,entries,restricted,unallocated};
}

// Cash movement uses Malaysian transaction dates. Deposits stay in their own
// bucket; live bookkeeping notes are included as 记一笔, not as stay revenue.
// 总流水 is signed net of 总收款 and 总支出 (outflows stored as a negative
// display amount), and does not include deposits. AR and corporate
// stored-value are not invented here.
function cashflowMethodBucket(map,method){
  const key=method||'unspecified';
  if(!map.has(key))map.set(key,{method:key,receipts:0,outflows:0,payment:0,refund:0,noteIncome:0,noteExpense:0,depositIn:0,depositOut:0,count:0});
  return map.get(key);
}
export function cashflowOverview(state,q){
  const cash=cashflowReport(state,q);
  // A bookkeeping entry belongs to the store, with no associated channel.
  // Repeating it under each channel would multiply it across filtered views.
  const notes=q.source&&q.source!=='all'?[]:cashNotes(state,q.propertyId)
    .filter(note=>!note.voided&&validDate(note.date)&&inRange(note.date,q));
  const noteIncome=notes.filter(note=>note.direction==='income').reduce((sum,note)=>sum+amount(note.amount),0);
  const noteExpense=notes.filter(note=>note.direction==='expense').reduce((sum,note)=>sum+amount(note.amount),0);
  const receipts=cash.totals.payment+noteIncome;
  const outflows=cash.totals.refund+noteExpense;
  const signedOutflows=outflows===0?0:-outflows;
  const turnover=receipts+signedOutflows;
  const methods=new Map();
  for(const row of cash.methods){
    const bucket=cashflowMethodBucket(methods,row.method);
    bucket.payment+=row.payment;bucket.refund+=row.refund;
    bucket.depositIn+=row.deposit_in;bucket.depositOut+=row.deposit_out;
    bucket.receipts+=row.payment;bucket.outflows+=row.refund;
    bucket.count+=(row.counts.payment||0)+(row.counts.refund||0)+(row.counts.deposit_in||0)+(row.counts.deposit_out||0);
  }
  for(const note of notes){
    const bucket=cashflowMethodBucket(methods,note.method);
    if(note.direction==='income'){bucket.noteIncome+=note.amount;bucket.receipts+=note.amount;}
    else{bucket.noteExpense+=note.amount;bucket.outflows+=note.amount;}
    bucket.count++;
  }
  const methodBreakdown=[...methods.values()].map(row=>({...row,net:row.receipts-row.outflows,signedOutflows:row.outflows===0?0:-row.outflows})).sort((a,b)=>a.method.localeCompare(b.method));
  const kindBreakdown=[
    {key:'payment',receipts:cash.totals.payment,outflows:0,count:cash.counts.payment||0,deposit:false},
    {key:'refund',receipts:0,outflows:cash.totals.refund,count:cash.counts.refund||0,deposit:false},
    {key:'noteIncome',receipts:noteIncome,outflows:0,count:notes.filter(note=>note.direction==='income').length,deposit:false},
    {key:'noteExpense',receipts:0,outflows:noteExpense,count:notes.filter(note=>note.direction==='expense').length,deposit:false},
    {key:'deposit_in',receipts:cash.totals.deposit_in,outflows:0,count:cash.counts.deposit_in||0,deposit:true},
    {key:'deposit_out',receipts:0,outflows:cash.totals.deposit_out,count:cash.counts.deposit_out||0,deposit:true}
  ].map(row=>({...row,net:row.receipts-row.outflows,signedOutflows:row.outflows===0?0:-row.outflows}));
  const categories=[
    {key:'regular',receipts:cash.totals.payment,outflows:cash.totals.refund,count:(cash.counts.payment||0)+(cash.counts.refund||0)},
    {key:'deposit',receipts:cash.totals.deposit_in,outflows:cash.totals.deposit_out,count:(cash.counts.deposit_in||0)+(cash.counts.deposit_out||0)},
    {key:'cashNote',receipts:noteIncome,outflows:noteExpense,count:notes.length}
  ];
  return {
    from:q.from,to:q.to,
    receipts,outflows,signedOutflows,turnover,
    netAccommodation:cash.totals.netAccommodation,netDeposit:cash.totals.netDeposit,
    noteIncome,noteExpense,methods:cash.methods,methodBreakdown,kindBreakdown,
    counts:cash.counts,rows:cash.rows,notes,categories
  };
}

export function channelOverview(state,q){
  const trend=overviewTrendRange(q.from,q.to);
  const period=accommodationBreakdown(state,q,'source');
  const daily=[];
  for(let day=trend.from;day<=trend.to;day=nextDay(day)){
    const report=accommodationReport(state,{propertyId:q.propertyId,source:q.source||'all',from:day,to:day});
    const bySource=new Map();
    for(const row of report.rows){
      const key=row.source||'unspecified';
      if(!bySource.has(key))bySource.set(key,{source:key,total:0,unitNights:0});
      const bucket=bySource.get(key);bucket.total+=row.amount;if(row.kind==='room')bucket.unitNights++;
    }
    daily.push({date:day,total:report.total,unitNights:report.rows.filter(row=>row.kind==='room').length,sources:[...bySource.values()].sort((a,b)=>a.source.localeCompare(b.source))});
  }
  const unitNights=period.groups.reduce((sum,group)=>sum+group.unitNights,0);
  return {
    from:q.from,to:q.to,trend,total:period.total,unitNights,
    groups:period.groups,unallocatedCharges:period.unallocatedCharges,rows:period.rows,daily
  };
}

// Sales are bookings created in the selected range, not stay-date revenue.
export function salesOverview(state,q){
  scope(state,q);
  const query=String(q.query||'').trim().toLowerCase();
  const creator=q.creator||'all';
  if(creator!=='all'&&(typeof creator!=='string'||!creator.trim()||creator.length>512))throw Error('report_input');
  const rows=[];
  let missingCreated=0,unallocatedCharges=0;
  const creators=new Set();
  for(const order of state.orders.filter(o=>o.propertyId===q.propertyId)){
    if(order.createdBy)creators.add(order.createdBy);
    if(q.source&&q.source!=='all'&&order.source!==q.source)continue;
    if(isBoxed(order))continue;
    const created=orderCreatedOn(order);
    if(!created){missingCreated++;continue;}
    if(!inRange(created,q))continue;
    if(creator!=='all'&&(order.createdBy||'')!==creator)continue;
    const hay=[order.guest,order.id,order.reservationId,order.channelOrderId].map(v=>String(v||'')).join(' ').toLowerCase();
    if(query&&!hay.includes(query))continue;
    const {lines,unallocated}=orderChargeLines(order);
    unallocatedCharges+=unallocated.length;
    rows.push({
      orderId:order.id,reservationId:order.reservationId||null,guest:order.guest||'',
      source:order.source||'direct',channelOrderId:order.channelOrderId||'',
      createdAt:order.createdAt||'',createdDate:created,createdBy:order.createdBy||'',
      amount:lines.reduce((sum,line)=>sum+line.amount,0),status:order.status||''
    });
  }
  rows.sort((a,b)=>(b.createdAt||b.createdDate).localeCompare(a.createdAt||a.createdDate)||a.orderId.localeCompare(b.orderId));
  return {
    from:q.from,to:q.to,rows,count:rows.length,
    total:rows.reduce((sum,row)=>sum+row.amount,0),
    missingCreated,unallocatedCharges,creators:[...creators].sort()
  };
}


export function defaultComparisonPeriods(from,to){if(!validDate(from)||!validDate(to)||from>to)throw Error('report_input');return {current:{from,to},month:{from:comparisonDay(from,-1),to:comparisonDay(to,-1)},year:{from:comparisonDay(from,0,-1),to:comparisonDay(to,0,-1)}};}
export function financialComparison(state,{propertyId,source='all',periods}={}){if(!periods||!['current','month','year'].every(k=>periods[k]))throw Error('report_input');const results={};for(const key of ['current','month','year']){const q={...periods[key],propertyId,source},business=accommodationReport(state,q),cash=cashflowReport(state,q);results[key]={from:q.from,to:q.to,unallocatedCharges:business.unallocatedCharges,values:{revenue:business.total,roomFee:business.rows.filter(r=>r.kind==='room').reduce((s,r)=>s+r.amount,0),extras:business.rows.filter(r=>r.kind!=='room').reduce((s,r)=>s+r.amount,0),unitNights:business.rows.filter(r=>r.kind==='room').length,...cash.totals}};}const changes={};for(const key of ['month','year']){changes[key]={};for(const metric of Object.keys(results.current.values)){const now=results.current.values[metric],before=results[key].values[metric];changes[key][metric]={delta:now-before,percent:before===0?null:(now-before)/Math.abs(before)*100};}}return {periods:results,changes};}

export function receivableReports(state,q){
  scope(state,q);
  const ar=replayReceivables(state,q);
  const guest=guestLedger(state,{propertyId:q.propertyId,date:q.to}).rows;
  const accrual=accommodationReport(state,q);
  const orders=new Map(state.orders.filter(o=>o.propertyId===q.propertyId).map(o=>[o.id,o]));
  return {...ar,guest,
    accrual:accrual.rows,unallocated:accrual.unallocatedCharges,
    orderName:id=>orders.get(id)?.guest||id};
}

// Read-only parity workbench. Every view consumes the same scoped state in demo
// and SQLite modes. No view records money, changes inventory, or repairs history.
import {createDailyAvailabilityReader,inventoryBusinessDate,overdueOn} from './rate-availability.js';
import {saleResources} from './catalog.js';
import {folio,directoryEntries,customerLinks,corporateLedger,taxSettings,tourismTaxStatus} from './demo-store.js';
export const parityKinds=['dailyInventory','futureInventory','housekeepingCalendar','housekeepingList','rateHistory','customerDetails','revenueSummary','transactionSummary','channelSummary','salesSummary','accommodationSummary','quickNoteSummary','invoice','mealRedemption','mealSummary','holidays','inspections','failedReservations','shiftAccrual','managerBusiness','ledgerRecords','accrualOperating','guestBalances','transactionDetail','customerProfiles','quickEntries','hourlyReservations','corporateTopups','corporateDeductions','financeChanges','cashNoteDetail','taxDetail'];
// Match what a cashier sees in the table or a CSV without changing the stored IDs.
export function shortReceiptId(value){
  return String(value??'').replace(/^([0-9a-f]{8})-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}(:\d+)?$/i,'$1$2');
}
function housekeepingRows(state,q,stays,days){
 const calendar=q.kind==='housekeepingCalendar';
 const units=saleResources(state,q.propertyId).filter(r=>
   (!q.roomTypeId||r.roomTypeId===q.roomTypeId)&&(!q.resourceId||r.id===q.resourceId));
 // The list has one row per unit for the entire window. The calendar has one
 // per unit and day. Choose the current task version before filtering its date.
 const entries=new Map();
 const key=(id,date)=>calendar?date+'|'+id:id;
 const entry=(id,date)=>{
   const k=key(id,date);
   if(!entries.has(k))entries.set(k,{tasks:[],arrivals:0,departures:0});
   return entries.get(k);
 };
 for(const task of housekeepingTasks(state,q.propertyId)){
   if(inRange(task.date,q))entry(task.resourceId,task.date).tasks.push(task);
 }
 for(const check of state.operationsHistory||[]){
   if(check.propertyId!==q.propertyId||check.type!=='inspection_record'||!check.at)continue;
   const date=localDay(check.at);
   if(!inRange(date,q))continue;
   const row=entry(check.resourceId,date);
   if(!row.inspection||Date.parse(check.at)>=Date.parse(row.inspection.at))row.inspection=check;
 }
 if(calendar)for(const stay of stays){
   if(!stay.resourceId||isBoxed(stay)||stay.status==='cancelled')continue;
   const end=departureDate(stay);
   if(inRange(stay.start,q))entry(roomAt(stay,stay.start),stay.start).arrivals++;
   if(inRange(end,q))entry(roomAt(stay,end),end).departures++;
 }
 const rows=[];
 for(const date of calendar?days:[''])for(const r of units){
   const {tasks=[],inspection,arrivals=0,departures=0}=entries.get(key(r.id,date))||{};
   rows.push({date,roomTypeId:r.roomTypeId,resourceId:r.id,cleaning:calendar?'':r.cleaning||'',
     arrivals:calendar?arrivals:'',departures:calendar?departures:'',
     tasks:tasks.map(t=>t.taskId+':'+t.status+(t.scheduleReview?':schedule_review':'')).join(' / '),
     assignees:[...new Set(tasks.map(t=>t.assignee).filter(Boolean))].join(' / '),
     lastInspection:inspection?.at||'',inspectionPassed:inspection?inspection.results.every(i=>i.passed):''});
 }
 return rows;
}

function mealDeskReport(state,q,selected){
 const detail=['usageDate','orderId','mealId','name','category','pricingMethod','consumptionTiming','quantity','redeemed','remaining','unitAmount','source','roomTypeId','resourceId','status'];
 const orders=new Map(selected.map(o=>[o.id,o]));
 const units=new Map((state.resources||[]).filter(r=>r.propertyId===q.propertyId).map(r=>[r.id,r]));
 const query=String(q.search||'').trim().toLowerCase();
 const bookings=new Map(query?(state.reservations||[]).filter(r=>r.propertyId===q.propertyId).map(r=>[r.id,r]):[]);
 const rows=[];
 for(const e of mealEntitlements(state,q.propertyId)){
  const o=orders.get(e.orderId);
  if(!o||!inRange(e.usageDate,q)||q.status&&o.status!==q.status||q.mealId&&e.mealId!==q.mealId)continue;
  const redemption=e.redeemed===0?'none':e.remaining===0?'full':'partial';
  if(q.redemption&&redemption!==q.redemption)continue;
  const resourceId=o.resourceId&&!isBoxed(o)?roomAt(o,e.usageDate):'';
  const roomTypeId=units.get(resourceId)?.roomTypeId||o.roomTypeId;
  if(q.resourceId&&resourceId!==q.resourceId||q.roomTypeId&&roomTypeId!==q.roomTypeId)continue;
  const row={...e,source:o.source,roomTypeId,resourceId,status:o.status,redemption};
  if(query){
   // Search booking contacts locally. Only the report columns are returned and exported.
   const booking=bookings.get(o.reservationId);
   const contact=booking?.stayIds?.includes(o.id)?booking.guest:'';
   const keys=[o.reservationId,o.channelOrderId,o.guest,o.phone,o.email,contact,...detail.map(k=>row[k])];
   if(!keys.some(v=>String(v??'').toLowerCase().includes(query)))continue;
  }
  rows.push(row);
 }
 if(q.kind==='mealRedemption')return {columns:[...detail,'id','redemption'],rows};
 // Each grant captures the applicable menu terms. Later menu edits cannot reprice prior grants.
 const terms=['usageDate','mealId','name','category','pricingMethod','unitAmount'];
 const counts=['quantity','redeemed','remaining'],groups=new Map();
 for(const row of rows){
  const key=JSON.stringify(terms.map(k=>row[k]??''));
  if(!groups.has(key))groups.set(key,{...row,quantity:0,redeemed:0,remaining:0});
  const group=groups.get(key);
  for(const k of counts)group[k]+=row[k];
 }
 return {columns:['usageDate','mealId','name',...counts,'category','pricingMethod','unitAmount'],rows:[...groups.values()]};
}

export function reportRangeLimit(kind){
 if(kind==='rateHistory')return null;
 return ['dailyInventory','futureInventory','housekeepingCalendar'].includes(kind)?31:366;
}

export function parityReport(state,q){
 // Rate history is scoped to saved price cells. A previous report's stay
 // status, transaction type or creation window must not discard those cells.
 if(q?.kind==='rateHistory'){
  const {kind,propertyId,from,to,operationFrom,operationTo,actor,planCode,roomTypeId,adjustmentItem,search}=q;
  q={kind,propertyId,from,to,operationFrom,operationTo,actor,planCode,roomTypeId,adjustmentItem,search};
 }
 const orders=scope(state,q);
 if(!parityKinds.includes(q.kind))throw Error('report_input');
 const days=[];
 // One rate batch can cover isolated dates years apart. History filters
 // saved price cells directly, so it need not expand the gaps into days.
 const limit=reportRangeLimit(q.kind);
 if(limit!==null){
  const span=(Date.parse(q.to)-Date.parse(q.from))/86400000+1;
  if(span>limit)throw Error('report_range');
  for(let d=q.from;d<=q.to;d=nextDay(d))days.push(d);
 }
 for(const key of ['createdFrom','createdTo','completedFrom','completedTo'])if(q[key]&&!validDate(q[key]))throw Error('report_input');
 if(q.createdFrom&&q.createdTo&&q.createdFrom>q.createdTo||q.completedFrom&&q.completedTo&&q.completedFrom>q.completedTo)throw Error('report_input');
 const links=customerLinks(state,q.propertyId);
 // Turnover and meals filter by the unit on the event day, not the final room of a moved stay.
 const meals=q.kind==='mealRedemption'||q.kind==='mealSummary';
 const turnover=q.kind==='housekeepingCalendar'||q.kind==='housekeepingList';
 const datedRoom=meals||turnover;
 const selected=orders.filter(o=>(datedRoom||!q.roomTypeId||o.roomTypeId===q.roomTypeId)&&(!q.status||!['revenueSummary','transactionSummary','channelSummary','salesSummary','accommodationSummary','financeChanges','ledgerRecords','customerProfiles','hourlyReservations','transactionDetail','quickEntries','managerBusiness','shiftAccrual'].includes(q.kind)||o.status===q.status)&&(datedRoom||!q.resourceId||o.resourceId===q.resourceId)&&(!q.planCode||o.ratePlanCode===q.planCode)&&(!q.customerId||links.get(o.id)===q.customerId)&&(!q.createdFrom||localDay(o.createdAt)>=q.createdFrom)&&(!q.createdTo||!!o.createdAt&&localDay(o.createdAt)<=q.createdTo)&&(!q.completedFrom||!!o.completedAt&&localDay(o.completedAt)>=q.completedFrom)&&(!q.completedTo||!!o.completedAt&&localDay(o.completedAt)<=q.completedTo));
 const allSource=!q.source||q.source==='all';
 let columns=[],rows=[],unallocated=0;
 if(['dailyInventory','futureInventory'].includes(q.kind)){
  const businessDate=inventoryBusinessDate(state,q.propertyId,q.businessDate);
  if(!validDate(q.businessDate)||!validDate(businessDate))throw Error('report_input');
  columns=['date','roomTypeId','productId','capacity','sellable','occupied','staying','departing','arriving','unassigned','boxed','cancelled','hold','maintenance','outOfService','linkedClosed','clean','dirty','available','channelOccupied'];
  const dates=q.kind==='dailyInventory'?[q.from]:days;
  const available=createDailyAvailabilityReader(state,q.propertyId,businessDate);
  const allOrders=state.orders.filter(o=>o.propertyId===q.propertyId);
  const types=state.roomTypes.filter(r=>r.propertyId===q.propertyId&&!r.archived&&(!q.roomTypeId||r.id===q.roomTypeId));
  const rooms=new Map(state.resources.filter(r=>r.propertyId===q.propertyId).map(r=>[r.id,r]));
  const sales=saleResources(state,q.propertyId);
  const sellableRooms=new Map(sales.map(r=>[r.id,r]));
  const units=list=>new Set(list.map(o=>o.resourceId||o)).size;
  for(const date of dates){
   // A later room move must not collapse two separate rooms into one for an earlier date.
   // Keep an explicitly booked type. Resolve missing legacy types only from a local assignment.
   const dated=allOrders.map(o=>{
    if(!o.resourceId)return o;
    const resourceId=unitOn(o,date);
    return {...o,resourceId,roomTypeId:o.roomTypeId||rooms.get(resourceId)?.roomTypeId};
   });
   const present=o=>occupiesInventory(o)&&o.start<=date&&
     (o.end>date||o.status==='checked_in'&&overdueOn(o,date,businessDate));
   // A floating stay affects the availability planner but closes no specific linked unit.
   const fixed=dated.filter(present).map(o=>sellableRooms.get(o.resourceId)).filter(Boolean);
   const blocks=(state.blocks||[]).filter(b=>b.propertyId===q.propertyId&&b.start<=date&&b.end>date);
   const blocked=(r,kind)=>blocks.some(b=>(b.blockType||'maintenance')===kind&&r.atoms.some(a=>b.atoms.includes(a)));
   const otherOccupancy=(state.sharedOccupancy||[]).filter(row=>!row.provisional&&row.propertyId===q.propertyId&&row.start<=date&&
     (row.end>date||row.inHouse&&overdueOn(row,date,businessDate)));
   for(const type of types){
    const resources=sales.filter(r=>r.roomTypeId===type.id);
    const stays=dated.filter(o=>o.roomTypeId===type.id),active=stays.filter(present);
    const shared=resources.filter(r=>otherOccupancy.some(row=>row.atoms.some(a=>r.atoms.includes(a)))||
      fixed.some(u=>u.id!==r.id&&u.atoms.some(a=>r.atoms.includes(a))));
    rows.push({
      date,roomTypeId:type.id,productId:type.productId,capacity:resources.length,
      sellable:resources.filter(r=>!blocked(r,'maintenance')&&!blocked(r,'out_of_service')&&!shared.includes(r)).length,
      occupied:units(active),staying:units(active.filter(o=>!o.hourly&&o.end!==date)),
      departing:stays.filter(o=>!isBoxed(o)&&o.status!=='cancelled'&&departureDate(o)===date).length,
      arriving:stays.filter(o=>occupiesInventory(o)&&o.start===date).length,
      unassigned:active.filter(o=>!o.resourceId).length,
      boxed:stays.filter(o=>isBoxed(o)&&o.start<=date&&o.end>date).length,
      cancelled:stays.filter(o=>o.status==='cancelled'&&o.start<=date&&o.end>date).length,
      hold:resources.filter(r=>blocked(r,'hold')).length,maintenance:resources.filter(r=>blocked(r,'maintenance')).length,
      outOfService:resources.filter(r=>blocked(r,'out_of_service')).length,linkedClosed:shared.length,
      clean:resources.filter(r=>r.cleaning==='clean').length,dirty:resources.filter(r=>r.cleaning==='dirty').length,
      available:available(type.id,date),
      channelOccupied:allSource?units(active):units(active.filter(o=>o.source===q.source))
    });
   }
  }
 }else if(turnover){
  if(!allSource)throw Error('report_input');
  columns=['date','roomTypeId','resourceId','cleaning','arrivals','departures','tasks','assignees','lastInspection','inspectionPassed'];
  rows=housekeepingRows(state,q,selected,days);
 }else if(q.kind==='rateHistory'){
  if(!validRateDate(q.from)||!validRateDate(q.to)||
     (q.operationFrom&&!validRateDate(q.operationFrom))||(q.operationTo&&!validRateDate(q.operationTo))||
     (q.operationFrom&&q.operationTo&&q.operationFrom>q.operationTo)||
     (q.adjustmentItem&&!['amount','sale','minStay','maxStay','cta','ctd'].includes(q.adjustmentItem)))throw Error('report_input');
  columns=['date','at','actor','batchId','roomTypeId','planCode','before','after','rateMode','parentCode'];
  // Rate dates and operation days belong to different clocks. Check both and the
  // changed field against the same saved cell, before serializing it for CSV.
  const operationDays=new Map();
  const operator=typeof q.actor==='string'?q.actor.trim():q.actor;
  for(const r of state.rateChanges||[]){
   if(!rateChangeInProperty(r,q.propertyId))continue;
   const a=r.after;
   if(!validRateDate(a.date)||!inRange(a.date,q)||(q.roomTypeId&&a.roomTypeId!==q.roomTypeId)||
      (q.planCode&&a.planCode!==q.planCode)||(operator&&r.actor!==operator))continue;
   const prior=rateHistoryBefore(r);
   if(q.adjustmentItem&&!rateItemChanged(prior,a,q.adjustmentItem))continue;
   if(!operationDays.has(r.at))operationDays.set(r.at,rateOperationStamp(r.at).day);
   const day=operationDays.get(r.at);
   if(q.operationFrom&&(!day||day<q.operationFrom)||q.operationTo&&(!day||day>q.operationTo))continue;
   // Keep the recorded mode together with its original basis points or cents.
   // A plan may since have been edited or archived. Never infer a parent from it.
   const rateMode=r.priceMode?JSON.stringify({priceMode:r.priceMode,adjustment:r.adjustment}):'';
   rows.push({date:a.date,at:day?r.at:'',actor:r.actor,batchId:r.batchId,roomTypeId:a.roomTypeId,planCode:a.planCode,
    before:prior?JSON.stringify(prior):'',after:JSON.stringify(a),rateMode,parentCode:r.parentCode??''});
  }
 }else if(q.kind==='customerDetails'){
  columns=['orderId','guest','phone','email','country','tags','start','end','status','charge','paid','due','deposit'];
  rows=selected.filter(o=>inGuestPeriod(o,q)).map(o=>({orderId:o.id,guest:o.guest,phone:o.phone||'',email:o.email||'',country:o.country||'',tags:activeStayTags(state,q.propertyId,o.id).join(' / '),start:o.start,end:departureDate(o),status:o.status,...folio(o)}));
 }else if(q.kind==='revenueSummary'||q.kind==='channelSummary'){
  const report=accommodationBreakdown({...state,orders:selected},{...q,propertyId:q.propertyId},q.kind==='channelSummary'?'source':'date');unallocated=report.unallocatedCharges.length;
  columns=['key','total','roomFee','extras','unitNights'];rows=report.groups;
 }else if(q.kind==='transactionSummary'||q.kind==='transactionDetail'){
  const countFields={payment:'paymentCount',refund:'refundCount',deposit_in:'depositInCount',deposit_out:'depositOutCount'};
  const emptyTotals=()=>({payment:0,refund:0,deposit_in:0,deposit_out:0,netAccommodation:0,netDeposit:0,
    count:0,paymentCount:0,refundCount:0,depositInCount:0,depositOutCount:0});
  const addReceipt=(target,row)=>{
    target[row.kind]+=row.amount;
    target[countFields[row.kind]]++;
    target.count++;
    target.netAccommodation=target.payment-target.refund;
    target.netDeposit=target.deposit_in-target.deposit_out;
  };
  const totals=emptyTotals(),metrics=Object.keys(totals);
  const detail=q.kind==='transactionDetail';
  const dimensions=['date','source','roomTypeId','productId','resourceId','ratePlanCode','bookingKind','companyName','country','createdBy','actor','method','category'];
  const dimension=q.dimension||'method';
  const drill=detail&&q.groupKey!==undefined;
  if(!detail||drill){
    if(!dimensions.includes(dimension)||q.dimension2&&!dimensions.includes(q.dimension2))throw Error('report_input');
  }
  if(detail&&q.groupKey2!==undefined&&(!drill||!q.dimension2))throw Error('report_input');
  if(drill&&(typeof q.groupKey!=='string'||q.dimension2&&typeof q.groupKey2!=='string'))throw Error('report_input');
  // Resolve both summary and drill-down keys from the same property snapshots.
  // A blank key is an actual group, different from an omitted filter.
  const dimSet=new Set([dimension,q.dimension2]);
  const stays=new Map(selected.map(o=>[o.id,o]));
  const parents=new Map(dimSet.has('companyName')||dimSet.has('bookingKind')
    ?(state.reservations||[]).filter(p=>p.propertyId===q.propertyId).map(p=>[p.id,p]):[]);
  const categories=new Map(dimSet.has('category')
    ?(state.completionHistory||[]).filter(h=>h.propertyId===q.propertyId&&h.type==='quick_entry').map(h=>[h.id,h.name]):[]);
  const groupValue=(row,d)=>{
    if(d==='category')return categories.get(row.id)||'';
    if(d==='companyName'||d==='bookingKind')return parents.get(row.reservationId)?.[d]||'';
    if(['date','actor','method','source'].includes(d))return row[d]||'';
    return stays.get(row.orderId)[d]||'';
  };
  const includeGroup=drill?row=>groupValue(row,dimension)===q.groupKey&&(!q.dimension2||groupValue(row,q.dimension2)===q.groupKey2):null;
  const report=cashflowReport({...state,orders:selected},q,includeGroup);
  if(detail){
    columns=['id','orderId','reservationId','guest','source','roomTypeId','resourceId','start','end','createdDate',
      'kind','amount','netAccommodation','netDeposit','method','currency','foreignAmount','actor','at','localDate','businessDate','reference','note','batchId','reverses','reversesBatchId'];
    for(const row of report.rows){
      const signed=emptyTotals();
      addReceipt(signed,row);
      // Tag the receipt in the detail projection only. A cashier batch is never
      // a reservation payment eligible for a multi-stay reversal.
      const batchId=row.cashierBatchId?'cashier:'+row.cashierBatchId:row.batchId;
      rows.push({...row,batchId,netAccommodation:signed.netAccommodation,netDeposit:signed.netDeposit});
    }
  }else{
    const grouped=q.dimension||q.dimension2;
    columns=[...(grouped?['key','key2']:['method']),...metrics];
    const groups=new Map();
    for(const row of report.rows){
      const key=groupValue(row,dimension),key2=q.dimension2?groupValue(row,q.dimension2):'',id=JSON.stringify([key,key2]);
      if(!groups.has(id))groups.set(id,{key,key2,method:row.method,...emptyTotals()});
      addReceipt(groups.get(id),row);
    }
    rows=[...groups.values()].sort((a,b)=>String(a.key).localeCompare(String(b.key))||String(a.key2).localeCompare(String(b.key2)));
  }
  const query=String(q.search||'').trim().toLowerCase();
  const shortLine=detail&&/^[0-9a-f]{8}:\d+$/.test(query);
  rows=rows.filter(r=>!query||columns.some(k=>String(r[k]??'').toLowerCase().includes(query))||
    shortLine&&[r.id,r.reverses].some(id=>shortReceiptId(id).toLowerCase()===query))
    .map(r=>Object.fromEntries(columns.map(k=>[k,r[k]??''])));
  // Report totals reflect the filtered rows. The unsigned detail amount is
  // intentionally not a metric: refunds and deposits have distinct meanings.
  for(const row of rows){
    if(detail)addReceipt(totals,row);
    else for(const metric of metrics)totals[metric]+=row[metric];
  }
  return {kind:q.kind,from:q.from,to:q.to,columns,rows,unallocated:report.unallocated,totals};
 }else if(q.kind==='salesSummary'){
  columns=['bookingKind','companyName','total','unitNights'];const groups=new Map();
  for(const o of selected){const parent=(state.reservations||[]).find(r=>r.id===o.reservationId&&r.propertyId===q.propertyId);const bookingKind=parent?.bookingKind||'',companyName=parent?.companyName||'';const key=JSON.stringify([bookingKind,companyName]);
   for(const line of orderChargeLines(o).lines.filter(r=>inRange(r.date,q))){const g=groups.get(key)||{bookingKind,companyName,total:0,unitNights:0};g.total+=line.amount;if(line.kind==='room')g.unitNights++;groups.set(key,g);}
   unallocated+=orderChargeLines(o).unallocated.length;
  }rows=[...groups.values()];
 }else if(q.kind==='accommodationSummary'){
  const dim={roomTypeId:'roomType',productId:'product',resourceId:'room'}[q.dimension]||q.dimension||'date';
  const report=roomBusinessSummary(state,{...q,dimension:dim,selectedIds:selected.map(o=>o.id)});columns=['key','productId','revenue','soldNights','sellableNights','occupancy','adr','revpar'];
  rows=report.rows.flatMap(r=>r.byProduct.map(p=>({key:r.key,productId:p.productId,revenue:p.revenue,soldNights:p.sold+p.unassigned,sellableNights:p.supplyNights,occupancy:p.occ??'',adr:p.adr??'',revpar:p.revpar??''}))); // retain product and atom-aware denominators
 }else if(q.kind==='quickNoteSummary'){
  columns=['businessDate','at','actor','text'];rows=(state.memoHistory||[]).filter(r=>r.propertyId===q.propertyId&&inRange(r.businessDate,q));
  unallocated=(state.memoHistory||[]).filter(r=>r.propertyId===q.propertyId&&!validDate(r.businessDate)).length;
 }else if(q.kind==='invoice'){
  columns=['orderId','date','kind','name','amount','charge','paid','due','deposit','heading','footer'];
  for(const o of selected.filter(o=>inGuestPeriod(o,q))){
   const report=orderChargeLines(o);unallocated+=report.unallocated.length;
   for(const line of report.lines)rows.push({...line,name:line.name||''});
   const template=directoryEntries(state,q.propertyId,'invoiceTemplate').filter(r=>r.active).at(-1);rows.push({orderId:o.id,kind:'folio',...folio(o),heading:template?.heading||'',footer:template?.footer||''});
  }
 }
 if(meals){
  ({columns,rows}=mealDeskReport(state,q,selected));
 }else if(q.kind==='holidays'){
  columns=['date','name','eventType','source','heat','active','actor','at'];rows=directoryEntries(state,q.propertyId,'holiday').filter(r=>inRange(r.date,q));
 }else if(q.kind==='inspections'){
  columns=['businessDate','at','actor','resourceId','name','passed','note'];rows=(state.operationsHistory||[]).filter(r=>r.propertyId===q.propertyId&&r.type==='inspection_record'&&inRange(r.businessDate,q)).flatMap(r=>r.results.map(i=>({...r,...i})));unallocated=(state.operationsHistory||[]).filter(r=>r.propertyId===q.propertyId&&r.type==='inspection_record'&&!r.businessDate).length;
 }else if(q.kind==='failedReservations'){
  columns=['date','requestId','source','status','reason','start','end'];
  rows=(state.bookingRequests||[]).filter(r=>r.propertyId===q.propertyId&&['declined','failed','expired','withdrawn'].includes(r.status)).map(r=>({date:localDay(r.decidedAt||r.createdAt),requestId:r.id,source:'website',status:r.status,reason:r.decisionNote||r.reason||'',start:r.start,end:r.end})).filter(r=>inRange(r.date,q));
  rows.push(...(state.operationsHistory||[]).filter(r=>r.propertyId===q.propertyId&&r.type==='reservation_failure_record'&&inRange(r.date,q)).map(r=>({...r,requestId:r.reference})));
 }else if(['shiftAccrual','managerBusiness','ledgerRecords','accrualOperating','guestBalances'].includes(q.kind)){
  columns=['businessDate','orderId','source','roomTypeId','kind','amount','method','actor','at','localDate'];
  const charges=selected.flatMap(o=>orderChargeLines(o).lines).filter(r=>inRange(r.date,q));
  const transactions=selected.flatMap(o=>(o.transactions||[]).map(t=>({...t,orderId:o.id,source:o.source,roomTypeId:o.roomTypeId,localDate:t.at?localDay(t.at):''})));
  unallocated=selected.reduce((n,o)=>n+orderChargeLines(o).unallocated.length,0)+transactions.filter(t=>!validDate(t.businessDate)).length;
  rows=charges.map(r=>({...r,businessDate:r.date}));
  rows.push(...transactions.filter(t=>inRange(t.businessDate,q)));
  for(const o of selected)for(const m of o.arMoves||[])if(inRange(m.businessDate,q))rows.push({...m,orderId:o.id,source:o.source,roomTypeId:o.roomTypeId,kind:'ar_transfer'});
  for(const o of selected)for(const m of o.folioTransfers||[])if(inRange(m.businessDate,q))rows.push({...m,orderId:o.id,source:o.source,roomTypeId:o.roomTypeId,kind:'folio_transfer'});
  if(q.actor)rows=rows.filter(r=>r.actor===q.actor);
  if(q.method)rows=rows.filter(r=>r.method===q.method);
  if(q.kind==='shiftAccrual'||q.kind==='managerBusiness'){
   const complete=(state.receptionHistory||[]).filter(a=>a.propertyId===q.propertyId),ids=new Set(complete.map(a=>a.id));
   rows.push(...[...complete,...(state.audit||[]).filter(a=>!ids.has(a.id))].filter(a=>a.propertyId===q.propertyId&&inRange(a.postingBusinessDate,q)&&(!q.actor||a.actor===q.actor)&&['create','create_reservation','create_hourly','checkin','checkout','cancel','undo_checkin','undo_checkout','restore_cancel'].includes(a.type)&&(a.orderId?selected.some(o=>o.id===a.orderId):a.reservationId?selected.some(o=>o.reservationId===a.reservationId):!q.roomTypeId&&allSource&&!q.status)).map(a=>({...a,businessDate:a.postingBusinessDate,kind:'reception:'+a.type})));
  }
  // Apply the saved window once, after reception events have joined the rows.
  // A person-specific window does not cover other staff on the same shift.
  if(q.shiftTypeId){
   const windows=(state.handovers||[]).filter(h=>h.propertyId===q.propertyId&&h.shiftTypeId===q.shiftTypeId)
    .map(h=>({operator:h.operator,from:Date.parse(h.from),to:Date.parse(h.to)}));
   rows=rows.filter(r=>{
    const at=Date.parse(r.at);
    return windows.some(h=>(!h.operator||r.actor===h.operator)&&at>=h.from&&at<h.to);
   });
  }
  if(q.kind==='guestBalances'){
   columns=['orderId','source','roomTypeId','opening','charge','paid','ar','folioCredit','closing','deposit'];
   rows=selected.map(o=>{const balance=d=>{let charge=0,paid=0,deposit=0,ar=0,folioCredit=0;for(const l of orderChargeLines(o).lines)if(l.date<=d)charge+=l.amount;for(const t of o.transactions||[])if(validDate(t.businessDate)&&t.businessDate<=d){if(t.kind==='payment')paid+=t.amount;if(t.kind==='refund')paid-=t.amount;if(t.kind==='deposit_in')deposit+=t.amount;if(t.kind==='deposit_out')deposit-=t.amount;}for(const m of o.arMoves||[])if(m.businessDate<=d)ar+=m.amount;folioCredit=folioTransferCredit(o,date=>date<=d);return {charge,paid,ar,folioCredit,due:charge-paid-ar-folioCredit,deposit};};const a=balance(previousDay(q.from)),b=balance(q.to);return {orderId:o.id,source:o.source,roomTypeId:o.roomTypeId,opening:a.due,charge:b.charge-a.charge,paid:b.paid-a.paid,ar:b.ar-a.ar,folioCredit:b.folioCredit-a.folioCredit,closing:b.due,deposit:b.deposit};});
  }
 }

 if(['shiftAccrual','managerBusiness'].includes(q.kind)){
  if(q.lineKind&&q.section!=='handoverWindows')rows=rows.filter(r=>r.kind===q.lineKind);
  if(['actorSummary','sourceSummary'].includes(q.section)){
   const dimension=q.section==='actorSummary'?'actor':'source';columns=[dimension,'transactions','payments','refunds','depositIn','depositOut','netReceipts','depositNet'];
   const groups=new Map();for(const r of rows.filter(r=>['payment','refund','deposit_in','deposit_out'].includes(r.kind))){const value=r[dimension]||'',g=groups.get(value)||{[dimension]:value,transactions:0,payments:0,refunds:0,depositIn:0,depositOut:0,netReceipts:0,depositNet:0};g.transactions++;g[({payment:'payments',refund:'refunds',deposit_in:'depositIn',deposit_out:'depositOut'})[r.kind]]+=r.amount;g.netReceipts=g.payments-g.refunds;g.depositNet=g.depositIn-g.depositOut;groups.set(value,g);}rows=[...groups.values()];
  }else if(q.section==='cashierSummary'){
   columns=['kind','method','amount'];const groups=new Map();for(const r of rows.filter(r=>['payment','refund','deposit_in','deposit_out'].includes(r.kind))){const key=JSON.stringify([r.kind,r.method]),g=groups.get(key)||{kind:r.kind,method:r.method,amount:0};g.amount+=r.amount;groups.set(key,g);}rows=[...groups.values()];
  }else if(q.section==='receptionSummary'){
   columns=['actor','kind','transactions'];const groups=new Map();for(const r of rows.filter(r=>r.kind?.startsWith('reception:'))){const key=JSON.stringify([r.actor,r.kind]),g=groups.get(key)||{actor:r.actor||'',kind:r.kind,transactions:0};g.transactions++;groups.set(key,g);}rows=[...groups.values()];
  }else if(q.section==='reception'){
   columns=['businessDate','at','actor','orderId','reservationId','kind'];rows=rows.filter(r=>r.kind?.startsWith('reception:'));
  }else if(q.section==='handoverWindows'){
   columns=['businessDate','shiftName','actor','operator','from','to','at'];rows=(state.handovers||[]).filter(h=>h.propertyId===q.propertyId&&inRange(h.businessDate,q)&&(!q.shiftTypeId||h.shiftTypeId===q.shiftTypeId)&&(!q.actor||h.actor===q.actor));
  }else if(q.section==='roomCards'){
   columns=['status'];rows=[{status:'room_card_not_connected'}];
  }else rows=rows.filter(r=>!r.kind?.startsWith('reception:'));
 }
 if(q.kind==='accrualOperating'){
  const first=q.to.slice(0,7)+'-01';
  const month=parityReport(state,{...q,kind:'ledgerRecords',from:first,to:q.to,search:'',section:''});
  const groups=new Map();for(const [list,key] of [[rows,'periodAmount'],[month.rows,'monthAmount']])for(const r of list){if(!r.kind)continue;const side=['payment','refund','ar_transfer','folio_transfer'].includes(r.kind)?'credit':['deposit_in','deposit_out'].includes(r.kind)?'deposit':'debit',id=side+'|'+r.kind+'|'+(r.method||''),g=groups.get(id)||{side,kind:r.kind,method:r.method||'',periodAmount:0,monthAmount:0};g[key]+=(['refund','deposit_out'].includes(r.kind)?-1:1)*(r.amount||0);groups.set(id,g);}columns=['side','kind','method','periodAmount','monthAmount'];rows=[...groups.values()];
 }
 if(q.kind==='ledgerRecords'&&q.section==='staySummary'){
  columns=['orderId','source','roomTypeId','guest','start','end','status','charge','paid','deposit','due','ar','createdAt','createdBy','completedAt'];
  rows=selected.filter(o=>inGuestPeriod(o,q)).map(o=>({orderId:o.id,source:o.source,roomTypeId:o.roomTypeId,guest:o.guest,start:o.start,end:departureDate(o),status:o.status,...folio(o),ar:(o.arMoves||[]).reduce((n,m)=>n+m.amount,0),createdAt:o.createdAt,createdBy:o.createdBy}));
 }

 if(['revenueSummary','channelSummary','salesSummary'].includes(q.kind)&&(q.dimension||q.dimension2||q.lineKind||q.actor||q.method)){
  const dimensions=['date','source','roomTypeId','productId','resourceId','ratePlanCode','bookingKind','companyName','country','createdBy','actor','method','category'];
  const dimension=q.dimension||({channelSummary:'source',salesSummary:'bookingKind'}[q.kind]||'date');
  if(!dimensions.includes(dimension)||q.dimension2&&!dimensions.includes(q.dimension2))throw Error('report_input');
  const groups=new Map();unallocated=0;
  columns=['key','key2','total','roomFee','extras','unitNights','count'];
  for(const o of selected){const parent=(state.reservations||[]).find(r=>r.propertyId===q.propertyId&&r.id===o.reservationId),base={...o,bookingKind:parent?.bookingKind||'',companyName:parent?.companyName||''};
   const {lines,unallocated:missing}=orderChargeLines(o);
   unallocated+=missing.length;
   for(const l of lines.filter(l=>inRange(l.date,q)&&(!q.actor||l.actor===q.actor)&&(!q.method||l.method===q.method)&&(!q.lineKind||l.kind===q.lineKind))){
    const history=(state.completionHistory||[]).find(r=>r.propertyId===q.propertyId&&r.id===l.id&&r.type==='quick_entry');
    const value=d=>d==='date'?l.date:d==='actor'||d==='method'?l[d]||'':d==='category'?history?.name||'':base[d]||'';
    const key=value(dimension),key2=q.dimension2?value(q.dimension2):'',id=JSON.stringify([key,key2]);
    const g=groups.get(id)||{key,key2,total:0,roomFee:0,extras:0,unitNights:0,count:0};g.count++;
    g.total+=l.amount;if(l.kind==='room'){g.roomFee+=l.amount;g.unitNights++;}else g.extras+=l.amount;
    groups.set(id,g);
   }
  }rows=[...groups.values()].sort((a,b)=>String(a.key).localeCompare(String(b.key))||String(a.key2).localeCompare(String(b.key2)));
 }
 if(q.kind==='hourlyReservations'){
  columns=['orderId','guest','roomTypeId','resourceId','usageDate','startTime','endTime','hours','name','charge','paid','due','deposit','status','inventoryPolicy','createdAt','completedAt'];
  rows=selected.filter(o=>o.hourly&&inRange(o.hourly.usageDate,q)).map(o=>({...o,...o.hourly,orderId:o.id,...folio(o)}));
 }
 if(q.kind==='customerProfiles'){
  columns=['customerId','name','phone','email','country','guestLanguage','birthday','documentHint','active','note','stays','charge','paid','due','outstanding','refundOwed','deposit','at','actor'];
  rows=directoryEntries(state,q.propertyId,'customer').filter(c=>!q.customerId||c.entryId===q.customerId).map(c=>{const stays=selected.filter(o=>links.get(o.id)===c.entryId),totals={charge:0,paid:0,due:0,deposit:0,outstanding:0,refundOwed:0};for(const o of stays){const f=folio(o);for(const k of ['charge','paid','due','deposit'])totals[k]+=f[k];totals.outstanding+=Math.max(f.due,0);totals.refundOwed+=Math.max(-f.due,0);}return {...c,customerId:c.entryId,stays:stays.map(o=>o.id).join(' / '),...totals};});
 }
 // 企业充值明细表 / 企业抵扣明细表: from each corporate client's stored-value log.
 if(q.kind==='corporateTopups'||q.kind==='corporateDeductions'){
  const kinds=q.kind==='corporateTopups'?['topup','topup_refund']:['deduct','deduct_refund'];
  columns=['at','businessDate','company','kind','amount','method','orderId','guest','actor','note','balance'];
  rows=directoryEntries(state,q.propertyId,'corporate').flatMap(c=>corporateLedger(state,q.propertyId,c.entryId).map(r=>({...r,company:c.name}))).filter(r=>kinds.includes(r.kind)&&inRange(r.businessDate||localDay(r.at),q)).map(r=>({...r,amount:(['topup_refund','deduct'].includes(r.kind)&&q.kind==='corporateTopups'||r.kind==='deduct_refund'?-1:1)*r.amount}));
  if(q.actor)rows=rows.filter(r=>r.actor===q.actor);
 }
 // 税费明细表: tourism tax per stay (who collected it) and the SST share of room charges.
 if(q.kind==='taxDetail'){
  const tax=taxSettings(state,q.propertyId),rate=tax.sst.enabled?tax.sst.rateBp:0;
  columns=['orderId','guest','country','source','start','end','nights','tourismBy','tourismTax','sstBase','sstAmount'];
  rows=selected.filter(o=>!o.hourly&&o.status!=='cancelled'&&inRange(o.start,q)).map(o=>{const nights=Math.round((Date.parse(o.end)-Date.parse(o.start))/86400000),ttx=(o.extraCharges||[]).filter(x=>x.taxType==='tourism').reduce((n,x)=>n+x.quantity*x.unitAmount,0),base=folio(o).charge-ttx;
   const sst=!rate?0:tax.sst.mode==='included'?Math.round(base*rate/(10000+rate)):Math.round(base*rate/10000);
   return {orderId:o.id,guest:o.guest,country:o.country||'',source:o.source||'',start:o.start,end:o.end,nights,tourismBy:tourismTaxStatus(state,o)||'—',tourismTax:ttx,sstBase:rate?(tax.sst.mode==='included'?base-sst:base):0,sstAmount:sst};});
 }
 // 记一笔明细表
 if(q.kind==='cashNoteDetail'){
  columns=['date','kind','name','amount','method','resourceId','voucher','note','actor','status'];
  rows=cashNotes(state,q.propertyId).filter(n=>inRange(n.date,q)).map(n=>({date:n.date,kind:n.direction,name:n.itemName,amount:(n.direction==='expense'?-1:1)*n.amount,method:n.method,resourceId:n.resourceId,voucher:n.voucher,note:n.note,actor:n.actor,status:n.voided?'voided':'active'}));
  if(q.actor)rows=rows.filter(r=>r.actor===q.actor);if(q.method)rows=rows.filter(r=>r.method===q.method);
 }
 // 财务异动记录表: money that went back out or was reversed after the fact — refunds,
 // deposit returns, voided bookkeeping, stored-value refunds and finance undo actions.
 if(q.kind==='financeChanges'){
  columns=['at','businessDate','kind','orderId','guest','amount','method','actor','reason'];
  const money=selected.flatMap(o=>(o.transactions||[]).filter(t=>['refund','deposit_out'].includes(t.kind)).map(t=>({at:t.at,businessDate:t.businessDate,kind:t.kind,orderId:o.id,guest:o.guest,amount:-t.amount,method:t.method,actor:t.actor,reason:t.note||t.reference||''})));
  const ops=(state.operationsHistory||[]).filter(r=>r.propertyId===q.propertyId&&['cash_note_void','corporate_topup_refund','meal_reverse'].includes(r.type)).map(r=>({at:r.at,businessDate:r.businessDate,kind:r.type,orderId:r.orderId||'',guest:'',amount:r.type==='corporate_topup_refund'?-r.amount:'',method:r.method||'',actor:r.actor,reason:r.reason||r.note||''}));
  const undo=(state.audit||[]).filter(a=>a.propertyId===q.propertyId&&['undo_checkout','settle_undo','settle_unsplit','reopen_folio','ar_undo_post','ar_undo_write_off','ar_undo_adjust','undo_reservation_payment','restore_cancel'].includes(a.type)).map(a=>({at:a.at,businessDate:a.businessDate||a.postingBusinessDate||'',kind:a.type,orderId:a.orderId||'',guest:a.guest||'',amount:'',method:'',actor:a.actor,reason:a.reason||''}));
  // Property-level adjustments cannot be attributed to a filtered stay.
  const stayFilter=!allSource||q.roomTypeId||q.status||q.resourceId||q.planCode||q.customerId||
    q.createdFrom||q.createdTo||q.completedFrom||q.completedTo;
  const ids=new Set(selected.map(o=>o.id));
  rows=[...money,...ops,...undo].filter(r=>(!stayFilter||ids.has(r.orderId))&&(!q.method||q.method===r.method)&&
    inRange(r.businessDate||localDay(r.at),q)).sort((a,b)=>String(b.at).localeCompare(String(a.at)));
  if(q.actor)rows=rows.filter(r=>r.actor===q.actor);
 }
 if(q.kind==='quickEntries'){
  columns=['businessDate','at','actor','orderId','name','kind','amount','method','note'];rows=(state.completionHistory||[]).filter(r=>r.propertyId===q.propertyId&&r.type==='quick_entry'&&inRange(r.businessDate,q)&&selected.some(o=>o.id===r.orderId)&&(!q.actor||r.actor===q.actor)&&(!q.method||r.method===q.method));
 }
 if(q.kind==='quickNoteSummary'){
  columns=['businessDate','at','actor','text','orderId','name','kind','amount','method'];rows.push(...(state.completionHistory||[]).filter(r=>r.propertyId===q.propertyId&&r.type==='quick_entry'&&inRange(r.businessDate,q)&&selected.some(o=>o.id===r.orderId)).map(r=>({...r,text:r.note})));if(q.actor)rows=rows.filter(r=>r.actor===q.actor);if(q.method)rows=rows.filter(r=>r.method===q.method);
 }
 if(q.kind==='ledgerRecords'){
  columns=[...new Set([...columns,'createdAt','completedAt','createdBy','status'])];
  rows=rows.map(r=>{const o=selected.find(o=>o.id===r.orderId);return {...r,createdAt:o?.createdAt||'',completedAt:o?.completedAt||'',createdBy:o?.createdBy||'',status:o?.status||''};});
 }
 // Historical missing dates are inspectable without inferring any posting date.
 if(['shiftAccrual','managerBusiness'].includes(q.kind)&&q.section==='historicalUndated'){
  columns=['orderId','source','roomTypeId','kind','amount','method','actor','at','reason'];
  rows=selected.flatMap(o=>[...orderChargeLines(o).unallocated,...(o.transactions||[]).filter(t=>!validDate(t.businessDate)).map(t=>({...t,reason:'posting_date_missing'}))].map(r=>({...r,orderId:o.id,source:o.source,roomTypeId:o.roomTypeId})));
  if(q.actor)rows=rows.filter(r=>r.actor===q.actor);if(q.method)rows=rows.filter(r=>r.method===q.method);
 }
 if(q.lineKind&&!(['shiftAccrual','managerBusiness'].includes(q.kind)&&['actorSummary','sourceSummary','receptionSummary','handoverWindows'].includes(q.section)))rows=rows.filter(r=>r.kind===q.lineKind||['revenueSummary','channelSummary','salesSummary','transactionSummary'].includes(q.kind)&&(!!q.dimension||!!q.dimension2||!!q.lineKind||!!q.actor||!!q.method));
 if(q.kind==='failedReservations'&&!allSource)rows=rows.filter(r=>r.source===q.source);
 if(!meals&&q.status&&!['revenueSummary','transactionSummary','channelSummary','salesSummary','accommodationSummary','financeChanges','ledgerRecords','customerProfiles','transactionDetail','quickEntries','managerBusiness','shiftAccrual'].includes(q.kind))rows=rows.filter(r=>r.status===q.status);
 const query=meals?'':String(q.search||'').trim().toLowerCase();rows=rows.filter(r=>!query||columns.some(k=>String(r[k]??'').toLowerCase().includes(query))).map(r=>Object.fromEntries(columns.map(k=>[k,r[k]??''])));
 if(q.kind==='futureInventory'&&q.layout==='matrix'){const sourceRows=rows,metrics=columns.filter(k=>!['date','roomTypeId','productId'].includes(k));columns=['roomTypeId','productId','metric',...days];rows=[];for(const id of [...new Set(sourceRows.map(r=>r.roomTypeId))])for(const metric of metrics){const selected=sourceRows.filter(r=>r.roomTypeId===id);rows.push(Object.fromEntries(columns.map(k=>[k,k==='roomTypeId'?id:k==='productId'?selected[0].productId:k==='metric'?metric:selected.find(r=>r.date===k)?.[metric]??''])));}}
 return {kind:q.kind,from:q.from,to:q.to,columns,rows,unallocated,totals:Object.fromEntries(columns.filter(k=>!['dailyInventory','futureInventory','housekeepingCalendar','housekeepingList','ledgerRecords','managerBusiness','shiftAccrual','accrualOperating','transactionDetail','quickEntries','quickNoteSummary','corporateTopups','corporateDeductions','financeChanges','cashNoteDetail'].includes(q.kind)).filter(k=>rows.some(r=>typeof r[k]==='number')).filter(k=>!['unitAmount','occupancy','adr','revpar'].includes(k)).map(k=>[k,rows.reduce((n,r)=>n+(typeof r[k]==='number'?r[k]:0),0)]))};
}
function activeStayTags(state,propertyId,orderId){
 const latest=new Map();for(const r of state.customerTagHistory||[])if(r.propertyId===propertyId&&r.orderId===orderId)latest.set(r.tagId,r.active);
 return directoryEntries(state,propertyId,'tag').filter(t=>latest.get(t.entryId)).map(t=>t.name);
}
export function parityCsv(report,label=k=>k){
 const cell=v=>'"'+String(v??'').replace(/^[\s]*[=+@-]/,"'$&").replace(/"/g,'""')+'"';
 return '\ufeff'+[report.columns.map(label),...report.rows.map(r=>report.columns.map(k=>r[k]))].map(r=>r.map(cell).join(',')).join('\r\n');
}
// Deliberately privacy-minimal, date-only occupancy export. It is a downloaded
// fixture, not a public subscription and does not identify a guest or reservation.
function icalUid(value){let hash=14695981039346656037n;for(const ch of value)hash=BigInt.asUintN(64,(hash^BigInt(ch.codePointAt(0)))*1099511628211n);return hash.toString(16);}
export function occupancyIcal(state,{propertyId,resourceId,from,to}){
 const orders=scope(state,{propertyId,from,to});
 const resources=saleResources(state,propertyId),resource=resources.find(r=>r.id===resourceId);
 if(!resource)throw Error('scope');
 const overlaps=atoms=>resource.atoms.some(a=>atoms?.includes(a));
 const relevant=orders.filter(o=>occupiesInventory(o)&&o.start<=to&&o.end>from);
 // An unassigned stay cannot truthfully be exported as a particular free unit.
 // Overdue in-house stays also have no known future departure interval.
 if(relevant.some(o=>!o.resourceId)||orders.some(o=>o.status==='checked_in'&&o.end<=to))throw Error('ical_unresolved');
 const rows=[],units=new Map(resources.map(r=>[r.id,r]));
 for(const o of relevant){
  // Select overlapping segments just like ordinary stays, retaining each full
  // start and exclusive end so its anonymous UID is stable across date filters.
  for(const part of o.roomSegments?.length?o.roomSegments:[o]){
   if(part.start>to||part.end<=from)continue;
   const unit=units.get(part.resourceId);
   if(!unit)throw Error('ical_unresolved');
   if(overlaps(unit.atoms))rows.push({start:part.start,end:part.end});
  }
 }
 // An uninitialised clock can move a pending suite onto this visible
 // room. A dated export must not assert vacancy while that is unresolved.
 for(const plan of state.sharedRoomPlans||[]){
  if(plan.propertyId===propertyId&&plan.since<=to&&plan.slots.some(p=>overlaps(p.atoms)&&p.start<=to&&p.end>from))
    throw Error('ical_unresolved');
 }
 for(const slot of state.sharedOccupancy||[]){
  if(slot.propertyId!==propertyId||!overlaps(slot.atoms))continue;
  if(slot.inHouse&&slot.end<=to||slot.provisional&&slot.start<=to&&slot.end>from)throw Error('ical_unresolved');
 }
 for(const block of [...(state.blocks||[]),...(state.sharedOccupancy||[])])if(block.propertyId===propertyId&&block.start<=to&&block.end>from&&overlaps(block.atoms))rows.push({start:block.start,end:block.end});
 const unique=[...new Map(rows.map(r=>[r.start+'|'+r.end,r])).values()];
 const compact=d=>d.replaceAll('-','');
 return ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//JOVIAN//Occupancy fixture//EN',...unique.flatMap(r=>['BEGIN:VEVENT',`UID:occupancy-${icalUid(propertyId+'|'+resourceId+'|'+r.start+'|'+r.end)}@jovian.invalid`,'DTSTAMP:20000101T000000Z',`DTSTART;VALUE=DATE:${compact(r.start)}`,`DTEND;VALUE=DATE:${compact(r.end)}`,'SUMMARY:Unavailable','END:VEVENT']),'END:VCALENDAR',''].join('\r\n');
}
// Strict safe subset: pasted all-day fixtures only. Unsupported recurrence,
// timezone, URL and alarm features fail closed; nothing is fetched or committed.
export function previewIcal(text){
 if(typeof text!=='string'||text.length>100000)throw Error('ical_input');
 const lines=text.replace(/\r\n[ \t]/g,'').split(/\r?\n/).filter(Boolean);let calendar=false,ended=false,event=null;const rows=[];
 for(const line of lines){
  if(line==='BEGIN:VCALENDAR'&&!calendar&&!ended){calendar=true;continue;}
  if(line==='END:VCALENDAR'&&calendar&&!event){calendar=false;ended=true;continue;}
  if(!calendar||ended)throw Error('ical_input');
  if(line==='BEGIN:VEVENT'&&!event){event={};continue;}
  if(line==='END:VEVENT'&&event){if(!validDate(event.start)||!validDate(event.end)||event.end<=event.start||rows.length>=200)throw Error('ical_input');rows.push({start:event.start,end:event.end,...(event.summary?{summary:event.summary}:{})});event=null;continue;}
  const match=/^(DTSTART|DTEND);VALUE=DATE:(\d{4})(\d{2})(\d{2})$/.exec(line);
  if(match&&event){const key=match[1]==='DTSTART'?'start':'end';if(event[key])throw Error('ical_input');event[key]=`${match[2]}-${match[3]}-${match[4]}`;continue;}
  if(event&&line.startsWith('SUMMARY:')){event.summary=line.slice(8).replace(/\\n/gi,' ').replace(/\\([,;\\])/g,'$1').slice(0,200);continue;}
  if(event&&/^(UID|DTSTAMP|DESCRIPTION):/.test(line))continue;
  if(!event&&/^(VERSION:2\.0|PRODID:.*|CALSCALE:GREGORIAN)$/.test(line))continue;
  throw Error('ical_input');
 }
 if(!ended||event||calendar)throw Error('ical_input');return rows;
}

// Internal preparation snapshot only. A saved price is never a booking quote or OTA readiness.
export function bookingPreparation(state,{propertyId,from,to}){
 if(!state.properties.some(p=>p.id===propertyId)||!validDate(from)||!validDate(to)||from>to||(Date.parse(to)-Date.parse(from))/86400000>=31)throw Error('report_input');
 const days=[];for(let d=from;d<=to;d=nextDay(d))days.push(d);
 const site=(state.sites||[]).find(r=>r.propertyId===propertyId)||null;
 const types=state.roomTypes.filter(r=>r.propertyId===propertyId&&!r.archived);
 const plans=(state.ratePlans||[]).filter(r=>r.propertyId===propertyId&&!r.archived);
 const selectedTypes=types.filter(r=>!site?.roomTypeIds?.length||site.roomTypeIds.includes(r.id));
 const selectedPlans=plans.filter(r=>site?.planCodes?.includes(r.code));
 const readCell=createRateDisplayReader(state,propertyId,r=>r.date>=from&&r.date<=to);
 const rows=[];
 for(const type of selectedTypes){
  const units=state.resources.filter(r=>r.propertyId===propertyId&&r.roomTypeId===type.id&&!r.archived).length;
  const ownPlans=selectedPlans.filter(p=>Array.isArray(p.roomTypeIds)&&p.roomTypeIds.includes(type.id));
  if(!ownPlans.length)rows.push({roomTypeId:type.id,units,planCode:'',pricedDays:0,openDays:0,missingDays:days.length});
  for(const plan of ownPlans){
   // A day needs one unambiguous explicit rate to count as prepared.
   const cells=days.map(d=>readCell(plan.code,type.id,d)).filter(c=>c.status==='dated');
   rows.push({roomTypeId:type.id,units,planCode:plan.code,pricedDays:cells.length,
    openDays:cells.filter(c=>c.sale!=='closed').length,missingDays:days.length-cells.length});
  }
 }
 const textChecks=['title','description','contact'].flatMap(field=>['zh','en','ms'].map(lang=>({field,lang,recorded:typeof site?.[field]?.[lang]==='string'&&!!site[field][lang].trim()})));
 const requests=(state.bookingRequests||[]).filter(r=>r.propertyId===propertyId),counts={pending:0,accepted:0,declined:0,withdrawn:0};
 for(const request of requests){const status=request.withdrawnAt?'withdrawn':request.status;if(Object.hasOwn(counts,status))counts[status]++;}
 return {propertyId,from,to,days:days.length,siteExists:!!site,enabled:site?.enabled===true,slug:site?.slug||'',updatedAt:site?.updatedAt||'',textChecks,rows,counts,configuredTypes:types.length,configuredPlans:plans.length,listingDrafts:(state.listingDrafts||[]).filter(r=>r.propertyId===propertyId).length};
}
