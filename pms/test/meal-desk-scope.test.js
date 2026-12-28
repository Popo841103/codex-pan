import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {Store} from '../server/store.js';
import {localDay,addDays} from '../src/dashboard.js';
import {mealEntitlements} from '../src/demo-store.js';

const kl='TEST-KL',pg='TEST-PG';
const denied={status:403,message:'room_type_scope'},forbidden={status:403,message:'forbidden'};
const redeem=entitlementId=>({type:'meal_redeem',entitlementId,quantity:1});

function setup(t){
  const store=new Store(':memory:');
  t.after(()=>store.close());
  store.seedTestProperties();
  const create=(username,role)=>store.createUser({username,password:randomUUID(),role,propertyIds:[kl,pg]});
  const admin=create('test-meal-admin','admin'),staff=create('test-meal-desk','operations');
  const request=(command,propertyId=kl)=>({key:randomUUID(),command:{...command,propertyId},
    expectedRevision:store.read(admin).revisions[propertyId]});
  const send=(user,command,propertyId)=>store.command(user,request(command,propertyId));
  const units=store.read(admin).resources;
  const [room,bed,other]=[kl+'-R1',kl+'-B1',pg+'-B1'].map(id=>units.find(r=>r.id===id));
  const allow=unit=>{
    const role=send(admin,{type:'role_save',name:'TEST '+unit.id,actions:['checkin'],roomTypeIds:[unit.roomTypeId]});
    send(admin,{type:'member_save',username:staff.username,propertyRoles:{[kl]:role.id}});
  };
  allow(room);
  const date=localDay(new Date()),end=addDays(date,1);
  function reserve(resources){
    const propertyId=resources[0].propertyId;
    const {id}=send(admin,{type:'create_reservation',date,guest:'TEST meal',source:'direct',bookingKind:'individual',
      companyName:'',mode:'reserve',autoAssign:false,stays:resources.map(r=>({
        productId:r.productId,roomTypeId:r.roomTypeId,resourceId:r.id,gender:r.gender,
        start:date,end,nightly:10000,adults:1,children:0,infants:0,
        occupants:[{name:'TEST '+r.label,gender:r.gender}]
      }))},propertyId);
    const mealId=send(admin,{type:'directory_entry_save',kind:'meal',name:'TEST breakfast',unitAmount:900},propertyId).id;
    return store.read(admin).reservations.find(r=>r.id===id).stayIds.map(orderId=>{
      const grant={type:'meal_grant',orderId,mealId,usageDate:date,quantity:3};
      return {grant,id:send(admin,grant,propertyId).id};
    });
  }
  return {store,staff,admin,send,request,allow,room,bed,other,reserve};
}

test('a mixed reservation permits redemption only for the visible stay, independent of optional form fields',t=>{
  const {store,staff,admin,send,room,bed,reserve}=setup(t);
  const [visible,hidden]=reserve([room,bed]);
  const before=store.read(admin);
  assert.deepEqual(mealEntitlements(store.read(staff),kl).map(e=>e.id),[visible.id]);
  assert.throws(()=>send(staff,redeem(hidden.id)),denied);
  assert.throws(()=>send(staff,{...redeem(hidden.id),orderId:visible.grant.orderId,resourceId:room.id}),denied);
  assert.deepEqual(store.read(admin),before);
  send(staff,redeem(visible.id));
  const after=store.read(admin);
  assert.deepEqual(mealEntitlements(after,kl).map(e=>e.remaining),[2,3]);
  assert.deepEqual(after.orders,before.orders);
  assert.deepEqual(after.reservations,before.reservations);
});

test('a receipt is replayable after a room-type change, while a new request checks the live scope',t=>{
  const {store,staff,admin,send,request,allow,room,bed,reserve}=setup(t);
  const [visible,hidden]=reserve([room,bed]);
  const original=request(redeem(visible.id));
  const result=store.command(staff,original);
  allow(bed);
  const before=store.read(admin);
  const replay=store.command(staff,original);
  assert.equal(replay.id,result.id);
  assert.equal(replay.replayed,true);
  assert.throws(()=>send(staff,redeem(visible.id)),denied);
  assert.deepEqual(store.read(admin),before);
  send(staff,redeem(hidden.id));
  assert.deepEqual(mealEntitlements(store.read(admin),kl).map(e=>e.remaining),[2,2]);
});

test('the same staff member needs check-in rights for redemption and cannot grant or reverse meals',t=>{
  const {store,staff,admin,send,request,room,reserve}=setup(t);
  const [meal]=reserve([room]);
  const original=request(redeem(meal.id));
  const {id}=store.command(staff,original);
  const reverse={type:'meal_reverse',redemptionId:id,reason:'TEST correction'};
  assert.throws(()=>send(staff,meal.grant),forbidden);
  assert.throws(()=>send(staff,reverse),forbidden);
  send(admin,{type:'member_save',username:staff.username,propertyRoles:{[kl]:'viewer'}});
  assert.throws(()=>store.command(staff,original),forbidden);
  assert.throws(()=>send(staff,redeem(meal.id)),forbidden);
  send(admin,reverse);
  assert.equal(mealEntitlements(store.read(admin),kl)[0].remaining,3);
});

test('meal grants must belong to the selected property, with independent rights at a second desk',t=>{
  const {store,staff,admin,send,room,other,reserve}=setup(t);
  const [local]=reserve([room]),[away]=reserve([other]);
  const before=store.read(admin);
  assert.throws(()=>send(staff,redeem(away.id),kl),denied);
  assert.throws(()=>send(staff,redeem(local.id),pg),{status:400,message:'scope'});
  assert.deepEqual(store.read(admin),before);
  send(staff,redeem(away.id),pg);
  assert.equal(mealEntitlements(store.read(admin),pg)[0].remaining,2);
  assert.equal(mealEntitlements(store.read(admin),kl)[0].remaining,3);
});
