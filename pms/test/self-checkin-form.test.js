// 自助入住设置：入住人登记表单字段（关闭 / 可选 / 必填）与入住指引提前可看小时数。
import test from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes,randomUUID} from 'node:crypto';
import {Store} from '../server/store.js';
const pid='TEST-KL',day='2027-01-10',end='2027-01-12';
const req=(type,command={},revision=0)=>({key:randomUUID(),expectedRevision:revision,command:{type,propertyId:pid,...command}});
test('登记表单按设置收取国籍、生日、性别、邮箱、电话；入住指引到点才显示',()=>{
 let now=Date.parse('2027-01-09T00:00:00Z');
 const store=new Store(':memory:',{selfCheckin:{key:randomBytes(32),clock:()=>now,accessProvider:{status:()=>({provider:'TEST_ONLY',connected:false,tested:false})}}});store.seedTestProperties();
 try{
  const user=role=>store.createUser({username:'t-'+role+'-'+randomUUID().slice(0,6),password:'test-password-only',role,propertyIds:[pid]});
  const admin=user('admin'),ops=user('operations');
  const parent=store.command(ops,req('create_reservation',{date:day,guest:'TEST payer',bookingKind:'individual',source:'booking',mode:'reserve',autoAssign:true,stays:[{productId:'room',roomTypeId:'TEST-KL-legacy-room-any',gender:'any',start:day,end,nightly:10000,adults:1,children:0,infants:0,occupants:[{name:'',gender:'any'}]}]}));
  const order=store.read(ops).orders.find(o=>o.reservationId===parent.id);
  assert.throws(()=>store.checkin.command(admin,req('sc_policy_save',{enabled:true,requirePayment:false,requiredDeposit:0,registrationMode:'all',instructions:'x',fields:{shoeSize:'required'}})),/checkin_input/);
  store.checkin.command(admin,req('sc_policy_save',{enabled:true,requirePayment:false,requiredDeposit:0,registrationMode:'all',instructions:'Door code at reception',fields:{nationality:'required',birthDate:'optional',email:'required'},instructionsLeadHours:2}));
  const p=store.checkin.read(admin,pid).policy;
  assert.deepEqual(p.fields,{nationality:'required',birthDate:'optional',gender:'off',email:'required',phone:'off'});assert.equal(p.instructionsLeadHours,2);
  // A later save without the new keys keeps them.
  store.checkin.command(admin,req('sc_policy_save',{enabled:true,requirePayment:false,requiredDeposit:0,registrationMode:'all',instructions:'Door code at reception'},1));
  assert.equal(store.checkin.read(admin,pid).policy.fields.email,'required');
  const invite=store.checkin.command(ops,req('sc_invite',{orderId:order.id}));
  const base={name:'TEST guest',documentType:'passport',documentNumber:'TESTP998877'};
  assert.throws(()=>store.checkin.register(invite.token,{revision:1,consent:true,people:[{...base,email:'a@example.com'}]}),/checkin_field_nationality/);
  assert.throws(()=>store.checkin.register(invite.token,{revision:1,consent:true,people:[{...base,nationality:'MY',email:'bad'}]}),/checkin_field_email/);
  const s=store.checkin.register(invite.token,{revision:1,consent:true,people:[{...base,nationality:'MY',email:'a@example.com',phone:'ignored when off'}]});
  assert.deepEqual(s.fields.email,'required');
  // Check-in 15:00 Malaysia = 07:00 UTC on 2027-01-10; two hours earlier = 05:00 UTC.
  assert.equal(s.instructionsFrom,'2027-01-10T05:00:00.000Z');
 }finally{store.close();}
});
