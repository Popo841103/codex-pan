import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {Store} from '../server/store.js';
import {nobedsStatus,nobedsSyncCommand} from '../src/nobeds-orders.js';
import {seed,apply} from '../src/demo-store.js';
import {buildImport} from '../src/import-center.js';
import * as refs from '../src/reservations.js';

const propertyId='TEST-KL',type='TEST-TYPE';
const raw={order_id:7,checkin:'2028-04-11',checkout:'2028-04-13',room_id:11,total:200,prepay:50,
  referral:'Booking.com',referral_order_id:'TEST-REF',status:'New',name:'PRIVATE',email:'PRIVATE',notes:'PRIVATE'};
const local={propertyId,roomTypeId:type,id:'TEST-LOCAL',status:'confirmed',start:raw.checkin,end:raw.checkout,nightly:10000,
  source:'booking',channelOrderId:raw.referral_order_id,external:{provider:'nobeds',id:'7:1',orderNum:'7'},
  transactions:[{kind:'payment',amount:5000,external:true},{kind:'deposit_in',amount:3000}],guest:'PRIVATE'};
const run=(changes={},orders=[local])=>{
  const state={roomTypes:[{id:type,propertyId}],orders},before=structuredClone(state);
  const result=nobedsSyncCommand(state,propertyId,{...raw,...changes},{11:type},'TEST');
  assert.deepEqual(state,before);
  return result;
};

const at='2028-04-10T01:00:00Z',date='2028-04-10';
function channelImport(channel,room='R01',importId='TEST-ORIGIN'){
 const initial=apply(seed(),{type:'business_date_init',propertyId,at,date,id:'initial'});
 const table=[['Guest','Room','Arrival','Departure','Total','Paid','Source','Channel order ID'],
  ['TEST',room,'2028-04-11','2028-04-12','130','50',channel,'00073']];
 const {items,errors}=buildImport(initial,propertyId,'bookings',table,importId);
 assert.deepEqual(errors,[]);
 const batch={type:'import_batch',propertyId,id:importId+'-1',importId,at,date,kind:'bookings',
  fileName:'TEST.csv',part:1,parts:1,rows:items};
 return {initial,batch,create:items[0].commands[0]};
}
function changeSource(state,source,extra={}){
 const o=state.orders[0];
 return apply(state,{type:'edit',propertyId,at,date,id:'edit-'+source,orderId:o.id,guest:'TEST',start:o.start,end:o.end,
  nightly:o.nightly,notes:'TEST edit',source,...extra});
}
test('an exact Hotels.com CSV label survives import and payments without becoming a separate duplicate namespace',()=>{
 const {initial,batch,create}=channelImport('  HOteLs.COM  ');
 assert.equal(create.source,'other');
 assert.equal(create.importedChannel,'Hotels.com');
 const state=apply(initial,batch),stay=state.orders[0];
 assert.equal(stay.importedChannel,'Hotels.com');
 assert.equal(refs.recordedChannelLabel(stay),'Hotels.com');
 assert.equal(stay.source,'other');
 assert.equal(stay.channelOrderId,'00073');
 assert.deepEqual(stay.transactions.map(t=>[t.method,t.amount]),[['ota',5000]]);
 const saved=structuredClone(state);
 for(const channel of ['Booking.com','Agoda','Trip.com','Hotels.com','Unknown']){
  assert.throws(()=>apply(state,channelImport(channel,'R02','TEST-NEXT').batch),/duplicate_channel/);
 }
 assert.deepEqual(state,saved);
 const updated=changeSource(state,'other',{importedChannel:'fake'});
 assert.equal(refs.recordedChannelLabel(updated.orders[0]),'Hotels.com');
 const reclassified=changeSource(updated,'booking');
 assert.equal(reclassified.orders[0].importedChannel,undefined);
 const back=changeSource(reclassified,'other',{importedChannel:'Hotels.com'});
 assert.equal(refs.recordedChannelLabel(back.orders[0]),'');
});
test('unrecognized labels and ordinary create or edit commands cannot inject a Hotels.com origin',()=>{
 for(const channel of ['Hotels.com partner','hotelscom','https://hotels.com','Hotels.com.','Expedia','Other','agoda']){
  const {initial,batch,create}=channelImport(channel);
  assert.equal(create.importedChannel,undefined);
  assert.equal(refs.recordedChannelLabel(apply(initial,batch).orders[0]),'');
 }
 const {initial,create}=channelImport('Hotels.com');
 const direct=apply(initial,{...create,propertyId,at,date,importedChannel:'Hotels.com',external:{channel:'Hotels.com'}});
 const edited=changeSource(direct,'other',{importedChannel:'Hotels.com',external:{channel:'Hotels.com'}});
 for(const state of [direct,edited]){
  assert.equal(state.orders[0].importedChannel,undefined);
  assert.equal(refs.recordedChannelLabel(state.orders[0]),'');
 }
});
test('the import boundary accepts only the fixed label on an other-source bookings create',()=>{
 for(const alter of [
  ({create})=>create.importedChannel='Hotels.com partner',
  ({create})=>create.importedChannel={name:'Hotels.com'},
  ({create})=>create.source='booking',
  ({batch})=>batch.kind='rooms',
  ({batch})=>batch.rows[0].commands[1].importedChannel='Hotels.com'
 ]){
  const input=channelImport('Hotels.com');alter(input);
  const before=structuredClone(input.initial);
  assert.throws(()=>apply(input.initial,input.batch),/input/);
  assert.deepEqual(input.initial,before);
 }
});
test('only exact other-source mirror labels appear and a later reclassification preserves the released mirror verbatim',()=>{
 for(const provider of ['smartorder','nobeds']){
  const order={source:'other',external:{provider,channel:'  Hotels.COM '}};
  assert.equal(refs.recordedChannelLabel(order),'Hotels.com');
  assert.equal(refs.recordedChannelLabel({...order,source:'expedia'}),'');
  for(const channel of ['Hotels.com - partner','Hotel.com','hotelscom',null,['Hotels.com']])
   assert.equal(refs.recordedChannelLabel({...order,external:{provider,channel}}),'');
 }
 const {initial,create}=channelImport('Other');
 const state=apply(initial,{...create,propertyId,at,date});
 state.orders[0].external={provider:'smartorder',channel:'Hotels.com',orderNum:'test',id:'test:1'};
 assert.throws(()=>changeSource(state,'booking'),/external_locked/);
 const released=apply(state,{type:'external_release',propertyId,at,date,id:'release',provider:'smartorder',confirm:'RELEASE'});
 const original=structuredClone(released.orders[0].external);
 assert.equal(refs.recordedChannelLabel(released.orders[0]),'Hotels.com');
 const back=changeSource(changeSource(released,'booking'),'other');
 assert.deepEqual(back.orders[0].external,original);
 assert.equal(refs.recordedChannelLabel(back.orders[0]),'');
 const other=structuredClone(released);
 other.orders[0].external.channel='Unrelated';
 assert.equal(changeSource(other,'booking').orders[0].recordedChannelCleared,undefined);
});
test('the shared store keeps the CSV label and a single payment on a replayed import',t=>{
 const store=new Store(':memory:');
 t.after(()=>store.close());
 store.seedTestProperties();
 const user=store.createUser({username:'test-csv-origin',password:randomUUID(),role:'admin',propertyIds:[propertyId]});
 const snapshot=()=>store.db.prepare('SELECT revision,body FROM properties WHERE id=?').get(propertyId);
 const submit=command=>({key:randomUUID(),expectedRevision:snapshot().revision,command});
 store.command(user,submit({type:'business_date_init',propertyId,date}));
 const {batch}=channelImport('Hotels.com');
 const request=submit(batch);
 store.command(user,request);
 const saved=snapshot();
 store.command(user,request);
 assert.deepEqual(snapshot(),saved);
 const {orders}=JSON.parse(saved.body);
 assert.equal(orders.length,1);
 assert.equal(refs.recordedChannelLabel(orders[0]),'Hotels.com');
 assert.deepEqual(orders[0].transactions.map(t=>[t.method,t.amount]),[['ota',5000]]);
});

test('a new vendor ID with the same OTA reference must neither create a second stay nor cancel the original',()=>{
 for(const canceled of [true,false]){
   const r=run({order_id:8,canceled});
   assert.equal(r.command,null);assert.equal(r.duplicates[0].existing,local.id);
   assert(r.reviews[0].fields.includes('reference'));
   assert.equal(r.reviews[0].fields.includes('cancel'),canceled);
 }
 assert.equal(run({checkout:'2028-04-15'}).command.stays[0].end,'2028-04-15');
 assert.equal(run({canceled:true}).command.stays[0].status,'cancelled');
 assert(run({order_id:8,referral:'Agoda'}).command);
 assert(run({order_id:8},[{...local,propertyId:'TEST-PG'}]).command);
});

test('an existing provider identifier cannot be repointed to a different reference, channel or missing reference',()=>{
 for(const patch of [{referral_order_id:'TEST-NEW'},{referral_order_id:' '},{referral:'Agoda'}]){
  const r=run({...patch,canceled:true,prepay:0});
  assert.equal(r.command,null);assert.equal(r.problems[0].code,'channel_reference_conflict');
  assert(r.reviews[0].fields.includes('reference'));
 }
 assert(run({referral_order_id:' TEST-REF '}).command);
});

test('only definitive cancellation or stay states may drive a change',()=>{
 for(const status of ['Cancellation requested','not cancelled','cancelled pending','not checked out','not arrived','unknown',{}]){
   const result=run({status,prepay:0});
   assert.equal(result.command,null);assert.equal(result.problems[0].code,'status');
 }
 assert.equal(nobedsStatus({status:'Checked-In'}),'checked_in');
 assert.equal(nobedsStatus({status:'Checked Out'}),'checked_out');
 assert.equal(nobedsStatus({status:'CANCELLED'}),'cancelled');
 assert.equal(nobedsStatus({status:'New',canceled:1}),'cancelled');
});

test('no prefix matches for truncated or malformed references, blank references never join unrelated stays',()=>{
 for(const referral_order_id of ['X'.repeat(101),{},['TEST-REF'],true,1.1,Number.MAX_VALUE,'XX\n1']){
  const r=run({referral_order_id},[]);
  assert.equal(r.command,null);assert.equal(r.problems[0].code,'channel_reference_conflict');
 }
 const a=run({referral_order_id:'  '},[{...local,channelOrderId:'',external:null}]);
 assert(a.command);assert.deepEqual(a.duplicates,[]);
 assert.equal(run({referral_order_id:123},[]).command.stays[0].channelOrderId,'123');
});

test('unresolved referral names do not merge based on the generic other category',()=>{
 const r=run({referral:'Hotels.com',order_id:8},[{...local,external:null,source:'other'}]);
 assert.equal(r.command,null);
 assert(r.reviews[0].fields.includes('reference'));
 assert.equal(r.problems[0].code,'channel_reference_conflict');
});

test('comparison strips contact and OTA references, preserves explicit zero, and never allocates multi-room totals',()=>{
 const existing={...local,external:{provider:'smartorder'},nightlyRates:[{date:raw.checkin,amount:17000},{date:'2028-04-12',amount:5500}]};
 const row=run({total:0,prepay:0,checkout:'2028-04-14'},[existing]).comparison;
 assert.equal(row.orderId,7);assert.equal(row.source,'booking');
 assert.deepEqual(row.fields,['dates','price']);assert.equal(row.current[0].amount,22500);
 assert.equal(row.incoming.amount,0);assert.equal(row.incoming.end,'2028-04-14');
 assert.doesNotMatch(JSON.stringify(row),/PRIVATE|TEST-LOCAL|TEST-REF|transactions|phone|email|guest|prepay|notes/);
 const many=run({canceled:true,total:undefined},[existing,{...existing,id:'ANOTHER',nightlyRates:[]}]).comparison;
 assert.deepEqual(many.fields,['cancel','multiple']);assert.equal(many.matchCount,2);
 assert.equal(many.incoming.amount,null);assert.equal(many.current[1].amount,null);
});

test('missing status cannot undo a cancellation and a changed unknown channel cannot claim a mirror',()=>{
 const absent=run({status:undefined},[{...local,status:'cancelled'}]);
 assert.equal(absent.command,null);assert.equal(absent.problems[0].code,'status');
 const changed=run({referral:'Hotels.com',canceled:true},[{...local,source:'other',external:{...local.external,channel:'TEST-OTHER'}}]);
 assert.equal(changed.command,null);
 assert(changed.reviews[0].fields.includes('reference'));
});
