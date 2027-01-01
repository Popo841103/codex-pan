import test from 'node:test';
import assert from 'node:assert/strict';
import {seed,apply,preview} from '../src/demo-store.js';
import {Store} from '../server/store.js';
const command=(type,extra={})=>({type,propertyId:'TEST-KL',id:'test-action',at:'2027-01-10T08:00:00Z',date:'2027-01-10',...extra});
const book=(s,extra={})=>apply(s,command('create',{id:'reservation',guest:'TEST guest',productId:'room',gender:'any',start:'2027-01-10',end:'2027-01-12',resourceId:'TEST-KL-R1',...extra}));
test('bulk cleaning is scoped, rejects mixed in-house selection and leaves input unchanged',()=>{
 let s=book(seed());s=apply(s,command('checkin',{orderId:'reservation'}));const before=JSON.stringify(s);
 assert.throws(()=>apply(s,command('bulk_clean',{resourceIds:['TEST-KL-R2','TEST-KL-R1'],cleaning:'dirty'})),/occupied/);
 assert.equal(JSON.stringify(s),before);
 assert.throws(()=>apply(s,command('bulk_clean',{resourceIds:['TEST-KL-R2','TEST-PG-R1'],cleaning:'dirty'})),/scope/);
 assert.throws(()=>apply(s,command('bulk_clean',{resourceIds:['TEST-KL-R2','TEST-KL-R2'],cleaning:'dirty'})),/input/);
 const next=apply(s,command('bulk_clean',{resourceIds:['TEST-KL-R2','TEST-KL-R3'],cleaning:'dirty'}));
 assert.equal(next.resources.find(r=>r.id==='TEST-KL-R2').cleaning,'dirty');assert.equal(next.resources.find(r=>r.id==='TEST-KL-R3').cleaning,'dirty');
});
test('bulk release splits intervals and preserves unselected atoms',()=>{
 let s=apply(seed(),command('bulk_block',{resourceIds:['TEST-KL-R1','TEST-KL-R2'],start:'2027-01-10',end:'2027-01-15',reason:'TEST repair'}));
 s=apply(s,command('bulk_unblock',{id:'release',resourceIds:['TEST-KL-R1'],start:'2027-01-11',end:'2027-01-13'}));
 assert.equal(s.blocks.length,3);
 assert(s.blocks.some(b=>b.atoms.includes('TEST-KL-R2')&&b.start==='2027-01-10'&&b.end==='2027-01-15'));
 assert(s.blocks.some(b=>b.atoms.includes('TEST-KL-R1')&&b.end==='2027-01-11'));
 assert(s.blocks.some(b=>b.atoms.includes('TEST-KL-R1')&&b.start==='2027-01-13'));
 preview(s,'TEST-KL');
 assert.throws(()=>apply(s,command('bulk_block',{resourceIds:['TEST-KL-R3'],start:'2027-02-30',end:'2027-03-05'})),/date_range/);
});
test('bulk blocked dates conflict atomically with fixed reservations and never evict overdue guests',()=>{
 let s=book(seed());const before=JSON.stringify(s);
 assert.throws(()=>apply(s,command('bulk_block',{resourceIds:['TEST-KL-R2','TEST-KL-R1'],start:'2027-01-11',end:'2027-01-14',reason:'Synthetic'})));
 assert.equal(JSON.stringify(s),before);
 s=apply(s,command('checkin',{orderId:'reservation'}));
 assert.throws(()=>apply(s,command('bulk_block',{resourceIds:['TEST-KL-R1'],start:'2027-01-15',end:'2027-01-16',reason:'Synthetic'})),/occupied/);
});
test('bulk commands use one transaction, receipt and audit event; finance cannot run them',()=>{
 const store=new Store(':memory:');try{
 store.seedTestProperties();const admin=store.createUser({username:'test-admin',password:'test-password-only',role:'admin',propertyIds:['TEST-KL']});
 const finance=store.createUser({username:'test-finance',password:'test-password-only',role:'finance',propertyIds:['TEST-KL']});
 const request={key:'bulk-request-001',expectedRevision:0,command:command('bulk_block',{resourceIds:['TEST-KL-R1','TEST-KL-R2'],start:'2027-01-10',end:'2027-01-13',reason:'Synthetic'})};
 const result=store.command(admin,request);assert.equal(store.command(admin,request).replayed,true);
 const state=store.read(admin);assert.equal(state.revisions['TEST-KL'],1);assert.equal(state.blocks.length,1);assert.equal(state.audit.length,1);assert.equal(state.audit[0].resourceIds.length,2);
 assert.throws(()=>store.command(finance,{...request,key:'finance-request'}),/forbidden/);
 assert.equal(store.db.prepare("SELECT COUNT(DISTINCT atom || ':' || substr(night,1,10)) n FROM claims").get().n,6);
 const before=JSON.stringify(store.read(admin));
 assert.throws(()=>store.command(admin,{key:'invalid-request',expectedRevision:1,command:command('bulk_clean',{resourceIds:['TEST-KL-R3','TEST-PG-R1'],cleaning:'dirty'})}),/scope/);
 assert.equal(JSON.stringify(store.read(admin)),before);assert.ok(result.id);
 }finally{store.close();}
});

const multiBlock=extra=>command('bulk_block',{
  resourceIds:['TEST-KL-R1','TEST-KL-R2'],blockType:'out_of_service',reason:'TEST service',
  ranges:[{start:'2028-03-04',end:'2028-03-08'},{start:'2028-02-28',end:'2028-03-03'},{start:'2028-02-29',end:'2028-03-04'}],
  weekdays:[1,2,4],...extra
});
test('operational holds check the occupied resource at the selected property only',()=>{
  const state=seed(),id='TEST-KL-R1';
  const pg=state.resources.find(r=>r.id==='TEST-PG-R1');
  pg.id=id;
  state.orders.push({propertyId:'TEST-PG',id:'pending-out',resourceId:id,productId:'room',status:'checked_in',
    start:'2027-01-08',end:'2027-01-10',gender:'any'});
  const single=command('block',{resourceId:id,start:'2027-01-11',end:'2027-01-13',reason:'TEST'});
  const batch=multiBlock({resourceIds:[id]});
  for(const c of [single,batch]){
    assert(apply(state,c).blocks.every(b=>b.propertyId==='TEST-KL'&&!b.atoms.includes(pg.atoms[0])));
    assert.throws(()=>apply(state,{...c,propertyId:'TEST-PG'}),/occupied/);
  }
});
test('multiple closure periods use a weekday union, log only closed nights and leave gaps open',()=>{
  const first=seed(),before=structuredClone(first);
  const expected=[['2028-02-28','2028-03-01'],['2028-03-02','2028-03-03'],['2028-03-06','2028-03-08']];
  const state=apply(first,multiBlock());
  assert.deepEqual(state.blocks.map(b=>[b.start,b.end]),expected);
  assert.equal(new Set(state.blocks.map(b=>b.id)).size,3);
  assert(state.blocks.every(b=>b.atoms.length===2&&b.reason==='TEST service'));
  assert.deepEqual(state.audit[0].roomStatusRows.map(r=>[r.resourceId,r.action,r.start,r.end]),
    expected.flatMap(([a,b])=>[1,2].map(n=>['TEST-KL-R'+n,'out_of_service',a,b])));
  assert.deepEqual(first,before);
  book(state,{start:'2028-03-01',end:'2028-03-02'});
  assert.throws(()=>book(state,{start:'2028-03-02',end:'2028-03-03'}));
  const released=apply(state,command('bulk_unblock',{id:'part',resourceIds:['TEST-KL-R1'],blockIds:[state.blocks[1].id],start:'2028-03-01',end:'2028-03-05'}));
  book(released,{start:'2028-03-02',end:'2028-03-03'});
  assert.throws(()=>book(released,{resourceId:'TEST-KL-R2',start:'2028-03-02',end:'2028-03-03'}));
  assert.throws(()=>book(released,{start:'2028-03-06',end:'2028-03-07'}));
  assert.deepEqual(released.audit[1],state.audit[0]);
});
test('malformed, empty, mixed or oversized closure periods and stale in-house rooms fail closed',()=>{
  const s=seed(),range={start:'2028-02-29',end:'2028-03-01'};
  const invalid=[
    {ranges:[]},{ranges:null},{ranges:[range,null]},{ranges:[range,{...range,end:range.start}]},
    {ranges:[{...range,start:'2028-02-30'}]},{ranges:Array(21).fill(range)},
    {weekdays:[0]},{weekdays:[2.5]},{weekdays:[]},{weekdays:['1']},{weekdays:null},
    {ranges:[range],weekdays:[1]},{start:range.start,end:range.end},{ranges:[range],weekdays:undefined},
    {ranges:[{start:'2028-01-01',end:'2029-01-01'},range,{start:'2029-01-03',end:'2029-01-04'}],weekdays:[1,2,3,4,5,6,7]}
  ];
  for(const fields of invalid)assert.throws(()=>apply(s,multiBlock(fields)),/date_range/);
  assert.throws(()=>apply(s,multiBlock({type:'bulk_unblock',...range})),/date_range/);
  const taken=apply(book(s),command('checkin',{orderId:'reservation'}));
  assert.throws(()=>apply(taken,multiBlock()),/occupied/);
});
test('a conflict on the final selected night leaves no partial blocks, audit, claims or receipt',()=>{
  const store=new Store(':memory:');
  try{
    store.seedTestProperties();
    const admin=store.createUser({username:'test-blocks',password:'test-password-only',role:'admin',propertyIds:['TEST-KL']});
    store.command(admin,{key:'fixed-test-0001',expectedRevision:0,command:command('create',{
      productId:'room',resourceId:'TEST-KL-R2',start:'2028-03-07',end:'2028-03-08',guest:'TEST',gender:'any'
    })});
    const before=store.read(admin),request={key:'blocks-test-0002',expectedRevision:1,command:multiBlock()};
    const counts=()=>store.db.prepare("SELECT COUNT(DISTINCT atom || ':' || substr(night,1,10)) n FROM claims").get().n;
    assert.throws(()=>store.command(admin,request),/inventory_conflict/);
    assert.deepEqual(store.read(admin),before);
    assert.equal(counts(),1);
    request.command=multiBlock({resourceIds:['TEST-KL-R1','TEST-KL-R3']});
    store.command(admin,request);
    assert.equal(store.command(admin,request).replayed,true);
    const state=store.read(admin);
    assert.equal(state.revisions['TEST-KL'],2);
    assert.equal(state.audit.filter(row=>row.type==='bulk_block').length,1);
    const log=state.audit.find(row=>row.type==='bulk_block');
    assert.equal(log.roomStatusRows.length,6);
    assert.equal(log.blockChange.after.length,3);
    assert.equal(counts(),11);
    assert.deepEqual(state.orders,before.orders);
  }finally{store.close();}
});
test('guest metadata, manual reference, custom color and Trip.com persist without implying a live channel',()=>{
 const s=book(seed(),{source:'tripcom',email:'test@example.invalid',phone:'TEST ONLY',color:'blue',channelOrderId:'TEST-REF'});
 assert.equal(s.orders[0].source,'tripcom');assert.equal(s.orders[0].color,'blue');assert.equal(s.orders[0].channelOrderId,'TEST-REF');
 assert.throws(()=>book(seed(),{color:'url(javascript:bad)'}),/input/);
 const next=apply(s,command('edit',{orderId:'reservation',guest:'TEST updated',start:'2027-01-10',end:'2027-01-12',nightly:0,source:'tripcom'}));
 assert.equal(next.orders[0].email,'test@example.invalid');assert.equal(next.orders[0].color,'blue');
});
