import { isBoxed, occupiesInventory, excludesCapacity } from './inventory-actions.js';
import { preview, folio, frontDeskRules, unitOn } from './demo-store.js';
import { saleResources, typeName } from './catalog.js';
export const addDays=(d,n)=>new Date(Date.parse(d+'T00:00:00Z')+n*86400000).toISOString().slice(0,10);
export function localDay(value) {
  const date=new Date(value);if(!Number.isFinite(date.getTime()))return '';
  return new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kuala_Lumpur',year:'numeric',month:'2-digit',day:'2-digit'}).format(date);
}
export function comparisonDay(day,months=0,years=0) {
  const date=new Date(day+'T00:00:00Z'),original=date.getUTCDate();
  date.setUTCDate(1);date.setUTCFullYear(date.getUTCFullYear()+years);date.setUTCMonth(date.getUTCMonth()+months);
  const last=new Date(Date.UTC(date.getUTCFullYear(),date.getUTCMonth()+1,0)).getUTCDate();
  date.setUTCDate(Math.min(original,last));return date.toISOString().slice(0,10);
}
export const percentageChange=(now,before)=>before===0?null:(now-before)/before*100;
// Hourly stays reserve slots on one date. Their next-day inventory boundary
// is not the departure date shown by reception or used by the daily report.
export const departureDate=o=>o.hourly?o.start:o.end;
function matchesQueue(o,date,queue) {
  switch(queue){
    case 'arrivals':return !isBoxed(o)&&o.start===date&&o.status==='confirmed';
    case 'checkedInToday':return o.start===date&&o.status==='checked_in';
    case 'arrived':return o.start<=date&&o.end>date&&o.status==='checked_in';
    case 'departures':return departureDate(o)===date&&o.status==='checked_in';
    case 'departed':return departureDate(o)===date&&o.status==='checked_out';
    case 'created':return (o.createdBusinessDate||localDay(o.createdAt))===date;
    case 'unassigned':return occupiesInventory(o)&&!o.resourceId;
    case 'pending':{
      const balance=folio(o);
      return (o.status==='cancelled'&&(balance.paid>0||balance.deposit>0))||balance.due<0;
    }
    case 'exceptions':return (!isBoxed(o)&&o.status==='confirmed'&&o.start<date)||(o.status==='checked_in'&&departureDate(o)<date);
    default:return false;
  }
}
export function queueOrders(state,propertyId,date,queue) {
  return state.orders.filter(o=>o.propertyId===propertyId&&matchesQueue(o,date,queue));
}

const overviewTabs=['arrivals','checkedInToday','departures','departed','arrived','unassigned'];
const orderCount=orders=>new Set(orders.map(o=>o.reservationId||o.id)).size;

// The original calendar counters describe full-day stays, current cleaning
// and active blocks. Search and paging only change the list below them.
function calendarMetrics(state,propertyId,date,orders){
  const fullDay=orders.filter(o=>!o.hourly);
  const arrivals=fullDay.filter(o=>matchesQueue(o,date,'arrivals'));
  return {
    arrivals:arrivals.length,
    departures:fullDay.filter(o=>matchesQueue(o,date,'departures')).length,
    arrived:fullDay.filter(o=>o.status==='checked_in').length,
    unassigned:arrivals.filter(o=>!o.resourceId).length,
    dirty:state.resources.filter(r=>r.propertyId===propertyId&&!r.archived&&r.productId!=='suite'&&r.cleaning==='dirty').length,
    blocked:(state.blocks||[]).filter(b=>b.propertyId===propertyId&&b.start<=date&&b.end>date&&!b.releasedAt).length
  };
}

export function overviewQueues(state,propertyId,date,{tab='arrivals',lang='en',t=k=>k,query='',stayType='all',roomType='',page=1,calendar=false}={}){
  if(!overviewTabs.includes(tab))tab='arrivals';
  const orders=state.orders.filter(o=>o.propertyId===propertyId&&!isBoxed(o)&&o.status!=='cancelled');
  const units=new Map(state.resources.filter(r=>r.propertyId===propertyId).map(r=>[r.id,r]));
  const types=(state.roomTypes||[]).filter(r=>r.propertyId===propertyId);
  const typeLabels=new Map(types.map(r=>[r.id,typeName(r,lang,[r.productId,r.gender].filter(Boolean).map(t).join(' · ')||r.id)]));
  const term=query.trim().toLowerCase();
  const pageSize=50,byTab=Object.fromEntries(overviewTabs.map(key=>[key,[]]));
  for(const order of orders){
    if(stayType==='hourly'&&!order.hourly||stayType==='normal'&&order.hourly)continue;
    const keys=overviewTabs.filter(key=>matchesQueue(order,date,key)
      &&(!calendar||key!=='unassigned'||matchesQueue(order,date,'arrivals')));
    if(!keys.length)continue;
    // Never show the provisional inventory assignment as a real room number.
    const segments=order.roomSegments;
    const segment=segments?.find(s=>s.start<=date&&date<s.end)??(date===order.end&&!order.earlyDeparture?segments?.at(-1):null);
    const unit=order.resourceId?units.get(segment?.resourceId||order.resourceId):null;
    const typeId=unit?.roomTypeId||order.roomTypeId;
    if(roomType&&roomType!==typeId)continue;
    const typeLabel=typeLabels.get(typeId);
    if(term&&![order.guest,order.phone,typeLabel,unit?.label].some(v=>String(v??'').toLowerCase().includes(term)))continue;
    const row={order,typeLabel,unitLabel:unit?.label,departure:departureDate(order)};
    for(const key of keys)byTab[key].push(row);
  }
  const counts=Object.fromEntries(overviewTabs.map(key=>[key,orderCount(byTab[key].map(r=>r.order))]));
  const hits=byTab[tab],pages=Math.max(1,Math.ceil(hits.length/pageSize));
  page=Math.min(pages,Math.max(1,Number.isSafeInteger(Number(page))?Number(page):1));
  const guests=hits.reduce((n,{order:o})=>n+(o.adults||1)+(o.children||0)+(o.infants||0),0);
  return {tab,counts,typeLabels,page,pages,summary:{guests,orders:counts[tab],units:hits.length},
    rows:hits.slice((page-1)*pageSize,page*pageSize),
    metrics:calendar?calendarMetrics(state,propertyId,date,orders):null};
}
export function dashboard(state,propertyId,date) {
  const orders=state.orders.filter(o=>o.propertyId===propertyId),valid=orders.filter(o=>o.status!=='cancelled'&&!isBoxed(o));
  const resources=new Map(state.resources.filter(r=>r.propertyId===propertyId).map(r=>[r.id,r]));
  const sales=saleResources(state,propertyId),plan=preview(state,propertyId);
  const base=sales.filter(r=>r.productId!=='suite');
  const shares=(a,b)=>a.atoms.some(atom=>b.atoms.includes(atom));
  const rules=frontDeskRules(state,propertyId);
  const daily=day=>{
    const onDay=row=>row.start<=day&&day<row.end;
    const allocations=new Map(plan.filter(onDay).map(p=>[p.demandId,p.resourceId]));
    // Count and price the same night's unit, even after checkout removes it from the plan.
    // Unassigned stays use only their provisional allocation, never old room segments.
    const current=valid.filter(onDay).map(order=>({
      order,resource:resources.get(order.resourceId?unitOn(order,day):allocations.get(order.id))
    }));
    const sold=rules.hourlyAsNight?current:current.filter(({order})=>!order.hourly);
    const blocked=state.blocks.filter(b=>b.propertyId===propertyId&&onDay(b));
    const units=Object.fromEntries(['room','bed'].map(product=>[product,base.filter(r=>r.productId===product)]));
    const result={date:day,roomFee:0,room:{available:0,sold:0,fee:0},bed:{available:0,sold:0,fee:0}};
    for(const product of ['room','bed']) {
      result[product].available=units[product].filter(r=>rules.closedInMetrics||!blocked.some(b=>excludesCapacity(b)&&shares(r,b))).length;
      result[product].sold=units[product].filter(r=>sold.some(({resource})=>resource&&shares(resource,r))).length;
    }
    for(const {order,resource} of current){
      const fee=order.nightlyRates?.find(r=>r.date===day)?.amount??order.nightly??0;result.roomFee+=fee;
      const kinds=['room','bed'].filter(kind=>units[kind].some(unit=>resource&&shares(unit,resource)));
      if(kinds.length===1&&result[kinds[0]].fee!==null)result[kinds[0]].fee+=fee;
      else if(kinds.length>1){result.room.fee=null;result.bed.fee=null;}
    }
    for(const kind of ['room','bed']) {const r=result[kind];r.occ=r.available?r.sold/r.available:null;r.adr=r.sold&&r.fee!==null?r.fee/r.sold:null;r.revpar=r.available&&r.fee!==null?r.fee/r.available:null;}
    return result;
  };
  const feeBetween=(start,end)=>valid.reduce((n,o)=>{
    const a=o.start>start?o.start:start,b=o.end<end?o.end:end;if(a>=b)return n;
    if(o.nightlyRates)return n+o.nightlyRates.filter(r=>r.date>=a&&r.date<b).reduce((n,r)=>n+r.amount,0);
    return n+(Date.parse(b)-Date.parse(a))/86400000*(o.nightly||0);
  },0);
  const sourceCounts=new Map(),seen=new Set(),from=addDays(date,-7);
  const parentSources=new Map((state.reservations||[]).filter(r=>r.propertyId===propertyId).map(r=>[r.id,r.source]));
  // Count a booking once if any eligible stay overlaps a prior business date.
  for(const o of valid){
    if(!(o.start<date&&o.end>from))continue;
    const key=o.reservationId||o.id;
    if(seen.has(key))continue;
    seen.add(key);
    const source=(o.reservationId&&parentSources.get(o.reservationId))||o.source||'direct';
    sourceCounts.set(source,(sourceCounts.get(source)||0)+1);
  }
  const transactions=orders.flatMap(o=>(o.transactions||[]).map(row=>({...row,orderId:o.id,guest:o.guest}))).filter(row=>localDay(row.at)===date);
  const sum=kind=>transactions.filter(r=>r.kind===kind).reduce((n,r)=>n+r.amount,0);
  return {today:daily(date),lastMonth:daily(comparisonDay(date,-1)),lastYear:daily(comparisonDay(date,0,-1)),
    monthFee:feeBetween(date.slice(0,7)+'-01',addDays(date,1)),yearFee:feeBetween(date.slice(0,4)+'-01-01',addDays(date,1)),
    sources:[...sourceCounts].map(([source,count])=>({source,count,percentage:seen.size?count/seen.size*100:0})),
    queues:Object.fromEntries(['arrivals','departures','created','unassigned','pending','exceptions'].map(q=>[q,orderCount(queueOrders(state,propertyId,date,q))])),
    cashflow:{transactions,payments:sum('payment'),refunds:sum('refund'),deposits:sum('deposit_in'),returns:sum('deposit_out')},
    trend:Array.from({length:7},(_,i)=>{const d=addDays(date,i-6);return {date:d,fee:feeBetween(d,addDays(d,1))};})};
}
