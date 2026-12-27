import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {Store} from '../server/store.js';

test('night audit, imports and handover setup are property-wide even if the role has each grant',t=>{
  const {store,admin,desk,deny}=setup(t),before=store.read(admin);
  const view=store.read(desk);
  assert.equal(view.nightAudits[0].reason,undefined);
  assert.equal(view.nightAudits[0].businessDate,'2027-01-31');
  for(const type of ['night_audit','night_audit_handle_all','night_audit_undo','night_audit_batch',
    'shift_save','shift_delete','shift_mode_save','business_date_init','import_batch','import_rollback']){
    deny(type,{});
  }
  assert.deepEqual(store.read(admin),before);
});

test('manual notes require a visible room for limited staff, including voids and history',t=>{
  const {store,admin,desk,send,deny}=setup(t);
  send('directory_entry_save',{kind:'noteItem',name:'TEST service',direction:'income',active:true});
  const itemId=store.read(admin).directoryHistory.find(r=>r.kind==='noteItem').entryId;
  const fields={itemId,date:'2027-02-01',method:'cash',direction:'income',amount:400};
  const note=send('cash_note',{...fields,note:'TEST unassigned cash'});
  const bed=send('cash_note',{...fields,resourceId:'TEST-KL-B1',note:'TEST other cash'});
  deny('cash_note',fields);
  for(const noteId of [note.id,bed.id])deny('cash_note_void',{noteId,reason:'TEST'});
  const own=send('cash_note',{...fields,resourceId:'TEST-KL-R1',note:'TEST own cash'},desk);
  send('cash_note_void',{noteId:own.id,reason:'TEST void'},desk);
  const view=store.read(desk);
  assert.doesNotMatch(JSON.stringify(view),/TEST unassigned cash|TEST other cash/);
  assert.match(JSON.stringify(view),/TEST own cash/);
  assert.deepEqual(view.operationsHistory.filter(r=>r.type.startsWith('cash_note')).map(r=>r.type),['cash_note','cash_note_void']);
  const page=store.auditHistory(desk,{propertyId,kind:'property',revision:view.revisions[propertyId]});
  assert.deepEqual(page.items.filter(r=>r.type==='cash_note').map(r=>r.id),[own.id]);
  assert.equal(store.read(admin).operationsHistory.filter(r=>r.type==='cash_note').length,3);
});
const propertyId='TEST-KL',month='2027-01';
const actions=['ar_report_view','ar_account_save','ar_post','ar_undo_post','ar_adjust','ar_undo_adjust',
  'ar_write_off','ar_undo_write_off','ar_transfer','ar_close_month','commission_save','commission_close_month',
  'night_audit','night_audit_handle_all','business_date_init','shift_save','shift_delete','shift_mode_save',
  'shift_handover','cash_variance_approve','payment'];

function setup(t){
  const store=new Store(':memory:');
  t.after(()=>store.close());
  store.seedTestProperties();
  const user=(username,role)=>store.createUser({username,password:randomUUID(),role,propertyIds:[propertyId,'TEST-PG']});
  const admin=user('scope-admin','admin'),desk=user('scope-desk','viewer');
  const send=(type,fields,actor=admin)=>store.command(actor,{key:randomUUID(),
    expectedRevision:store.read(admin).revisions[propertyId],command:{propertyId,type,...fields}});
  const units=store.read(admin).resources;
  const [room,bed]=['TEST-KL-R1','TEST-KL-B1'].map(id=>units.find(r=>r.id===id));
  const role=send('role_save',{name:'Room accounts',actions,roomTypeIds:[room.roomTypeId]});
  send('member_save',{username:desk.username,propertyRoles:{[propertyId]:role.id}});
  send('business_date_init',{date:'2027-01-31'});
  send('shift_mode_save',{mode:'shift_person'});
  send('shift_save',{name:'Morning',start:'07:00',end:'15:00'});
  const stay=(unit,nightly)=>send('create',{guest:'TEST '+unit.id,source:'booking',
    productId:unit.productId,roomTypeId:unit.roomTypeId,resourceId:unit.id,gender:unit.gender,
    start:'2027-01-30',end:'2027-01-31',nightly}).id;
  const visible=stay(room,8000),hidden=stay(bed,9000);
  const from=new Date(Date.now()-60000).toISOString();
  send('payment',{orderId:hidden,kind:'payment',method:'cash',amount:2100});
  send('payment',{orderId:visible,kind:'payment',method:'cash',amount:1000});
  const accountId=send('ar_account_save',{name:'TEST private company'}).id;
  const itemId=send('ar_post',{orderId:hidden,accountId,dueDate:'2027-02-01'}).id;
  send('commission_save',{orderId:hidden,amount:1500,reference:'TEST hidden invoice',settled:true});
  send('commission_save',{orderId:visible,amount:300,reference:'TEST visible invoice',settled:true},desk);
  const shift={shiftTypeId:'shift-morning',from,to:new Date(Date.now()+60000).toISOString(),countedCash:3200};
  const handoverId=send('shift_handover',{...shift,note:'TEST private cash note'}).id;
  send('night_audit',{force:true,reason:'TEST synthetic'});
  const close=()=>{
    send('commission_close_month',{month});
    const periodId=send('ar_close_month',{month}).id;
    return {periodId,accountId,itemId,direction:'credit',amount:500,reason:'TEST private correction'};
  };
  const approval={handoverId,reason:'TEST private cash variance'};
  const deny=(type,fields)=>assert.throws(()=>send(type,fields,desk),{status:403,message:'room_type_scope'},type);
  return {store,user,admin,desk,visible,hidden,accountId,itemId,shift,approval,send,close,deny};
}

test('room-scoped accounts omit property ledgers and cash snapshots but retain shift windows and visible commissions',t=>{
  const {store,admin,desk,visible,hidden,accountId,itemId,approval,send,close}=setup(t);
  send('ar_close_month',close());
  send('cash_variance_approve',approval);
  const original=store.read(admin),state=store.read(desk);
  assert.equal(original.arItems.find(i=>i.id===itemId).open,6400);
  assert.equal(original.commissionPeriods[0].total,1800);
  assert.equal(original.handovers[0].summary.net,3100);
  assert.equal(original.handovers[0].cashCount.variance,100);
  assert.deepEqual(state.orders.map(o=>o.id),[visible]);
  assert.equal(state.orders[0].transactions[0].amount,1000);
  for(const field of ['arAccounts','arItems','arEvents','arPeriods','commissionPeriods']){
    assert.ok(original[field].length,field);
    assert.deepEqual(state[field],[],field);
  }
  assert.equal(state.handovers.length,1);
  for(const key of ['propertyId','shiftTypeId','shiftName','businessDate','from','to','at','actor','operator']){
    assert.ok(original.handovers[0][key],key);
    assert.equal(state.handovers[0][key],original.handovers[0][key],key);
  }
  for(const key of ['summary','cashCount','note'])assert.equal(state.handovers[0][key],undefined,key);
  for(const key of ['arCorrection','arPeriod','commissionPeriod','handoverCash','variance']){
    assert.ok(original.audit.some(a=>a[key]!=null),key);
    assert.ok(!state.audit.some(a=>a[key]!=null),key);
  }
  const history=store.auditHistory(desk,{propertyId,kind:'commission',revision:state.revisions[propertyId]});
  assert.deepEqual(history.items.map(a=>a.orderId),[visible]);
  assert.equal(history.items[0].commissionChange.after.amount,300);
  assert.ok(state.audit.some(a=>a.orderId===visible&&a.commissionChange?.after?.reference==='TEST visible invoice'));
  const serialized=JSON.stringify([state,history]);
  for(const marker of [hidden,accountId,itemId,'TEST hidden invoice','TEST private company',
    'TEST private cash note',approval.reason,'TEST private correction'])assert.ok(!serialized.includes(marker),marker);
  assert.deepEqual(store.read(admin),original,'scoping must not modify the stored snapshots');
});

test('room-scoped grants cannot write property accounts, close months, approve cash or correct even a visible commission',t=>{
  const {store,admin,desk,visible,hidden,accountId,itemId,shift,approval,send,close,deny}=setup(t);
  const targetId=send('ar_account_save',{name:'TEST other account'}).id;
  const reason='TEST correction';
  const before=store.read(admin);
  deny('ar_write_off',{accountId,amount:1500,method:'cash'});
  deny('ar_write_off',{accountId,amount:1500,method:'cash',allocations:[{itemId,amount:1500}]});
  deny('ar_account_save',{name:'TEST account'});
  deny('ar_post',{accountId,orderId:visible,dueDate:'2027-02-02'});
  deny('ar_undo_post',{accountId,itemId,reason});
  deny('ar_transfer',{accountId,itemId,targetId,reason});
  deny('ar_close_month',{month});
  deny('commission_close_month',{month});
  deny('commission_save',{orderId:hidden,amount:1600,reference:'TEST other invoice',settled:true});
  deny('shift_handover',shift);
  deny('cash_variance_approve',approval);
  assert.deepEqual(store.read(admin),before);
  const correction=close();
  const adjustment={accountId,direction:'debit',amount:500,dueDate:'2027-02-03',reason};
  const adjustmentId=send('ar_adjust',adjustment).id;
  const receiptId=send('ar_write_off',{accountId,method:'cash',amount:500}).id;
  const closed=store.read(admin);
  deny('ar_adjust',adjustment);
  deny('ar_undo_adjust',{accountId,adjustmentId,reason});
  deny('ar_undo_write_off',{accountId,receiptId,reason});
  deny('ar_close_month',correction);
  const invoice={orderId:visible,amount:250,reference:'TEST credit',settled:true,correction:true,note:reason};
  deny('commission_save',invoice);
  assert.deepEqual(store.read(admin),closed);
  send('commission_save',invoice);
  assert.equal(store.read(admin).orders.find(o=>o.id===visible).commissionCorrections[0].amount,-50);
  assert.equal(store.read(desk).orders.find(o=>o.id===visible).commission.amount,300);
});

test('AR correction details require report access even without a room restriction',t=>{
  const {store,user,admin,send,close}=setup(t);
  const viewer=user('scope-viewer','viewer'),finance=user('scope-finance','finance');
  const correction=close();
  send('ar_close_month',correction);
  const original=store.read(admin),limited=store.read(viewer),allowed=store.read(finance);
  assert.deepEqual(limited.arItems,[]);
  assert.ok(!limited.audit.some(a=>a.arCorrection));
  assert.ok(!JSON.stringify(limited.audit).includes(correction.reason));
  assert.equal(allowed.audit.find(a=>a.arCorrection).arCorrection.amount,-500);
  for(const key of ['arAccounts','arItems','arEvents','arPeriods','commissionPeriods','handovers']){
    assert.deepEqual(allowed[key],original[key],key);
  }
});

test('a room restriction in one property does not revoke finance access in another',t=>{
  const {store,desk,send,deny}=setup(t);
  const other='TEST-PG';
  send('member_save',{username:desk.username,propertyRoles:{[other]:'finance'}});
  const account=store.command(desk,{key:randomUUID(),expectedRevision:store.read(desk).revisions[other],
    command:{propertyId:other,type:'ar_account_save',name:'TEST PG account'}});
  const state=store.read(desk);
  assert.deepEqual(state.arAccounts.map(a=>a.id),[account.id]);
  assert.deepEqual(state.roomScopeLimited,[propertyId]);
  deny('ar_account_save',{name:'TEST KL account'});
});
