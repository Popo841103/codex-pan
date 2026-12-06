import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {Store} from '../server/store.js';
import {ensureNobedsTable, saveNobedsConfig} from '../server/nobeds-sync.js';
import {ensureNobedsOrderTables, saveNobedsRoomMap} from '../server/nobeds-orders-sync.js';
import {ensureNobedsPushTables, saveNobedsPush, runNobedsPush, nobedsPushStatus} from '../server/nobeds-push.js';
import {apply} from '../src/demo-store.js';

const propertyId='TEST-KL', ROOM='TEST-KL-legacy-room-any', now=Date.parse('2027-01-01T00:00:00Z');

function setup(t){
 const store=new Store(':memory:');store.seedTestProperties();ensureNobedsTable(store.db);ensureNobedsOrderTables(store.db);ensureNobedsPushTables(store.db);store.integrationKey=Buffer.alloc(32,6);
 t.after(()=>store.close());
 store.createUser({username:'nb-admin',password:randomUUID(),role:'admin',propertyIds:[propertyId]});
 const user=store.db.prepare('SELECT id FROM users WHERE username=?').get('nb-admin');
 saveNobedsConfig(store,user,{propertyId,token:'synthetic_fixture_credential'});
 // 价格计划和几天的价格直接写进测试门店
 let s=JSON.parse(store.db.prepare('SELECT body FROM properties WHERE id=?').get(propertyId).body);
 const cmd=(type,extra)=>({type,propertyId,id:randomUUID(),at:'2027-01-01T00:00:00Z',actor:'TEST',...extra});
 s=apply(s,cmd('rate_plan_save',{code:'STD',name:'Standard',roomTypeIds:[ROOM]}));
 s=apply(s,cmd('rates_bulk_update',{planCode:'STD',roomTypeIds:[ROOM],ranges:[{from:'2027-01-01',to:'2027-01-10'}],weekdays:[1,2,3,4,5,6,7],amount:25000}));
 s=apply(s,cmd('rates_bulk_update',{planCode:'STD',roomTypeIds:[ROOM],ranges:[{from:'2027-01-03',to:'2027-01-03'}],weekdays:[1,2,3,4,5,6,7],amount:25000,sale:'closed'}));
 store.db.prepare('UPDATE properties SET body=? WHERE id=?').run(JSON.stringify(s),propertyId);
 return {store,user};
}

test('推送：要先配对应关系；试运行只算不发；正式推送只推变化的格子；关房那天可售为 0',async t=>{
 const {store,user}=setup(t);const calls=[];
 const fetchImpl=async(url,init)=>{calls.push(JSON.parse(init.body));assert.equal(init.method,'POST');assert.equal(url.pathname.split('/')[2],'availability');return new Response('{"success":true}',{status:200});};
 assert.throws(()=>saveNobedsPush(store,user,{propertyId,enabled:true}),/nobeds_map_required/);
 saveNobedsRoomMap(store,user,{propertyId,map:[{nobedsRoomId:402,roomTypeId:ROOM}]});
 saveNobedsPush(store,user,{propertyId,plan:'STD',days:7});
 assert.equal(nobedsPushStatus(store,user,propertyId).plan,'STD');
 const dry=await runNobedsPush(store,propertyId,{dryRun:true,fetchImpl,now});
 assert.equal(dry.cells,7);assert.equal(dry.changed,7);assert.equal(calls.length,0);
 const r=await runNobedsPush(store,propertyId,{fetchImpl,now});
 assert.equal(r.pushed,7);assert.equal(r.failed,0);
 const jan1=calls.find(c=>c.date==='2027-01-01'),jan3=calls.find(c=>c.date==='2027-01-03');
 assert.equal(jan1.room_id,402);assert.equal(jan1.price,250);assert.ok(jan1.available>0);assert.equal(jan3.available,0);
 const again=await runNobedsPush(store,propertyId,{fetchImpl,now});
 assert.equal(again.changed,0);assert.equal(calls.length,7);
 assert.doesNotMatch(JSON.stringify(r),/synthetic_fixture_credential/);
});

test('推送失败的格子不记为已推，下次重推',async t=>{
 const {store,user}=setup(t);let fail=true;const calls=[];
 const fetchImpl=async(url,init)=>{calls.push(1);return fail?new Response('{"success":false}',{status:200}):new Response('ok',{status:200});};
 saveNobedsRoomMap(store,user,{propertyId,map:[{nobedsRoomId:402,roomTypeId:ROOM}]});saveNobedsPush(store,user,{propertyId,plan:'STD',days:7});
 const r=await runNobedsPush(store,propertyId,{fetchImpl,now});assert.equal(r.failed,7);assert.equal(r.pushed,0);
 fail=false;const r2=await runNobedsPush(store,propertyId,{fetchImpl,now});assert.equal(r2.pushed,7);
});
