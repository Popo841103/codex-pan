import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {apply,seed,folio,assignmentChoices,unitOn} from '../src/demo-store.js';
import {Store} from '../server/store.js';
import {roomMovementLog} from '../src/financial-reports.js';
import {localDay} from '../src/dashboard.js';

const propertyId='TEST-KL',first='TEST-KL-R1',later='TEST-KL-R2',target='TEST-KL-R3',last='TEST-KL-R4';
const start='2028-02-28',second='2028-02-29',third='2028-03-01',end='2028-03-02';
const booking={productId:'room',gender:'any',start,end,guest:'TEST move',nightly:6500};
const at=(state,type,fields={})=>apply(state,{type,id:randomUUID(),orderId:'stay',date:start,
  at:start+'T07:00:00Z',propertyId,...fields});
const stay=state=>state.orders.find(o=>o.propertyId===propertyId&&o.id==='stay');
const room=(state,id)=>state.resources.find(o=>o.propertyId===propertyId&&o.id===id);
const move=(state,resourceId,day=start)=>at(state,'assign',{resourceId,date:day,fromDate:day,reason:'TEST immediate'});
const prepared=()=>{
  let s=at(seed(),'create',{id:'stay',resourceId:first,...booking});
  s=at(s,'assign',{resourceId:later,fromDate:second,reason:'TEST booked'});
  s=at(s,'assign',{resourceId:last,fromDate:third,reason:'TEST final'});
  s=at(s,'checkin');
  return at(s,'payment',{kind:'deposit_in',amount:5000,method:'cash'});
};
const movement=(state,date)=>roomMovementLog(state,{propertyId,from:date,to:date}).rows.find(row=>row.movement==='in_house_room_change');

test('an in-house move vacates the actual room for the operating day, not a later reservation segment',()=>{
  for(const [date,occupied,expected] of [[start,first,'R01'],[second,later,'R02'],[third,last,'R04']]){
    const s=prepared();
    s.resources.unshift({...room(s,occupied),propertyId:'TEST-PG',label:'TEST other'});
    assert.equal(unitOn(stay(s),date),occupied);
    const original=structuredClone(s);
    const n=move(s,target,date),o=stay(n);
    assert.deepEqual(s,original);
    assert.equal(n.resources[0].cleaning,'clean','same id at other property unaffected');
    for(const id of [first,later,last,target])assert.equal(room(n,id).cleaning,id===occupied?'dirty':'clean',id);
    assert.equal(unitOn(o,date),target);
    assert.deepEqual(o.history.at(-1),{from:occupied,to:target,fromDate:date,reason:'TEST immediate',at:start+'T07:00:00Z'});
    assert.deepEqual(o.history.slice(0,-1),stay(s).history);
    assert.deepEqual(folio(o),folio(stay(s)));
    assert.deepEqual(o.transactions,stay(s).transactions);
    assert.equal(n.audit[0].stayChange.before.resourceId,last,'preserve booked assignment in raw snapshot');
    assert.deepEqual(n.audit[0].stayChange.before.roomSegments,stay(s).roomSegments);
    const row=movement(n,start);
    assert.deepEqual([row.beforeRoom,row.afterRoom,row.beforeCharge,row.afterCharge],[expected,'R03',19500,19500]);
  }
});

test('keeping the occupied room removes a later plan without dirtying either room',()=>{
  const s=prepared();
  assert.equal(assignmentChoices(s,propertyId,'stay',start,start).choices.find(r=>r.id===first).reason,'');
  const n=move(s,first);
  assert.equal(stay(n).resourceId,first);
  assert.equal(stay(n).roomSegments,undefined);
  assert.deepEqual(n.resources,s.resources);
  assert.equal(stay(n).history.at(-1).from,last,'only the booked assignment was replaced');
  assert.deepEqual(folio(stay(n)),folio(stay(s)));
  assert.throws(()=>move(s,last),/state/,'an unchanged final assignment remains invalid');
});

test('historical moves without an occupied-room snapshot still use the recorded resource',()=>{
  const s=prepared();
  s.audit=[{type:'assign',at:start+'T03:00:00Z',propertyId,orderId:'stay',stayChange:{
    before:{status:'checked_in',roomSegments:stay(s).roomSegments,resourceId:last},
    after:{status:'checked_in',resourceId:target}
  }}];
  assert.equal(movement(s,start).beforeRoom,'R04');
});

test('shared stay and paginated movements agree without exposing out-of-scope room history',t=>{
  const store=new Store(':memory:');
  t.after(()=>store.close());
  store.seedTestProperties();
  const account=(username,role)=>store.createUser({username,role,password:randomUUID(),propertyIds:[propertyId]});
  const admin=account('test-move-admin','admin'),staff=account('test-move-desk','viewer');
  const read=actor=>store.read(actor||admin);
  const revision=()=>read().revisions[propertyId];
  const request=(type,fields)=>({key:randomUUID(),expectedRevision:revision(),command:{type,date:start,propertyId,...fields}});
  const run=(type,fields)=>store.command(admin,request(type,fields));
  const roomTypeId=run('room_type_save',{productId:'room',names:{zh:'测试',en:'Test type',ms:'Ujian'},gender:'any',maxGuests:2,defaultRate:6500}).id;
  run('physical_room_save',{roomTypeId,kind:'room',label:'TEST A',floor:'TEST level'});
  const special=read().resources.find(r=>r.roomTypeId===roomTypeId).id;
  const role=run('role_save',{name:'TEST room role',actions:['assign'],roomTypeIds:[room(read(),first).roomTypeId]});
  run('member_save',{username:staff.username,propertyRoles:{[propertyId]:role.id}});
  const orderId=run('create',{...booking,resourceId:special}).id;
  run('assign',{orderId,resourceId:later,fromDate:second,reason:'TEST future move'});
  run('checkin',{orderId});
  const cmd=request('assign',{orderId,resourceId:target,fromDate:start,reason:'TEST leave special'});
  store.command(admin,cmd);
  assert.equal(store.command(admin,cmd).replayed,true);
  const after=read(),audit=after.audit.find(r=>r.stayChange?.reason==='TEST leave special');
  const date=localDay(audit.at);
  const history=actor=>store.auditHistory(actor,{kind:'movement',propertyId,from:date,to:date,revision:String(revision())}).items;
  for(const source of [after,{...after,audit:history(admin)}]){
    const row=movement(source,date);
    assert.deepEqual([row.beforeRoom,row.afterRoom],['TEST A','R03']);
  }
  assert.equal(room(after,special).cleaning,'dirty');
  assert.equal(room(after,later).cleaning,'clean');
  assert.equal(audit.stayChange.before.resourceId,later);
  assert.equal(audit.stayChange.before.occupiedResourceId,special);
  const limited=read(staff),visible=limited.orders.find(o=>o.id===orderId);
  assert(visible,'the new room is within scope');
  assert.equal(visible.resourceId,target);
  for(const scope of [visible,limited.audit,history(staff)]){
    const data=JSON.stringify(scope);
    assert(!data.includes(special));
    assert(!data.includes('TEST leave special'));
  }
  assert.deepEqual(read().orders,after.orders);
});
