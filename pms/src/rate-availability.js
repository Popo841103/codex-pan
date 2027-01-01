import {preview,unitOn} from './demo-store.js';
import {reservationTimes} from './reservations.js';
import {upgradeCatalog,saleResources} from './catalog.js';
import {InventoryConflict,overlaps} from './inventory.js';
import {occupiesInventory} from './inventory-actions.js';

// A calendar or report selection does not move the property's inventory clock.
// Scoped snapshots must never borrow a legacy date from a different property.
export function inventoryBusinessDate(state,propertyId,fallback){
  const dates=state.businessDates;
  if(dates)return (Object.hasOwn(dates,propertyId)&&dates[propertyId])||fallback;
  return state.businessDate||fallback;
}

// A restricted desk can change its fallback date without reloading. Select
// just one anonymous projection, keeping every fixed slot and other site.
export function inventoryAt(state,propertyId,businessDate){
  const plan=state.sharedRoomPlans?.findLast(p=>p.propertyId===propertyId&&p.since<=businessDate);
  if(!plan)return state;
  const keep=(state.sharedOccupancy||[]).filter(p=>p.propertyId!==propertyId||!p.provisional);
  return {...state,sharedOccupancy:keep.concat(plan.slots),
    sharedRoomPlans:state.sharedRoomPlans.filter(p=>p.propertyId!==propertyId)};
}

// Once overdue, an in-house stay covers every night from its scheduled departure,
// including intervening nights before the current business date.
export const overdueOn=(stay,day,businessDate)=>stay.end<=businessDate&&stay.end<=day;

// A daily count is only safe for a single independent rental. Multiple
// listings may target the same type or sell the same physical atom under
// different types. Flag both sides without choosing an inventory split.
export function channelInventoryConflicts(state,propertyId,map){
  const conflicts=new Set();
  const catalog=upgradeCatalog({roomTypes:state.roomTypes,physicalRooms:state.physicalRooms,resources:state.resources||[]});
  const types=new Set(catalog.roomTypes.filter(t=>t.propertyId===propertyId&&!t.archived).map(t=>t.id));
  const byType=new Map(),byAtom=new Map();
  const claim=(index,key,id)=>{
    if(!index.has(key))index.set(key,id);
    else if(index.get(key)!==id){
      conflicts.add(index.get(key));
      conflicts.add(id);
    }
  };
  for(const [id,type] of Object.entries(map)){
    if(types.has(type))claim(byType,type,id);
  }
  // Each type's other IDs are already marked as aliases above.
  for(const unit of saleResources(catalog,propertyId)){
    if(!byType.has(unit.roomTypeId))continue;
    for(const atom of unit.atoms)claim(byAtom,atom,byType.get(unit.roomTypeId));
  }
  return conflicts;
}

// Existing fixed arrivals can already cover part of an overdue room or suite.
// An extra block on the same bed contradicts that booking and would make the
// planner reject every trial across the property, including unrelated types.
function holdOverdue(state,propertyId,day,end,businessDate,units,targets){
  const overdue=o=>o.propertyId===propertyId&&overdueOn(o,day,businessDate);
  const held=new Set();
  const rooms=new Map(state.resources.filter(r=>r.propertyId===propertyId).map(r=>[r.id,r]));
  for(const o of state.orders){
    if(o.status==='checked_in'&&o.resourceId&&overdue(o)){
      for(const atom of rooms.get(unitOn(o,day))?.atoms||[])held.add(atom);
    }
  }
  for(const slot of state.sharedOccupancy||[]){
    if(slot.inHouse&&overdue(slot))for(const atom of slot.atoms)held.add(atom);
  }
  if(!held.size)return;

  // Each fixed hourly or overnight stay also excludes a whole-night probe.
  // Unassigned stays must still be placed separately by the planner.
  const covers=slot=>slot.start<=day&&day<slot.end;
  for(const o of state.orders){
    if(o.propertyId!==propertyId||!o.resourceId||!occupiesInventory(o))continue;
    const segment=o.roomSegments?.length?o.roomSegments.find(covers):o;
    if(segment&&covers(segment))for(const atom of rooms.get(segment.resourceId)?.atoms||[])held.delete(atom);
  }
  for(const block of state.blocks.concat(state.sharedOccupancy||[])){
    if(block.propertyId===propertyId&&covers(block))for(const atom of block.atoms)held.delete(atom);
  }
  if(!held.size)return;

  // A full set of provisional rooms plus a late departure can be infeasible
  // even without a new booking. Keep that shortage local, but include any
  // other units a pending stay or same-room group could occupy instead.
  const related=new Set(targets.flatMap(r=>r.atoms)),groups=new Set();
  const pending=new Set(state.orders.filter(o=>o.propertyId===propertyId&&!o.resourceId&&occupiesInventory(o)));
  let changed;
  do{
    changed=false;
    for(const o of pending){
      const possible=units.filter(r=>r.productId===o.productId&&(!o.roomTypeId||r.roomTypeId===o.roomTypeId)&&
        (!r.gender||r.gender==='any'||r.gender===o.gender));
      if(!groups.has(o.group)&&!possible.some(r=>r.atoms.some(a=>related.has(a))))continue;
      if(o.group)groups.add(o.group);
      for(const r of possible)for(const atom of r.atoms)related.add(atom);
      pending.delete(o);
      changed=true;
    }
  }while(changed&&pending.size);
  const atoms=[...held].filter(a=>related.has(a));
  if(atoms.length)state.blocks.push({propertyId,atoms,start:day,end});
}
const validDate=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s+'T00:00:00Z'))&&new Date(s+'T00:00:00Z').toISOString().slice(0,10)===s;

// Two provisional stays can change each other's placement only when they
// compete for a physical unit at overlapping times or must stay together.
function pendingGroups(pending,units,minChoices){
  const choices=[],byAtom=new Map(),byGroup=new Map();
  const root=node=>{while(node.parent)node=node.parent;return node;};
  const link=(left,right)=>{
    const prior=root(left),current=root(right);
    if(prior!==current)current.parent=prior;
  };
  for(const order of pending){
    const candidates=units.filter(r=>r.productId===order.productId&&(!order.roomTypeId||r.roomTypeId===order.roomTypeId)&&
      (!r.gender||r.gender==='any'||r.gender===order.gender));
    if(candidates.length<minChoices)continue;
    const atoms=new Set(candidates.flatMap(r=>r.atoms));
    const node={order,atoms};
    const neighbors=new Set();
    for(const atom of atoms){
      if(!byAtom.has(atom))byAtom.set(atom,[]);
      for(const other of byAtom.get(atom))neighbors.add(other);
      byAtom.get(atom).push(node);
    }
    for(const other of neighbors)if(overlaps(order,other.order))link(other,node);
    if(order.group){
      if(byGroup.has(order.group))link(byGroup.get(order.group),node);
      else byGroup.set(order.group,node);
    }
    choices.push(node);
  }
  const groups=new Map();
  for(const node of choices){
    const key=root(node);
    if(!groups.has(key))groups.set(key,[]);
    groups.get(key).push(node);
  }
  return [...groups.values()];
}

// Probing A and B independently can move the same unassigned demand to B
// and A respectively. Neither the calendar nor a single provisional planner
// result guarantees both quantities can be sold. Trace possible competition
// through shared atoms (including an unmapped suite) or same-room groups.
function floatingDemandRisks(s,propertyId,map){
  const pending=s.orders.filter(o=>!o.resourceId&&occupiesInventory(o));
  const mapped=new Set(map?Object.values(map):s.roomTypes.filter(t=>!t.archived).map(t=>t.id));
  if(!pending.length||mapped.size<2)return ()=>false;
  const units=saleResources(s,propertyId);
  const groups=pendingGroups(pending,units,2).map(group=>group.map(({order,atoms})=>({
    order,types:new Set(units.filter(r=>mapped.has(r.roomTypeId)&&r.atoms.some(a=>atoms.has(a))).map(r=>r.roomTypeId))
  })));
  return (type,probe)=>groups.some(group=>{
    const types=new Set();
    for(const node of group)if(overlaps(node.order,probe))for(const id of node.types)types.add(id);
    return types.size>1&&types.has(type);
  });
}

// Calendar and inventory report counts are independent, untimed daily probes.
// A channel instead needs a continuous timed stay and must refuse competing
// floating demand. Both can index the same simple fixed-room topology.
export function createDailyAvailabilityReader(state,propertyId,fallback){
  const businessDate=inventoryBusinessDate(state,propertyId,fallback);
  const read=availabilityReader(state,propertyId,businessDate,false);
  // There is no valid ten-character day after 9999-12-31. Preserve the
  // original single-day handling (including projected counts) on that edge.
  return (type,date)=>date==='9999-12-31'
    ?rateAvailability(state,propertyId,type,date,businessDate)
    :read(type,date,1);
}
export function createChannelAvailabilityReader(state,propertyId,businessDate,map){
  return availabilityReader(state,propertyId,businessDate,true,map);
}
function availabilityReader(state,propertyId,businessDate,channel,map){
  const here=r=>r.propertyId===propertyId;
  const probe=(start,minStay)=>{
    if(!validDate(start)||!validDate(businessDate)||!Number.isInteger(minStay)||minStay<0||minStay>31)throw Error('rate_dates');
    const end=new Date(Date.parse(start+'T00:00:00Z')+Math.max(1,minStay)*86400000).toISOString().slice(0,10);
    if(!validDate(end))throw Error('rate_dates');
    return channel?{start,end,...reservationTimes()}:{start,end};
  };
  // A limited viewer may have daily counts alone. Never reconstruct from
  // an incomplete catalog or try to infer the hidden inventory.
  if(state.sharedAvailability?.some(here))return (type,date,minStay=1)=>{
    probe(date,minStay);
    if(channel||minStay>1)throw Error('scope');
    return rateAvailability(state,propertyId,type,date,businessDate);
  };
  const s=upgradeCatalog({
    resources:state.resources.filter(here),
    roomTypes:state.roomTypes?.filter(here),
    physicalRooms:state.physicalRooms?.filter(here),
    blocks:state.blocks.filter(here),
    sharedOccupancy:state.sharedOccupancy?.filter(here),
    orders:state.orders.filter(o=>here(o)&&(occupiesInventory(o)||o.status==='checked_in')).map(o=>({
      id:o.id,propertyId,status:o.status,inventoryStatus:o.inventoryStatus,start:o.start,end:o.end,
      resourceId:o.resourceId,roomTypeId:o.roomTypeId,productId:o.productId,gender:o.gender,group:o.group,
      roomSegments:o.roomSegments,hourly:o.hourly,arrivalTime:o.arrivalTime,departureTime:o.departureTime
    }))
  });
  const shared=channel&&floatingDemandRisks(s,propertyId,map);
  const ordinary=(type,date,minStay=1)=>{
    const stay=probe(date,minStay);
    if(shared&&shared(type,stay))throw Error('shared_demand');
    return rateAvailability(s,propertyId,type,date,businessDate,channel?stay.end:undefined);
  };
  if(s.sharedOccupancy?.length||s.resources.length+s.orders.length>1000||
      s.orders.some(o=>!occupiesInventory(o)||!o.resourceId||o.hourly||o.group||o.roomSegments?.length||
        (o.status!=='confirmed'&&!(o.status==='checked_in'&&o.end>businessDate))||
        typeof o.id!=='string'||o.id.startsWith('rate-preview-'))||
      s.blocks.some(b=>b.hourly))return ordinary;
  const activeTypes=s.roomTypes.filter(t=>!t.archived);
  const types=new Map(activeTypes.map(t=>[t.id,t]));
  if(types.size!==activeTypes.length)return ordinary;
  const atoms=new Set();
  for(const r of s.resources){
    const type=types.get(r.roomTypeId);
    if(!r.roomTypeId||r.productId!=='room'||type?.productId!=='room'||
      (r.gender&&r.gender!=='any'&&r.gender!==type.gender)||
      r.atoms?.length!==1||atoms.has(r.atoms[0]))return ordinary;
    atoms.add(r.atoms[0]);
  }
  // All demands are fixed, and each room is one unique atom. Once the
  // original planner accepts the base state, every atom free for the entire
  // requested interval can take a distinct booking. No rearrangement could add another.
  try{preview(s,propertyId);}catch(e){if(e instanceof InventoryConflict)return ordinary;throw e;}
  const units=new Map(s.resources.map(r=>[r.id,r]));
  const occupied=s.orders.map(o=>({...o,atoms:units.get(o.resourceId).atoms})).concat(s.blocks),byStay=new Map();
  return (type,date,minStay=1)=>{
    if(!types.has(type))return ordinary(type,date,minStay);
    const stay=probe(date,minStay),key=date+'/'+stay.end;
    if(!byStay.has(key)){
      const busy=new Set(),counts=new Map();
      for(const row of occupied)if(overlaps(row,stay))for(const a of row.atoms)busy.add(a);
      for(const r of s.resources)if(!r.archived&&!busy.has(r.atoms[0]))
        counts.set(r.roomTypeId,(counts.get(r.roomTypeId)||0)+1);
      byStay.set(key,counts);
    }
    return byStay.get(key)?.get(type)||0;
  };
}

const tomorrow=d=>new Date(Date.parse(d+'T00:00:00Z')+86400000).toISOString().slice(0,10);
function holdOverdueNights(s,propertyId,day,end,businessDate,units,targets){
  for(let night=day;night<end;){
    const next=tomorrow(night);
    holdOverdue(s,propertyId,night,next,businessDate,units,targets);
    night=next;
  }
}

// Desk drafts can have different stay dates and times. Apply late-departure
// holds to a planner copy only. Proposed fixed rooms must not clear their own
// holds, and a shortage in another type must not stop an independent sale.
export function withOverdueHolds(state,propertyId,proposed,businessDate,window,previous){
  if(!validDate(businessDate))return state;
  state=inventoryAt(state,propertyId,businessDate);
  const here=o=>o.propertyId===propertyId;
  const overdue=o=>here(o)&&o.end<=businessDate;
  if(!state.orders.some(o=>o.status==='checked_in'&&overdue(o))&&
     !state.sharedOccupancy?.some(o=>o.inHouse&&overdue(o)))return state;
  const ranges=window?[...proposed,window]:proposed;
  const fresh=new Set(proposed);
  const current={...state,blocks:[...state.blocks],orders:state.orders.filter(o=>!fresh.has(o))};
  const units=saleResources(current,propertyId);
  // The set of fixed rooms is constant between these boundaries. Avoid a
  // separate planner block for every night of up to 30 year-long stays.
  const edges=new Set();
  const add=r=>{edges.add(r.start);edges.add(r.end);};
  ranges.forEach(r=>{
    add(r);
    for(const part of r.roomSegments||[])add(part);
  });
  if(previous){
    add(previous);
    for(const part of previous.roomSegments||[])add(part);
  }
  for(const row of [...current.orders,...current.blocks,...(current.sharedOccupancy||[])]){
    if(!here(row))continue;
    add(row);
    for(const part of row.roomSegments||[])add(part);
  }
  const dates=[...edges].sort();
  for(let i=0;i+1<dates.length;i++){
    const day=dates[i],active=ranges.filter(r=>{
      if(day<r.start||r.end<=day)return false;
      // Keep previously committed fixed segments, never newly covered
      // nights. Floating reservations still need one continuous assignment.
      return !(previous&&previous.id===r.id&&occupiesInventory(previous)&&
        previous.resourceId&&r.resourceId&&previous.start<=day&&day<previous.end&&
        unitOn(previous,day)===unitOn(r,day));
    });
    if(!active.length)continue;
    const targets=units.filter(u=>active.some(r=>r.roomTypeId?r.roomTypeId===u.roomTypeId:!r.productId||r.productId===u.productId));
    holdOverdue(current,propertyId,day,dates[i+1],businessDate,units,targets);
  }
  return current.blocks.length===state.blocks.length?state:{...state,blocks:current.blocks};
}

// A full-property trial can fail when just one type runs out of rooms.
// Retry only displaced groups, keeping all fixed stays, segments and blocks.
// If even that group cannot fit, keep its original cards visible and mark
// unresolved alternatives for review. They carry no booking or guest ID.
function partialCalendarPlan(state,propertyId,base,holds){
  const pending=state.orders.filter(o=>o.propertyId===propertyId&&!o.resourceId&&occupiesInventory(o));
  const groups=pendingGroups(pending,saleResources(state,propertyId),1);
  const affected=new Set(base.filter(row=>row.demandId&&holds.some(h=>overlaps(row,h)&&h.atoms.some(a=>row.atoms.includes(a)))).map(row=>row.demandId));
  const replacements=new Map(),unresolved=new Map();
  for(const group of groups){
    if(!group.some(n=>affected.has(n.order.id)))continue;
    const ids=new Set(group.map(n=>n.order.id));
    try{
      const orders=state.orders.filter(o=>o.resourceId||ids.has(o.id));
      for(const row of preview({...state,orders},propertyId)){
        if(ids.has(row.demandId))replacements.set(row.demandId,row);
      }
    }catch(e){
      if(!(e instanceof InventoryConflict))throw e;
      for(const {order,atoms} of group){
        for(const hold of holds){
          if(!overlaps(order,hold))continue;
          const start=order.start>hold.start?order.start:hold.start;
          const end=order.end<hold.end?order.end:hold.end;
          const key=start+'|'+end;
          if(!unresolved.has(key))unresolved.set(key,{start,end,atoms:new Set()});
          for(const atom of atoms)unresolved.get(key).atoms.add(atom);
        }
      }
    }
  }
  return base.map(p=>replacements.get(p.demandId)||p).concat(
    [...unresolved.values()].map(({start,end,atoms})=>({start,end,atoms:[...atoms],allocationConflict:true,provisional:true})));
}

// Show provisional placements and unavailable atoms together. Never convert
// an overdue stay into an extra billed night or a persisted maintenance block.
export function calendarInventory(state,propertyId,from,to,fallback,original){
  const day=inventoryBusinessDate(state,propertyId,fallback);
  const projected=inventoryAt(state,propertyId,day);
  const base=projected===state&&original||preview(projected,propertyId);
  state=projected;
  const checked=withOverdueHolds(state,propertyId,[],day,{start:from,end:to});
  if(checked===state)return base;
  const holds=checked.blocks.slice(state.blocks.length).map(({start,end,atoms})=>({start,end,atoms,overdue:true}));
  let plan=base;
  if(state.orders.some(o=>o.propertyId===propertyId&&occupiesInventory(o)&&!o.resourceId)){
    try{plan=preview(checked,propertyId);}
    catch(e){
      if(!(e instanceof InventoryConflict))throw e;
      plan=partialCalendarPlan(checked,propertyId,base,holds);
    }
  }
  return plan.concat(holds);
}

export function rateAvailability(input,propertyId,roomTypeId,day,businessDate,stayEnd){
  const valid=validDate;
  if(!valid(day)||!valid(businessDate))throw Error('rate_dates');

  const end=stayEnd===undefined?tomorrow(day):stayEnd;
  if(stayEnd!==undefined&&(!valid(end)||end<=day||Date.parse(end)-Date.parse(day)>31*86400000))throw Error('rate_dates');
  // Anonymous daily counts omit the alternatives and the check-in/out clocks.
  // Even one timed night may overlap an earlier guest's late departure.
  if(stayEnd!==undefined&&input.sharedAvailability?.some(r=>r.propertyId===propertyId))throw Error('scope');
  const scoped=input.sharedAvailability?.find(r=>r.propertyId===propertyId&&r.roomTypeId===roomTypeId&&r.start<=day&&day<r.end);
  if(scoped)return scoped.counts.findLast(c=>c.since<=businessDate).free;
  const s=upgradeCatalog(inventoryAt(input,propertyId,businessDate)),type=s.roomTypes.find(t=>t.propertyId===propertyId&&t.id===roomTypeId&&!t.archived);
  if(!type)throw Error('scope');
  const units=saleResources(s,propertyId),targets=units.filter(r=>r.roomTypeId===roomTypeId);
  // A late departure may already be covered by a fixed booking on some nights
  // only. Hold each uncovered night before probing one continuous stay.
  holdOverdueNights(s,propertyId,day,end,businessDate,units,targets);
  // Bound daily and continuous searches alike. Every fixed overlap on a
  // component excludes that unit, even if the other dates are clear. Leave
  // clock edges, floating demand and group constraints to the planner.
  const rooms=new Map(units.map(r=>[r.id,r]));
  const busy=new Set();
  const intersects=p=>p.start<end&&day<p.end;
  for(const order of s.orders){
    if(order.propertyId!==propertyId||!order.resourceId||!occupiesInventory(order))continue;
    for(const p of order.roomSegments?.length?order.roomSegments:[order]){
      if(intersects(p))for(const atom of rooms.get(p.resourceId)?.atoms||[])busy.add(atom);
    }
  }
  for(const p of s.blocks.concat(s.sharedOccupancy||[])){
    if(p.propertyId===propertyId&&intersects(p))for(const atom of p.atoms)busy.add(atom);
  }
  let low=0,high=targets.filter(r=>!r.atoms.some(a=>busy.has(a))).length;
  while(low<high){
    const n=Math.ceil((low+high)/2),trial={...s,orders:[...s.orders]};
    for(let i=0;i<n;i++)trial.orders.push({id:'rate-preview-'+i,propertyId,productId:type.productId,roomTypeId,gender:type.gender,start:day,end,...(stayEnd===undefined?{}:reservationTimes()),status:'confirmed',resourceId:null});
    try{preview(trial,propertyId);low=n;}catch(e){if(!(e instanceof InventoryConflict))throw e;high=n-1;}
  }
  return low;
}

// Independent type counts can use the same room or bed twice. Run the
// combined request through the same allocator without writing an order.
export function canFitSelection(state,propertyId,lines,from,to,businessDate){
  if(!validDate(from)||!validDate(to)||!validDate(businessDate)||from>=to||
     Date.parse(to)-Date.parse(from)>31*86400000||!Array.isArray(lines)||!lines.length||
     lines.length>8||state.sharedAvailability?.some(r=>r.propertyId===propertyId))return false;
  const s=upgradeCatalog(state),units=saleResources(s,propertyId);
  const ids=new Set(s.orders.map(o=>o.id)),types=new Set(),trial=[];
  let serial=0;
  for(const line of lines){
    const type=s.roomTypes.find(t=>t.propertyId===propertyId&&!t.archived&&t.id===line?.roomTypeId);
    if(!type||types.has(type.id)||!Number.isInteger(line.rooms)||line.rooms<1||trial.length+line.rooms>8)return false;
    types.add(type.id);
    for(let i=0;i<line.rooms;i++){
      let id;
      do{id='selection-preview-'+serial++;}while(ids.has(id));
      trial.push({id,propertyId,roomTypeId:type.id,productId:type.productId,gender:type.gender,
        start:from,end:to,...reservationTimes(),resourceId:null,status:'confirmed'});
    }
  }
  holdOverdueNights(s,propertyId,from,to,businessDate,units,units.filter(r=>types.has(r.roomTypeId)));
  s.orders.push(...trial);
  try{preview(s,propertyId);return true;}
  catch(e){if(e instanceof InventoryConflict)return false;throw e;}
}
