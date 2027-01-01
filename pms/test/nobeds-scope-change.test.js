import test from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes,randomUUID} from 'node:crypto';
import {Store} from '../server/store.js';
import {ensureNobedsTable,saveNobedsConfig,nobedsStatus,nobedsMessagingConfig,setNobedsMessagesSend} from '../server/nobeds-sync.js';
import {ensureNobedsOrderTables,saveNobedsRoomMap,nobedsOrdersStatus,setNobedsOrdersEnabled,runNobedsOrders} from '../server/nobeds-orders-sync.js';

const propertyId='TEST-KL',other='TEST-PG';
const roomTypeId=propertyId+'-legacy-room-any';
const mapping=[{nobedsRoomId:101,roomTypeId}];
const payload=[{order_id:443,room_id:101,checkin:'2029-05-10',checkout:'2029-05-12',total:200,prepay:30,status:'confirmed'}];
const now=Date.parse('2029-05-01T12:00:00Z');
function fixture(t,{orders=true,push=true}={}){
  const store=new Store(':memory:');
  t.after(()=>store.close());
  store.seedTestProperties();
  store.integrationKey=randomBytes(32);
  const {db}=store;
  ensureNobedsTable(db);
  if(orders)ensureNobedsOrderTables(db);
  if(push){
    // Reproduce independently installed optional push columns without starting a scheduler.
    db.exec('ALTER TABLE nobeds_config ADD COLUMN push_enabled INTEGER NOT NULL DEFAULT 0');
    db.exec('ALTER TABLE nobeds_config ADD COLUMN push_epoch INTEGER NOT NULL DEFAULT 0');
    db.exec('ALTER TABLE nobeds_config ADD COLUMN push_report TEXT');
  }
  const admin=store.createUser({username:'synthetic-admin',password:randomUUID(),role:'admin',propertyIds:[propertyId,other]});
  const reset=(token=randomUUID(),id=propertyId)=>saveNobedsConfig(store,admin,{propertyId:id,token});
  const status=()=>nobedsOrdersStatus(store,admin,propertyId);
  const show=()=>nobedsStatus(store,admin,propertyId);
  const send=enabled=>setNobedsMessagesSend(store,admin,{propertyId,enabled});
  const enable=enabled=>setNobedsOrdersEnabled(store,admin,{propertyId,enabled});
  const save=(map=mapping,expectedMap)=>{
    if(status().mappingPending&&expectedMap!==undefined){
      const survey={at:new Date(now).toISOString(),isActive:true,errors:[],rentals:[{roomId:101}]};
      db.prepare('UPDATE nobeds_config SET last_report=? WHERE property_id=?').run(JSON.stringify(survey),propertyId);
      return saveNobedsRoomMap(store,admin,{propertyId,map,expectedMap,expectedAccount:show().updatedAt,expectedCheck:survey.at});
    }
    return saveNobedsRoomMap(store,admin,{propertyId,map,expectedMap});
  };
  const snapshot=()=>['properties','claims','receipts','audit','notifications','booking_requests']
    .map(table=>db.prepare('SELECT * FROM '+table).all());
  const run=(dryRun,fetchImpl)=>runNobedsOrders(store,propertyId,{now,dryRun,user:admin,fetchImpl});
  const flags=(id=propertyId)=>db.prepare('SELECT push_epoch,push_enabled,push_report,orders_enabled,messages_send FROM nobeds_config WHERE property_id=?').get(id);
  return {store,admin,db,reset,status,show,send,enable,save,snapshot,run,flags};
}

test('new and blank configuration keep existing compatibility, and omitted modules may be installed later',t=>{
  const {db,reset,show,status,save,enable}=fixture(t,{orders:false,push:false});
  const original=reset();
  assert.deepEqual(Object.keys(original),['configured','updatedAt','lastReport','messages']);
  assert.deepEqual(reset(''),original);
  assert.equal(reset().mappingPending,true);
  ensureNobedsTable(db);
  ensureNobedsOrderTables(db);
  assert.equal(status().mappingPending,true);
  assert.equal(save(mapping,[]).mappingPending,false);
  assert.equal(enable(true).enabled,true);
  assert.equal(show().mappingPending??false,false);
  assert.equal(reset().mappingPending,true);
  assert.equal(status().enabled,false);
});

test('a changed room mapping retires the old push generation and disables push, identical or rejected maps do neither',t=>{
  const {db,reset,flags,save,enable,snapshot}=fixture(t);
  reset();
  save();enable(true);
  db.prepare('UPDATE nobeds_config SET push_enabled=1,push_report=? WHERE property_id=?').run('{"cells":7}',propertyId);
  const before=flags(),history=snapshot();
  assert.equal(before.push_epoch,1);
  save(mapping,mapping);
  assert.throws(()=>save([],[]),/nobeds_map_stale/);
  assert.deepEqual(flags(),before);
  save([{nobedsRoomId:102,roomTypeId}],mapping);
  assert.deepEqual({...flags()},{...before,push_epoch:before.push_epoch+1,push_enabled:0});
  assert.deepEqual(snapshot(),history);
});

test('replacement without deleting historical mappings pauses associated channels and prevents old order writes',async t=>{
  const {db,reset,flags,show,status,save,enable,send,run,snapshot,store}=fixture(t);
  const synthetic=randomUUID();
  reset(synthetic);reset(randomUUID(),other);
  save();enable(true);send(true);
  db.prepare('UPDATE nobeds_config SET hotel_id=77,push_enabled=1,push_report=?').run('{"cells":2}');
  const report=await run(true,async()=>Response.json(payload));
  const prev=flags(),otherFlags=flags(other),before=snapshot();
  reset('');
  assert.deepEqual(flags(),prev);
  reset(synthetic); // A nonempty resubmission must require review even with an identical value.
  assert.equal(show().mappingPending,true);
  assert.equal(show().messages.hotelId,null);
  assert.equal(nobedsMessagingConfig(store,propertyId),null);
  assert.equal(status().mappingPending,true);
  assert.equal(status().enabled,false);
  assert.deepEqual(status().map.map(row=>({...row})),mapping);
  assert.deepEqual(status().report,{...report,mappingChanged:true});
  assert.deepEqual({...flags()},{...prev,orders_enabled:0,messages_send:0,push_enabled:0,push_epoch:prev.push_epoch+1});
  assert.deepEqual(flags(other),otherFlags);
  assert.throws(()=>enable(true),/nobeds_map_pending/);
  assert.throws(()=>send(true),/nobeds_map_pending/);
  assert.throws(()=>save(),/nobeds_map_pending/);
  assert.throws(()=>save(mapping,[]),/nobeds_map_stale/);
  let calls=0;
  for(const dryRun of [true,false]){
    const trial=await run(dryRun,async()=>{calls++;return Response.json(payload);});
    assert.deepEqual(trial.errors,['nobeds_map_pending']);
    assert.equal(trial.errorCount,1);
  }
  assert.equal(calls,0);assert.deepEqual(snapshot(),before);
  assert.equal(status().mappingPending,true);
  assert.equal(JSON.stringify([show(),status()]).includes(synthetic),false);
  const blocked=flags();
  assert.equal(save(mapping,mapping).mappingPending,false);
  assert.deepEqual(flags(),blocked);
  assert.equal((await run(true,async()=>Response.json(payload))).wouldCreate,1);
  assert.deepEqual(snapshot(),before);
});

test('replacing and reconfirming the same mappings during the fetch cannot import an earlier account response',async t=>{
  const {reset,save,snapshot,status,run}=fixture(t);
  reset();save();
  const before=snapshot();
  for(const dryRun of [false,true]){
    let newReport;
    const stale=await run(dryRun,async()=>{
      reset();save(mapping,mapping);
      newReport=await run(true,async()=>Response.json([]));
      return Response.json(payload);
    });
    assert.deepEqual(stale.errors,['nobeds_report_superseded']);
    assert.equal(stale.errorCount,1);
    assert.deepEqual(status().report,newReport);
    assert.deepEqual(snapshot(),before);
  }
});
