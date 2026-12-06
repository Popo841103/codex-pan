import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID, createDecipheriv} from 'node:crypto';
import {Store} from '../server/store.js';
import {makeServer} from '../server/http.js';
import {ensureNobedsTable, runNobedsDryRun, saveNobedsConfig} from '../server/nobeds-sync.js';
import {seal} from '../server/integration-crypto.js';
import {navigation} from '../web/workspace-ui.js';

const propertyId='TEST-KL', token='synthetic_fixture_credential';
function setup(t){
 const store=new Store(':memory:');
 store.seedTestProperties();
 ensureNobedsTable(store.db);
 store.integrationKey=Buffer.alloc(32,7);
 t.after(()=>store.close());
 return store;
}

test('Nobeds HTTP: scoped admin, encrypted config, blank save, GET-only report and unchanged property',async t=>{
 const store=setup(t), calls=[];
 const integrations=Object.fromEntries(['airbnb','booking','expedia','agoda','hostelworld','trip'].map(key=>[key,'Disconnected']));
 const rental={room_id:'1234567',title:'Synthetic Rental',active:1,quantity:2,type:'Room',
  booking_hotel_id:null, airbnb_listing_id:'', trip_room_id:null,
  expedia_room_id:null, hostelworld_rate_id:null};
 const statusRental={roomId:'1234567',title:rental.title,integrations:{...integrations,google:'Connected',other:'Connected'}};
 const server=makeServer(store,{nobedsFetch:async(url,init)=>{
  const route=url.pathname.split('/')[2];
  calls.push({route,method:init.method,query:Object.fromEntries(url.searchParams)});
  assert.equal(url.origin,'https://api.nobeds.com');
  assert.equal(url.pathname.split('/')[3],token);
  assert.equal(init.redirect,'error');
  assert.equal(init.body,undefined);
  const data={
   status:{hotelName:'Synthetic Hotel',isActive:true,subscriptionTill:'2027-01-01',rentals:[statusRental]},
   rentals:[rental],
   bookings:[{order_id:2,name:'Synthetic Person',email:'synthetic@example.invalid',phone:'synthetic-phone'}],
  };
  return Response.json(data[route]);
 }});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 t.after(()=>new Promise(resolve=>server.close(resolve)));
 const base='http://127.0.0.1:'+server.address().port;
 async function agent(username,role,propertyIds){
  const password=randomUUID();
  store.createUser({username,password,role,propertyIds});
  const login=await fetch(base+'/api/login',{method:'POST',headers:{Origin:base,'Content-Type':'application/json'},body:JSON.stringify({username,password})});
  assert.equal(login.status,200);
  const {csrf}=await login.json(), cookie=login.headers.get('set-cookie').split(';')[0];
  return async(path,input)=>{
   const response=await fetch(base+path,{
    method:input?'POST':'GET',headers:{Cookie:cookie,Origin:base,'Content-Type':'application/json','X-CSRF-Token':csrf},
    body:input?JSON.stringify(input):undefined,
   });
   return {status:response.status,body:await response.json()};
  };
 }
 const admin=await agent('nb-admin','admin',[propertyId]);
 const statusUrl='/api/nobeds?propertyId='+propertyId;
 const channelUrl='/api/nobeds/channel-status?propertyId='+propertyId;
 const staff=await agent('nb-channel-staff','operations',[propertyId]);
 const otherProperty=await agent('nb-other-store','admin',['TEST-PG']);
 assert.equal((await otherProperty(channelUrl)).status,403);
 assert.deepEqual(await staff(channelUrl),{status:200,body:{state:'notConnected'}});
 for(const actor of [await agent('nb-staff','operations',[propertyId]),await agent('nb-unscoped','admin',[])]){
  assert.equal((await actor(statusUrl)).status,403);
  assert.equal((await actor('/api/nobeds/config',{propertyId,token})).status,403);
  assert.equal((await actor('/api/nobeds/run',{propertyId})).status,403);
 }
 assert.deepEqual(await admin(statusUrl),{status:200,body:{configured:false}});
 assert.equal((await admin('/api/nobeds/config',{propertyId,token:''})).body.error,'nobeds_token_required');
 for(const value of [token+' ',token+'\n',token.repeat(35),null]){
  assert.equal((await admin('/api/nobeds/config',{propertyId,token:value})).body.error,'nobeds_token_invalid');
 }
 const saved=await admin('/api/nobeds/config',{propertyId,token});
 assert.equal(saved.status,200);
 assert.deepEqual(await staff(channelUrl),{status:200,body:{state:'channelTrialPending'}});
 assert.deepEqual(Object.keys(saved.body),['configured','updatedAt','lastReport','messages']);
 const readRow=()=>store.db.prepare('SELECT * FROM nobeds_config').get();
 const row=readRow();
 assert.ok(!JSON.stringify(row).includes(token));
 const [iv,tag,encrypted]=row.sealed_token.split('.').map(value=>Buffer.from(value,'base64'));
 assert.equal(iv.length,12);
 const decipher=createDecipheriv('aes-256-gcm',store.integrationKey,iv);
 decipher.setAAD(Buffer.from('nobeds:'+propertyId));
 decipher.setAuthTag(tag);
 assert.equal(Buffer.concat([decipher.update(encrypted),decipher.final()]).toString(),token);
 assert.deepEqual(await admin('/api/nobeds/config',{propertyId,token:''}),saved);
 assert.deepEqual(readRow(),row);

 const readProperty=()=>store.db.prepare('SELECT revision,body FROM properties WHERE id=?').get(propertyId);
 const before=readProperty();
 const response=await admin('/api/nobeds/run',{propertyId,dryRun:false,method:'DELETE'});
 assert.equal(response.status,200);
 const report=response.body;
 assert.equal(report.hotelName,'Synthetic Hotel');
 assert.equal(report.isActive,true);
 assert.equal(report.subscriptionTill,'2027-01-01');
 assert.equal(report.rentalCount,1);
 assert.equal(report.rentals[0].title,'Synthetic Rental');
 assert.equal(report.bookingCount,1);
 assert.deepEqual(report.errors,[]);
 assert.deepEqual(calls.map(({route,method})=>[route,method]),[['status','GET'],['rentals','GET'],['bookings','GET']]);
 assert.deepEqual(calls[2].query,report.window);
 assert.deepEqual(readProperty(),before);
 const persisted=await admin(statusUrl);
 assert.deepEqual(persisted.body.lastReport,report);
 assert.deepEqual(report.statusRentals,[{roomId:1234567,title:rental.title,integrations}]);
 assert.equal(report.rentals[0].booking_hotel_id,null);
 assert.equal(report.rentals[0].airbnb_listing_id,null);
 const disconnected=await staff(channelUrl);
 assert.equal(disconnected.status,200);
 assert.equal(disconnected.body.state,'channelReadVerified');
 assert.equal(disconnected.body.checkedAt,report.at);
 const {ota}=disconnected.body;
 assert.deepEqual(Object.keys(ota),['booking','airbnb','agoda','trip','hostelworld','google']);
 for(const {connection,mapping,rooms} of Object.values(ota).slice(0,5)){
  assert.equal(connection,'disconnected');
  assert.equal(mapping,'unmapped');
  assert.deepEqual(rooms,[{roomId:'1234567',title:rental.title,integration:'Disconnected',mapping:'unmapped'}]);
 }
 assert.deepEqual(ota.google,{connection:'notInPayload',mapping:'unknown',rooms:[]});
 assert.deepEqual(await otherProperty('/api/nobeds/channel-status?propertyId=TEST-PG'),{status:200,body:{state:'notConnected'}});
 assert.equal(calls.length,3);
 for(const [change,state] of [
  [{isActive:false},'channelInactive'],
  [{errors:[{route:'rentals',code:'unreachable'}]},'channelTrialIncomplete'],
  [{isActive:null},'channelTrialIncomplete'],
 ]){
  store.db.prepare('UPDATE nobeds_config SET last_report=? WHERE property_id=?')
   .run(JSON.stringify({...report,...change}),propertyId);
  assert.deepEqual(await staff(channelUrl),{status:200,body:{state,checkedAt:report.at,ota}});
 }
 const legacy={...report};
 delete legacy.statusRentals;
 store.db.prepare('UPDATE nobeds_config SET last_report=? WHERE property_id=?').run(JSON.stringify(legacy),propertyId);
 assert.equal((await staff(channelUrl)).body.ota.booking.mapping,'unknown');

 Object.assign(rental,{
  booking_hotel_id:'12345',booking_room_id:678,booking_rate_id:'912',booking_check:1,
  booking_lastcheck:'2026-12-03T01:02:03Z',booking_lastsend:'2026-12-03 01:02:04',
  booking_lasterror:'Guest: Synthetic Person synthetic@example.invalid',
  agoda_hotel_id:Number.MAX_SAFE_INTEGER+1,agoda_lasterror:'https://example.invalid/'+token,
  airbnb_listing_id:token,expedia_hotel_id:'456',hostelworld_room_id:111,
  trip_rate_id:'089',trip_lastcheck:'2026-12-03T01:02:03Z',
 });
 statusRental.integrations.booking='Connected';
 const mapped=(await admin('/api/nobeds/run',{propertyId})).body;
 assert.equal(mapped.rentals[0].expedia_hotel_id,456);
 assert.equal(mapped.rentals[0].hostelworld_room_id,111);
 assert.equal(mapped.rentals[0].trip_rate_id,89);
 assert.equal(mapped.rentals[0].agoda_hotel_id,null);
 assert.equal(mapped.rentals[0].airbnb_listing_id,null);
 assert.equal(mapped.rentals[0].trip_lastcheck,undefined);
 const savedMapping=(await staff(channelUrl)).body.ota;
 assert.deepEqual(savedMapping.booking,{
  connection:'connected',mapping:'mapped',rooms:[{
   roomId:'1234567',title:rental.title,integration:'Connected',mapping:'mapped',hotel_id:12345,room_id:678,rate_id:912,check:1,
   lastcheck:'2026-12-03T01:02:03Z',lastsend:'2026-12-03 01:02:04',lasterror:'[redacted]',
  }],
 });
 assert.equal(savedMapping.trip.connection,'disconnected');
 assert.equal(savedMapping.trip.mapping,'mapped');
 assert.deepEqual((await admin(statusUrl)).body.lastReport,mapped);
 assert.doesNotMatch(JSON.stringify(mapped),/synthetic_fixture_credential|Synthetic Person|example\.invalid|synthetic-phone/);
 assert.equal(calls.length,6);
});

test('Nobeds rejects bad key/AAD and reports sanitized upstream failures',async t=>{
 const store=setup(t);
 store.createUser({username:'nb-admin',password:randomUUID(),role:'admin',propertyIds:[propertyId]});
 const user=store.db.prepare('SELECT id FROM users WHERE username=?').get('nb-admin');
 saveNobedsConfig(store,user,{propertyId,token});
 const key=store.integrationKey;
 const sealed=store.db.prepare('SELECT sealed_token FROM nobeds_config').get().sealed_token;
 store.integrationKey=Buffer.alloc(32,8);
 const noFetch=()=>assert.fail('Unexpected fetch');
 await assert.rejects(runNobedsDryRun(store,user,{propertyId},{fetchImpl:noFetch}),/integration_key_mismatch/);
 store.integrationKey=key;
 const replaceSeal=store.db.prepare('UPDATE nobeds_config SET sealed_token=? WHERE property_id=?');
 replaceSeal.run(seal(key,token,'nobeds:another-property'),propertyId);
 await assert.rejects(runNobedsDryRun(store,user,{propertyId},{fetchImpl:noFetch}),/integration_key_mismatch/);
 replaceSeal.run(sealed,propertyId);
 const fetchImpl=async url=>{
  if(url.pathname.includes('/status/'))throw Error(url.href);
  if(url.pathname.includes('/rentals/'))return new Response(url.href,{status:403});
  return Response.json({error:url.href});
 };
 const report=await runNobedsDryRun(store,user,{propertyId},{fetchImpl,now:Date.parse('2026-12-03T20:00:00Z')});
 assert.deepEqual(report.window,{fromdate:'2026-11-27',todate:'2027-01-03'});
 assert.deepEqual(report.errors,[{route:'status',code:'unreachable'},{route:'rentals',code:'http',status:403},{route:'bookings',code:'invalid_response'}]);
 assert.equal(report.bookingCount,null);
 const persisted=store.db.prepare('SELECT last_report FROM nobeds_config').get().last_report;
 assert.doesNotMatch(persisted,/synthetic_fixture_credential|https:\/\/|\/api\//);
});

test('Nobeds navigation appears beside SmartOrder only for allowed users',()=>{
 const identity=key=>key;
 assert.doesNotMatch(navigation('smartorderSync',identity).side,/data-view="nobedsSync"/);
 assert.match(navigation('nobedsSync',identity,true).side,/data-view="smartorderSync"[\s\S]*data-view="nobedsSync"[^>]*aria-current="page"/);
});
