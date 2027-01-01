// node pms/verification/upgrade-push-synthetic.mjs <30fe0a7 release/pms>
// Use the old schema installers on a disposable connection. No real connector or credentials.
import assert from 'node:assert/strict';
import {createHash,randomUUID} from 'node:crypto';
import {lstatSync,readFileSync,realpathSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {Store} from '../server/store.js';
import {ensureNobedsTable} from '../server/nobeds-sync.js';
import {ensureNobedsOrderTables} from '../server/nobeds-orders-sync.js';
import {ensureNobedsPushTables,nobedsPushStatus,saveNobedsPush,startNobedsPush} from '../server/nobeds-push.js';

assert.equal(process.argv.length,3);
assert(lstatSync(process.argv[2]).isDirectory(),'Only the old source directory is accepted');
const base=realpathSync(process.argv[2]);
delete process.env.PMS_ADMIN_TOTP_KEYS;
let requests=0;
globalThis.fetch=()=>{requests++;assert.fail('No provider requests allowed');};
const store=new Store(':memory:'),{db}=store;
try{
  store.seedTestProperties();
  const ids=['TEST-KL','TEST-PG'];
  const admin=store.createUser({username:'TEST-release',password:randomUUID(),role:'admin',propertyIds:ids});
  for(const [suffix,method,digest] of [
    ['sync','ensureNobedsTable','7c1f4a29cdbc495f00d4ad9c4b02c619dc53007deb590b6c718c0fc1230cb38d'],
    ['orders-sync','ensureNobedsOrderTables','c2b82fb992a0caea49eeee6b80757f8ad185783c416382fbe8259c31540eece4'],
    ['push','ensureNobedsPushTables','672e30e208aa0299ca65519066a2a14a187056131b3e9b0fd8a08d2ecf45bfcf']
  ]){
    const file=join(base,'server','nobeds-'+suffix+'.js');
    assert.equal(createHash('sha256').update(readFileSync(file,'utf8').replaceAll('\r\n','\n')).digest('hex'),digest);
    const legacy=await import(pathToFileURL(file).href);
    legacy[method](db);
  }
  assert(!db.prepare('PRAGMA table_info(nobeds_config)').all().some(c=>c.name==='push_epoch'));
  const at='2028-02-28T16:00:00Z';
  for(const [index,id] of ids.entries()){
    db.prepare('INSERT INTO nobeds_config(property_id,sealed_token,updated_at,push_enabled,push_days) VALUES(?,?,?,?,?)')
      .run(id,'NOT-CONFIGURED',at,index===0?1:0,7);
    db.prepare('INSERT INTO nobeds_room_map(property_id,nobeds_room_id,room_type_id) VALUES(?,?,?)')
      .run(id,17,id+'-legacy-room-any');
    db.prepare('INSERT INTO nobeds_push(property_id,nobeds_room_id,date,available,price,min_stay,pushed_at) VALUES(?,?,?,?,?,?,?)')
      .run(id,17,'2028-02-29',2,12500,1,at);
  }
  const snapshot=()=>[
    'SELECT property_id,push_enabled,push_days FROM nobeds_config ORDER BY property_id',
    'SELECT property_id,nobeds_room_id,room_type_id FROM nobeds_room_map ORDER BY property_id',
    'SELECT property_id,nobeds_room_id,date,available,price,min_stay,pushed_at FROM nobeds_push ORDER BY property_id',
    'SELECT id,revision,body FROM properties ORDER BY id'
  ].map(sql=>db.prepare(sql).all());
  const before=snapshot();
  for(let pass=1;pass<=2;pass++){
    ensureNobedsTable(db);ensureNobedsOrderTables(db);ensureNobedsPushTables(db);
    for(const [index,id] of ids.entries()){
      const status=nobedsPushStatus(store,admin,id);
      assert.equal(status.enabled,false);
      assert.equal(status.ready,false);
      assert.equal(status.reviewRequired,index===0);
      assert.equal(status.mapped,1);
      assert.throws(()=>saveNobedsPush(store,admin,{propertyId:id,enabled:true}),/nobeds_trial_required/);
    }
    // Exercise the scheduler's real query once, without installing a clock or letting it send.
    const oldTimeout=globalThis.setTimeout,oldInterval=globalThis.setInterval,ticks=[];
    try{
      globalThis.setTimeout=globalThis.setInterval=fn=>{ticks.push(fn);return {unref(){}};};
      startNobedsPush(store);
    }finally{globalThis.setTimeout=oldTimeout;globalThis.setInterval=oldInterval;}
    assert.equal(ticks.length,2);
    const calls=[],original=db.prepare;
    db.prepare=function(sql){calls.push(sql);return original.call(this,sql);};
    try{await ticks[0]();}finally{db.prepare=original;}
    assert.equal(calls.length,1,'Legacy flags must not cause any follow-up reads or writes');
    assert.match(calls[0],/SELECT property_id FROM nobeds_config/i);
    assert.deepEqual(db.prepare(calls[0]).all(),[]);
    assert.equal(requests,0);
    assert.deepEqual(snapshot(),before);
    assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(),[]);
    assert.equal(db.prepare('PRAGMA integrity_check').get().integrity_check,'ok');
  }
  console.log('PASS 30fe0a7 synthetic push tables, two upgrades, 2 properties, only legacy-on needs review, 2 receipts and mappings preserved, no selected properties or requests');
}finally{store.close();}
