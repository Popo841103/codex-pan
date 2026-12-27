import {normalizePolicy} from './cancellation-policy.js';
import {rateDates} from './rate-dates.js';
const fail=()=>{throw Error('rate_input');};
export function changeRates(s,c){
 s.ratePlans??=[];s.rateCells??=[];s.rateChanges??=[];
 if(c.type==='rates_bulk_update'){
  const changes=previewRateBatch(s,c);
  const indexes=new Map();
  s.rateCells.forEach((r,i)=>{if(r.propertyId===c.propertyId)indexes.set(cellKey(r),i);});
  for(const change of changes){
   const index=indexes.get(cellKey(change.after));
   if(index===undefined)s.rateCells.push(change.after);
   else s.rateCells[index]=change.after;
   s.rateChanges.push({propertyId:c.propertyId,batchId:c.id,at:c.at,actor:c.actor,...structuredClone(change)});
  }
  return;
 }
 if(c.type==='rate_plan_archive'){const p=s.ratePlans.find(p=>p.propertyId===c.propertyId&&p.code===c.planCode);if(!p||p.archived)throw Error('rate_plan');if(s.ratePlans.some(child=>child.propertyId===c.propertyId&&child.parentCode===p.code&&!child.archived))throw Error('rate_dependency');p.archived=true;p.archivedAt=c.at;p.archivedBy=c.actor;return;}
 const types=c.roomTypeIds;if(!Array.isArray(types)||!types.length||types.length>100||new Set(types).size!==types.length||types.some(id=>!s.roomTypes.some(t=>t.id===id&&t.propertyId===c.propertyId&&!t.archived)))fail();
 // 编辑价格计划 (reference): name, room types, cancellation policy and included meals.
 if(c.type==='rate_plan_update'){
  const p=s.ratePlans.find(p=>p.propertyId===c.propertyId&&p.code===c.planCode&&!p.archived);if(!p)throw Error('rate_plan');
  if(typeof c.name!=='string'||!c.name.trim()||c.name.length>100)fail();
  if(s.ratePlans.some(ch=>ch.propertyId===c.propertyId&&ch.parentCode===p.code&&!ch.archived&&ch.roomTypeIds.some(id=>!types.includes(id))))throw Error('rate_parent');
  if(p.parentCode){const parent=s.ratePlans.find(x=>x.propertyId===c.propertyId&&x.code===p.parentCode);if(types.some(id=>!parent.roomTypeIds.includes(id)))throw Error('rate_parent');}
  const inc=c.inclusions??[];if(!Array.isArray(inc)||inc.length>10)fail();
  const meals=new Set((s.directoryHistory||[]).filter(r=>r.propertyId===c.propertyId&&r.kind==='meal').map(r=>r.entryId));
  const inclusions=inc.map(x=>{if(!x||!meals.has(x.mealId)||!Number.isInteger(x.quantity)||x.quantity<1||x.quantity>20||!['guest','room'].includes(x.per))fail();return {mealId:x.mealId,quantity:x.quantity,per:x.per};});
  Object.assign(p,{name:c.name.trim(),roomTypeIds:[...types],cancellationPolicy:normalizePolicy(c.cancellationPolicy??p.cancellationPolicy),inclusions});
  return;
 }
 if(c.type==='rate_plan_save'){if(typeof c.code!=='string'||! /^[A-Za-z0-9]{1,8}$/.test(c.code)||typeof c.name!=='string'||!c.name.trim()||c.name.length>100)fail();const old=s.ratePlans.find(p=>p.propertyId===c.propertyId&&p.code===c.code);if(old)fail();let parent=null;if(c.parentCode){parent=s.ratePlans.find(p=>p.propertyId===c.propertyId&&p.code===c.parentCode&&p.kind==='independent'&&!p.archived);if(!parent||types.some(id=>!parent.roomTypeIds.includes(id)))throw Error('rate_parent');if(!['delta','percent'].includes(c.adjustmentMode)||!Number.isSafeInteger(c.adjustment)||Math.abs(c.adjustment)>100000000||c.adjustmentMode==='percent'&&c.adjustment< -10000)fail();}s.ratePlans.push({propertyId:c.propertyId,code:c.code,name:c.name.trim(),roomTypeIds:[...types],kind:parent?'derived':'independent',cancellationPolicy:normalizePolicy(c.cancellationPolicy??parent?.cancellationPolicy),...(parent?{parentCode:parent.code,adjustmentMode:c.adjustmentMode,adjustment:c.adjustment}:{})});refreshDerived(s,c);return;}
 fail();
}

// A first price does not imply a change to every unchanged stay restriction.
export function rateItemChanged(before,after,key){
 const defaults={sale:'open',minStay:0,maxStay:0,cta:false,ctd:false};
 if(!after||!(key==='amount'||Object.hasOwn(defaults,key)))return false;
 return (before?.[key]??defaults[key])!==(after[key]??defaults[key]);
}

const cellKey=r=>JSON.stringify([r.planCode,r.roomTypeId,r.date]);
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
 for(const key of ['minStay','maxStay'])if(c[key]!==undefined&&(!Number.isInteger(c[key])||c[key]<0||c[key]>366))fail();
 for(const key of ['cta','ctd'])if(c[key]!==undefined&&typeof c[key]!=='boolean')fail();
 if(!['unchanged','open','closed'].includes(c.sale??'unchanged'))fail();
 const types=new Set(s.roomTypes.filter(t=>t.propertyId===propertyId&&!t.archived).map(t=>t.id));
 const plans=(s.ratePlans||[]).filter(p=>p.propertyId===propertyId&&!p.archived);
 const byKey=new Map((s.rateCells||[]).filter(r=>r.propertyId===propertyId).map(r=>[cellKey(r),r]));
 const changes=[],children=[],seen=new Set();
 for(const target of targets){
  if(!target||typeof target!=='object')fail();
  const {planCode,roomTypeId,amount}=target,key=JSON.stringify([planCode,roomTypeId]);
  if(!types.has(roomTypeId)||seen.has(key))fail();
  seen.add(key);
  const plan=plans.find(p=>p.code===planCode);
  if(!plan||!plan.roomTypeIds.includes(roomTypeId))throw Error('rate_plan');
  if(plan.kind!=='independent')throw Error('rate_derived');
  const derived=plans.filter(p=>p.kind==='derived'&&p.parentCode===planCode&&p.roomTypeIds.includes(roomTypeId));
  for(const date of dates){
   const before=byKey.get(cellKey({planCode,roomTypeId,date}))??null;
   const after={propertyId,planCode,roomTypeId,date,amount:adjusted(before?.amount,mode,amount),
    sale:c.sale==='unchanged'||!c.sale?(before?.sale||'open'):c.sale};
   for(const k of ['minStay','maxStay','cta','ctd'])after[k]=c[k]??before?.[k]??(k==='cta'||k==='ctd'?false:0);
   if(after.minStay&&after.maxStay&&after.minStay>after.maxStay)fail();
   changes.push({priceMode:mode,adjustment:amount,before,after});
   for(const child of derived){
    const next={...after,planCode:child.code,amount:adjusted(after.amount,child.adjustmentMode,child.adjustment)};
    const prev=byKey.get(cellKey(next))??null;
    if(prev&&['amount','sale','minStay','maxStay','cta','ctd'].every(k=>!rateItemChanged(prev,next,k)))continue;
    children.push({priceMode:'derived',parentCode:planCode,before:prev,after:next});
   }
  }
 }
 return changes.concat(children);
}

// Default price of a plan on a date. Room types can carry a default per weekday
// (reference: 房间设置 默认价格 一…日); weekdayAmounts is indexed Monday=0 … Sunday=6.
export function planDefaultAmount(plan,date){
 const w=plan?.weekdayAmounts;if(Array.isArray(w)&&w.length===7&&date){const d=(new Date(date+'T00:00:00Z').getUTCDay()+6)%7;if(Number.isSafeInteger(w[d]))return w[d];}
 return Number.isSafeInteger(plan?.defaultAmount)?plan.defaultAmount:null;
}
export function quoteRateStay(state,propertyId,stay){
 if(!stay.ratePlanCode)return stay;
 const fail=code=>{throw Error(code);};const plan=(state.ratePlans||[]).find(p=>p.propertyId===propertyId&&p.code===stay.ratePlanCode&&p.roomTypeIds.includes(stay.roomTypeId));if(!plan||plan.archived)fail('rate_plan');
 const dates=rateDates([{from:stay.start,to:stay.end}],[1,2,3,4,5,6,7]);if(dates.length<2||dates.at(-1)!==stay.end)fail('rate_dates');dates.pop();
 const cell=date=>(state.rateCells||[]).find(r=>r.propertyId===propertyId&&r.planCode===plan.code&&r.roomTypeId===stay.roomTypeId&&r.date===date)??(planDefaultAmount(plan,date)!==null?{date,amount:planDefaultAmount(plan,date),sale:'open',minStay:0,maxStay:0,cta:false,ctd:false}:undefined);
 const rows=dates.map(cell);if(rows.some(r=>!r))fail('rate_missing');if(rows.some(r=>r.sale==='closed'))fail('rate_closed');if(rows[0].cta)fail('rate_arrival');if(cell(stay.end)?.ctd)fail('rate_departure');if(rows[0].minStay&&dates.length<rows[0].minStay||rows[0].maxStay&&dates.length>rows[0].maxStay)fail('rate_length');
 return {...stay,cancellationPolicy:normalizePolicy(plan.cancellationPolicy),nightly:rows[0].amount,nightlyRates:rows.map(r=>({date:r.date,amount:r.amount}))};
}

function refreshDerived(s,c){for(const p of s.ratePlans.filter(p=>p.propertyId===c.propertyId&&p.code===c.code&&p.kind==='derived'&&!p.archived))for(const base of s.rateCells.filter(r=>r.propertyId===c.propertyId&&r.planCode===p.parentCode&&p.roomTypeIds.includes(r.roomTypeId))){const amount=p.adjustmentMode==='delta'?base.amount+p.adjustment:Number((BigInt(base.amount)*BigInt(10000+p.adjustment)+5000n)/10000n);if(!Number.isSafeInteger(amount)||amount<0||amount>100000000)fail();const after={...base,planCode:p.code,amount};const i=s.rateCells.findIndex(r=>r.propertyId===c.propertyId&&r.planCode===p.code&&r.roomTypeId===base.roomTypeId&&r.date===base.date);const before=i<0?null:structuredClone(s.rateCells[i]);if(JSON.stringify(before)===JSON.stringify(after))continue;if(i<0)s.rateCells.push(after);else s.rateCells[i]=after;s.rateChanges.push({propertyId:c.propertyId,batchId:c.id,at:c.at,actor:c.actor,priceMode:'derived',parentCode:p.parentCode,before,after:structuredClone(after)});}}
