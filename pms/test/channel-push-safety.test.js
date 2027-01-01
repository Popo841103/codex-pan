import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {Store} from '../server/store.js';
import {ensureNobedsTable,saveNobedsConfig} from '../server/nobeds-sync.js';
import {ensureNobedsOrderTables,saveNobedsRoomMap} from '../server/nobeds-orders-sync.js';
import {ensureNobedsPushTables,saveNobedsPush,nobedsPushStatus,runNobedsPush,pushRows} from '../server/nobeds-push.js';

const propertyId='TEST-KL',type=propertyId+'-legacy-room-any',day='2028-01-02';
const now=Date.parse('2028-01-01T16:00:00Z');
const success=()=>Response.json({success:true});
function fixture(t){
 const store=new Store(':memory:');t.after(()=>store.close());store.seedTestProperties();
 ensureNobedsTable(store.db);ensureNobedsOrderTables(store.db);ensureNobedsPushTables(store.db);
 const admin=store.createUser({username:'test-internal',password:randomUUID(),role:'admin',propertyIds:[propertyId]});
 store.integrationKey=Buffer.alloc(32,17);
 saveNobedsConfig(store,admin,{propertyId,token:'synthetic-fixture'});
 const snapshot=()=>store.db.prepare('SELECT body,revision FROM properties WHERE id=?').get(propertyId);
 const read=()=>JSON.parse(snapshot().body);
 const edit=fn=>{
   const state=read();fn(state);
   store.db.prepare('UPDATE properties SET body=?,revision=revision+1 WHERE id=?').run(JSON.stringify(state),propertyId);
 };
 edit(s=>{
   s.businessDate='2028-01-01';
   s.ratePlans=[{propertyId,code:'TEST',name:'Test',roomTypeIds:[type],kind:'independent',defaultAmount:18000,minStay:4}];
   s.rateCells=[{propertyId,roomTypeId:type,date:day,planCode:'TEST',amount:0,sale:'closed',minStay:0},
     {propertyId,roomTypeId:type,date:'2028-01-03',planCode:'TEST',amount:25021,minStay:2}];
 });
 const map=(ids=[17])=>saveNobedsRoomMap(store,admin,{propertyId,map:ids.map(nobedsRoomId=>({nobedsRoomId,roomTypeId:type}))});
 map();
 const save=changes=>saveNobedsPush(store,admin,{propertyId,...changes});
 save({plan:'TEST',days:7});
 const status=()=>nobedsPushStatus(store,admin,propertyId);
 const run=(options={})=>runNobedsPush(store,propertyId,{now,concurrency:1,fetchImpl:async()=>{throw Error('no network')},...options});
 const receipts=()=>store.db.prepare('SELECT * FROM nobeds_push').all();
 return {store,admin,read,edit,save,status,run,receipts,map,snapshot};
}

test('trial uses local calendar day, explicit zero price, cleared minimum stay, closure and a fresh status',async t=>{
 const {run,snapshot,receipts,status}=fixture(t),before=snapshot();
 let calls=0;
 const report=await run({dryRun:true,fetchImpl:async()=>{calls++;throw Error('no');}});
 assert.equal(calls,0);
 assert.deepEqual(snapshot(),before);assert.equal(receipts().length,0);
 assert.equal(report.from,day);assert.equal(report.to,'2028-01-08');assert.equal(report.plan,'TEST');
 assert.equal(report.cells,7);assert.equal(report.closed,1);assert.equal(report.changed,7);assert.equal(report.problemCount,0);
 assert.deepEqual(report.sample[0],{date:day,nobedsRoomId:17,available:0,price:0,minStay:0});
 assert.equal(report.sample[1].price,250.21);assert.equal(report.sample[1].minStay,2);assert.equal(report.sample[2].minStay,0);
 assert.equal(status().report.stale,true,'a report outside today is stale');
});

test('missing prices, impossible restrictions and shared supply stay visible and never create fictional payload fields',async t=>{
 const {read,edit,map,run,save}=fixture(t);
 edit(s=>{delete s.ratePlans[0].defaultAmount;});
 save({days:40});
 const missing=await run({dryRun:true});
 assert.equal(missing.cells,2);assert.equal(missing.skipped,38);
 assert.equal(missing.issueCounts.stay_unverified,1);assert.equal(missing.problemCount,39);assert.equal(missing.issues.length,20);assert.equal(missing.issues[0].code,'price_missing');
 assert.equal(missing.issueCounts.price_missing,38);
 for(const key of ['cta','ctd','maxStay']){
   const s=read();s.rateCells[1][key]=key==='maxStay'?4:true;
   const result=pushRows(s,propertyId,{17:type},'TEST',day,2);
   assert.equal(result.issueCounts[key],1);
   assert(!result.rows.some(r=>r.date==='2028-01-03'));
 }
 map([17,19]);
 const duplicated=await run({dryRun:true});
 assert.equal(duplicated.cells,0);assert.equal(duplicated.skipped,80);
 assert.equal(duplicated.issueCounts.shared_inventory,2);
});

test('unknown responses, parser failures and error text never mark the affected day as acknowledged',async t=>{
 const {run,receipts,status}=fixture(t);
 const bad=['<html>test</html>','{}','[]','true','{"success":"false"}','{"success":true,"error":"PRIVATE"}'];
 let n=0;
 const report=await run({fetchImpl:async()=>{if(n===bad.length)throw Error('PRIVATE SYNTHETIC');return new Response(bad[n++]);}});
 assert.equal(report.failed,7);assert.equal(report.pushed,0);
 assert.equal(receipts().length,0);
 assert.doesNotMatch(JSON.stringify(status().report),/PRIVATE|html|SYNTHETIC/);
 const retry=await run({fetchImpl:async()=>new Response('ok')});
 assert.equal(retry.pushed,7);assert.equal((await run({dryRun:true})).changed,0);
});

test('a failed later price followed by the original value is still retried until positively acknowledged',async t=>{
 const {run,edit}=fixture(t);
 assert.equal((await run({fetchImpl:success})).pushed,7);
 edit(s=>{s.rateCells[1].amount=35000;});
 const lost=await run({fetchImpl:async()=>{throw Error('timeout');}});
 assert.equal(lost.failed,1);
 edit(s=>{s.rateCells[1].amount=25021;});
 const retry=await run({fetchImpl:success});
 assert.equal(retry.changed,1);
 assert.equal(retry.pushed,1);
 assert.equal((await run({dryRun:true})).changed,0);
});

test('a late response cannot certify a stale price or continue issuing the old batch',async t=>{
 const {run,edit,status}=fixture(t);
 let calls=0;
 const report=await run({fetchImpl:async()=>{calls++;edit(s=>{s.rateCells[1].amount++;});return success();}});
 assert.equal(calls,1);assert.equal(report.stale,true);assert.equal(report.pushed,0);
 assert.equal(report.uncertain,1);assert.equal(report.notAttempted,6);
 assert.equal(status().report.stale,true);
 assert.equal((await run({dryRun:true})).changed,7);
});

test('new mapping invalidates the report, stale preference form and delayed acknowledgements',async t=>{
 const {run,map,status,save}=fixture(t);
 const initial=status();
 let calls=0;
 const report=await run({fetchImpl:async()=>{calls++;map([18]);return success();}});
 assert.equal(calls,1);assert.equal(report.stale,true);
 assert.throws(()=>save({expectedEpoch:initial.epoch,days:8}),/nobeds_push_stale/);
 assert.equal(status().days,7);
 assert.equal((await run({fetchImpl:success})).pushed,7);
 map([17]);assert.equal((await run({dryRun:true})).changed,7);
});

test('a second invocation for the same property cannot race a pending response or overwrite its result',async t=>{
 const {run}=fixture(t);
 let finish,started;
 const ready=new Promise(r=>started=r),gate=new Promise(r=>finish=r);
 const pending=run({fetchImpl:async()=>{started();await gate;return success();}});
 await ready;
 try{await assert.rejects(run({dryRun:true}),/nobeds_push_busy/);}finally{finish();}
 assert.equal((await pending).pushed,7);
});

test('activation needs a complete current saved trial and a change of scope pauses it',async t=>{
 const {run,save,status,edit}=fixture(t);
 const current=Date.now();
 assert.throws(()=>save({enabled:true}),/nobeds_trial_required/);
 await run({dryRun:true,now:current});
 assert.equal(status().report.stale,false);
 edit(s=>{s.ratePlans[0].defaultAmount=22200;});
 assert.equal(status().report.stale,true);
 assert.throws(()=>save({enabled:true}),/nobeds_trial_required/);
 await run({dryRun:true,now:current});assert.equal(save({enabled:true}).enabled,true);
 assert.equal(save({days:9}).enabled,false);
 assert.equal(status().report.stale,true);
 assert.throws(()=>save({enabled:true}),/nobeds_trial_required/);
});

test('closed dates remain actionable when arrival or departure restrictions block other dates',async t=>{
 const {run,edit}=fixture(t);
 edit(s=>{s.rateCells[1].cta=true;});
 const trial=await run({dryRun:true});
 assert.equal(trial.skipped,6);assert.equal(trial.closed,1);
 assert.deepEqual(trial.sample.map(x=>[x.date,x.available]),[[day,0]]);
 assert.equal(trial.issueCounts.cta,1);
});

test('trial finds a later explicit closure after an inactive meal, without authorizing activation or sending rows',async t=>{
 const {read,edit,run,status,save,receipts}=fixture(t);
 const current=Date.now(),first=Date.parse(new Date(current+8*3600000).toISOString().slice(0,10)+'T00:00:00Z');
 const date=i=>new Date(first+86400000*i).toISOString().slice(0,10);
 edit(s=>{
  s.ratePlans[0].inclusions=[{mealId:'OLD',quantity:1,per:'guest'}];
  s.directoryHistory=[{propertyId,entryId:'OLD',kind:'meal',active:false}];
  s.rateCells=[1,5].map(i=>({...s.rateCells[0],date:date(i),amount:12500}));
 });
 const trial=await run({dryRun:true,now:current});
 assert.equal(trial.closed,2);
 assert.deepEqual(trial.sample.map(r=>[r.date,r.available,r.price]),[[date(1),0,125],[date(5),0,125]]);
 assert.equal(trial.skipped,5);
 assert.ok(trial.issueCounts.meal_unavailable>0);
 edit(s=>{s.rateCells=Array.from({length:7},(_,i)=>({...s.rateCells[0],date:date(i)}));});
 const all=await run({dryRun:true,now:current});
 assert.equal(all.cells,7);assert.equal(all.closed,7);
 assert.ok(all.issueCounts.meal_unavailable>0);
 assert.equal(status().ready,false);
 assert.throws(()=>save({enabled:true}),/nobeds_trial_required/);
 let requests=0;
 const result=await run({now:current,fetchImpl:async()=>{requests++;throw Error('no network');}});
 assert.equal(requests,0);assert.equal(result.pushed,0);assert.equal(receipts().length,0);
 const state=read();
 state.rateCells.push({...state.rateCells[0]});
 state.rateCells[1].amount=-1;
 const checked=pushRows(state,propertyId,{17:type},'TEST',date(0),7);
 assert.deepEqual(checked.rows.map(r=>[r.date,r.available]),[2,3,4,5,6].map(i=>[date(i),0]));
});

test('minimum stay cannot straddle a closure, a missing night or an out-of-window departure restriction',t=>{
 const {read}=fixture(t),s=read();
 const a=s.rateCells[1];a.minStay=3;
 const tail={...a,date:'2028-01-05',minStay:0,sale:'closed'};
 s.rateCells.push(tail);
 const result=()=>pushRows(s,propertyId,{17:type},'TEST',day,2);
 assert.equal(result().rows[1].available,0);
 delete s.ratePlans[0].defaultAmount;
 assert.equal(result().rows[1].available,0);assert(result().issueCounts.stay_unverified);
 s.ratePlans[0].defaultAmount=19000;tail.sale='open';
 assert(result().rows[1].available>0);
 tail.date='2028-01-06';tail.ctd=true;
 assert.equal(result().rows[1].available,0);
 assert(result().issueCounts.ctd);
});

test('an error object in a success envelope cannot suppress retries',async t=>{
 const {run,receipts}=fixture(t);
 const report=await run({fetchImpl:async()=>Response.json({success:true,errors:{message:'PRIVATE'}})});
 assert.equal(report.failed,7);assert.equal(report.pushed,0);assert.equal(receipts().length,0);
});

test('reconfirmation checks the displayed account and read-only inventory before reusing room IDs',t=>{
 const {store,admin,status}=fixture(t);
 const save=(expectedAccount,expectedCheck)=>saveNobedsRoomMap(store,admin,{propertyId,expectedAccount,expectedCheck,
    map:[{nobedsRoomId:17,roomTypeId:type}],expectedMap:[{nobedsRoomId:17,roomTypeId:type}]});
 const get=()=>store.db.prepare('SELECT updated_at FROM nobeds_config WHERE property_id=?').get(propertyId).updated_at;
 const old=get();
 saveNobedsConfig(store,admin,{propertyId,token:randomUUID()});
 const fresh=get();
 assert.notEqual(old,fresh);
 assert.throws(()=>save(old,null),/nobeds_map_stale/);
 assert.throws(()=>save(fresh,null),/nobeds_map_pending/);
 const survey={at:'2028-01-01T08:01:00.000Z',isActive:true,errors:[],rentals:[{roomId:11}]};
 const update=()=>store.db.prepare('UPDATE nobeds_config SET last_report=? WHERE property_id=?').run(JSON.stringify(survey),propertyId);
 update();
 assert.throws(()=>save(fresh,null),/nobeds_map_stale/);
 assert.throws(()=>save(fresh,survey.at),/nobeds_map_pending/);
 survey.rentals.push({roomId:17});update();
 assert(status().mappingPending);
 save(fresh,survey.at);
 assert(!status().mappingPending);assert.equal(status().enabled,false);
});

test('legacy automatic flags cannot republish historical cells before a current trial and explicit reactivation',async t=>{
 const {store,status,save,run,receipts}=fixture(t);
 const db=store.db;
 // An existing installation may have enabled the older sender without storing a scope.
 db.prepare('UPDATE nobeds_config SET push_epoch=0,push_enabled=1,push_report=? WHERE property_id=?')
   .run(JSON.stringify({errors:['PRIVATE'],problems:['PRIVATE'],dryRun:true,cells:7}),propertyId);
 db.prepare('INSERT INTO nobeds_push(property_id,nobeds_room_id,date,available,price,min_stay,pushed_at) VALUES(?,?,?,?,?,?,?)')
   .run(propertyId,17,day,0,0,0,new Date(now).toISOString());
 const before=receipts();
 ensureNobedsPushTables(db);
 assert(!status().enabled);assert(!status().ready);assert(status().reviewRequired);
 assert.doesNotMatch(JSON.stringify(status().report),/PRIVATE/);
 assert.throws(()=>save({enabled:true}),/nobeds_trial_required/);
 const trial=await run({dryRun:true,now:Date.now()});
 assert.equal(trial.changed,7);assert(!status().enabled);
 assert.deepEqual(receipts(),before);
 const ok=save({enabled:true});assert(ok.enabled);assert(!ok.reviewRequired);assert(ok.epoch>0);
 assert.deepEqual(receipts(),before);
});

test('a mapping to a disabled, duplicate or unconfirmed rental cannot resume the old account',t=>{
 const {store,admin}=fixture(t);
 const cfg=saveNobedsConfig(store,admin,{propertyId,token:randomUUID()});
 for(const rentals of [[{roomId:17,active:false}],[{roomId:17},{roomId:17}],[]]){
   const check={at:'2028-01-01T09:00:00Z',isActive:true,errors:[],rentals};
   store.db.prepare('UPDATE nobeds_config SET last_report=? WHERE property_id=?').run(JSON.stringify(check),propertyId);
   const map=[{nobedsRoomId:17,roomTypeId:type}];
   assert.throws(()=>saveNobedsRoomMap(store,admin,{propertyId,map,expectedMap:map,expectedAccount:cfg.updatedAt,expectedCheck:check.at}),/nobeds_map_pending/);
 }
});
