import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomBytes, randomUUID } from 'node:crypto';
import { Store } from '../server/store.js';
import { folio } from '../src/demo-store.js';
import { roomChargeDetail } from '../src/financial-reports.js';

const password=()=>randomBytes(20).toString('hex');
function fixture(t){
 const dir=mkdtempSync(join(tmpdir(),'jovian-audit-')),path=join(dir,'test.sqlite'),store=new Store(path);
 store.seedTestProperties();t.after(()=>{try{store.close();}catch{}rmSync(dir,{recursive:true,force:true});});
 const admin=store.createUser({username:'test-admin',password:password(),role:'admin',propertyIds:['TEST-KL','TEST-PG']});
 const ops=store.createUser({username:'test-ops',password:password(),role:'operations',propertyIds:['TEST-KL']});
 return {store,path,admin,ops};
}
const execute=(store,user,command,revision=0,key=randomUUID())=>store.command(user,{command,expectedRevision:revision,key});
const forbidden=e=>e.status===403&&e.message==='forbidden';

test('only an administrator can set the opening business date',t=>{
 const {store,admin,ops}=fixture(t);
 assert.throws(()=>execute(store,ops,{type:'business_date_init',propertyId:'TEST-KL',date:'2027-01-10'}),forbidden);
 const result=execute(store,admin,{type:'business_date_init',propertyId:'TEST-KL',date:'2027-01-10'});
 assert.equal(result.propertyId,'TEST-KL');
 assert.equal(store.read(admin).businessDates['TEST-KL'],'2027-01-10');
 assert.equal(store.read(admin).businessDates['TEST-PG'],null,'the other property is untouched');
});

test('business date and audit history survive closing and reopening the database',t=>{
 const {store,path,admin}=fixture(t);
 execute(store,admin,{type:'business_date_init',propertyId:'TEST-KL',date:'2027-01-10'});
 execute(store,admin,{type:'night_audit',propertyId:'TEST-KL'},1);
 const reader=new Store(path);
 try{
  const state=reader.read(admin);
  assert.equal(state.businessDates['TEST-KL'],'2027-01-11');
  assert.equal(state.nightAudits.length,1);
  assert.equal(state.nightAudits[0].businessDate,'2027-01-10');
  assert.equal(state.nightAudits[0].actor,'test-admin');
 }finally{reader.close();}
});

test('operations may run an audit but cannot override an audited night',t=>{
 const {store,admin,ops}=fixture(t);
 execute(store,admin,{type:'business_date_init',propertyId:'TEST-KL',date:'2027-01-10'});
 execute(store,admin,{type:'shift_save',propertyId:'TEST-KL',name:'Morning',start:'07:00',end:'15:00'},1);
 // An in-house stay spanning the audited night: checked in, so it raises no arrival exception.
 const order=execute(store,admin,{type:'create',propertyId:'TEST-KL',guest:'TEST Audit Guest',productId:'room',gender:'any',start:'2027-01-09',end:'2027-01-12',nightly:10000},2);
 execute(store,admin,{type:'assign',propertyId:'TEST-KL',orderId:order.id,resourceId:'TEST-KL-R1'},3);
 execute(store,admin,{type:'checkin',propertyId:'TEST-KL',orderId:order.id,date:'2027-01-10'},4);
 assert.throws(()=>execute(store,ops,{type:'business_date_init',propertyId:'TEST-KL',date:'2027-01-11'},5),forbidden);
 execute(store,ops,{type:'night_audit',propertyId:'TEST-KL'},5);
 const audited=execute(store,ops,{type:'night_audit',propertyId:'TEST-KL'},6);
 assert.equal(audited.revision,7);
 assert.equal(store.read(admin).businessDates['TEST-KL'],'2027-01-12');
 // An audited night can only be rewritten with the administrator override.
 assert.throws(()=>execute(store,ops,{type:'edit',propertyId:'TEST-KL',orderId:order.id,guest:'TEST Audit Guest',
  start:'2027-01-09',end:'2027-01-13',nightly:10000,source:'direct',auditOverride:true},7),forbidden);
 assert.throws(()=>execute(store,ops,{type:'edit',propertyId:'TEST-KL',orderId:order.id,guest:'TEST Audit Guest',
  start:'2027-01-09',end:'2027-01-11',nightly:10000,source:'direct'},7),e=>e.status===400&&e.message==='audited');
 const overridden=execute(store,admin,{type:'edit',propertyId:'TEST-KL',orderId:order.id,guest:'TEST Audit Guest',
  start:'2027-01-09',end:'2027-01-13',nightly:10000,source:'direct',auditOverride:true},7);
 assert.equal(overridden.revision,8);
 assert.equal(store.read(admin).orders.find(o=>o.id===order.id).end,'2027-01-13');
});

test('a forced audit past departure cannot reopen billed nights through a backdated early checkout',t=>{
 const {store,admin,ops}=fixture(t);
 const propertyId='TEST-KL',start='2028-02-28',early='2028-02-29',end='2028-03-01';
 const read=()=>store.read(admin);
 const send=(type,data={},user=admin)=>execute(store,user,{propertyId,date:start,type,...data},read().revisions[propertyId]);
 const roomTypeId=read().resources.find(r=>r.id===propertyId+'-R1').roomTypeId;
 send('business_date_init');
 send('rate_plan_save',{code:'STD',name:'Standard',roomTypeIds:[roomTypeId]});
 const price=amount=>send('rates_bulk_update',{planCode:'STD',roomTypeIds:[roomTypeId],amount,
   ranges:[{from:start,to:early}],weekdays:[1,2,3,4,5,6,7]});
 price(10000);
 // Each attempted early checkout would balance at its new price, so a balance
 // error must not mask a missing audit guard. All four stays keep their own bill.
 const choices=[['recompute',10000],['half',15000],['day',20000],['keep',20000]];
 const attempts=choices.map(([earlyChoice,amount],index)=>{
   const resourceId=propertyId+'-R'+(index+1);
   send('create_reservation',{guest:'TEST',bookingKind:'individual',source:'direct',mode:'reserve',autoAssign:false,
     stays:[{ratePlanCode:'STD',roomTypeId,resourceId,productId:'room',gender:'any',start,end,
       occupants:[{name:'TEST',gender:'any'}]}]});
   const orderId=read().orders.find(o=>o.resourceId===resourceId).id;
   send('checkin',{orderId});
   send('payment',{orderId,method:'cash',kind:'payment',amount});
   return {orderId,date:early,confirmed:true,earlyChoice};
 });
 const full=attempts.at(-1).orderId;
 send('payment',{orderId:full,method:'cash',kind:'deposit_in',amount:3000});
 price(17000);
 send('night_audit');
 send('night_audit',{date:early});
 assert.throws(()=>send('checkout',attempts[0],ops),/audited/);
 send('night_audit',{date:end,force:true,reason:'TEST overdue departure'});
 send('payment',{orderId:full,method:'cash',kind:'deposit_out',amount:3000},ops);
 const before=read();
 const rows=state=>roomChargeDetail(state,{propertyId,from:start,to:early}).rows.map(r=>[r.date,r.amount]);
 assert.deepEqual(rows(before),[start,early].flatMap(date=>choices.map(()=>[date,10000])));
 assert.throws(()=>send('checkout',{...attempts[0],auditOverride:true},ops),forbidden);
 for(const fields of attempts)assert.throws(()=>send('checkout',fields,ops),/audited/,fields.earlyChoice);
 assert.deepEqual(read(),before,'no change to nightly prices, payments, deposits, occupancy or audit');
 // Completing a paid stay on the current day does not change the audited dates.
 send('checkout',{orderId:full,date:before.businessDates[propertyId]},ops);
 const after=read(),paid=after.orders.find(o=>o.id===full);
 assert.equal(paid.status,'checked_out');
 assert.deepEqual(folio(paid),{nights:2,charge:20000,paid:20000,due:0,deposit:0});
 assert.deepEqual(rows(after),rows(before));
});

test('shift configuration is administrator-only while handover is available to operations',t=>{
 const {store,admin,ops}=fixture(t);
 execute(store,admin,{type:'business_date_init',propertyId:'TEST-KL',date:'2027-01-10'});
 assert.throws(()=>execute(store,ops,{type:'shift_save',propertyId:'TEST-KL',name:'Morning',start:'07:00',end:'15:00'},1),forbidden);
 execute(store,admin,{type:'shift_save',propertyId:'TEST-KL',name:'Morning',start:'07:00',end:'15:00'},1);
 const handed=execute(store,ops,{type:'shift_handover',propertyId:'TEST-KL',shiftTypeId:'shift-morning',
  from:'2027-01-10T07:00:00.000Z',to:'2027-01-10T15:00:00.000Z',note:''},2);
 assert.equal(handed.revision,3);
 const state=store.read(admin);
 assert.equal(state.handovers.length,1);
 assert.equal(state.handovers[0].actor,'test-ops');
 assert.equal(state.shiftTypes.length,1);
});

test('cross-property audit commands stay scoped to the authorized property',t=>{
 const {store,admin}=fixture(t);
 execute(store,admin,{type:'business_date_init',propertyId:'TEST-KL',date:'2027-01-10'});
 execute(store,admin,{type:'night_audit',propertyId:'TEST-KL'},1);
 const state=store.read(admin);
 assert.equal(state.businessDates['TEST-KL'],'2027-01-11');
 assert.equal(state.businessDates['TEST-PG'],null);
 assert.equal(state.nightAudits.filter(a=>a.propertyId==='TEST-PG').length,0);
});

test('the durable audit keeps who acted and what the stay looked like before and after',t=>{
 const {store,admin}=fixture(t);
 const created=execute(store,admin,{propertyId:'TEST-KL',type:'create',guest:'TEST moved',productId:'room',gender:'any',start:'2027-02-01',end:'2027-02-04',nightly:10000});
 execute(store,admin,{propertyId:'TEST-KL',type:'assign',orderId:created.id,resourceId:'TEST-KL-R3'},1);
 execute(store,admin,{propertyId:'TEST-KL',type:'edit',orderId:created.id,guest:'TEST moved',start:'2027-02-01',end:'2027-02-03',nightly:10000,source:'direct',notes:''},2);
 const entries=store.read(admin).audit.filter(a=>a.orderId===created.id);
 const byType=Object.fromEntries(entries.map(a=>[a.type,a]));
 assert.equal(byType.assign.stayChange.before.resourceId,null,'the stay had no unit before it was assigned');
 assert.equal(byType.assign.stayChange.after.resourceId,'TEST-KL-R3');
 assert.equal(byType.edit.stayChange.before.end,'2027-02-04','the departure date before the edit is kept');
 assert.equal(byType.edit.stayChange.after.end,'2027-02-03','and so is the one after it');
 assert.equal(byType.create.stayChange.before,null,'a new stay has no earlier state');
 assert.equal(byType.create.stayChange.after.end,'2027-02-04');
 assert.equal(byType.edit.actor,'test-admin','who made the change is recorded on the durable audit');
});
