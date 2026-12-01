// 角色房型范围: a custom role limited to some room types sees and changes only those.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {Store} from '../server/store.js';
const open=()=>{const store=new Store(':memory:');store.seedTestProperties();return store;};
const revision=(store,p)=>store.db.prepare('SELECT revision FROM properties WHERE id=?').get(p).revision;
const send=(store,user,command,propertyId='TEST-KL')=>store.command({id:user.id},{key:randomUUID(),expectedRevision:revision(store,propertyId),command:{propertyId,...command}});
const attempt=(store,user,command)=>{try{send(store,user,command);return null;}catch(e){return e.message||e.status;}};
const body=store=>JSON.parse(store.db.prepare("SELECT body FROM properties WHERE id='TEST-KL'").get().body);
test('角色可限定房型：只看到、只能操作所选房型；全部不勾 = 所有房型',()=>{
 const store=open();
 try{
  const admin=store.createUser({username:'admin-one',password:'x'.repeat(14),role:'admin',propertyIds:['TEST-KL','TEST-PG']});
  const b=body(store),roomType=b.resources.find(r=>r.id==='TEST-KL-R1').roomTypeId,bedType=b.resources.find(r=>r.productId==='bed').roomTypeId,bed=b.resources.find(r=>r.productId==='bed');
  assert.notEqual(roomType,bedType);
  assert.ok(attempt(store,admin,{type:'role_save',name:'Bad scope',actions:['create'],roomTypeIds:['nope']}));
  const role=send(store,admin,{type:'role_save',name:'Room desk',actions:['create','checkin','clean'],roomTypeIds:[roomType]});
  assert.deepEqual(role.roomTypeIds,[roomType]);
  send(store,admin,{type:'member_save',username:'desk-one',password:'y'.repeat(14),role:'viewer',propertyIds:['TEST-KL']});
  send(store,admin,{type:'member_save',username:'desk-one',propertyRoles:{'TEST-KL':role.id}});
  const desk=store.db.prepare("SELECT * FROM users WHERE username='desk-one'").get();
  const mk=(id,r)=>({type:'create',id,guest:'Synthetic '+id,productId:r.productId,gender:r.gender||'any',roomTypeId:r.roomTypeId,resourceId:r.id,start:'2027-01-10',end:'2027-01-12',nightly:10000});
  assert.equal(attempt(store,desk,mk('a',b.resources.find(r=>r.id==='TEST-KL-R1'))),null);
  assert.equal(attempt(store,desk,mk('b',bed)),'room_type_scope');
  assert.equal(attempt(store,desk,{type:'clean',resourceId:bed.id}),'room_type_scope');
  assert.equal(attempt(store,admin,mk('c',bed)),null,'admins are never limited');
  const seen=store.read({id:desk.id});
  assert.ok(seen.resources.every(r=>r.propertyId!=='TEST-KL'||r.roomTypeId===roomType));
  assert.ok(seen.roomTypes.filter(t=>t.propertyId==='TEST-KL').every(t=>t.id===roomType));
  assert.ok(!seen.orders.some(o=>o.guest==='Synthetic c'),'stays of other room types are hidden');
  assert.deepEqual(store.read({id:admin.id}).roles.find(r=>r.id===role.id).roomTypeIds,[roomType]);
  // Clearing the scope gives every room type back.
  send(store,admin,{type:'role_save',roleId:role.id,name:'Room desk',actions:['create','checkin','clean'],roomTypeIds:[]});
  assert.equal(attempt(store,desk,{type:'clean',resourceId:bed.id}),null);
 }finally{store.close();}
});
