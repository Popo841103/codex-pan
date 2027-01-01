import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {Store} from '../server/store.js';
import {SmartOrderClient,runSmartOrderSync,runConfiguredSync,smartOrderStatus,saveSmartOrderConfig} from '../server/smartorder-sync.js';
import {syncCommand} from '../src/smartorder-sync.js';

const propertyId='TEST-KL',now=Date.parse('2028-02-26T04:00:00Z'),since='2028-02-25';
const room=(serial='R01',n=1)=>({roomOrderNum:n,roomSerialNum:serial,status:40,roomTotalAmount:195,roomRateDetails:[],
  checkInTime:'2028-02-28 15:00:00',checkOutTime:'2028-03-01 12:00:00'});
const order=(id,...rooms)=>({hotelNum:17,orderNum:id,reserveStatus:2,currency:'MYR',totalPaidAmount:0,
  channelName:'Booking.com',channelOrderNums:['TEST-'+id],reserveName:'SYNTHETIC PRIVATE TEXT',accomOrderInfos:rooms});
test('known wall clocks from a mirror participate in adjacent handoffs and a retry can detect a time-only change',async t=>{
  const h=setup(t),first=order('A',room()),arrive=time=>order('B',{...room(),checkInTime:'2028-03-01 '+time+':00',checkOutTime:'2028-03-02 10:30:00'});
  const dry=await h.scan([first,arrive('11:59')]);
  assert.equal(dry.floating.length,1);
  const same=await h.scan([first,arrive('12:00')],false);
  assert.equal(same.floating.length,0);
  assert.equal(same.created,2);
  const rows=JSON.parse(h.current().body).orders.filter(o=>o.external);
  assert.equal(rows[0].departureTime,'12:00');
  assert.equal(rows[1].arrivalTime,'12:00');
  assert.equal(rows[1].departureTime,'10:30');
  const change=await h.scan([first,arrive('12:01')]);
  assert.equal(change.review.issues.pendingChanges,1);
  assert.equal(change.review.consistent,false);
});
test('unknown statuses, ambiguous timing and malformed amounts cannot produce a clean inventory review',async t=>{
  const h=setup(t),initial=h.raw();
  const uncertain=[order('A',{...room(),status:999}),{...order('B',room('R02')),totalPaidAmount:'invalid'},
    order('C',{...room('R03'),roomTotalAmount:-5}),{...order('D',room('R04')),currency:'USD'}];
  for(const dry of [true,false]){
    const r=await h.scan(uncertain,dry);
    assert.deepEqual(r.problems.map(p=>p.code),['status','amount','amount','currency']);
    assert.deepEqual(h.raw(),initial);
  }
  const noTime=order('M',{...room(),checkInTime:'2028-02-28',checkOutTime:'2028-02-28'});
  const result=await h.scan([noTime]);
  assert.equal(result.review.issues.timing,1);
  assert.equal(result.review.consistent,false);
});
test('a matching last room is insufficient when earlier nights are assigned elsewhere',async t=>{
  const h=setup(t);h.store.integrationKey=Buffer.alloc(32,11);h.save();
  await h.configured([order('A',room())],false);
  const orderId=JSON.parse(h.current().body).orders.find(o=>o.external).id;
  h.write({type:'assign',orderId,resourceId:'TEST-KL-R2',fromDate:'2028-02-29',reason:'TEST mid-stay move'});
  const before=h.raw();
  const moved=[order('A',room('R02'))];
  await h.configured(moved,false);
  const dry=await h.configured(moved);
  assert.equal(dry.review.issues.mismatch,1);
  assert.equal(dry.review.consistent,false);
  assert.throws(()=>h.release(),/sync_review/);
  assert.deepEqual(h.raw(),before);
});

test('source movement or conflict cannot unassign an occupied room or move an in-house guest',async t=>{
  const h=setup(t);
  h.write({type:'business_date_init',date:'2028-02-28'});
  await h.scan([order('A',room()),order('B',room('R02'))],false);
  const orderId=JSON.parse(h.current().body).orders.find(o=>o.external.orderNum==='A').id;
  h.write({type:'checkin',orderId,date:'2028-02-28'});
  const before=h.raw();
  for(const serial of ['R02','R03']){
    for(const dryRun of [true,false]){
      const result=await h.scan([order('A',room(serial))],dryRun);
      assert.equal(result.errors[0]?.error,'external_in_house');
      assert.equal(result.floating.length,0);
      assert.deepEqual(h.raw(),before);
    }
  }
});

test('omitted paid total cannot silently reset a posted receipt, while explicit zero is distinguishable',async t=>{
  const h=setup(t);
  const paid={...order('A',room()),totalPaidAmount:85.25};
  await h.scan([paid],false);
  const before=h.raw();
  const absent={...paid};delete absent.totalPaidAmount;
  for(const input of [absent,{...paid,totalPaidAmount:null}]){
    for(const dry of [true,false]){
      const result=await h.scan([input],dry);
      assert.equal(result.problems[0]?.code,'paid_missing');
      assert.deepEqual(h.raw(),before);
    }
  }
  assert.equal((await h.scan([{...paid,totalPaidAmount:0}])).review.issues.pendingChanges,1);
  assert.deepEqual(h.raw(),before);
});

test('an otherwise unchanged cancellation after check-in is recorded as a conflict once and clears only on reconciliation',async t=>{
  const h=setup(t);
  h.write({type:'business_date_init',date:'2028-02-28'});
  await h.scan([order('A',room())],false);
  const orderId=JSON.parse(h.current().body).orders.find(o=>o.external).id;
  h.write({type:'checkin',orderId,date:'2028-02-28'});
  const cancel=[order('A',{...room(),status:50})];
  assert.equal((await h.scan(cancel,false)).updated,1);
  const before=h.raw(),stay=JSON.parse(h.current().body).orders.find(o=>o.external);
  assert.equal(stay.status,'checked_in');
  assert.equal(stay.external.conflict,'cancelled_after_checkin');
  assert.equal((await h.scan(cancel,false)).unchanged,1);
  assert.equal((await h.scan(cancel)).review.issues.conflicts,1);
  assert.deepEqual(h.raw(),before);
  assert.equal((await h.scan([order('A',{...room(),status:70})],false)).updated,1);
  assert.equal(JSON.parse(h.current().body).orders.find(o=>o.external).external.conflict,undefined);
});

function setup(t){
  const store=new Store(':memory:');store.seedTestProperties();t.after(()=>store.close());
  const username='test-'+randomUUID().slice(0,10),user=store.createUser({username,password:randomUUID(),role:'admin',propertyIds:[propertyId]});
  const current=()=>store.db.prepare('SELECT revision,body FROM properties WHERE id=?').get(propertyId);
  const write=(command,key=randomUUID())=>store.command(user,{key,expectedRevision:current().revision,command:{propertyId,...command}});
  const scan=(list,dryRun=true,extra={})=>runSmartOrderSync({store,username,propertyId,hotelNum:'17',since,until:'2028-03-03',now,dryRun,
    client:{orderNums:async({history})=>history?[]:list.map(d=>d.orderNum),detail:async(_,id)=>list.find(d=>d.orderNum===id)},...extra});
  const raw=()=>[current(),...['claims','receipts','audit'].map(table=>store.db.prepare('SELECT COUNT(*) AS n FROM '+table).get().n)];
  const save=()=>saveSmartOrderConfig(store,user,{propertyId,clientId:'test-client',clientSecret:randomUUID(),hotelNum:'17',since,enabled:false});
  const configured=(list,dryRun=true)=>runConfiguredSync(store,propertyId,{now,dryRun,fetchImpl:async(url,init)=>{
    if(url.endsWith('/auth/token'))return {ok:true,json:async()=>({access_token:'TEST-ONLY',expires_in:1000})};
    const q=JSON.parse(init.body);
    const data=url.endsWith('/order/detail')?list.find(d=>d.orderNum===q.orderNum):
      {list:url.endsWith('history')?[]:list.map(d=>d.orderNum),boolLastPage:true,pages:1,pageNum:1};
    return {ok:true,json:async()=>({code:'1',data})};
  }});
  const release=key=>write({type:'external_release',provider:'smartorder',confirm:'RELEASE'},key);
  return {store,user,current,raw,scan,write,save,configured,release};
}


// Simulate pre-existing local rows left by earlier imports, never a real store.
function legacyRow(h,fields){
  const body=JSON.parse(h.current().body);
  const {external,roomSegments,...base}=body.orders.find(o=>o.external);
  body.orders.push({...base,id:'synthetic-prior',reservationId:'synthetic-prior',transactions:[],
    channelOrderId:'local-unique',source:'direct',...fields});
  h.store.db.prepare('UPDATE properties SET body=? WHERE id=?').run(JSON.stringify(body),propertyId);
}
function rehearsal(t){
  const h=setup(t);h.store.integrationKey=Buffer.alloc(32,4);h.save();return h;
}

test('two different parents sharing a secondary OTA number block release even if a legacy source is unknown',async t=>{
  for(const [source,overlap] of [['other',true],['booking',true],['agoda',false]]){
    const h=rehearsal(t),list=[{...order('A',room(),room('R02',2)),channelOrderNums:['TEST-A','00017']}];
    assert.equal((await h.configured(list,false)).created,2);
    assert.equal((await h.configured(list)).review.consistent,true,'multiple rooms on one parent');
    legacyRow(h,{source,resourceId:'TEST-KL-R3',channelOrderId:' 00017 '});
    const before=h.raw(),result=await h.configured(list);
    assert.equal(result.unchanged,2);
    assert.equal(result.review.issues.duplicates||0,Number(overlap),source);
    assert.equal(result.review.consistent,!overlap);
    if(overlap)assert.throws(()=>h.release(),/sync_review/);
    assert.deepEqual(h.raw(),before);
  }
});

test('an overdue occupant blocks handoff even when the next arrival has non-overlapping dates',async t=>{
  for(const status of ['checked_in','checked_out']){
    const h=rehearsal(t),list=[order('A',{...room(),status:70})];
    assert.equal((await h.configured(list,false)).created,1);
    legacyRow(h,{start:'2028-02-25',end:'2028-02-28',status});
    const before=h.raw(),result=await h.configured(list);
    assert.equal(result.review.issues.occupied||0,status==='checked_in'?2:0);
    assert.equal(result.review.consistent,status==='checked_out');
    if(status==='checked_in')assert.throws(()=>h.release(),/sync_review/);
    assert.deepEqual(h.raw(),before);
  }
});

test('trial compares nights by date and only source payments, retaining counts without guest data',async t=>{
  const h=rehearsal(t);
  const input=(first,paid)=>[{...order('A',{...room(),roomRateDetails:[
    {date:'2028-02-28',rate:first},{date:'2028-02-29',rate:195-first}]}),totalPaidAmount:paid}];
  const empty={existing:0,newStays:0,nightlyChanged:0,paidChanged:0,paidUnknown:0,unresolved:0};
  assert.deepEqual((await h.configured(input(95,70))).review.reconciliation,{...empty,newStays:1});
  assert.equal((await h.configured(input(95,70),false)).created,1);
  const body=JSON.parse(h.current().body),stay=body.orders.find(o=>o.external);
  stay.transactions.push({id:'local-test',type:'payment',amount:1200},{id:'local-deposit',type:'deposit',amount:5000});
  h.store.db.prepare('UPDATE properties SET body=? WHERE id=?').run(JSON.stringify(body),propertyId);
  const before=h.raw(),diff=await h.configured(input(100,65));
  assert.deepEqual(diff.review.reconciliation,{...empty,existing:1,nightlyChanged:1,paidChanged:1});
  assert.equal(diff.review.issues.pendingChanges,1);
  assert(!JSON.stringify(diff.review).includes('TEST-A'));
  assert.throws(()=>h.release(),/sync_review/);
  assert.deepEqual((await h.configured(input(95,70))).review.reconciliation,{...empty,existing:1});
  assert.deepEqual(h.raw(),before);
  stay.folioClosed=true;
  h.store.db.prepare('UPDATE properties SET body=? WHERE id=?').run(JSON.stringify(body),propertyId);
  const blocked=await h.configured(input(100,65));
  assert.equal(blocked.review.issues.amountMismatch,1);
  assert.equal(blocked.review.reconciliation.unresolved,1);
});

test('missing source payment is not proof of zero and older trials cannot authorize a conversion',async t=>{
  const h=rehearsal(t),known=[order('A',room())];
  assert.equal((await h.configured(known,false)).created,1);
  const before=h.raw(),unknown=await h.configured([{...known[0],totalPaidAmount:null}]);
  assert.equal(unknown.review.issues.paidUnknown,1);
  assert.equal(unknown.review.reconciliation.paidUnknown,1);
  assert.throws(()=>h.release(),/sync_review/);
  const matched=await h.configured(known);
  assert.equal(smartOrderStatus(h.store,h.user,propertyId).canRelease,true);
  delete matched.review.reconciliation;
  h.store.db.prepare('UPDATE smartorder_config SET last_report=? WHERE property_id=?').run(JSON.stringify(matched),propertyId);
  assert.equal(smartOrderStatus(h.store,h.user,propertyId).reviewCurrent,false);
  assert.throws(()=>h.release(),/sync_review/);
  assert.deepEqual(h.raw(),before);
});

test('unproven page boundaries cannot silently truncate the arrival list',async()=>{
  const client=new SmartOrderClient({clientId:'synthetic',clientSecret:randomUUID()});
  for(const pages of [null,'',false,0,-1,'1.5']){
    client.post=async()=>({list:['A'],pages});
    await assert.rejects(()=>client.orderNums({hotelNum:17}),/incomplete/);
  }
  client.post=async(_,q)=>({list:[q.pageNum===1?'A':'B'],pages:q.pageNum===1?2:1,boolLastPage:q.pageNum===2});
  await assert.rejects(()=>client.orderNums({hotelNum:17}),/incomplete/);
  client.post=async(_,q)=>({list:[q.pageNum===1?'A':'B'],pages:'2',boolLastPage:q.pageNum===2});
  assert.deepEqual(await client.orderNums({hotelNum:17}),['A','B']);
  client.post=async()=>({list:[],empty:true,pages:0});
  assert.deepEqual(await client.orderNums({hotelNum:17}),[]);
});

test('numeric hotel IDs cannot be rounded to an adjacent hotel before a request, even on a legacy config',async t=>{
  const h=rehearsal(t),hotelNum='9007199254740993';
  assert.throws(()=>saveSmartOrderConfig(h.store,h.user,{propertyId,hotelNum}),/input/);
  let calls=0;
  const client=new SmartOrderClient({clientId:'synthetic',clientSecret:randomUUID()});
  client.post=async()=>{calls++;return {list:[],boolLastPage:true};};
  await assert.rejects(()=>h.scan([],true,{hotelNum,client}),/hotel_num/);
  assert.throws(()=>client.detail(hotelNum,'A'),/hotel_num/);
  assert.equal(calls,0);
});

test('sync rejects calendar rollover at save and covers the last ISO day without sending an invalid bound',async t=>{
  const h=rehearsal(t);
  assert.throws(()=>saveSmartOrderConfig(h.store,h.user,{propertyId,hotelNum:'17',since:'2028-02-30'}),/input/);
  const ranges=[];
  await h.scan([],true,{since:'9999-12-01',until:'9999-12-31',client:{orderNums:async q=>{ranges.push([q.beginDate,q.endDate]);return [];}}});
  assert.deepEqual(ranges,Array(2).fill(['9999-12-01','9999-12-31']));
});

test('a trial checks the entire batch together and never writes stays, claims, receipts or audits',async t=>{
  const h=setup(t),initial=h.raw();
  const input=[order('A',room()),order('B',room())];
  const dry=await h.scan(input);
  assert.equal(dry.floating.length,1);
  assert.equal(dry.review.issues.unassigned,1);
  assert.equal(dry.review.consistent,false);
  assert.deepEqual(h.raw(),initial);
  assert(!JSON.stringify(dry).includes('SYNTHETIC PRIVATE TEXT'));
  const actual=await h.scan(input,false);
  assert.equal(actual.floating.length,1);
  assert.deepEqual(dry.floating,actual.floating);
  assert.equal(actual.created,2);
});

test('on overflow only the affected stay enters the box and it remains a visible blocker on subsequent trials',async t=>{
  const h=setup(t);
  const rooms=JSON.parse(h.current().body).resources.filter(r=>r.propertyId===propertyId&&r.productId==='room');
  const input=rooms.map((r,i)=>order('A'+i,room(r.label)));
  input.push(order('Z',room(),{...room('R02',2),checkInTime:'2028-03-05 15:00:00',checkOutTime:'2028-03-07 12:00:00'}));
  const dry=await h.scan(input);
  assert.equal(dry.boxed.length,1);
  assert.equal(dry.review.issues.boxed,1);
  assert.equal(h.current().revision,0);
  const real=await h.scan(input,false);
  assert.deepEqual(real.errors,[]);
  const items=JSON.parse(h.current().body).orders.filter(o=>o.external?.orderNum==='Z');
  assert.equal(items.length,2);
  assert.equal(items[0].inventoryStatus,'boxed');
  assert.equal(items[1].resourceId,'TEST-KL-R2');
  assert.notEqual(items[1].inventoryStatus,'boxed');
  const next=await h.scan(input,true,{now:now+60000});
  assert.equal(next.review.issues.boxed,1);
  assert.equal(next.review.consistent,false);
});

test('empty details, duplicate stay keys, unmatched siblings and wrong source must not write a partial order',async t=>{
  const h=setup(t);
  const input=[order('A'),order('B',room(),room('R02')),order('C',room(),room('missing',2)),
    {...order('D',room('R04')),hotelNum:18},order('E',{...room(),checkInTime:'2028-02-31'})];
  const initial=h.raw();
  for(const dry of [true,false]){
    const result=await h.scan(input,dry);
    assert.equal(result.stays,0);
    assert.deepEqual(result.problems.map(p=>p.code),['empty_order','duplicate_stay','room_type','source_mismatch','dates']);
    assert.deepEqual(h.raw(),initial);
  }
  assert.equal(syncCommand(JSON.parse(h.current().body),propertyId,input[2],'private').command,null);
});

test('incomplete pages and mixed up detail identifiers are never counted as verified',async t=>{
  const c=new SmartOrderClient({clientId:'test',clientSecret:randomUUID()});
  c.post=async()=>({list:['SO1'],pages:2,boolLastPage:false});
  await assert.rejects(()=>c.orderNums({hotelNum:17,maxPages:1}),/incomplete/);
  c.post=async()=>({pages:1});
  await assert.rejects(()=>c.orderNums({hotelNum:17}),/incomplete/);
  const h=setup(t);
  const report=await h.scan([],false,{client:{orderNums:async()=>['X'],detail:async()=>order('Y',room())}});
  assert.equal(report.problems[0].code,'source_mismatch');
  assert.equal(h.current().revision,0);
});

test('conversion uses a clean, matching trial under the current property revision and stores an audit receipt',async t=>{
  const h=setup(t);
  h.store.integrationKey=Buffer.alloc(32,4);h.save();
  const input=[order('A',room())];
  await h.configured(input,false);
  assert.throws(()=>h.release(),/sync_review/);
  const missing=await h.configured([]);
  assert.equal(missing.review.issues.missing,1);
  assert.throws(()=>h.release(),/sync_review/);
  const diff=await h.configured([order('A',room('R02'))]);
  assert.equal(diff.review.issues.pendingChanges,1);
  assert.throws(()=>h.release(),/sync_review/);
  const ok=await h.configured(input);
  assert.equal(ok.review.consistent,true);
  h.write({type:'memo_save',date:since,text:'synthetic'});
  assert.equal(smartOrderStatus(h.store,h.user,propertyId).reviewCurrent,false);
  assert.throws(()=>h.release(),/sync_review/);
  await h.configured(input);
  h.save();
  assert.throws(()=>h.release(),/sync_review/);
  await h.configured(input);
  assert.equal(smartOrderStatus(h.store,h.user,propertyId).reviewCurrent,true);
  const key=randomUUID(),rev=h.current().revision,result=h.release(key);
  assert.equal(result.revision,rev+1);
  assert.equal(JSON.parse(h.current().body).orders.find(o=>o.external).external.released,true);
  const replay=h.store.command(h.user,{key,expectedRevision:rev,command:{propertyId,type:'external_release',provider:'smartorder',confirm:'RELEASE'}});
  assert.equal(replay.replayed,true);
  const audit=h.store.db.prepare('SELECT * FROM audit WHERE id=?').get(result.id);
  assert.equal(JSON.parse(audit.summary).released,1);
  assert(!JSON.stringify(audit).includes('SYNTHETIC PRIVATE TEXT'));
});

test('a changed property during trial, matching OTA duplicate or a failed history request blocks conversion',async t=>{
  const h=setup(t);
  const a=order('A',room()),b={...order('B',room('R02')),channelOrderNums:a.channelOrderNums};
  const both=await h.scan([a,b]);
  assert(both.review.issues.duplicates>0);
  const changed=await h.scan([],true,{client:{orderNums:async({history})=>{if(history)throw Error('unavailable');return ['A'];},
    detail:async()=>{h.write({type:'memo_save',date:since,text:'synthetic'});return a;}}});
  assert.equal(changed.review.issues.stale,1);
  assert.equal(changed.review.issues.errors,1);
  assert.equal(changed.review.consistent,false);
});
