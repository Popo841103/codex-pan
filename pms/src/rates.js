import {normalizePolicy} from './cancellation-policy.js';
import {rateDates} from './rate-dates.js';
const fail=()=>{throw Error('rate_input');};

// Copy only the entitlement terms. No catalogue price or guest data belongs
// here. Resolve the last version of each meal in this property, just as the
// directory does, before a quote, grant or plan edit.
export function planMealSnapshot(state,propertyId,rows=[],retained){
 return mealTerms(state,propertyId,rows,retained).planInclusions;
}
function mealDirectory(state,propertyId){
 const meals=new Map();
 for(const row of state.directoryHistory||[]){
  if(row.propertyId===propertyId&&row.kind==='meal')meals.set(row.entryId,row);
 }
 return meals;
}
function mealTerms(state,propertyId,rows=[],retained,meals){
 if(!Array.isArray(rows)||rows.length>10)fail();
 if(!rows.length)return {planInclusions:[],planMealNames:{}};
 meals??=mealDirectory(state,propertyId);
 const previous=retained?.slice();
 const planInclusions=rows.map(row=>{
  if(!row||!Number.isInteger(row.quantity)||row.quantity<1||row.quantity>20||!['guest','room'].includes(row.per))fail();
  const {mealId,quantity,per}=row,meal=meals.get(mealId);
  if(!meal&&previous)fail();
  if(!meal||meal.active===false){
   // Editing the plan may retain each existing inactive line exactly once.
   // A new booking or a first grant must always use active meals.
   const index=previous?.findIndex(r=>r.mealId===mealId&&r.quantity===quantity&&r.per===per)??-1;
   if(index<0)throw Error('rate_meal_unavailable');
   previous.splice(index,1);
  }
  return {mealId,quantity,per};
 });
 // Resolve the sold names alongside the quantities from the same scoped
 // catalogue revision. A later rename cannot change an existing booking.
 const planMealNames=Object.fromEntries(planInclusions.map(({mealId})=>[mealId,meals.get(mealId).name]));
 return {planInclusions,planMealNames};
}

// Check each linked plan's own meal terms once against this property snapshot.
function createMealAvailability(state,propertyId){
 const results=new Map();
 let meals;
 return plan=>{
  if(results.has(plan))return results.get(plan);
  if(plan.inclusions?.length)meals??=mealDirectory(state,propertyId);
  try{
   mealTerms(state,propertyId,plan.inclusions,undefined,meals);
   results.set(plan,true);
  }catch(error){
   if(error.message!=='rate_meal_unavailable')throw error;
   results.set(plan,false);
  }
  return results.get(plan);
 };
}

// Daily prices are keyed by plan code, including after a plan is archived.
// Never choose between two local definitions or let a batch emit both.
export function createRatePlanReader(state,propertyId){
 const plans=new Map();
 for(const plan of state.ratePlans||[]){
  if(plan.propertyId!==propertyId)continue;
  // A scoped snapshot can contain only one side of a code collision.
  plans.set(plan.code,plans.has(plan.code)||plan.codeConflict===true?null:plan);
 }
 return code=>{
  const plan=plans.get(code);
  return plan?.archived?undefined:plan;
 };
}

// In particular, a serialized string is not a room list. Substring matches
// must never authorize a room type to read or update another type's price.
const covers=(plan,id)=>Array.isArray(plan?.roomTypeIds)&&plan.roomTypeIds.includes(id);

export function changeRates(s,c){
 s.ratePlans??=[];s.rateCells??=[];s.rateChanges??=[];
 if(c.type==='rates_bulk_update'){
  writeChanges(s,c,previewRateBatch(s,c));
  return;
 }
 const active=createRatePlanReader(s,c.propertyId);
 if(c.type==='rate_plan_archive'){const p=active(c.planCode);if(!p)throw Error('rate_plan');if(s.ratePlans.some(child=>child.propertyId===c.propertyId&&child.parentCode===p.code&&!child.archived))throw Error('rate_dependency');p.archived=true;p.archivedAt=c.at;p.archivedBy=c.actor;return;}
 const types=c.roomTypeIds;if(!Array.isArray(types)||!types.length||types.length>100||new Set(types).size!==types.length||types.some(id=>!s.roomTypes.some(t=>t.id===id&&t.propertyId===c.propertyId&&!t.archived)))fail();
 // 编辑价格计划 (reference): name, room types, cancellation policy and included meals.
 if(c.type==='rate_plan_update'){
  const p=active(c.planCode);if(!p)throw Error('rate_plan');
  if(typeof c.name!=='string'||!c.name.trim()||c.name.length>100)fail();
  if(s.ratePlans.some(ch=>ch.propertyId===c.propertyId&&ch.parentCode===p.code&&!ch.archived&&(!Array.isArray(ch.roomTypeIds)||ch.roomTypeIds.some(id=>!types.includes(id)))))throw Error('rate_parent');
  if(p.parentCode){const parent=active(p.parentCode);if(!parent||types.some(id=>!covers(parent,id)))throw Error('rate_parent');}
  const inclusions=planMealSnapshot(s,c.propertyId,c.inclusions??p.inclusions,p.inclusions??[]);
  const fields={name:c.name.trim(),roomTypeIds:[...types],cancellationPolicy:normalizePolicy(c.cancellationPolicy??p.cancellationPolicy),inclusions};
  // Detached types retain their old cells for history. Refresh only newly attached types.
  if(p.kind==='derived')refreshDerived(s,c,p,types.filter(id=>!covers(p,id)));
  Object.assign(p,fields);
  return;
 }
 if(c.type==='rate_plan_save'){if(typeof c.code!=='string'||! /^[A-Za-z0-9]{1,8}$/.test(c.code)||typeof c.name!=='string'||!c.name.trim()||c.name.length>100)fail();const old=s.ratePlans.find(p=>p.propertyId===c.propertyId&&p.code===c.code);if(old)fail();let parent=null;if(c.parentCode){parent=active(c.parentCode);if(parent?.kind!=='independent'||types.some(id=>!covers(parent,id)))throw Error('rate_parent');if(!['delta','percent'].includes(c.adjustmentMode)||!Number.isSafeInteger(c.adjustment)||Math.abs(c.adjustment)>100000000||c.adjustmentMode==='percent'&&c.adjustment< -10000)fail();}
  const plan={propertyId:c.propertyId,code:c.code,name:c.name.trim(),roomTypeIds:[...types],kind:parent?'derived':'independent',cancellationPolicy:normalizePolicy(c.cancellationPolicy??parent?.cancellationPolicy),...(parent?{parentCode:parent.code,adjustmentMode:c.adjustmentMode,adjustment:c.adjustment}:{})};
  if(parent)refreshDerived(s,c,plan,types);
  s.ratePlans.push(plan);return;
 }
 fail();
}

const defaultLimits={sale:'open',minStay:0,maxStay:0,cta:false,ctd:false};
// A first price does not imply a change to every unchanged stay restriction.
export function rateItemChanged(before,after,key){
 if(!after||!(key==='amount'||Object.hasOwn(defaultLimits,key)))return false;
 // Match checkedRateTerms: only an absent field has its default. An explicit
 // null is invalid and its repair must reach linked cells and both histories.
 const previous=before?.[key],next=after[key];
 return (previous===undefined?defaultLimits[key]:previous)!==(next===undefined?defaultLimits[key]:next);
}

const cellKey=r=>JSON.stringify([r.planCode,r.roomTypeId,r.date]);
// A missing dated price (undefined) can use a default. A duplicate (null)
// must never silently select the first or last row, even if the prices agree.
// Build the index once per snapshot and flag only the keys being read.
export function createRateCellReader(state,propertyId,include){
 const cells=new Map(),active=createRatePlanReader(state,propertyId);
 for(const row of state.rateCells||[]){
  if(row.propertyId!==propertyId||include&&!include(row))continue;
  const key=cellKey(row);
  cells.set(key,cells.has(key)?null:row);
 }
 return (planCode,roomTypeId,date)=>{
  const plan=active(planCode);
  if(plan===null||plan?.kind==='derived'&&active(plan.parentCode)===null)return null;
  return cells.get(cellKey({planCode,roomTypeId,date}));
 };
}
function uniqueCell(row){
 if(row===null)throw Error('rate_cell_conflict');
 return row;
}

function adjusted(base,mode,amount){
 if(!['fixed','delta','percent'].includes(mode)||!Number.isSafeInteger(amount)||Math.abs(amount)>100000000||mode==='percent'&&amount< -10000)fail();
 if(mode!=='fixed'&&!Number.isSafeInteger(base))throw Error('rate_missing');
 const value=mode==='fixed'?amount:mode==='delta'?base+amount:Number((BigInt(base)*BigInt(10000+amount)+5000n)/10000n);
 if(!Number.isSafeInteger(value)||value<0||value>100000000)fail();
 return value;
}

// Shared dry run for the editor and server. No mutation before all targets and children pass.
export function previewRateBatch(s,c){
 const propertyId=c.propertyId,mode=c.priceMode??'fixed';
 let targets=c.targets;
 if(targets===undefined){
  if(!Array.isArray(c.roomTypeIds))fail();
  targets=c.roomTypeIds.map(roomTypeId=>({roomTypeId,planCode:c.planCode,amount:c.amount}));
 }else if(c.planCode!==undefined||c.roomTypeIds!==undefined||c.amount!==undefined)fail();
 if(!Array.isArray(targets)||!targets.length||targets.length>100)fail();
 const dates=rateDates(c.ranges,c.weekdays);
 if(!dates.length||dates.length*targets.length>10000)fail();
 for(const key of ['minStay','maxStay'])if(c[key]!==undefined&&!validStayLimit(c[key]))fail();
 for(const key of ['cta','ctd'])if(c[key]!==undefined&&typeof c[key]!=='boolean')fail();
 if(!['unchanged','open','closed'].includes(c.sale??'unchanged'))fail();
 const types=rateRoomIndex(s,propertyId);
 const plans=(s.ratePlans||[]).filter(p=>p.propertyId===propertyId&&!p.archived);
 const read=createRateCellReader(s,propertyId),active=createRatePlanReader(s,propertyId);
 const mealsAvailable=c.sale==='open'?createMealAvailability(s,propertyId):null;
 const changes=[],children=[],seen=new Set();
 for(const target of targets){
  if(!target||typeof target!=='object')fail();
  const {planCode,roomTypeId,amount}=target,key=JSON.stringify([planCode,roomTypeId]);
  if(!types.has(roomTypeId)||seen.has(key))fail();
  seen.add(key);
  const plan=active(planCode);
  if(!types.get(roomTypeId)||!covers(plan,roomTypeId))throw Error('rate_plan');
  if(plan.kind!=='independent')throw Error('rate_derived');
  const linked=plans.filter(p=>p.kind==='derived'&&p.parentCode===planCode);
  if(plan.linkedConflict===true||linked.some(p=>!Array.isArray(p.roomTypeIds)))throw Error('rate_plan');
  const derived=linked.filter(p=>covers(p,roomTypeId));
  if(derived.some(child=>!active(child.code)))throw Error('rate_plan');
  // An explicit opening must pass the same policy check as a desk quote.
  // Legacy plans can still be closed or repriced while their terms are repaired.
  if(c.sale==='open'){
   if(!mealsAvailable(plan)||derived.some(child=>!mealsAvailable(child)))throw Error('rate_meal_unavailable');
   normalizePolicy(plan.cancellationPolicy);
   for(const child of derived)normalizePolicy(child.cancellationPolicy);
  }
  for(const date of dates){
   const before=uniqueCell(read(planCode,roomTypeId,date))??null;
   if(mode!=='fixed'&&before&&!validRateAmount(before.amount))fail();
   // Validate the result with the same rules as a quote. An explicit
   // replacement can repair a bad field; "unchanged" must not erase it.
   const next={amount:adjusted(before?.amount,mode,amount),
    sale:c.sale==='unchanged'||!c.sale?before?.sale:c.sale};
   for(const k of ['minStay','maxStay','cta','ctd'])next[k]=c[k]??before?.[k];
   const after={propertyId,planCode,roomTypeId,date,...termsForNight(plan,next,date)};
   changes.push({priceMode:mode,adjustment:amount,before,after,...captureDefault(plan,before,date)});
   for(const child of derived){
    const change=derivedChange(after,child,read);
    if(change)children.push(change);
   }
  }
 }
 return changes.concat(children);
}

// Preserve the effective price when a date is priced explicitly for the
// first time. Keep before=null: no dated rate or restrictions existed.
function captureDefault(plan,before,date){
 if(before||!validWeekdays(plan))return {};
 const value=planDefaultAmount(plan,date);
 return validRateAmount(value)?{defaultBefore:value}:{};
}
// Legacy cells may omit identifiers. Never relabel a conflicting snapshot.
export function rateChangeInProperty(change,propertyId){
 const after=change?.after,before=change?.before;
 if(!propertyId||change?.propertyId!==propertyId||!after||typeof after!=='object'||Array.isArray(after))return false;
 if(after.propertyId!==undefined&&after.propertyId!==propertyId)return false;
 if(before==null)return true;
 if(typeof before!=='object'||Array.isArray(before)||before.propertyId!==undefined&&before.propertyId!==propertyId)return false;
 return ['roomTypeId','planCode','date'].every(key=>before[key]===undefined||before[key]===after[key]);
}

export function rateHistoryBefore(change){
 if(change.before)return change.before;
 return Number.isSafeInteger(change.defaultBefore)?{source:'default',amount:change.defaultBefore}:null;
}

// A captured plan default had no dated restrictions. Preserve the compact
// snapshot and leave missing legacy history unknown, even if a plan exists now.
export function rateHistoryDisplayTerms(snapshot){
 if(!snapshot)return snapshot;
 // The original row remains available for audit. Do not turn strings such as
 // "false" into a block or present an impossible price/limit as a real term.
 const terms=snapshot.source==='default'&&validRateAmount(snapshot.amount)?{...defaultLimits,...snapshot}:snapshot;
 let display=terms;
 for(const key of ['amount','minStay','maxStay','cta','ctd','sale']){
  const value=terms[key];
  if(value===undefined||value===null)continue;
  const valid=key==='amount'?validRateAmount(value):key==='sale'?value==='open'||value==='closed':
   key==='cta'||key==='ctd'?typeof value==='boolean':validStayLimit(value);
  if(valid)continue;
  if(display===terms)display={...terms};
  display[key]=null;
 }
 // Both values may be in range yet contradict each other. Neither can be
 // trusted on its own. Keep the raw evidence and the other terms intact.
 if(display.maxStay&&display.minStay>display.maxStay)return {...display,minStay:null,maxStay:null};
 return display;
}

// A saved default code can outlive either the plan or its room-type mapping.
export function activeDefaultPlan(state,propertyId,type){
 if(!type?.defaultRatePlanCode||type.propertyId!==propertyId||type.archived)return;
 const plan=createRatePlanReader(state,propertyId)(type.defaultRatePlanCode);
 return covers(plan,type.id)?plan:undefined;
}

// Default price of a plan on a date. Room types can carry a default per weekday
// (reference: 房间设置 默认价格 一…日); weekdayAmounts is indexed Monday=0 … Sunday=6.
export function planDefaultAmount(plan,date){
 const w=plan?.weekdayAmounts;if(Array.isArray(w)&&w.length===7&&date){const d=(new Date(date+'T00:00:00Z').getUTCDay()+6)%7;if(Number.isSafeInteger(w[d]))return w[d];}
 return Number.isSafeInteger(plan?.defaultAmount)?plan.defaultAmount:null;
}
function rateRoomIndex(state,propertyId){
 const rooms=new Map();
 for(const type of state.roomTypes||[])if(type.propertyId===propertyId){
  rooms.set(type.id,!rooms.has(type.id)&&!type.archived);
 }
 return rooms;
}
// Resolve a unique room, plan and (for derived prices) active parent in the
// same property. Only legacy calendar inputs may omit the room catalogue.
function createRateScope(state,propertyId,legacyDisplay=false){
 const active=createRatePlanReader(state,propertyId);
 const rooms=rateRoomIndex(state,propertyId);
 return (planCode,roomTypeId)=>{
  const plan=active(planCode);
  const parent=plan?.kind==='derived'?active(plan.parentCode):null;
  if((!legacyDisplay&&!rooms.get(roomTypeId))||!covers(plan,roomTypeId))throw Error('rate_plan');
  if(plan.kind==='derived'&&(parent?.kind!=='independent'||!covers(parent,roomTypeId)))throw Error('rate_parent');
  return plan;
 };
}
const validRateAmount=value=>Number.isSafeInteger(value)&&value>=0&&value<=100000000;
const validStayLimit=value=>Number.isInteger(value)&&value>=0&&value<=366;
function validWeekdays(plan){
 const week=plan.weekdayAmounts;
 return week===undefined||Array.isArray(week)&&week.length===7&&Array.from(week).every(validRateAmount);
}
function termsForNight(plan,row,date){
  if(!row&&!validWeekdays(plan))fail();
  const amount=row?row.amount:planDefaultAmount(plan,date);
  if(!row&&amount===null&&plan.defaultAmount==null)throw Error('rate_missing');
  return checkedRateTerms(amount,row);
}
function checkedRateTerms(amount,row){
  if(!validRateAmount(amount))fail();
  const {sale='open',minStay=0,maxStay=0,cta=false,ctd=false}=row||{};
  if(!['open','closed'].includes(sale)||typeof cta!=='boolean'||typeof ctd!=='boolean'||
    !validStayLimit(minStay)||!validStayLimit(maxStay)||maxStay&&minStay>maxStay)fail();
  return {amount,sale,minStay,maxStay,cta,ctd};
}

// One index per view. A valid day may still restrict arrivals, departures
// or short stays, so checking a hypothetical one-night booking is incorrect.
export function createRateDisplayReader(state,propertyId,include){
 const read=createRateCellReader(state,propertyId,include);
 const scope=createRateScope(state,propertyId,!state.roomTypes);
 const checked=new Set(),mealsAvailable=createMealAvailability(state,propertyId);
 return (planCode,roomTypeId,date)=>{
  const cell=read(planCode,roomTypeId,date);
  if(cell===null)return {status:'conflict'};
  let recordedStop;
  try{
   const plan=scope(planCode,roomTypeId);
   if(!checked.has(plan)){
    const available=mealsAvailable(plan);
    if(available&&cell?.sale==='closed')recordedStop=termsForNight(plan,cell,date);
    if(!available){
     const reason='rate_meal_unavailable';
     if(cell?.sale!=='closed')return {status:'invalid',reason};
     // A known closure remains visible, without making the plan bookable
     // or marking a later open date as validated.
     normalizePolicy(plan.cancellationPolicy);
     return {status:'dated',...termsForNight(plan,cell,date),reason};
    }
    normalizePolicy(plan.cancellationPolicy);
    checked.add(plan);
   }
   const terms=recordedStop??termsForNight(plan,cell,date);
   return {status:cell?'dated':'default',...terms};
  }catch(error){
   if(error.message==='rate_missing')return {status:'missing'};
   if(error.message==='policy_input'){
    // A verified past stop is a display hint only. Invalid terms never expose sale or amount.
    return {status:'invalid',reason:error.message,...(recordedStop?{recordedClosed:true}:{})};
   }
   if(['rate_plan','rate_parent','rate_input','rate_meal_unavailable'].includes(error.message))return {status:'invalid'};
   throw error;
  }
 };
}

export function createChannelDayReader(state,propertyId,planCode,{previewClosures=false}={}){
 const scope=createRateScope(state,propertyId);
 const read=createRateCellReader(state,propertyId,row=>row.planCode===planCode);
 const mealsAvailable=createMealAvailability(state,propertyId);
 let checked=false;
 return (roomTypeId,date)=>{
  const plan=scope(planCode,roomTypeId);
  rateDates([{from:date,to:date}],[1,2,3,4,5,6,7]);
  const row=read(planCode,roomTypeId,date);
  if(row===null)fail();
  const terms=termsForNight(plan,row,date);
  if(!checked){
   if(!mealsAvailable(plan)){
    if(!previewClosures||row?.sale!=='closed')throw Error('rate_meal_unavailable');
    normalizePolicy(plan.cancellationPolicy);
    return {...terms,reason:'rate_meal_unavailable'};
   }
   normalizePolicy(plan.cancellationPolicy);
   checked=true;
  }
  return terms;
 };
}
export function channelDayTerms(state,propertyId,planCode,roomTypeId,date){
 return createChannelDayReader(state,propertyId,planCode)(roomTypeId,date);
}

export function quoteRateStay(state,propertyId,stay){
 if(!stay.ratePlanCode)return stay;
 const fail=code=>{throw Error(code);};
 const plan=createRateScope(state,propertyId)(stay.ratePlanCode,stay.roomTypeId);
 const dates=rateDates([{from:stay.start,to:stay.end}],[1,2,3,4,5,6,7]);if(dates.length<2||dates.at(-1)!==stay.end)fail('rate_dates');dates.pop();
 const read=createRateCellReader(state,propertyId,r=>r.planCode===plan.code&&r.roomTypeId===stay.roomTypeId&&
   r.date>=stay.start&&r.date<=stay.end);
 const cell=date=>uniqueCell(read(plan.code,stay.roomTypeId,date));
 const rows=dates.map(date=>termsForNight(plan,cell(date),date));
 if(rows.some(r=>r.sale==='closed'))fail('rate_closed');
 if(rows[0].cta)fail('rate_arrival');
 // Checkout only contributes its departure restriction. Neither a default
 // nor a dated rate is required, and it must not add a night to the bill.
 const departure=cell(stay.end);
 if(departure?.ctd!==undefined&&typeof departure.ctd!=='boolean')fail('rate_input');
 if(departure?.ctd)fail('rate_departure');
 if(rows[0].minStay&&dates.length<rows[0].minStay||rows[0].maxStay&&dates.length>rows[0].maxStay)fail('rate_length');
 return {...stay,...mealTerms(state,propertyId,plan.inclusions),
   cancellationPolicy:normalizePolicy(plan.cancellationPolicy),nightly:rows[0].amount,nightlyRates:rows.map((r,i)=>({date:dates[i],amount:r.amount}))};
}

function derivedChange(base,child,read){
 // A stored surcharge must never become a fixed room price on a legacy plan.
 if(!['delta','percent'].includes(child.adjustmentMode))fail();
 const after={...base,planCode:child.code,amount:adjusted(base.amount,child.adjustmentMode,child.adjustment)};
 const before=uniqueCell(read(after.planCode,after.roomTypeId,after.date))??null;
 if(before&&['amount','sale','minStay','maxStay','cta','ctd'].every(key=>!rateItemChanged(before,after,key)))return null;
 return {priceMode:'derived',parentCode:base.planCode,before,after,...captureDefault(child,before,base.date)};
}

function refreshDerived(s,c,plan,roomTypeIds){
 if(!roomTypeIds.length)return;
 const types=new Set(roomTypeIds);
 const cells=s.rateCells.filter(r=>r.propertyId===c.propertyId&&types.has(r.roomTypeId));
 const read=createRateCellReader({rateCells:cells},c.propertyId,r=>r.planCode===plan.code||r.planCode===plan.parentCode);
 const changes=[];
 for(const base of cells){
  if(base.planCode!==plan.parentCode)continue;
  uniqueCell(read(base.planCode,base.roomTypeId,base.date));
  checkedRateTerms(base.amount,base);
  const change=derivedChange(base,plan,read);
  if(change)changes.push(change);
 }
 // Validate every parent date before updating either the plan or any existing snapshot.
 writeChanges(s,c,changes);
}

function writeChanges(s,c,changes){
 if(!changes.length)return;
 const indexes=new Map();
 s.rateCells.forEach((r,i)=>{if(r.propertyId===c.propertyId)indexes.set(cellKey(r),i);});
 for(const change of changes){
  const index=indexes.get(cellKey(change.after));
  if(index===undefined)s.rateCells.push(change.after);
  else s.rateCells[index]=change.after;
  s.rateChanges.push({propertyId:c.propertyId,batchId:c.id,at:c.at,actor:c.actor,...structuredClone(change)});
 }
}
