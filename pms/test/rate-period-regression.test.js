import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {apply,seed} from '../src/demo-store.js';
import {Store} from '../server/store.js';
import {parityReport} from '../src/financial-reports.js';

const propertyId='TEST-KL',room='TEST-KL-legacy-room-any',bed='TEST-KL-legacy-bed-female';
const ranges=[
  {from:'2026-12-31',to:'2027-01-04'},
  {from:'2027-01-01',to:'2027-01-05'},
  {from:'2027-01-18',to:'2027-01-18'}
];
const affected=['2027-01-01','2027-01-03','2027-01-04','2027-01-18'];
const plan=(code,roomTypeIds)=>({type:'rate_plan_save',code,name:'Synthetic '+code,roomTypeIds});
const batch={type:'rates_bulk_update',ranges,weekdays:[1,5,7],priceMode:'fixed'};
const update={...batch,planCode:'ROOM',roomTypeIds:[room],amount:10001};
const history=(s,filter={})=>parityReport(s,{kind:'rateHistory',propertyId,from:'2026-12-31',to:'2027-01-18',...filter}).rows;
const local=(state,command,id,at='2026-12-31T16:01:00Z')=>
  apply(state,{propertyId,actor:'Synthetic',...command,id,at});

test('rate history uses actual affected dates, Malaysian operation days and changed fields only',()=>{
  const first=local(local(seed(),plan('ROOM',[room]),'plan'),update,'opening');
  const second=local(first,{...update,amount:0,priceMode:'delta',minStay:2,maxStay:6,cta:true,ctd:true,sale:'closed'},'limits','2027-01-01T16:02:00Z');
  const state=local(second,{...update,minStay:0,maxStay:0,cta:false,ctd:false,sale:'open'},'release','2027-01-02T16:03:00Z');
  const before=structuredClone(state);
  assert.deepEqual(history(state,{operationFrom:'2027-01-01',operationTo:'2027-01-01'}).map(r=>r.date),affected);
  assert.equal(history(state,{from:'2027-01-05',to:'2027-01-17'}).length,0);
  assert.equal(history(state,{from:'2027-01-02',to:'2027-01-02'}).length,0);
  assert.deepEqual(history(state,{adjustmentItem:'amount'}).map(r=>r.date),affected);
  for(const adjustmentItem of ['minStay','maxStay','cta','ctd','sale']){
    const rows=history(state,{adjustmentItem,roomTypeId:room,actor:'Synthetic',planCode:'ROOM'});
    assert.deepEqual(rows.map(r=>r.batchId),[...affected.map(()=>'limits'),...affected.map(()=>'release')]);
    assert.equal(rows[0].after,rows[affected.length].before);
  }
  const restricted=local(local(seed(),plan('ROOM',[room]),'plan'),{...update,minStay:2,sale:'closed'},'first-limits');
  for(const adjustmentItem of ['amount','minStay','sale'])assert.equal(history(restricted,{adjustmentItem}).length,4);
  for(const adjustmentItem of ['maxStay','cta','ctd'])assert.equal(history(restricted,{adjustmentItem}).length,0);
  assert.throws(()=>history(state,{operationFrom:'2027-01-02',operationTo:'2027-01-01'}),/report_input/);
  assert.throws(()=>history(state,{adjustmentItem:'roomTypeId'}),/report_input/);
  assert.deepEqual(state,before);
});

function fixture(t){
  const store=new Store(':memory:');
  t.after(()=>store.close());
  store.seedTestProperties();
  const admin=store.createUser({username:'TEST-rate-owner',password:randomUUID(),role:'admin',propertyIds:[propertyId]});
  const read=(user=admin)=>store.read(user);
  const input=command=>({command:{propertyId,...command},key:randomUUID(),expectedRevision:read().revisions[propertyId]});
  const send=(command,user=admin)=>store.command(user,input(command));
  send(plan('ROOM',[room,bed]));
  send(plan('BED',[bed]));
  return {store,admin,read,input,send};
}
const mixed={...batch,targets:[
  {planCode:'ROOM',roomTypeId:room,amount:10001},
  {planCode:'ROOM',roomTypeId:bed,amount:5500},
  {planCode:'BED',roomTypeId:bed,amount:4300}
]};

test('a multi-plan save has one server identity, de-duplicates overlaps and rolls back every target on a later error',t=>{
  const {store,admin,read,input,send}=fixture(t);
  const request=input({...mixed,actor:'From browser',at:'2024-01-01T00:00:00Z',id:'client-id'});
  store.command(admin,request);
  assert.equal(store.command(admin,request).replayed,true);
  const first=read();
  assert.equal(first.revisions[propertyId],request.expectedRevision+1);
  assert.equal(first.rateChanges.length,12);
  assert.equal(new Set(first.rateChanges.map(r=>r.batchId)).size,1);
  assert.ok(first.rateChanges.every(r=>r.batchId&&r.batchId!=='client-id'&&r.at!==request.command.at&&r.actor==='TEST-rate-owner'));
  for(const {planCode,roomTypeId,amount} of mixed.targets){
    const rows=history(first,{roomTypeId,planCode});
    assert.deepEqual(rows.map(r=>r.date),affected);
    assert.ok(rows.every(r=>JSON.parse(r.after).amount===amount));
  }
  assert.throws(()=>send({...mixed,priceMode:'delta',targets:[mixed.targets[0],{...mixed.targets[2],amount:-99999}]}),/rate_input/);
  assert.throws(()=>send({...mixed,targets:[mixed.targets[0],mixed.targets[0]]}),/rate_input/);
  assert.throws(()=>send({...mixed,ranges:[...ranges,{from:'2027-02-01',to:'2027-01-31'}]}),/rate_dates/);
  assert.throws(()=>send({...mixed,propertyId:'TEST-PG'}),/forbidden|scope/);
  for(const key of ['orders','rateCells','rateChanges','audit','revisions'])assert.deepEqual(read()[key],first[key]);
  send({...mixed,priceMode:'percent',targets:mixed.targets.map(row=>({...row,amount:1000}))});
  const next=read();
  assert.equal(next.rateChanges.length,24);
  assert.ok(next.rateCells.filter(c=>c.roomTypeId===room).every(c=>c.amount===11001));
  assert.deepEqual(next.rateChanges.slice(0,12),first.rateChanges);
});

test('scoped rate staff only see and change their room types, including shared plans and mixed batches',t=>{
  const {store,read,send}=fixture(t);
  send(mixed);
  const role=send({type:'role_save',name:'Room pricing',actions:['rates_bulk_update','rate_plan_archive','rate_plan_update'],roomTypeIds:[room]});
  const operator=store.createUser({username:'TEST-rate-room',password:randomUUID(),role:'viewer',propertyIds:[propertyId]});
  send({type:'member_save',username:'TEST-rate-room',propertyRoles:{[propertyId]:role.id}});
  const scoped=read(operator);
  assert.deepEqual(scoped.ratePlans.map(p=>[p.code,p.roomTypeIds]),[['ROOM',[room]]]);
  assert.equal(scoped.ratePlans[0].partialScope,true);
  assert.deepEqual(read().ratePlans.find(p=>p.code==='ROOM').roomTypeIds,[room,bed]);
  assert.deepEqual(scoped.rateCells.map(r=>r.roomTypeId),affected.map(()=>room));
  assert.deepEqual(scoped.rateChanges.map(r=>r.after.roomTypeId),affected.map(()=>room));
  const before=read();
  for(const cmd of [
    mixed,{...update,roomTypeIds:[room,bed]},
    {type:'rate_plan_update',planCode:'ROOM',roomTypeIds:[room],name:'No longer shared'},
    {type:'rate_plan_archive',planCode:'ROOM'}
  ])assert.throws(()=>send(cmd,operator),/room_type_scope/);
  for(const key of ['ratePlans','rateCells','rateChanges','revisions'])assert.deepEqual(read()[key],before[key]);
  send({...mixed,targets:[{...mixed.targets[0],amount:9500}]},operator);
  assert.equal(read(operator).rateChanges.length,8);
  assert.ok(read().rateCells.filter(r=>r.roomTypeId===room).every(r=>r.amount===9500));
  assert.deepEqual(read().rateCells.filter(r=>r.roomTypeId===bed),before.rateCells.filter(r=>r.roomTypeId===bed));
});

test('derived snapshots in a multi-plan save cover only the matching type and roll back with the parent',t=>{
  const {read,send,input,admin,store}=fixture(t);
  send({...plan('LESS',[bed]),parentCode:'ROOM',adjustmentMode:'delta',adjustment:-5000});
  const pending=input(mixed);
  send({...mixed,cta:true,minStay:2});
  const state=read();
  assert.throws(()=>store.command(admin,pending),/stale_revision/);
  const children=history(state,{planCode:'LESS',adjustmentItem:'cta'});
  assert.deepEqual(children.map(r=>r.date),affected);
  assert.ok(children.every(r=>r.roomTypeId===bed&&r.batchId===state.rateChanges[0].batchId&&JSON.parse(r.after).amount===500));
  assert.equal(state.rateChanges.length,16);
  assert.throws(()=>send({...mixed,targets:[mixed.targets[0],{...mixed.targets[1],amount:4999}]}),/rate_input/);
  assert.throws(()=>send({...mixed,targets:[mixed.targets[0],{...mixed.targets[1],planCode:'LESS'}]}),/rate_derived/);
  assert.throws(()=>send({...mixed,targets:[mixed.targets[0],{...mixed.targets[1],planCode:'BED',roomTypeId:room}]}),/rate_plan/);
  for(const key of ['rateCells','rateChanges','revisions'])assert.deepEqual(read()[key],state[key]);
  send({...mixed,priceMode:'delta',targets:[{...mixed.targets[1],amount:-500}]});
  const updated=read();
  const childEdits=history(updated,{planCode:'LESS',adjustmentItem:'amount'}).slice(affected.length);
  assert.equal(childEdits.length,4);
  for(const row of childEdits){
    assert.equal(JSON.parse(row.before).amount,500);
    const after=JSON.parse(row.after);
    assert.equal(after.amount,0);
    assert.equal(after.cta,true);
    assert.equal(after.minStay,2);
  }
  assert.equal(history(updated,{planCode:'LESS',adjustmentItem:'minStay'}).length,4);
});

test('twenty identical ranges across leap day apply once; an empty intersection or extra range cannot commit',()=>{
  const state=local(seed(),plan('ROOM',[room]),'plan');
  const leap={from:'2028-02-29',to:'2028-02-29'};
  const twenty={...update,ranges:Array(20).fill(leap),weekdays:[2]};
  const first=local(state,twenty,'leap');
  assert.equal(first.rateCells.length,1);
  assert.equal(first.rateCells[0].date,leap.from);
  assert.equal(first.rateChanges.length,1);
  const before=structuredClone(first);
  assert.throws(()=>local(first,{...twenty,weekdays:[7]},'empty'),/rate_input/);
  assert.throws(()=>local(first,{...twenty,ranges:[...twenty.ranges,leap]},'outside-limit'),/rate_dates/);
  assert.deepEqual(first,before);
});
