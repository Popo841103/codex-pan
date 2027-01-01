import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {Store} from '../server/store.js';
import {ensureNobedsTable,saveNobedsConfig} from '../server/nobeds-sync.js';
import {ensureNobedsOrderTables,saveNobedsRoomMap,setNobedsOrdersEnabled,runNobedsOrders,nobedsOrdersStatus} from '../server/nobeds-orders-sync.js';

const propertyId='TEST-KL',roomTypeId=propertyId+'-legacy-room-any';
const now=Date.parse('2028-02-25T12:00:00Z');
const booking=(order_id,patch={})=>({order_id,room_id:55,checkin:'2028-02-28',checkout:'2028-03-01',
  name:'Synthetic visitor',referral:'Booking.com',referral_order_id:'BDC-'+order_id,total:200,prepay:50,status:'confirmed',...patch});

function fixture(t){
  const store=new Store(':memory:');
  t.after(()=>store.close());
  store.seedTestProperties();
  ensureNobedsTable(store.db);
  ensureNobedsOrderTables(store.db);
  store.integrationKey=Buffer.alloc(32,7);
  const user=store.createUser({username:'trial-test',role:'admin',password:randomUUID(),propertyIds:[propertyId]});
  saveNobedsConfig(store,user,{propertyId,token:'synthetic_only_fixture'});
  saveNobedsRoomMap(store,user,{propertyId,map:[{nobedsRoomId:55,roomTypeId}]});
  setNobedsOrdersEnabled(store,user,{propertyId,enabled:true});
  const state=()=>JSON.parse(store.db.prepare('SELECT body FROM properties WHERE id=?').get(propertyId).body);
  const write=body=>store.db.prepare('UPDATE properties SET body=? WHERE id=?').run(JSON.stringify(body),propertyId);
  const body=state();
  body.resources=body.resources.filter(r=>r.id===propertyId+'-R1');
  write(body);
  const snapshot=()=>['properties','claims','audit','receipts','notifications','booking_requests']
    .map(table=>store.db.prepare('SELECT * FROM '+table).all());
  let writes=0;
  const command=store.command.bind(store);
  store.command=(...args)=>{writes++;return command(...args);};
  const run=async(rows,dryRun=true,at=now,fetchImpl=async()=>new Response(JSON.stringify(rows),{status:200}))=>{
    const before=snapshot(),issued=writes;
    const result=await runNobedsOrders(store,propertyId,{user,dryRun,now:at,fetchImpl});
    if(dryRun){
      assert.equal(writes,issued);
      assert.deepEqual(snapshot(),before);
      assert.deepEqual(nobedsOrdersStatus(store,user,propertyId).report,result);
      assert.equal(result.created+result.updated,0);
      assert.doesNotMatch(JSON.stringify(result),/Synthetic visitor|synthetic_only_fixture|BDC-/);
    }
    return result;
  };
  const status=()=>nobedsOrdersStatus(store,user,propertyId);
  const update=(map,expectedMap)=>saveNobedsRoomMap(store,user,{propertyId,map,expectedMap});
  const disable=()=>setNobedsOrdersEnabled(store,user,{propertyId,enabled:false});
  return {run,state,write,status,update,disable};
}

test('an old editor cannot replace a saved mapping, and one rental cannot be supplied twice',t=>{
  const {status,update,disable}=fixture(t);
  disable();
  const baseline=status().map;
  const both=baseline.concat({nobedsRoomId:77,roomTypeId});
  const saved=update(both,baseline);
  assert.equal(saved.enabled,false);
  assert.throws(()=>update([],baseline),e=>e.status===409&&e.message==='nobeds_map_stale');
  assert.throws(()=>update([both[1],both[1]]),e=>e.status===400&&e.message==='input');
  for(const bad of [null,{},[baseline[0],baseline[0]],[null],[{nobedsRoomId:'55',roomTypeId}]]){
    assert.throws(()=>update([],bad),e=>e.status===400&&e.message==='input');
  }
  assert.deepEqual(status(),saved);
  assert.deepEqual(update(baseline,both.slice().reverse()).map,baseline);
  assert.equal(status().enabled,false);
});

test('remapping marks the original report as outdated until a new trial, without invalidating equivalent mappings',async t=>{
  const {status,update,run}=fixture(t);
  const map=status().map.concat({nobedsRoomId:77,roomTypeId});
  update(map);
  const trial=await run([booking(1)]);
  assert.equal(trial.wouldCreate,1);
  assert.deepEqual(update(map.slice().reverse(),map).report,trial);
  const changed=update([map[1]],map);
  assert.deepEqual(changed.report,{...trial,mappingChanged:true});
  assert.deepEqual(status().report,changed.report);
  const fresh=await run([booking(1)]);
  assert.equal(fresh.problemCount,1);
  assert.equal(fresh.wouldWrite,0);
  assert.notEqual(status().report.mappingChanged,true);
});

test('a changed mapping while fetching aborts trial and import before any stale room can be allocated',async t=>{
  const {status,update,run,state}=fixture(t);
  const original=status().map;
  for(const dryRun of [true,false]){
    update(original);
    const before=state();
    const report=await run([],dryRun,now,async()=>{
      update([],original);
      return Response.json([booking(42)]);
    });
    assert.equal(report.mappingChanged,true);
    assert.equal(report.bookings,1);
    assert.equal(report.errorCount,1);
    assert.deepEqual(report.errors,['nobeds_map_stale']);
    assert.equal(report.created+report.updated+(report.wouldWrite||0),0);
    assert.deepEqual(status().map,[]);
    assert.deepEqual(state(),before);
  }
});

test('trial allocates cumulatively, boxes only confirmed overflow and keeps failed in-house attempts isolated',async t=>{
  const {run,state}=fixture(t);
  const rows=[booking(1),booking(2),booking(3,{status:'checked in'}),booking(4,{checkin:'2028-03-01',checkout:'2028-03-04'})];
  const dry=await run(rows);
  assert.deepEqual([dry.wouldWrite,dry.wouldCreate,dry.wouldUpdate,dry.unchanged],[3,3,0,0]);
  assert.deepEqual(dry.boxed,[2]);
  assert.equal(dry.errorCount,1);
  assert.match(dry.errors[0],/^3: .*inventory/i);
  assert.equal(state().orders.length,0);
  const live=await run(rows,false);
  assert.equal(live.created,dry.wouldCreate);
  assert.deepEqual(live.boxed,dry.boxed);
  assert.deepEqual(live.errors,dry.errors);
  assert.equal(state().orders.length,3);
  assert.equal(state().orders.find(o=>o.id==='nb-2-1').inventoryStatus,'boxed');
});

test('a trial cancellation releases the last room for the next row and repeats stay unchanged',async t=>{
  const {run,state}=fixture(t);
  await run([booking(1)],false,now-60000);
  const same=await run([booking(1)]);
  assert.deepEqual([same.wouldWrite,same.unchanged],[0,1]);
  const rows=[booking(1,{canceled:true}),booking(2)];
  const dry=await run(rows);
  assert.deepEqual([dry.wouldCreate,dry.wouldUpdate,dry.unchanged,dry.errorCount],[1,1,0,0]);
  assert.deepEqual(dry.boxed,[]);
  assert.equal(state().orders[0].status,'confirmed');
  assert.deepEqual(await run(rows),dry);
  const live=await run(rows,false);
  assert.deepEqual([live.created,live.updated,live.boxed],[1,1,[]]);
  assert.equal(state().orders[0].status,'cancelled');
});

test('failed rescheduling cannot release the original room or replace the existing booking with a boxed stay',async t=>{
  const {run,state}=fixture(t);
  const later={checkin:'2028-03-01',checkout:'2028-03-03'};
  await run([booking(1),booking(2,later)],false,now-60000);
  const rows=[booking(1,later),booking(3),booking(2,later)];
  const dry=await run(rows);
  assert.deepEqual([dry.wouldCreate,dry.wouldUpdate,dry.unchanged,dry.errorCount],[1,0,1,1]);
  assert.deepEqual(dry.boxed,[3]);
  const live=await run(rows,false);
  assert.deepEqual([live.created,live.updated,live.unchanged,live.errors,live.boxed],[1,0,1,dry.errors,dry.boxed]);
  assert.equal(state().orders[0].start,'2028-02-28');
});

test('preview separates prior-channel duplicates and unknown mappings from failed writes and counts truncated rows',async t=>{
  const {run,state,write}=fixture(t);
  const body=state();
  body.orders.push({id:'so-existing',propertyId,roomTypeId,status:'confirmed',start:'2028-02-28',end:'2028-03-01',
    channelOrderId:'BDC-1',source:'booking',nightly:10000,transactions:[],external:{provider:'smartorder',released:true}});
  write(body);
  const rows=Array.from({length:51},(_,i)=>[
    booking(i+10,{referral_order_id:'BDC-1',canceled:true}),booking(i+100,{room_id:999})
  ]).flat();
  const dry=await run(rows);
  assert.deepEqual([dry.bookings,dry.wouldWrite,dry.errorCount,dry.reviewCount,dry.duplicateCount,dry.problemCount],[102,0,0,51,51,51]);
  assert.deepEqual([dry.duplicates.length,dry.problems.length,dry.reviews.length],[50,50,50]);
  const live=await run(rows,false);
  assert.deepEqual([live.updated,live.created,live.duplicateCount,live.problemCount],[0,0,51,51]);
});

test('repeat cancellations of in-house and departed mirrors remain visible, but unrelated cancellations are not conflicts',async t=>{
  const {run,state}=fixture(t);
  const next={checkin:'2028-03-01',checkout:'2028-03-03'};
  await run([booking(1,{status:'checked in'}),booking(2,{status:'checked out'}),booking(3,next)],false,now-60000);
  const rows=[booking(1,{canceled:true}),booking(2,{canceled:true}),booking(3,{...next,canceled:true})];
  for(const dryRun of [true,false,true,false]){
    const report=await run(rows,dryRun,now+(state().orders[2].status==='cancelled'?60000:0));
    assert.deepEqual(report.conflicts,[1,2]);
    assert.equal(report.conflictCount,2);
    assert.equal(report.errorCount,0);
    if(dryRun)assert.equal(report.wouldWrite,report.wouldCreate+report.wouldUpdate);
  }
  assert.deepEqual(state().orders.map(o=>o.status),['checked_in','checked_out','cancelled']);
});

test('fetch failures and malformed identifiers never retain raw upstream messages or personal data',async t=>{
  const {run}=fixture(t);
  for(const dry of [true,false]){
    const report=await run([],dry,now,async()=>{throw Error('Synthetic visitor synthetic_only_fixture');});
    assert.deepEqual(report.errors,['nobeds_bookings_failed']);
    assert.equal(report.errorCount,1);
    const malformed=await run([booking('Synthetic visitor'),booking(8,{room_id:'Synthetic visitor'})],dry);
    assert.equal(malformed.problemCount,2);
    assert.doesNotMatch(JSON.stringify(malformed),/Synthetic visitor/);
  }
});

test('conflict and failure totals survive truncation, even when a cancellation lacks an amount',async t=>{
  const {run,state,write}=fixture(t);
  const body=state();
  const cancellations=Array.from({length:52},(_,i)=>booking(i+1,{canceled:true}));
  delete cancellations[0].total;
  for(const {order_id:id} of cancellations){
    body.orders.push({id:'nb-'+id+'-1',propertyId,roomTypeId,productId:'room',gender:'any',source:'booking',
      start:'2028-02-28',end:'2028-03-01',status:id===1?'checked_in':'checked_out',transactions:[],
      external:{id:id+':1',orderNum:String(id),provider:'nobeds',conflict:'cancelled_after_checkin'}});
  }
  write(body);
  const blocked=Array.from({length:51},(_,i)=>booking(i+100,{status:'checked in'}));
  const result=await run(cancellations.concat(blocked));
  assert.equal(result.wouldWrite,0);
  assert.equal(result.conflictCount,52);
  assert.deepEqual(result.conflicts,cancellations.slice(0,50).map(b=>b.order_id));
  assert.equal(result.problemCount,1);
  assert.equal(result.errorCount,51);
  assert.equal(result.errors.length,50);
  assert.equal(result.unchanged,51);
});
