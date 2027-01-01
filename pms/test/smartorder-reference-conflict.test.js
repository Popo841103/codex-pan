import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {apply,seed} from '../src/demo-store.js';
import {buildImport} from '../src/import-center.js';
import {nobedsSyncCommand} from '../src/nobeds-orders.js';
import {syncCommand} from '../src/smartorder-sync.js';
import {runSmartOrderSync} from '../server/smartorder-sync.js';
import {Store} from '../server/store.js';

const propertyId='TEST-KL',start='2029-01-02',end='2029-01-03',at='2029-01-01T00:00:00Z';
const ref='TEST-OTA-001',type='TEST-KL-legacy-room-any';
const room=(n=1,patch={})=>({roomOrderNum:n,roomSerialNum:'R0'+n,status:40,
  checkInTime:start,checkOutTime:end,roomTotalAmount:100,...patch});
const order=(patch={})=>({orderNum:'S1',channelName:'Booking.com',channelOrderNums:[ref],reserveStatus:2,
  currency:'MYR',totalPaidAmount:50,accomOrderInfos:[room()],...patch});
const translate=(state,input)=>syncCommand(state,propertyId,input,'synthetic');
const mirror=(state,input)=>apply(state,{...translate(state,input).command,at,id:randomUUID()});
const conflict=(state,input)=>{
  const before=structuredClone(state),result=translate(state,input);
  assert.equal(result.command,null);
  assert.deepEqual(result.problems,[{code:'channel_reference_conflict'}]);
  assert.deepEqual(state,before);
};
const fromNobeds=state=>nobedsSyncCommand(state,propertyId,{order_id:1,room_id:11,checkin:start,checkout:end,
  total:100,prepay:50,referral:'Booking.com',referral_order_id:ref,status:'confirmed'},{11:type},'test').command;

function fixture(t){
  const store=new Store(':memory:');
  t.after(()=>store.close());
  store.seedTestProperties();
  const username='synthetic-references';
  store.createUser({username,password:randomUUID(),role:'admin',propertyIds:[propertyId]});
  const user=store.db.prepare('SELECT id FROM users WHERE username=?').get(username);
  const snapshot=()=>store.db.prepare('SELECT revision,body FROM properties WHERE id=?').get(propertyId);
  const rows=()=>JSON.parse(snapshot().body).orders;
  const run=(detail,dryRun=false)=>runSmartOrderSync({store,propertyId,username,dryRun,hotelNum:'test',since:start,until:end,
    now:Date.parse(at),client:{orderNums:async()=>[detail.orderNum],detail:async()=>detail}});
  return {store,user,snapshot,rows,run};
}

test('NOBEDS first prevents a second SmartOrder parent, its cancellation or a partial multi-room write in both runs',async t=>{
  const {store,user,snapshot,run}=fixture(t);
  store.command(user,{key:randomUUID(),expectedRevision:snapshot().revision,command:fromNobeds(JSON.parse(snapshot().body))});
  const before=snapshot();
  for(const detail of [order(),order({accomOrderInfos:[room(1,{status:50})],totalPaidAmount:0}),
    order({channelOrderNums:['OTHER',' '+ref+' '],accomOrderInfos:[room(),room(2)]})]){
    for(const dryRun of [true,false]){
      const result=await run(detail,dryRun);
      assert.deepEqual(result.problems,[{orderNum:'S1',code:'channel_reference_conflict'}]);
      assert.deepEqual([result.created,result.updated,result.stays],[0,0,0]);
      if(dryRun)assert.equal(result.review.consistent,false);
      assert.deepEqual(snapshot(),before);
    }
  }
  const rows=JSON.parse(before.body).orders;
  assert.equal(rows.length,1);
  assert.equal(rows[0].transactions[0].amount,5000);
});

for(const [name,detail] of [
  ['same SmartOrder stay cannot be cancelled by a different OTA using the same reference',
    order({channelName:'Agoda',totalPaidAmount:0,accomOrderInfos:[room(1,{status:50})]})],
  ['another SmartOrder parent cannot post the same OTA reference and receipt twice',
    order({orderNum:'S2',accomOrderInfos:[room(2,{roomOrderNum:1})]})]
]){
  test(name,async t=>{
    const {run,rows,snapshot}=fixture(t);
    assert.equal((await run(order())).created,1);
    const before=snapshot();
    const trial=await run(detail,true);
    assert.deepEqual(snapshot(),before);
    const write=await run(detail);
    assert.deepEqual(rows().map(o=>[o.external.id,o.status,o.source,o.transactions.map(tx=>tx.amount)]),
      [['S1:1','confirmed','booking',[5000]]]);
    assert.deepEqual(snapshot(),before);
    for(const result of [trial,write]){
      assert.deepEqual(result.problems.map(p=>p.code),['channel_reference_conflict']);
      assert.deepEqual([result.created,result.updated,result.stays],[0,0,0]);
    }
    assert.equal(trial.review.consistent,false);
  });
}

test('same-parent additions and Booking aliases preserve the original receipt, while a separate Agoda parent can reuse its number',async t=>{
  const {run,rows}=fixture(t);
  assert.equal((await run(order())).created,1);
  const receipt=rows()[0].transactions[0];
  const extend=await run(order({channelName:' BOOKING ',accomOrderInfos:[room(1,{checkOutTime:'2029-01-04'})]}));
  assert.deepEqual([extend.created,extend.updated],[0,1]);
  assert.equal(rows()[0].end,'2029-01-04');
  const add=await run(order({accomOrderInfos:[room(1,{checkOutTime:'2029-01-04'}),room(2)]}));
  assert.equal(add.created,1);
  assert.deepEqual(rows().map(o=>[o.external.id,o.transactions]),[['S1:1',[receipt]],['S1:2',[]]]);
  const independent=await run(order({orderNum:'S2',channelName:'Agoda',accomOrderInfos:[room(3,{roomOrderNum:1})]}));
  assert.equal(independent.created,1);
  assert.deepEqual(rows().map(o=>[o.external.id,o.source,o.channelOrderId]),
    [['S1:1','booking',ref],['S1:2','booking',ref],['S2:1','agoda',ref]]);
  assert.deepEqual(rows()[0].transactions,[receipt]);
  assert.equal(rows()[2].transactions[0].amount,5000);
});

test('CSV and local stays require review for matching OTA aliases or unresolved sources, but distinct known channels do not',()=>{
  const state=seed(),importId='REF-IMPORT';
  const data=buildImport(state,propertyId,'bookings',[
    ['guest','room','arrival','departure','total','paid','source','channel order id'],
    ['Test','R02',start,end,'100','50','Ctrip',ref]
  ],importId,{requireBookingPrice:true});
  assert.deepEqual(data.errors,[]);
  const imported=apply(state,{type:'import_batch',id:importId+'-one',importId,propertyId,at,kind:'bookings',
    fileName:'test.csv',part:1,parts:1,rows:data.items});
  conflict(imported,order({channelName:' Trip.com '}));
  const local=apply(state,{id:'desk',type:'create',at,propertyId,roomTypeId:type,productId:'room',guest:'Test',
    gender:'any',start,end,nightly:10000,channelOrderId:ref,source:'booking'});
  conflict(local,order({channelName:'BOOKING'}));
  for(const input of [order({channelName:'Agoda'}),order({channelOrderNums:['TEST-OTA-01']}),
    order({channelOrderNums:[]}),order({channelOrderNums:['   ']})]){
    assert.ok(translate(local,input).command);
  }
  local.orders[0].propertyId='TEST-PG';
  assert.ok(translate(local,order()).command);
  Object.assign(local.orders[0],{propertyId,source:'other'});
  conflict(local,order({channelName:'Unknown partner'}));
  conflict(local,order());
  local.orders[0].source='agoda';
  conflict(local,order({channelName:'Hotels.com'}));
  assert.ok(translate(local,order({channelName:'Hotels.com',channelOrderNums:['OTHER']})).command);
  local.orders[0].source='bookingengine';
  assert.ok(translate(local,order()).command);
});

test('a changed nonempty channel reference on the same external stay cannot cancel it or replace its receipt',()=>{
  const state=mirror(seed(),order());
  for(const provider of ['smartorder',undefined]){
    state.orders[0].external.provider=provider;
    conflict(state,order({channelOrderNums:['DIFFERENT'],totalPaidAmount:0,accomOrderInfos:[room(1,{status:50})]}));
    conflict(state,order({channelOrderNums:['NEW-1','NEW-2'],accomOrderInfos:[room(),room(2)]}));
    assert.equal(translate(state,order({channelOrderNums:[]})).command.stays[0].channelOrderId,ref);
    assert.equal(state.orders[0].status,'confirmed');
    assert.equal(state.orders[0].transactions[0].amount,5000);
  }
});

test('same stay cannot lose its OTA by blanking or changing an unrecognised channel before cancelling',()=>{
  const state=mirror(seed(),order());
  for(const channelName of [undefined,'','Hotels.com','Front Desk']){
    conflict(state,order({channelName,totalPaidAmount:0,accomOrderInfos:[room(1,{status:50})]}));
  }
  const unresolved=mirror(seed(),order({channelName:'Hotels.com'}));
  conflict(unresolved,order({channelName:'Unresolved other channel',totalPaidAmount:0,accomOrderInfos:[room(1,{status:50})]}));
  assert.ok(translate(unresolved,order({channelName:' Hotels.COM '})).command);
});

test('malformed or overlong references do not become an accepted truncated booking key',()=>{
  for(const channelOrderNums of ['wrong-shape',[{}],[ref,'X'.repeat(101)],[Number.MAX_SAFE_INTEGER+1]]){
    const result=translate(seed(),order({channelOrderNums}));
    assert.deepEqual(result.problems,[{code:'order_shape'}]);
    assert.equal(result.command,null);
  }
});

test('multi-room parents keep distinct stays, same-origin extensions and unchanged references after list reordering',()=>{
  const first=order({channelOrderNums:[ref,'ALT'],totalPaidAmount:150,accomOrderInfos:[room(),room(2)]});
  const state=mirror(seed(),first);
  assert.deepEqual(state.orders.map(o=>o.transactions[0].amount),[10000,5000]);
  assert.deepEqual(state.orders.map(o=>o.channelOrderId),[ref,ref]);
  const next=mirror(state,{...first,channelOrderNums:['ALT',ref],
    accomOrderInfos:[room(1,{checkOutTime:'2029-01-04'}),room(2)]});
  assert.equal(next.orders.length,2);
  assert.equal(next.orders[0].end,'2029-01-04');
  assert.deepEqual(next.orders.map(o=>o.channelOrderId),[ref,ref]);
  assert.deepEqual(next.orders.map(o=>o.transactions[0].amount),[10000,5000]);
});

test('a pre-existing conflict cannot prevent a same-parent extension but a new sibling still requires review',()=>{
  const state=mirror(seed(),order());
  state.orders.push({...state.orders[0],id:'other-source',resourceId:null,external:{provider:'nobeds',id:'4:1'}});
  assert.ok(translate(state,order({accomOrderInfos:[room(1,{checkOutTime:'2029-01-04'})]})).command);
  conflict(state,order({accomOrderInfos:[room(),room(2)]}));
  state.orders.pop();
  state.orders[0].external.released=true;
  conflict(state,order({orderNum:'NEW'}));
});
