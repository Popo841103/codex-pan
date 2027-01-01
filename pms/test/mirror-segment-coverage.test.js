import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {apply,preview} from '../src/demo-store.js';
import {Store} from '../server/store.js';
import {syncCommand} from '../src/smartorder-sync.js';

const propertyId='TEST-KL',other='TEST-PG';
const start='2028-02-25',move='2028-02-26',end='2028-02-27',extra='2028-02-28';
const first='TEST-KL-R1',last='TEST-KL-R2';
const room=(options={})=>({roomOrderNum:1,roomSerialNum:'R01',checkInTime:start+' 15:00:00',
  checkOutTime:end+' 12:00:00',status:40,roomTotalAmount:200,...options});
const extension=()=>room({checkOutTime:extra+' 12:00:00',roomTotalAmount:300});
const detail=stays=>({orderNum:'TEST-MOVE',channelName:'TEST',accomOrderInfos:stays});
const moved=s=>s.orders.find(o=>o.propertyId===propertyId&&o.external?.id==='TEST-MOVE:1');
const local=(resourceId,from,to)=>({type:'create',guest:'TEST local',productId:'room',gender:'any',
  resourceId,start:from,end:to,nightly:10100});

function fixture(t){
  const store=new Store(':memory:');t.after(()=>store.close());store.seedTestProperties();
  const user=store.createUser({username:'TEST-desk',password:randomUUID(),role:'admin',propertyIds:[propertyId,other]});
  const read=()=>store.read(user);
  const request=(command,pid=propertyId)=>({key:randomUUID(),expectedRevision:read().revisions[pid],
    command:{date:'2028-02-20',propertyId:pid,...command}});
  const submit=req=>store.command(user,req);
  const send=(command,pid)=>submit(request(command,pid));
  const sync=(stays,pid=propertyId)=>syncCommand(read(),pid,detail(stays),randomUUID()).command;
  send(sync([room()]));
  const orderId=moved(read()).id;
  send({type:'assign',orderId,resourceId:last,fromDate:move,reason:'TEST local move'});
  const claims=()=>store.db.prepare('SELECT atom,night FROM claims WHERE property_id=? AND owner=? ORDER BY night').all(propertyId,orderId);
  return {read,request,submit,send,sync,claims};
}

test('a mirrored extension claims the extra night in the last local room and cannot be sold twice',t=>{
  const {send,sync,submit,request,read,claims}=fixture(t);
  send(sync([room()],other),other);
  const before=read(),req=request(sync([extension()])),saved=submit(req);
  const after=read(),stay=moved(after);
  assert.equal(stay.end,extra);
  assert.equal(stay.resourceId,last);
  assert.deepEqual(stay.roomSegments,[{start,end:move,resourceId:first},{start:move,end:extra,resourceId:last}]);
  assert.deepEqual(stay.history,moved(before).history);
  assert.deepEqual(stay.nightlyRates.map(r=>r.amount),[10000,10000,10000]);
  assert.equal(claims().filter(c=>c.night.startsWith(end+'@')).length,24);
  assert.deepEqual(preview(after,propertyId).map(r=>[r.resourceId,r.start,r.end]).sort(),[[first,start,move],[last,move,extra]]);
  assert.deepEqual(after.orders.filter(o=>o.propertyId===other),before.orders.filter(o=>o.propertyId===other));
  assert.equal(after.revisions[other],before.revisions[other]);
  assert.equal(saved.revision,before.revisions[propertyId]+1);
  assert.equal(submit(req).replayed,true);
  assert.throws(()=>send(sync([extension()])),/external_unchanged/);
  assert.throws(()=>send(local(last,end,extra)),/inventory|allocation/);
  assert.equal(read().revisions[propertyId],saved.revision);
  send(local(first,end,extra));
});

test('a shorter mirrored stay drops only later segments and keeps the real last room and move history',t=>{
  const {send,sync,read,claims}=fixture(t);
  const history=moved(read()).history;
  send(sync([room({checkOutTime:move+' 12:00:00',roomTotalAmount:100})]));
  const stay=moved(read());
  assert.deepEqual(stay.roomSegments,[{start,end:move,resourceId:first}]);
  assert.equal(stay.resourceId,first);
  assert.deepEqual(stay.history,history);
  assert.equal(claims().length,24);
  send(local(last,move,end));
  assert.throws(()=>send(local(first,start,move)),/inventory|allocation/);
});

test('a conflicting extra night rejects the whole incoming order even when retrying unassigned or boxed',t=>{
  const {send,sync,read,claims}=fixture(t);
  send(local(last,end,extra));
  const before=read(),originalClaims=claims();
  const sibling=room({roomOrderNum:2,roomSerialNum:'R03'});
  for(const fallback of [null,'float','box']){
    const cmd=sync([sibling,extension()]);
    if(fallback)for(const item of cmd.stays){item.resourceId=null;item.boxed=fallback==='box';}
    assert.throws(()=>apply(before,{...cmd,id:randomUUID(),at:'2028-02-20T00:00:00Z'}),/inventory|allocation/);
    assert.throws(()=>send(cmd),/inventory|allocation/);
    assert.deepEqual(read().orders,before.orders);
    assert.deepEqual(read().revisions,before.revisions);
    assert.deepEqual(read().audit,before.audit);
    assert.deepEqual(claims(),originalClaims);
  }
});

test('an arrival or type change cannot silently detach existing room segments, even in a mixed batch',t=>{
  const {send,sync,read,claims}=fixture(t);
  const before=read(),originalClaims=claims();
  for(const change of [{checkInTime:'2028-02-24 15:00:00'},{checkInTime:move+' 15:00:00'},{roomSerialNum:'D1 · B1'}]){
    const cmd=sync([room({roomOrderNum:2,roomSerialNum:'R03'}),room(change)]);
    assert.equal(cmd.stays.length,2);
    assert.throws(()=>send(cmd),/segmented_stay/);
    assert.deepEqual(read().orders,before.orders);
    assert.deepEqual(read().revisions,before.revisions);
    assert.deepEqual(claims(),originalClaims);
  }
});

test('an active checked-in room cannot be erased by a revised departure before its move',t=>{
  const {send,sync,read,claims}=fixture(t);
  send({type:'checkin',orderId:moved(read()).id,date:move});
  const before=read(),originalClaims=claims();
  assert.throws(()=>send(sync([room({checkOutTime:move+' 12:00:00'})])),/segmented_stay/);
  assert.deepEqual(read().orders,before.orders);
  assert.deepEqual(claims(),originalClaims);
});

test('an identical upstream refresh can repair a legacy short tail without rewriting an interior gap',t=>{
  const {read,sync,send}=fixture(t);
  send(sync([extension()]));
  const snapshot=read(),cmd={...sync([extension()]),id:'TEST-repair',at:'2028-02-21T00:00:00Z'};
  moved(snapshot).roomSegments.at(-1).end=end;
  const after=apply(snapshot,cmd);
  assert.equal(moved(after).roomSegments.at(-1).end,extra);
  assert.equal(moved(snapshot).roomSegments.at(-1).end,end);
  assert.throws(()=>apply(after,cmd),/external_unchanged/);
  moved(snapshot).roomSegments.at(-1).start=end;
  moved(snapshot).roomSegments.at(-1).end=extra;
  assert.throws(()=>apply(snapshot,cmd),/segmented_stay/);
});
