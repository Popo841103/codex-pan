import {queueOrders,localDay,departureDate} from './dashboard.js';
import {folio,unitOn} from './demo-store.js';
import {isBoxed,inventoryState} from './inventory-actions.js';
import {recordedChannelLabel} from './reservations.js';

// Recorded labels are a drill-down within an existing source, never a new
// settlement, payment, import or duplicate-detection classification.
export function matchesOrderSource(order,source){
 if(source==='all')return true;
 if(source==='recorded:Hotels.com')return recordedChannelLabel(order)==='Hotels.com';
 return (order.source||'direct')===source;
}
export const orderTabs=Object.freeze(['all','arrivals','departures','created','unassigned','pending','exceptions','boxed','deletedResource']);
export function orderRoomId(order,day){
 if(!order.resourceId||isBoxed(order))return null;
 // A future move leaves the final assignment on the stay. Closed records
 // retain their recorded departure room, including an early departure.
 return day&&['confirmed','checked_in'].includes(order.status)?unitOn(order,day):order.resourceId;
}
// Match the existing Bundle column. An unrecorded product is not evidence
// of a regular room, and a boxed stay has no effective resource assignment.
export function orderBundle(order,unit){
 const assigned=!isBoxed(order)&&order.resourceId&&unit?.id===order.resourceId&&
   (!order.propertyId||order.propertyId===unit.propertyId);
 const product=order.productId||(assigned?unit.productId:null);
 return product==='suite'?'yes':['room','bed'].includes(product)?'no':null;
}
export function orderCashStatus(due){
 if(!Number.isSafeInteger(due))return null;
 return due>0?'unpaid':due<0?'overpaid':'paid';
}
export function hasDeletedResource(state,order){
 const resources=state.resources||[],types=state.roomTypes||[],rooms=state.physicalRooms||[];
 const missing=(rows,id)=>!!id&&!rows.some(r=>r.id===id&&r.propertyId===order.propertyId&&!r.archived);
 if(missing(resources,order.resourceId)||missing(types,order.roomTypeId))return true;
 const resource=resources.find(r=>r.id===order.resourceId&&r.propertyId===order.propertyId);
 return !!resource&&(missing(types,resource.roomTypeId)||missing(rooms,resource.roomId));
}
export function filterOrders(state,propertyId,date,filters={}){
 const {tab='all',query='',source='all',status='all',inventory='all',from='',to='',dateType='created',cash='all',exception='all',
  stayType='all',bundle='all',roomType='all',resourceId='all',creator='all'}=filters;
 if(!orderTabs.includes(tab))return [];
 const queue=['arrivals','departures','created','unassigned','pending','exceptions'].includes(tab)?new Set(queueOrders(state,propertyId,date,tab).map(o=>o.id)):null;
 const ignoreDates=['arrivals','departures','created','boxed'].includes(tab),needle=String(query).trim().toLocaleLowerCase();
 // Do not guess country prefixes. A phone query can omit display punctuation.
 const phoneDigits=/^\+?[\d\s().-]+$/.test(needle)?needle.replace(/\D/g,''):'';
 // Include archived labels for historical orders. Never look up provisional allocations.
 const units=new Map((state.resources||[]).filter(r=>r.propertyId===propertyId).map(r=>[r.id,r]));
 return state.orders.filter(o=>{
  if(o.propertyId!==propertyId||queue&&!queue.has(o.id)||tab==='boxed'&&!isBoxed(o)||tab==='deletedResource'&&!hasDeletedResource(state,o))return false;
  if(!matchesOrderSource(o,source)||status!=='all'&&o.status!==status||inventory!=='all'&&inventoryState(o)!==inventory)return false;
  if(stayType!=='all'&&(o.hourly?'hourly':'normal')!==stayType||creator!=='all'&&o.createdBy!==creator)return false;
  const unit=units.get(orderRoomId(o,date));
  if(bundle!=='all'&&orderBundle(o,unit)!==bundle)return false;
  if(resourceId!=='all'&&unit?.id!==resourceId||roomType!=='all'&&(unit?.roomTypeId||o.roomTypeId)!==roomType)return false;
  if(needle&&![o.id,o.reservationId,o.channelOrderId,recordedChannelLabel(o),o.guest,o.email,o.phone,o.notes,unit?.label].join(' ').toLocaleLowerCase().includes(needle)&&
    !(phoneDigits&&String(o.phone||'').replace(/\D/g,'').includes(phoneDigits)))return false;
  if(exception==='late-arrival'&&(isBoxed(o)||o.status!=='confirmed'||o.start>=date))return false;
  if(exception==='late-departure'&&(o.status!=='checked_in'||departureDate(o)>=date))return false;
  if(cash!=='all'){
   const expected=cash==='due'?'unpaid':cash==='settled'?'paid':cash==='refund'?'overpaid':cash;
   if(orderCashStatus(folio(o).due)!==expected)return false;
  }
  if(!ignoreDates&&(from||to)){
   if(from&&to&&from>to)return false;
   if(dateType==='overlap'){if(from&&o.end<=from||to&&o.start>to)return false;}
   else {const value=dateType==='start'?o.start:dateType==='end'?departureDate(o):o.createdBusinessDate||localDay(o.createdAt);if(!value||from&&value<from||to&&value>to)return false;}
  }
  return true;
 });
}
