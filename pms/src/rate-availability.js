import {preview} from './demo-store.js';import {upgradeCatalog,saleResources} from './catalog.js';import {InventoryConflict} from './inventory.js';
export function rateAvailability(input,propertyId,roomTypeId,day,businessDate){
  const valid=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s+'T00:00:00Z'))&&new Date(s+'T00:00:00Z').toISOString().slice(0,10)===s;
  if(!valid(day)||!valid(businessDate))throw Error('rate_dates');
  const scoped=input.sharedAvailability?.find(r=>r.propertyId===propertyId&&r.roomTypeId===roomTypeId&&r.start<=day&&day<r.end);
  if(scoped)return scoped.counts.findLast(c=>c.since<=businessDate).free;
  const s=upgradeCatalog(input),type=s.roomTypes.find(t=>t.propertyId===propertyId&&t.id===roomTypeId&&!t.archived);
  if(!type)throw Error('scope');
  const end=new Date(Date.parse(day+'T00:00:00Z')+86400000).toISOString().slice(0,10);
  const overdue=o=>o.propertyId===propertyId&&o.end<=businessDate&&o.end<=day;
  for(const o of s.orders.filter(o=>o.status==='checked_in'&&overdue(o))){
    const resource=s.resources.find(r=>r.propertyId===propertyId&&r.id===o.resourceId);
    if(resource)s.blocks.push({id:'rate-overdue-'+o.id,propertyId,atoms:[...resource.atoms],start:day,end});
  }
  for(const slot of s.sharedOccupancy||[]){
    if(slot.inHouse&&overdue(slot))s.blocks.push({propertyId,atoms:slot.atoms,start:day,end});
  }
  let low=0,high=saleResources(s,propertyId).filter(r=>r.roomTypeId===roomTypeId).length;
  while(low<high){
    const n=Math.ceil((low+high)/2),trial=structuredClone(s);
    for(let i=0;i<n;i++)trial.orders.push({id:'rate-preview-'+i,propertyId,productId:type.productId,roomTypeId,gender:type.gender,start:day,end,status:'confirmed',resourceId:null});
    try{preview(trial,propertyId);low=n;}catch(e){if(!(e instanceof InventoryConflict))throw e;high=n-1;}
  }
  return low;
}
