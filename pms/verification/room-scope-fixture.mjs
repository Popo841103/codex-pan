// Isolated fixtures for the shared Chromium service and the offline Edge document.
import {randomUUID} from 'node:crypto';
import assert from 'node:assert/strict';
import {Store} from '../server/store.js';
export function mixedRoomFixture(store,admin,start,end){
  const propertyId='TEST-KL',username='test-scope-review',password=randomUUID();
  const command=data=>store.command(admin,{key:randomUUID(),expectedRevision:store.read(admin).revisions[propertyId],command:{propertyId,...data}});
  const resource=id=>store.read(admin).resources.find(x=>x.id===propertyId+'-'+id);
  const role=command({type:'role_save',name:'TEST room access',actions:['create','settle_reservation'],roomTypeIds:[resource('R2').roomTypeId]});
  const staff=store.createUser({username,password,role:'viewer',propertyIds:[propertyId]});
  command({type:'member_save',username,propertyRoles:{[propertyId]:role.id}});
  const stays=['R2','B1','R3'].map((id,i)=>{
    const r=resource(id);
    return {resourceId:r.id,roomTypeId:r.roomTypeId,productId:r.productId,gender:r.gender,start,end,nightly:[8000,7325,9550][i],
      occupants:[{name:'TEST '+id,gender:r.gender}]};
  });
  const parent=command({type:'create_reservation',guest:'TEST Mixed',date:start,bookingKind:'individual',autoAssign:false,
    mode:'reserve',source:'direct',stays,reminders:[]});
  const data=store.read(staff);
  const reservation=data.reservations.find(r=>r.id===parent.id);
  assert.equal(reservation.partialScope,true);
  assert.equal(reservation.stayIds.length,2);
  const orders=data.orders.filter(o=>o.reservationId===parent.id);
  assert.equal(orders.length,2);
  assert.equal(store.read(admin).reservations.find(r=>r.id===parent.id).stayIds.length,3);
  return {username,password,reservation,orders};
}
export function offlineRoomFixture(){
  const store=new Store(':memory:');
  try{
    store.seedTestProperties();
    const admin=store.createUser({username:'test-review-admin',password:randomUUID(),role:'admin',propertyIds:['TEST-KL']});
    const {reservation,orders}=mixedRoomFixture(store,admin,'2029-02-10','2029-02-11');
    // Embed only the synthetic read projection. Never include the test login.
    return {reservation,orders};
  }finally{store.close();}
}
