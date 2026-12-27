import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {Store} from '../server/store.js';
import {corporateBalance,customerLinks,directoryEntries,folio} from '../src/demo-store.js';
import {parityReport} from '../src/financial-reports.js';

const kl='TEST-KL',pg='TEST-PG',start='2027-02-01',end='2027-02-02';
const report=(state,kind)=>parityReport(state,{propertyId:kl,from:start,to:end,kind}).rows;
function setup(t){
  const store=new Store(':memory:');
  t.after(()=>store.close());
  store.seedTestProperties();
  const user=(username,role)=>store.createUser({username,password:randomUUID(),role,propertyIds:[kl,pg]});
  const admin=user('directory-admin','admin'),desk=user('directory-desk','viewer');
  const send=(command,actor=admin,propertyId=kl,key=randomUUID())=>store.command(actor,{
    key,expectedRevision:store.read(admin).revisions[propertyId],command:{propertyId,...command}
  });
  const [room,bed]=['TEST-KL-R1','TEST-KL-B1'].map(id=>store.read(admin).resources.find(r=>r.id===id));
  const role=send({type:'role_save',name:'TEST room cashier',actions:['room_type_save','payment','business_date_init'],roomTypeIds:[room.roomTypeId]});
  const restrict=()=>send({type:'member_save',username:desk.username,propertyRoles:{[kl]:role.id}});
  restrict();
  send({type:'business_date_init',date:start});
  const stay=({id,gender,roomTypeId,productId})=>send({type:'create',guest:'TEST '+id,
    resourceId:id,gender,roomTypeId,productId,start,end,nightly:8000}).id;
  const entry=(kind,name,fields={},propertyId=kl)=>send({type:'directory_entry_save',kind,name,
    ...(kind==='customer'?{active:true}:{}),...fields},admin,propertyId).id;
  const link=(orderId,customerId,companyId,reason)=>{
    send({type:'customer_link',orderId,customerId,reason});
    send({type:'corporate_link',orderId,companyId,reason});
  };
  return {store,admin,desk,send,visible:stay(room),hidden:stay(bed),entry,link,restrict};
}

function excludes(state,...markers){
  const json=JSON.stringify(state);
  for(const marker of markers)assert.ok(!json.includes(marker),'out-of-scope value returned: '+marker);
}

test('limited directory and profile reports use explicit visible links, keeping local tags and other memberships',t=>{
  const {store,admin,desk,send,visible,hidden,entry,link}=setup(t);
  const customer=entry('customer','TEST same name',{phone:'visible-phone'});
  const company=entry('corporate','TEST visible company',{contact:'visible-contact'});
  const other=entry('customer','TEST same name',{phone:'private-phone'});
  const firm=entry('corporate','TEST private firm',{contact:'private-contact'});
  const single=entry('customer','TEST unlinked',{email:'unlinked@example.test'});
  const independent=entry('corporate','TEST standalone',{phone:'standalone-phone'});
  const foreign=entry('customer','TEST second property',{phone:'pg-phone'},pg);
  link(visible,customer,company,'visible binding');
  link(hidden,other,firm,'private binding');
  const tag=entry('tag','TEST guest tag');
  for(const orderId of [visible,hidden])send({type:'customer_tag_set',tagId:tag,active:true,orderId});
  const original=store.read(admin),state=store.read(desk);
  assert.deepEqual(directoryEntries(state,kl,'customer').map(r=>r.entryId),[customer]);
  assert.deepEqual(directoryEntries(state,kl,'corporate').map(r=>r.contact),['visible-contact']);
  assert.deepEqual(directoryEntries(state,pg,'customer').map(r=>r.entryId),[foreign]);
  assert.deepEqual(report(state,'customerProfiles').map(r=>[r.phone,r.stays]),[['visible-phone',visible]]);
  assert.deepEqual(report(state,'customerDetails').map(r=>r.tags),['TEST guest tag']);
  assert.deepEqual(state.customerTagHistory.map(r=>r.orderId),[visible]);
  assert.ok(state.audit.some(a=>a.directoryChange?.entryId===company));
  excludes(state,hidden,other,firm,single,independent,'private-phone','private-contact','private binding',
    'unlinked@example.test','standalone-phone');
  assert.throws(()=>send({type:'customer_link',orderId:visible,customerId:foreign,reason:'TEST'}),{message:'scope'});
  assert.throws(()=>send({type:'customer_link',orderId:visible,customerId:customer,reason:'TEST'},desk),{status:403,message:'forbidden'});
  assert.deepEqual(store.read(admin),original);
});

test('unlinking or relinking removes stale directory versions and link snapshots without changing administrator history',t=>{
  const {store,admin,desk,entry,link,visible,hidden}=setup(t);
  const customer=entry('customer','TEST shared',{phone:'old-phone'});
  const company=entry('corporate','TEST old name',{contact:'old-contact'});
  link(hidden,customer,company,'private-only reason');
  link(visible,customer,company,'former reason');
  entry('customer','TEST shared',{entryId:customer,phone:'new-phone'});
  entry('corporate','TEST new name',{entryId:company,contact:'new-contact'});
  const shared=store.read(desk);
  assert.deepEqual(report(shared,'customerProfiles').map(r=>[r.phone,r.stays]),[['new-phone',visible]]);
  assert.deepEqual(directoryEntries(shared,kl,'corporate').map(r=>r.contact),['new-contact']);
  excludes(shared,hidden,'private-only reason','old-phone','old-contact');
  link(visible,'',null,'unlinked');
  const unlinked=store.read(desk);
  assert.ok(!customerLinks(unlinked,kl).get(visible));
  excludes(unlinked,customer,company,'TEST old name','former reason','new-phone','new-contact');
  const replacement=entry('customer','TEST shared',{phone:'different-phone'});
  const next=entry('corporate','TEST replacement');
  link(visible,replacement,next,'new association');
  const state=store.read(desk);
  assert.equal(customerLinks(state,kl).get(visible),replacement);
  assert.deepEqual(directoryEntries(state,kl,'corporate').map(r=>r.entryId),[next]);
  excludes(state,customer,company,'former reason','old-contact','new-contact','new-phone');
  const full=store.read(admin);
  assert.ok(full.audit.some(a=>a.directoryChange?.phone==='old-phone'));
  assert.ok(full.deskHistory.some(r=>r.companyName==='TEST old name'));
  assert.equal(customerLinks(full,kl).get(hidden),customer);
});

test('visible contact details do not disclose the property AR reference in the directory or its audit',t=>{
  const {store,admin,desk,send,visible,entry}=setup(t);
  const arAccountId=send({type:'ar_account_save',name:'TEST receivables'}).id;
  const companyId=entry('corporate','TEST company',{arAccountId,contact:'TEST contact'});
  send({type:'corporate_link',orderId:visible,companyId,reason:'TEST now visible'});
  const select=state=>[
    directoryEntries(state,kl,'corporate')[0],
    state.audit.find(a=>a.directoryChange?.entryId===companyId)?.directoryChange
  ];
  for(const row of select(store.read(desk))){
    assert.equal(row.contact,'TEST contact');
    assert.ok(!Object.hasOwn(row,'arAccountId'));
  }
  for(const row of select(store.read(admin)))assert.equal(row.arAccountId,arAccountId);
});

test('scoped folios keep posted corporate amounts but exclude property top-ups, refunds and unrelated company IDs',t=>{
  const {store,admin,desk,send,visible,hidden,entry}=setup(t);
  const corporateId=entry('corporate','TEST private issuer',{contact:'issuer-contact'});
  send({type:'corporate_link',orderId:hidden,companyId:corporateId,reason:'TEST'});
  send({type:'corporate_topup',corporateId,method:'cash',amount:10000,note:'private-credit'});
  send({type:'corporate_topup_refund',corporateId,method:'bank',amount:1000,note:'private-refund'});
  const pay={type:'payment',method:'corporate',corporateId,kind:'payment'};
  send({...pay,orderId:hidden,amount:4000});
  send({...pay,orderId:visible,amount:800});
  send({...pay,orderId:visible,kind:'refund',amount:100});
  const state=store.read(desk);
  assert.equal(folio(state.orders[0]).paid,700);
  assert.deepEqual(state.orders[0].transactions.map(r=>[r.kind,r.method,r.amount]),
    [['payment','corporate',800],['refund','corporate',100]]);
  excludes(state,hidden,corporateId,'issuer-contact','corporate_topup','private-credit','private-refund');
  send({type:'corporate_link',orderId:visible,companyId:corporateId,reason:'TEST now visible'});
  const linked=store.read(desk);
  assert.equal(directoryEntries(linked,kl,'corporate')[0].entryId,corporateId);
  excludes(linked,hidden,'corporate_topup','private-credit','private-refund');
  assert.equal(folio(linked.orders[0]).paid,700);
  assert.equal(corporateBalance(linked,kl,corporateId),null);
  assert.deepEqual(report(linked,'corporateDeductions'),[]);
  assert.equal(corporateBalance(store.read(admin),kl,corporateId),4300);
});

test('room-limited cashiers cannot change whole-property stored value even via quick entries or replay',t=>{
  const {store,admin,desk,send,visible,entry,restrict}=setup(t);
  const corporateId=entry('corporate','TEST credit');
  send({type:'corporate_link',orderId:visible,companyId:corporateId,reason:'TEST linked'});
  const topup={type:'corporate_topup',corporateId,method:'cash',amount:500};
  const pay={type:'payment',orderId:visible,corporateId,method:'corporate',amount:50,kind:'payment'};
  const categoryId=entry('quickCategory','TEST quick',{direction:'payment',active:true});
  send({type:'member_save',username:desk.username,propertyRoles:{[kl]:'finance'}});
  const key=randomUUID();
  send(topup,desk,kl,key);
  send(pay,admin);
  restrict();
  const before=store.read(admin);
  const denied={status:403,message:'room_type_scope'};
  for(const command of [topup,{...topup,type:'corporate_topup_refund'},pay,{...pay,kind:'refund'},
    {...pay,type:'quick_entry',categoryId,note:'TEST payment'},
    {type:'import_batch',kind:'bookings',importId:'test-import',part:1,parts:1,fileName:'TEST.csv',
      rows:[{row:1,commands:[{...pay,id:'test-import-payment'}]}]}]){
    assert.throws(()=>send(command,desk),denied,command.type);
  }
  assert.throws(()=>send(topup,desk,kl,key),denied);
  assert.deepEqual(store.read(admin),before);
  send({type:'payment',kind:'payment',orderId:visible,amount:300,method:'cash'},desk);
  assert.equal(folio(store.read(desk).orders[0]).paid,350);
  assert.equal(corporateBalance(store.read(admin),kl,corporateId),450);
});
