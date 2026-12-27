import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {Store} from '../server/store.js';
import {roomMovementLog,parityReport} from '../src/financial-reports.js';

const propertyId='TEST-KL',other='TEST-PG',day='2027-02-01',previous='2027-01-31';
const at='2027-01-31T16:00:00.000Z',earlier='2027-01-31T15:59:59.999Z';
function fixture(t){
  const store=new Store(':memory:');t.after(()=>store.close());store.seedTestProperties();
  const user=(username,role,propertyIds)=>store.createUser({username,role,password:randomUUID(),propertyIds});
  const boss=user('test-event-admin','admin',[propertyId,other]),staff=user('test-event-staff','viewer',[propertyId]);
  const rev=()=>store.db.prepare('SELECT revision FROM properties WHERE id=?').get(propertyId).revision;
  const cmd=command=>store.command(boss,{command:{propertyId,...command},key:randomUUID(),expectedRevision:rev()});
  const {id:stay}=cmd({type:'create',productId:'room',guest:'TEST room',resourceId:'TEST-KL-R1',roomTypeId:'TEST-KL-legacy-room-any',gender:'any',nightly:3500,start:day,end:'2027-02-02'});
  const {id:bed}=cmd({type:'create',productId:'bed',guest:'TEST bed',resourceId:'TEST-KL-B1',roomTypeId:'TEST-KL-legacy-bed-female',gender:'female',nightly:1000,start:day,end:'2027-02-02'});
  const role=cmd({type:'role_save',name:'TEST rooms',actions:['edit'],roomTypeIds:['TEST-KL-legacy-room-any']});
  cmd({type:'member_save',username:staff.username,propertyRoles:{[propertyId]:role.id}});
  const put=store.db.prepare('INSERT INTO audit VALUES(?,?,?,?,?,?,?)');
  const add=(id,kind,fields={},time=at,pid=propertyId)=>put.run(id,pid,boss.id,kind,time,rev(),JSON.stringify(fields));
  const page=(kind,args={},actor=staff)=>store.auditHistory(actor,{propertyId,kind,revision:String(rev()),...args});
  return {store,boss,staff,cmd,rev,stay,bed,add,page};
}

test('date range uses Malaysian operation days and stable pages after role and property filtering',t=>{
  const {store,staff,boss,stay,bed,rev,add,page}=fixture(t);
  const event=orderId=>({orderId,stayChange:{before:{start:previous},after:{start:day},reason:'TEST dates'},memoChange:'not needed'});
  add('midnight-minus','edit',event(stay),earlier);
  for(let i=0;i<211;i++){
    add('movement-'+i,'edit',event(stay));add('excluded-'+i,'edit',event(bed));
  }
  for(let i=0;i<510;i++)add('unrelated-'+i,'memo_save',{memoChange:'unrelated'},'2027-02-04T00:00:00.000Z');
  add('foreign','edit',event(stay),at,other);
  const before=store.read(boss),limited=store.read(staff);
  assert.equal(limited.audit.length,500);assert.equal(limited.auditTruncated,true);
  assert.deepEqual(limited.roomScopeLimited,[propertyId]);
  assert(!limited.audit.some(a=>a.id.startsWith('movement-')));
  const q={from:day,to:day},all=[];
  let cursor;
  do{
    const batch=page('movement',{...q,cursor});
    assert.equal(batch.revision,rev());assert(batch.items.length<=100);
    all.push(...batch.items);cursor=batch.nextCursor;
    assert(all.length<=211);
  }while(cursor);
  assert.deepEqual(all.map(a=>a.id),Array.from({length:211},(_,i)=>'movement-'+(210-i)));
  assert(!JSON.stringify(all).includes('not needed'));
  const report=roomMovementLog({...limited,audit:all},{propertyId,...q});
  assert.equal(report.counts.date_change,211);
  assert.deepEqual(page('movement',{from:previous,to:previous}).items.map(r=>r.id),['midnight-minus']);
  assert.deepEqual(store.read(boss),before);
});

test('bounded history validates requests, rereads role and revision and does not disclose inaccessible cursor records',t=>{
  const {store,boss,staff,cmd,rev,stay,bed,add,page}=fixture(t);
  const initial=rev();
  add('hidden','clean',{resourceId:'TEST-KL-B1'});
  add('foreign','clean',{resourceId:'TEST-PG-R1'},at,other);
  add('ok','clean',{resourceId:'TEST-KL-R1',memoChange:{text:'TEST unrelated'}});
  assert.deepEqual(page('roomStatus').items.map(x=>x.id),['ok']);
  assert.equal(JSON.stringify(page('roomStatus')).includes('unrelated'),false);
  assert.throws(()=>page('stay',{orderId:bed}),e=>e.status===404);
  assert.throws(()=>page('reservation',{orderId:bed}),e=>e.status===404);
  assert(page('stay',{orderId:stay}).items.length);
  for(const args of [{kind:'unknown'},{kind:'movement'},{kind:'stay'},{revision:'1.5'},{cursor:'hidden'},{cursor:'foreign'},{cursor:'bad'},{from:day,to:previous},{from:day,to:'2027-02-30'}]){
    assert.throws(()=>page('roomStatus',args),e=>e.status===400);
  }
  assert.throws(()=>page('property',{propertyId:other}),e=>e.status===403);
  assert.equal(page('roomStatus',{},boss).items.length,2);
  cmd({type:'memo_save',text:'TEST next revision'});
  assert.throws(()=>page('property',{revision:String(initial)}),e=>e.status===409);
  store.db.prepare('DELETE FROM user_properties WHERE user_id=? AND property_id=?').run(staff.id,propertyId);
  assert.throws(()=>page('roomStatus'),e=>e.status===403);
});

test('history returns only fields needed for each view, resolves multi-stay changes and preserves date bases',t=>{
  const {store,staff,boss,stay,bed,add,page}=fixture(t);
  add('partial','box_stays',{stayIds:[bed,stay],inventoryChange:{before:[{id:bed},{id:stay}],after:[{id:bed},{id:stay}],reason:'private batch'}});
  add('private','memo_save',{memoChange:{text:'TEST memo'}});
  add('late','undo_checkout',{postingBusinessDate:previous,orderId:stay,reason:'TEST reversal'});
  add('other','undo_checkout',{postingBusinessDate:previous,orderId:bed});
  add('undated','reopen_folio',{orderId:stay});
  add('cut','commission_save',{orderId:stay,commissionChange:{before:null,after:{amount:520}},fields:['private']});
  const audit=page('property').items;
  assert(!JSON.stringify(audit).includes('TEST memo'));
  assert(!JSON.stringify(audit).includes('private batch'));
  assert(!JSON.stringify(audit).includes(bed));
  assert(page('stay',{orderId:stay}).items.some(x=>x.id==='partial'));
  assert(!JSON.stringify(page('reservation',{orderId:stay})).includes(bed));
  assert.equal(page('commission',{},boss).items[0].commissionChange.after.amount,520);
  const query={from:previous,to:previous};
  assert.deepEqual(page('reception',query).items.map(r=>r.id),['late']);
  assert.equal(page('reception',{from:day,to:day}).items.length,0);
  assert.deepEqual(page('finance',{from:day,to:day}).items.map(r=>r.id),['undated']);
  const state=store.read(staff);
  const report=parityReport({...state,audit:page('finance',query).items},{kind:'financeChanges',propertyId,...query,businessDate:day});
  assert.deepEqual(report.rows.map(r=>[r.kind,r.reason]),[['undo_checkout','TEST reversal']]);
});

test('financial changes keep refunds and undo rows in the same stay scope and leave unattributed changes at property level',()=>{
  const stay=(id,source,status,roomTypeId)=>({id,propertyId,source,status,roomTypeId,transactions:[
    {kind:'refund',amount:25,businessDate:day,at,method:'cash'}
  ]});
  const state={orders:[stay('A','direct','checked_in','room'),stay('B','booking','confirmed','bed')],
    audit:['A','B',null].map(orderId=>({orderId,propertyId,type:'reopen_folio',at})),
    operationsHistory:[{propertyId,type:'cash_note_void',at},{propertyId,type:'meal_reverse',orderId:'B',at}]};
  const rows=opt=>parityReport(state,{kind:'financeChanges',propertyId,from:day,to:day,...opt}).rows;
  assert.equal(rows({}).length,7);
  assert.deepEqual(rows({roomTypeId:'room'}).map(r=>r.orderId),['A','A']);
  assert.deepEqual(rows({source:'booking'}).map(r=>r.orderId),['B','B','B']);
  assert.deepEqual(rows({status:'confirmed'}).map(r=>r.orderId),['B','B','B']);
  assert.equal(rows({source:'direct',roomTypeId:'bed'}).length,0);
  assert.equal(rows({method:'cash'}).length,2);
});
