import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {seed,apply,preview,folio} from '../src/demo-store.js';
import {Store} from '../server/store.js';
import {localDay} from '../src/dashboard.js';
import {roomMovementLog,cancellationPenaltyDetail,parityReport} from '../src/financial-reports.js';

const propertyId='TEST-KL',day='2028-02-29',end='2028-03-01';
const cmd=(type,fields={})=>({type,propertyId,id:randomUUID(),date:day,at:day+'T05:00:00Z',actor:'TEST cancel',...fields});
const room=n=>({productId:'room',roomTypeId:propertyId+'-legacy-room-any',resourceId:propertyId+'-R'+n,
  gender:'any',start:day,end,adults:1,children:0,infants:0,occupants:[{name:'TEST person',gender:'any'}],nightly:10000*n});
const parent=(stays=[room(1),room(2),room(3)])=>cmd('create_reservation',{guest:'TEST owner',bookingKind:'individual',source:'direct',autoAssign:false,mode:'reserve',stays});
const batch=(orderIds,extra={})=>cmd('cancel',{orderId:orderIds[0],orderIds,finalCharge:1234,reason:'TEST changed itinerary',...extra});
const initial=()=>apply(apply(seed(),cmd('business_date_init')),parent());
const report={propertyId,from:day,to:day};
function unchanged(s,c,reason){
  const prior=structuredClone(s);
  assert.throws(()=>apply(s,c),reason);
  assert.deepEqual(s,prior);
}
test('two of three stays cancel together, fee once in selection order, no automatic refund or deposit change',()=>{
  let s=initial();
  const [a,b,c]=s.reservations[0].stayIds;
  s=apply(s,cmd('payment',{orderId:a,kind:'deposit_in',amount:350,method:'cash'}));
  s=apply(s,cmd('payment',{orderId:c,kind:'payment',amount:3800,method:'card'}));
  const before=structuredClone(s),command=batch([c,a]),after=apply(s,command);
  assert.deepEqual(s,before);
  assert.deepEqual(after.orders.map(o=>o.status),['cancelled','confirmed','cancelled']);
  assert.deepEqual(after.orders[1],s.orders[1]);
  assert.equal(folio(after.orders[0]).deposit,350);
  assert.equal(folio(after.orders[2]).due,-2566);
  assert.deepEqual(after.orders.map(o=>o.transactions),s.orders.map(o=>o.transactions));
  assert.deepEqual(preview(after,propertyId).map(r=>r.demandId),[b]);
  const events=after.audit.filter(a=>a.type==='cancel');
  assert.equal(events.length,2);
  assert.equal(new Set(events.map(e=>e.id)).size,2);
  assert.deepEqual(events.map(e=>[e.orderId,e.stayChange.before.charge,e.stayChange.after.finalCharge]),[[c,30000,1234],[a,10000,0]]);
  assert(events.every(e=>e.at===command.at&&e.actor===command.actor&&e.cancelBatchId===command.id));
  const detail=cancellationPenaltyDetail(after,report);
  assert.equal(detail.total,1234);
  assert.equal(detail.count,2);
  assert(detail.rows.every(r=>r.actor===command.actor));
  assert.equal(roomMovementLog(after,report).counts.cancel,2);
  for(const kind of ['managerBusiness','shiftAccrual']){
    const reception=parityReport(after,{...report,kind,section:'reception'}).rows.filter(r=>r.kind==='reception:cancel');
    assert.equal(reception.length,2);
  }
});

test('another property with the same stay ID cannot block cancellation or supply the restored snapshot',()=>{
  const s=initial(),[a,b]=s.reservations[0].stayIds;
  const outside={...s.orders[1],propertyId:'TEST-PG',resourceId:'TEST-PG-R1',roomTypeId:'TEST-PG-legacy-room-any',
    external:{externalId:'TEST-PG'},status:'cancelled',finalCharge:7100};
  s.orders.unshift(outside);
  const both=apply(s,batch([a,b]));
  const after=apply(both,cmd('restore_cancel',{orderId:b}));
  assert.deepEqual(after.orders[0],outside);
  assert.equal(after.orders[2].status,'confirmed');
  assert.equal(after.audit[0].stayChange.after.resourceId,'TEST-KL-R2');
  assert.equal(after.audit[0].stayChange.after.charge,20000);
});

test('second stay blockers reject all changes, including the first fee',()=>{
  for(const [fields,reason] of [
    [{folioClosed:true},/folio_closed/],[{splitBills:[{}]},/bill_state/],
    [{status:'checked_in'},/state/],[{status:'cancelled'},/state/],
    [{external:{externalId:'TEST'}},/external_locked/],[{start:'2028-02-28'},/audited/],
    [{reservationId:'foreign'},/scope/],[{propertyId:'TEST-PG'},/scope/]
  ]){
    const s=initial();
    Object.assign(s.orders[1],fields);
    unchanged(s,batch(s.reservations[0].stayIds.slice(0,2)),reason);
  }
});
test('reject malformed selections and unrelated stays even within one property',()=>{
  const s=apply(initial(),parent([room(4)]));
  const [a,b]=s.reservations[0].stayIds;
  for(const orderIds of [null,[],[a],[a,a],[a,'missing'],[a,s.orders.at(-1).id],[b,a],[a,{id:b}],a]){
    unchanged(s,batch([a,b],{orderIds}),/input|scope/);
  }
  s.reservations[0].stayIds.splice(1,1);
  unchanged(s,batch([a,b]),/scope/);
});
test('existing single cancellation stays single and zero-penalty reversal only restores the requested stay',()=>{
  const s=initial(),[a,b,c]=s.reservations[0].stayIds;
  const one=apply(s,cmd('cancel',{orderId:a,reason:'TEST single',finalCharge:0}));
  assert.equal(one.audit[0].cancelBatchId,undefined);
  const both=apply(one,batch([b,c]));
  assert.throws(()=>apply(both,cmd('restore_cancel',{orderId:b})),/bill_state/);
  const restored=apply(both,cmd('restore_cancel',{orderId:c}));
  assert.deepEqual(restored.orders.map(o=>o.status),['cancelled','cancelled','confirmed']);
  assert.equal(cancellationPenaltyDetail(restored,report).total,1234);
});

function shared(t){
  const store=new Store(':memory:');t.after(()=>store.close());store.seedTestProperties();
  const make=role=>store.createUser({username:'TEST-cancel-'+role,password:randomUUID(),role,propertyIds:[propertyId]});
  const admin=make('admin'),read=()=>store.read(admin);
  const request=command=>({key:randomUUID(),expectedRevision:read().revisions[propertyId],command});
  const submit=c=>store.command(admin,request(c));
  submit(cmd('business_date_init'));
  return {store,admin,read,request,submit,make};
}
// Inert database fixtures only. No invitation, document, link or device is issued.
function grantsFixture(t){
  const fixture=shared(t),{store,submit,admin,read}=fixture;
  submit(parent());
  const stays=read().reservations[0].stayIds,now=Date.parse(day+'T08:00:00Z');
  store.checkin.clock=()=>now;
  store.checkin.command(admin,{key:randomUUID(),expectedRevision:0,command:cmd('sc_policy_save',{
    enabled:true,requirePayment:false,requiredDeposit:0,registrationMode:'all'})});
  const insert=(id,orderId,expiry=now+60000)=>store.db.prepare(
    "INSERT INTO sc_grants(id,property_id,order_id,creator_id,token_hash,code_hash,expires_at,status,revision,review,created_at) VALUES(?,?,?,?,?,?,?,'active',3,'unsubmitted',?)"
  ).run(id,propertyId,orderId,admin.id,'inert-'+id,'unused-'+id,expiry,new Date(now).toISOString());
  const get=id=>store.checkin.grant(id,propertyId);
  const logs=()=>store.db.prepare("SELECT grant_id,actor_id,action FROM sc_audit WHERE grant_id IS NOT NULL ORDER BY grant_id").all();
  return {...fixture,stays,insert,get,logs,now};
}
test('cancelling two stays retires only their prior registrations once, even after a restore',t=>{
  const {store,admin,submit,request,stays:[a,b,c],insert,get,logs}=grantsFixture(t);
  insert('first',a);insert('other',b);insert('last',c);
  store.checkin.valid(get('last'));
  const req=request(batch([a,c]));
  store.command(admin,req);
  assert(store.command(admin,req).replayed);
  submit(cmd('restore_cancel',{orderId:c}));
  for(const id of ['first','last']){
    const row=get(id);
    assert.throws(()=>store.checkin.valid(row),/checkin_unavailable/);
    assert.equal(row.status,'revoked');
    assert.equal(row.revision,4);
  }
  assert.equal(get('other').revision,3);
  store.checkin.valid(get('other'));
  assert.deepEqual(logs().map(r=>[r.grant_id,r.actor_id,r.action]),['first','last'].map(id=>[id,admin.id,'sc_revoke']));
});
test('a cancelled legacy stay cannot reactivate an earlier registration on restore, and desk checks reject expired grants',t=>{
  const {store,admin,submit,stays:[a,b],insert,get,logs,now}=grantsFixture(t);
  submit(cmd('cancel',{orderId:a,reason:'TEST legacy',finalCharge:0}));
  insert('old',a);insert('expired',b,now);
  submit(cmd('restore_cancel',{orderId:a}));
  for(const id of ['old','expired']){
    const grant=get(id);
    assert.throws(()=>store.checkin.valid(grant),/checkin_unavailable/);
    const view=store.checkin.read(admin,propertyId).grants.find(g=>g.id===id);
    assert.equal(view.checkinReady,false);
    assert(view.reasons.includes('checkin_unavailable'));
    assert.throws(()=>store.checkin.command(admin,{key:randomUUID(),expectedRevision:grant.revision,
      command:cmd('sc_checkin',{grantId:id})}),/checkin_unavailable/);
  }
  assert.equal(get('expired').revision,3);
  assert.equal(logs().length,1);
});
test('a rejected cancellation preserves registrations even on a late audit write failure',t=>{
  const {store,submit,read,stays:[a,b],insert,get,logs}=grantsFixture(t);
  insert('first',a);insert('second',b);
  const before=read();
  store.db.exec("CREATE TRIGGER test_cancel_error BEFORE INSERT ON audit BEGIN SELECT RAISE(ABORT,'TEST late failure'); END");
  assert.throws(()=>submit(batch([a,b])),/TEST late failure/);
  assert.deepEqual(read().revisions,before.revisions);
  assert.deepEqual(read().orders,before.orders);
  for(const id of ['first','second']){
    assert.equal(get(id).revision,3);
    store.checkin.valid(get(id));
  }
  assert.equal(logs().length,0);
});
test('SQLite emits per-stay history in one revision, preserves idempotency and rejects stale or altered retries',t=>{
  const {store,admin,read,submit,request}=shared(t);
  submit(parent());
  const before=read(),[a,b,c]=before.reservations[0].stayIds;
  const req=request(batch([a,c])),result=store.command(admin,req);
  assert.equal(result.revision,req.expectedRevision+1);
  assert.deepEqual(store.command(admin,req),{...result,replayed:true});
  assert.throws(()=>store.command(admin,{...req,command:{...req.command,orderIds:[a,b]}}),/idempotency_mismatch/);
  assert.throws(()=>store.command(admin,{...req,key:randomUUID()}),/stale_revision/);
  const after=read(),events=after.audit.filter(a=>a.type==='cancel');
  assert.equal(events.length,2);
  assert(events.every(e=>e.revision===result.revision&&e.cancelBatchId===result.id&&e.actor===admin.username));
  assert.deepEqual(new Set(events.map(e=>e.id)),new Set(after.receptionHistory.filter(r=>r.type==='cancel').map(r=>r.id)));
  assert.deepEqual(after.orders[1],before.orders[1]);
  const history=q=>store.auditHistory(admin,{propertyId,revision:result.revision,...q}).items.filter(e=>e.type==='cancel');
  for(const orderId of [a,c])assert.equal(history({kind:'stay',orderId}).length,1);
  assert.equal(history({kind:'stay',orderId:b}).length,0);
  assert.equal(history({kind:'reservation',orderId:b}).length,2);
  const date=localDay(events[0].at);
  const movement=history({kind:'movement',from:date,to:date});
  assert.deepEqual(movement.map(e=>[e.orderId,e.stayChange.after.finalCharge]),[[a,1234],[c,0]]);
  assert.equal(history({kind:'reception',from:day,to:day}).length,2);
});
test('SQLite checks all selected room permissions before accepting a batch; hidden stays remain hidden',t=>{
  const {store,admin,read,submit,request,make}=shared(t);
  const limited=make('viewer');
  const bed=read().resources.find(r=>r.productId==='bed');
  submit(parent([room(1),{...room(2),productId:'bed',roomTypeId:bed.roomTypeId,resourceId:bed.id,gender:bed.gender,
    occupants:[{name:'TEST person',gender:bed.gender}]}]));
  const role=submit(cmd('role_save',{name:'TEST rooms only',actions:['cancel'],roomTypeIds:[room(1).roomTypeId]}));
  submit(cmd('member_save',{username:limited.username,propertyRoles:{[propertyId]:role.id}}));
  const before=read(),[a,b]=before.reservations[0].stayIds,req=request(batch([a,b]));
  assert.throws(()=>store.command(limited,req),/room_type_scope/);
  assert.deepEqual(read().orders,before.orders);
  assert.deepEqual(read().audit,before.audit);
  assert.deepEqual(read().revisions,before.revisions);
  const saved=store.command(admin,req),visible=store.read(limited);
  assert.equal(visible.orders.length,1);
  const logs=visible.audit.filter(a=>a.type==='cancel');
  assert.equal(logs.length,1);
  assert.equal(logs[0].orderId,a);
  assert(!JSON.stringify(logs).includes(b));
  assert.throws(()=>store.auditHistory(limited,{propertyId,revision:saved.revision,kind:'stay',orderId:b}),/not_found/);
});
