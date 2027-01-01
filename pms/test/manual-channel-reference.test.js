import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {apply,seed,directoryEntries} from '../src/demo-store.js';
import * as reservations from '../src/reservations.js';
import {nobedsSyncCommand} from '../src/nobeds-orders.js';
import {syncCommand} from '../src/smartorder-sync.js';
import {Store} from '../server/store.js';

const propertyId='TEST-KL',roomTypeId='TEST-KL-legacy-room-any',ref='TEST-OTA-001';
const date='2029-01-02',end='2029-01-03',at='2029-01-01T00:00:00Z';
const row={roomTypeId,productId:'room',gender:'any',nightly:10000,start:date,end,
  occupants:[{name:'TEST',gender:'any'}]};
const single={...row,type:'create',propertyId,id:'desk',guest:'TEST',at,date,source:'booking',channelOrderId:ref};
const parent={...single,type:'create_reservation',mode:'reserve',bookingKind:'individual',autoAssign:false,stays:[row]};
const edit=(orderId,fields={})=>({...single,type:'edit',id:'edit',orderId,...fields});
function mirror(s,provider){
  const result=provider==='nobeds'
    ?nobedsSyncCommand(s,propertyId,{order_id:1,room_id:11,checkin:date,checkout:end,total:100,
      prepay:50,referral:'Booking.com',referral_order_id:ref,status:'confirmed'},{11:roomTypeId},'test')
    :syncCommand(s,propertyId,{orderNum:'S1',channelName:'Booking.com',channelOrderNums:[ref],
      reserveStatus:2,currency:'MYR',totalPaidAmount:50,accomOrderInfos:[{roomOrderNum:1,
        roomSerialNum:'R01',status:40,checkInTime:date,checkOutTime:end,roomTotalAmount:100}]},'test');
  return {...result.command,id:'mirror',at};
}

test('reference lookup trims both sides and checks all available parent references without guessing identifiers',()=>{
  const o={channelOrderId:' '+ref+' ',external:{parentReferences:[' ANOTHER ','',null]}};
  assert.equal(reservations.orderHasReference(o,ref),true);
  assert.equal(reservations.orderHasReference(o,' ANOTHER'),true);
  for(const absent of [undefined,null,'','  ','another','OTHER',ref.slice(1)])assert.equal(reservations.orderHasReference(o,absent),false);
  assert.equal(reservations.orderHasReference({channelOrderId:'0123'},'123'),false);
  assert.equal(reservations.orderHasReference({channelOrderId:'123'},'123'),true);
});

for(const provider of ['smartorder','nobeds']){
  test(provider+' first prevents duplicate manual stays and reference edits without touching the external receipt',()=>{
    const mirrored=apply(seed(),mirror(seed(),provider));
    const s=apply(mirrored,{...single,id:'unrelated',channelOrderId:'OTHER'});
    const before=structuredClone(s);
    for(const request of [single,parent,edit('unrelated')]){
      assert.throws(()=>apply(s,{...request,channelOrderId:' '+ref+' '}),/duplicate_channel/);
      assert.deepEqual(s,before);
    }
    assert.equal(s.orders[0].transactions[0].amount,5000);
  });
}

test('legacy padding, unknown sources in either direction and secondary references require review',()=>{
  for(const [oldSource,newSource] of [['booking','booking'],['booking','other'],['other','booking']]){
    const s=apply(seed(),{...single,id:'old',source:oldSource});
    s.orders[0].channelOrderId=' '+ref+' ';
    for(const request of [parent,single]){
      assert.throws(()=>apply(s,{...request,source:newSource}),/duplicate_channel/);
      assert.equal(apply(s,{...request,source:newSource,channelOrderId:' '}).orders.length,2);
    }
  }
  const mirrored=apply(seed(),mirror(seed(),'smartorder'));
  mirrored.orders[0].external.parentReferences=[ref,'TEST-SECOND'];
  assert.throws(()=>apply(mirrored,{...parent,channelOrderId:'TEST-SECOND'}),/duplicate_channel/);
  const other=apply(mirrored,{...single,id:'another',source:'agoda',channelOrderId:'TEST-SECOND'});
  assert.throws(()=>apply(other,edit('another',{channelOrderId:'TEST-SECOND'})),/duplicate_channel/);
});

test('one parent may own multiple stays but a new stay cannot claim to be a sibling',()=>{
  const s=apply(seed(),{...parent,id:'root',channelOrderId:' '+ref+' ',stays:[row,row]});
  const [a,b]=s.orders;
  assert.deepEqual([a.channelOrderId,b.channelOrderId],[ref,ref]);
  assert.throws(()=>apply(s,{...single,orderId:a.id,reservationId:'root'}),/duplicate_channel/);
  const changed=apply(s,edit(a.id,{channelOrderId:'OTHER'}));
  const restored=apply(changed,edit(a.id));
  assert.deepEqual(restored.orders.map(o=>o.channelOrderId),[ref,ref]);
  const fake=apply(s,{...single,id:'unrelated',channelOrderId:'OTHER'});
  fake.orders.at(-1).reservationId='root';
  assert.throws(()=>apply(fake,edit('unrelated',{reservationId:'root'})),/duplicate_channel/);
  assert.equal(apply(s,{...single,source:'agoda'}).orders.length,3);
  assert.equal(apply(s,{...single,propertyId:'TEST-PG',roomTypeId:'TEST-PG-legacy-room-any'}).orders.length,3);
});

test('unrelated edits of legacy collisions preserve historical identifiers, changing only the source still checks',()=>{
  const s=apply(seed(),{...single,id:'a'});
  const different=apply(s,{...single,id:'b',source:'agoda'});
  assert.throws(()=>apply(different,edit('b',{channelOrderId:undefined})),/duplicate_channel/);
  different.orders[1].source='booking';
  different.orders[1].channelOrderId=' '+ref+' ';
  const kept=apply(different,edit('b',{notes:'TEST note',channelOrderId:undefined})).orders[1];
  assert.equal(kept.notes,'TEST note');
  assert.equal(kept.channelOrderId,' '+ref+' ');
  assert.equal(apply(different,edit('b',{channelOrderId:'  NEW  '})).orders[1].channelOrderId,'NEW');
});

test('importing a paid row before an unresolved duplicate rolls back the file and reports the source row',()=>{
  const s=apply(seed(),mirror(seed(),'nobeds'));
  const before=structuredClone(s),importId='TEST-IMPORT';
  const batch={type:'import_batch',id:'test-batch',propertyId,importId,kind:'bookings',fileName:'TEST.csv',at,date,part:1,parts:1,
    rows:[{row:2,commands:[{...single,id:importId+'A',channelOrderId:'OTHER'},
      {type:'payment',kind:'payment',method:'cash',amount:1000,id:importId+'P',orderId:importId+'A'}]},
    {row:3,commands:[{...single,id:importId+'B',source:'other'}]}]};
  assert.throws(()=>apply(s,batch),/import_row:3:duplicate_channel/);
  assert.deepEqual(s,before);
});

test('hourly inventory filtering does not discard a reference held by an earlier hourly reservation',()=>{
  const s=apply(seed(),{type:'directory_entry_save',kind:'hourly',name:'TEST hourly',propertyId,id:'plan',at,
    roomTypeId,minHours:1,maxHours:8,unitHours:1,baseAmount:1000,unitAmount:500});
  const command={type:'create_hourly',propertyId,at,guest:'TEST hourly',usageDate:date,id:'first',
    hourlyId:directoryEntries(s,propertyId,'hourly')[0].entryId,resourceId:'TEST-KL-R1',startTime:'10:00',hours:2,channelOrderId:ref};
  const first=apply(s,command);
  const next={...command,startTime:'12:00',id:'next'};
  assert.throws(()=>apply(first,next),/duplicate_channel/);
  assert.throws(()=>apply(s,{...next,source:'booking'}),/input/);
  assert.equal(apply(first,{...next,channelOrderId:''}).orders.at(-1).source,'direct');
});

test('shared store rejects a new key for the same channel while replaying the original key only once',t=>{
  const store=new Store(':memory:');
  t.after(()=>store.close());
  store.seedTestProperties();
  const user=store.createUser({username:'test-manual-ref',password:randomUUID(),role:'admin',propertyIds:[propertyId]});
  const snapshot=()=>store.db.prepare('SELECT revision,body FROM properties WHERE id=?').get(propertyId);
  const counts=()=>store.db.prepare('SELECT (SELECT count(*) FROM receipts) receipts, (SELECT count(*) FROM audit) entries').get();
  const command={...parent,stays:[row,row]};
  const req={key:randomUUID(),expectedRevision:snapshot().revision,command};
  store.command(user,req);
  const saved=snapshot(),ledger=counts();
  store.command(user,req);
  assert.throws(()=>store.command(user,{key:randomUUID(),expectedRevision:saved.revision,
    command:{...single,reservationId:JSON.parse(saved.body).reservations[0].id}}),e=>e.status===400&&e.message==='duplicate_channel');
  assert.deepEqual(snapshot(),saved);
  assert.deepEqual(counts(),ledger);
  assert.equal(JSON.parse(saved.body).orders.length,2);
});
