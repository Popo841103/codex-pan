// Three fictional properties in a single disposable database. This exercise never
// contacts a provider, enables a scheduler, or reads a remote PMS or an export.
import assert from 'node:assert/strict';
import {randomBytes,randomUUID} from 'node:crypto';
import {Store} from '../server/store.js';
import {buildImport,parseCsv} from '../src/import-center.js';
import {syncCommand} from '../src/smartorder-sync.js';
import {createDailyAvailabilityReader} from '../src/rate-availability.js';
import {parityReport} from '../src/financial-reports.js';
import {previewRateBatch} from '../src/rates.js';
import {apply,seed,preview,folio} from '../src/demo-store.js';
import {ensureNobedsTable,saveNobedsConfig} from '../server/nobeds-sync.js';
import {ensureNobedsOrderTables,saveNobedsRoomMap,runNobedsOrders,nobedsOrdersStatus} from '../server/nobeds-orders-sync.js';

import {ensureNobedsPushTables,saveNobedsPush,runNobedsPush,nobedsPushStatus} from '../server/nobeds-push.js';

const sites=['TEST-JOHOR-A','TEST-JOHOR-B','TEST-KL'];
const channelRef='TEST-SAME-REF',checkin='2029-01-03',checkout='2029-01-05';
const store=new Store(':memory:');
const originalFetch=globalThis.fetch;
let blocked=0;
globalThis.fetch=async()=>{blocked++;throw Error('No network in this drill');};
try{
  ensureNobedsTable(store.db);
  ensureNobedsOrderTables(store.db);
  ensureNobedsPushTables(store.db);
  store.integrationKey=randomBytes(32);
  const admin=store.createUser({username:'synthetic-admin',password:randomUUID(),role:'admin',propertyIds:[]});
  const read=()=>store.read(admin);
  const command=(propertyId,body)=>store.command(admin,{
    key:randomUUID(),expectedRevision:read().revisions[propertyId]??0,command:{propertyId,...body}
  });
  const bookings=id=>read().orders.filter(o=>o.propertyId===id);
  const snapshot=()=>['properties','claims','receipts','audit','booking_requests','notifications']
    .map(table=>store.db.prepare('SELECT * FROM '+table).all());
  const stored=id=>store.db.prepare('SELECT body,revision FROM properties WHERE id=?').get(id);
  const importRows=(id,kind,text)=>{
    const importId='IMP-'+id+'-'+kind;
    const result=buildImport(read(),id,kind,parseCsv(text),importId);
    assert.deepEqual(result.errors,[]);
    assert.deepEqual(result.unknown,[]);
    command(id,{type:'import_batch',importId,kind,fileName:kind+'.csv',part:1,parts:1,rows:result.items});
  };
  const types=new Map();
  for(const [i,id] of sites.entries()){
    command(id,{type:'property_create',newPropertyId:id,name:id});
    command(id,{type:'business_date_init',date:'2029-01-01'});
    importRows(id,'roomTypes','Nama jenis bilik,Nama Inggeris,Nama Melayu,Tetamu maksimum,Kadar lalai,Sabtu\n测试双床,Test Twin,Kembar Ujian,2,'+(120+i)+',220');
    importRows(id,'rooms','Nombor bilik,Jenis bilik,Tingkat\nA01,Kembar Ujian,1\nA02,Test Twin,1');
    const type=read().roomTypes.find(t=>t.propertyId===id&&t.names.ms==='Kembar Ujian');
    const units=read().resources.filter(r=>r.propertyId===id);
    assert.equal(units.length,2);
    assert(units.every(r=>r.roomTypeId===type.id));
    assert.equal(read().ratePlans.find(p=>p.propertyId===id&&p.code===type.defaultRatePlanCode).defaultAmount,(120+i)*100);
    types.set(id,type.id);
  }
  assert.equal(new Set(types.values()).size,3);
  const inbound=(id,i,later=false)=>{
    const two=i===2,rate=120+i;
    const detail={orderNum:'TESTSO'+i,reserveName:'Synthetic',currency:'MYR',channelName:'Booking.com',
      channelOrderNums:[channelRef],payType:1,channelCode:3,reserveStatus:2,totalPaidAmount:two?300:50+i,
      accomOrderInfos:(two?['A01','A02']:['A01']).map((label,n)=>({
        roomOrderNum:n+1,status:40,roomTypeName:'Kembar Ujian',roomSerialNum:label,
        checkInTime:checkin+' 15:00:00',checkOutTime:(later?'2029-01-06':checkout)+' 12:00:00',
        roomTotalAmount:rate*(later?3:2),roomRateDetails:[]
      }))};
    const mirror=syncCommand(read(),id,detail,'local-synthetic');
    assert.deepEqual(mirror.problems,[]);
    command(id,mirror.command);
  };
  for(const [i,id] of sites.entries()){
    inbound(id,i);
    const orders=bookings(id);
    assert.equal(orders.length,i===2?2:1);
    assert(orders.every(o=>o.channelOrderId===channelRef&&o.roomTypeId===types.get(id)));
    assert.deepEqual(orders.map(o=>folio(o).paid),i===2?[24400,5600]:[(50+i)*100]);
    assert.deepEqual(orders.map(o=>folio(o).charge),orders.map(()=>(120+i)*200));
    for(const order of orders)assert(read().resources.some(r=>r.id===order.resourceId&&r.propertyId===id));
    saveNobedsConfig(store,admin,{propertyId:id,token:randomUUID()});
    saveNobedsRoomMap(store,admin,{propertyId:id,map:[{nobedsRoomId:71,roomTypeId:types.get(id)}],expectedMap:[]});
    assert(!nobedsOrdersStatus(store,admin,id).enabled);
  }
  const firstClerk=store.createUser({username:'synthetic-clerk',password:randomUUID(),role:'operations',propertyIds:[sites[0]]});
  assert.deepEqual(store.read(firstClerk).properties.map(p=>p.id),[sites[0]]);
  assert.equal(store.read(firstClerk).orders.length,1);
  assert.throws(()=>nobedsOrdersStatus(store,firstClerk,sites[1]),/forbidden/);

  const trial=async id=>{
    const before=snapshot();
    const report=await runNobedsPush(store,id,{dryRun:true,now:Date.parse('2029-01-01T02:00:00Z')});
    assert.deepEqual(snapshot(),before);
    assert.equal(report.cells,7);assert.equal(report.changed,7);assert.equal(report.skipped,0);
    assert.deepEqual(report.errors,[]);assert.equal(report.pushed,0);
    assert.equal(nobedsPushStatus(store,admin,id).enabled,false);
    assert.equal(store.db.prepare('SELECT COUNT(*) AS n FROM nobeds_push').get().n,0);
    assert.equal(blocked,0);
    return report.sample;
  };
  const base=[];
  for(const [i,id] of sites.entries()){
    const plan=read().roomTypes.find(t=>t.id===types.get(id)).defaultRatePlanCode;
    saveNobedsPush(store,admin,{propertyId:id,plan,days:7});
    const sample=await trial(id);
    assert(sample.every(r=>r.nobedsRoomId===71));
    assert.deepEqual(sample.map(r=>r.price),[0,1,2,3,4,5,6].map(n=>n===5?220:120+i));
    assert.deepEqual(sample.map(r=>r.available),[2,2,i===2?0:1,i===2?0:1,2,2,2]);
    base.push(sample);
  }
  assert.throws(()=>nobedsPushStatus(store,firstClerk,sites[0]),/forbidden/);
  const before=snapshot();
  for(const [i,id] of sites.entries()){
    const mock={order_id:901,room_id:71,checkin,checkout:i===0?'2029-01-06':checkout,
      referral:'Booking.com',referral_order_id:channelRef,total:i===2?488:(120+i)*2,
      prepay:i===2?300:50+i,status:i===0?'confirmed':'cancelled'};
    const expected=i===0?['dates']:i===1?['cancel']:['cancel','multiple'];
    for(const dryRun of [true,false]){
      let reads=0;
      const report=await runNobedsOrders(store,id,{user:admin,dryRun,now:Date.parse('2029-01-01T02:00:00Z'),
        fetchImpl:async()=>{reads++;return Response.json([mock]);}});
      assert.equal(reads,1);
      assert.deepEqual(report.errors,[]);
      assert.deepEqual(report.problems,[]);
      assert.deepEqual(report.reviews,[{orderId:901,fields:expected}]);
      assert.equal(report.duplicateCount,1);
      assert.equal(report.created+report.updated+(report.wouldWrite??0),0);
      assert.deepEqual(snapshot(),before);
    }
  }
  // A confirmed change from the original source changes only the target store.
  const neighbors=sites.slice(1).map(stored);
  const receipt=bookings(sites[0])[0].transactions;
  inbound(sites[0],0,true);
  const amended=bookings(sites[0])[0];
  assert.equal(amended.end,'2029-01-06');
  assert.equal(folio(amended).charge,36000);
  assert.equal(folio(amended).due,31000);
  assert.deepEqual(amended.transactions,receipt);
  assert.deepEqual(sites.slice(1).map(stored),neighbors);
  const extended=await trial(sites[0]);
  assert.deepEqual(extended,base[0].map(r=>r.date==='2029-01-05'?{...r,available:1}:r));
  const price=read().roomTypes.find(t=>t.id===types.get(sites[0])).defaultRatePlanCode;
  command(sites[0],{type:'rates_bulk_update',roomTypeIds:[types.get(sites[0])],planCode:price,amount:19999,sale:'closed',
    weekdays:[1,2,3,4,5,6,7],ranges:[{from:'2029-01-02',to:'2029-01-02'},{from:'2029-01-06',to:'2029-01-06'}]});
  assert.deepEqual(await trial(sites[0]),extended.map(r=>['2029-01-02','2029-01-06'].includes(r.date)?{...r,available:0,price:199.99}:r));
  for(const i of [1,2])assert.deepEqual(await trial(sites[i]),base[i]);
  assert.deepEqual(sites.slice(1).map(stored),neighbors);
  assert.equal(folio(bookings(sites[0])[0]).charge,36000);
  assert.equal(read().orders.length,4);
  assert.equal(read().orders.reduce((sum,o)=>sum+folio(o).paid,0),40100);
  // A fresh import across three sites may repeat a reference at a different
  // site, but a replacement file cannot move it to a second room and repay it.
  // These are examples of our CSV aliases, not real provider export layouts.
  const sources=['Booking.com','Agoda','Trip.com','Hotels.com'];
  const csv=(source,i,label,heading)=>'Guest,Room,Arrival,Departure,Total,Paid,Source,'+heading+'\n'+
    ['TEST',label,'2029-02-0'+(i+1),'2029-02-0'+(i+2),180,120,source,'0000'+i].join(',');
  const beforeImport=read().orders;
  for(const id of sites){
    const importLine=(source,i,label,heading,tag)=>{
      const importId='IMP-'+tag+'-'+i+'-'+id;
      const result=buildImport(read(),id,'bookings',parseCsv(csv(source,i,label,heading)),importId,{requireBookingPrice:true});
      assert.deepEqual(result.errors,[]);
      return {type:'import_batch',importId,kind:'bookings',fileName:tag+'.csv',part:1,parts:1,rows:result.items};
    };
    for(const [i,source] of sources.entries()){
      const initial=importLine(source,i,'A01','Channel order ID','original');
      command(id,initial);
      const booked=snapshot();
      assert.throws(()=>command(id,importLine(source,i,'A02','OTA order number','replacement')),/duplicate_channel/);
      const unclear=buildImport(read(),id,'bookings',parseCsv(csv(source,i,'A02','Reservation number')),'IMP-CHECK');
      assert.equal(unclear.errors[0]?.code,'reference_heading');
      assert.equal(unclear.items.length,0);
      assert.deepEqual(snapshot(),booked);
    }
    const added=bookings(id).filter(o=>o.start.startsWith('2029-02-'));
    assert.equal(added.length,4);
    assert.equal(added.reduce((sum,o)=>sum+folio(o).paid,0),48000);
    assert.equal(added.reduce((sum,o)=>sum+folio(o).due,0),24000);
    assert(added.every(o=>o.transactions.length===1&&o.channelOrderId.startsWith('0000')));
    const unit=label=>read().resources.find(r=>r.propertyId===id&&r.label===label).id;
    const rooms={type:'bulk_block',ranges:[{start:'2029-01-29',end:'2029-01-30'},{start:'2029-02-01',end:'2029-02-05'}],
      weekdays:[1,4,6],reason:'TEST closure'};
    const unchanged=snapshot();
    assert.throws(()=>command(id,{...rooms,resourceIds:[unit('A01'),unit('A02')]}),/inventory_conflict/);
    assert.deepEqual(snapshot(),unchanged);
    const untouched=sites.filter(k=>k!==id).map(stored);
    command(id,{...rooms,resourceIds:[unit('A02')]});
    assert.deepEqual(dailyCounts(read(),id),[0,1,0,1]);
    assert.deepEqual(sites.filter(k=>k!==id).map(stored),untouched);
  }
  const final=read();
  assert.deepEqual(final.orders.filter(o=>o.start<'2029-02-01'),beforeImport);
  assert.equal(final.orders.length,16);
  assert.equal(final.orders.reduce((sum,o)=>sum+folio(o).paid,0),184100);
  console.log('PASS 3 sites x 4 CSV channel labels. 12 duplicate payments and 12 unclear headers blocked. 3 conflicting closures rolled back. 3 valid weekday closures matched inventory and left MYR 1841.00 intact.');
  function dailyCounts(s,id){
    const q={propertyId:id,kind:'futureInventory',businessDate:'2029-01-01',from:'2029-02-01',to:'2029-02-04'};
    const daily=createDailyAvailabilityReader(s,id,q.businessDate);
    const report=parityReport(s,q);
    assert.equal(report.rows.length,4);
    return report.rows.map(row=>{
      assert.equal(row.available,daily(row.roomTypeId,row.date));return row.available;
    });
  }
  // A property manager may keep all three calendars open. Prepare every
  // command from the same initial read, then race a second desk at each site.
  // Only the target property advances. Neither a retry nor a conflicting
  // command may reprice or duplicate any of the imported stays.
  const codes=['TESTA','TESTB'],days=['2029-07-02','2029-07-03','2029-07-09','2029-07-10'];
  for(const site of sites)for(const code of codes){
    command(site,{type:'rate_plan_save',code,name:'Synthetic same name',roomTypeIds:[types.get(site)],defaultAmount:12000});
  }
  const otherDesk=store.createUser({username:'synthetic-second-desk',password:randomUUID(),role:'admin',propertyIds:sites});
  const scopedAdmin=store.createUser({username:'synthetic-first-only',password:randomUUID(),role:'admin',propertyIds:[sites[0]]});
  const initial=read();
  const batches=sites.map((propertyId,i)=>({key:randomUUID(),expectedRevision:initial.revisions[propertyId],command:{
    type:'rates_bulk_update',propertyId,priceMode:'fixed',
    targets:codes.map((planCode,j)=>({roomTypeId:types.get(propertyId),planCode,amount:10000+i*1000+j})),
    ranges:[{from:days[0],to:days[1]},{from:days[1],to:'2029-07-04'},{from:'2029-07-08',to:days[3]}],
    weekdays:[1,2],ctd:true,minStay:2
  }}));
  assert.throws(()=>store.command(scopedAdmin,batches[1]),/forbidden/);
  assert.deepEqual(read(),initial);
  for(const batch of batches){
    const pid=batch.command.propertyId;
    const otherSites=()=>sites.filter(s=>s!==pid).map(stored);
    const neighborsBefore=otherSites();
    const competing=structuredClone(batch);
    competing.key=randomUUID();
    competing.command.targets[1].amount=9999;
    const proposed=previewRateBatch(read(),batch.command);
    assert.equal(proposed.length,8);
    assert.deepEqual([...new Set(proposed.map(c=>c.after.date))].sort(),days);
    store.command(admin,batch);
    const saved=read();
    const history=saved.rateChanges.filter(c=>c.propertyId===pid&&days.includes(c.after.date));
    assert.equal(history.length,8);
    assert.equal(new Set(history.map(c=>c.batchId)).size,1);
    assert.deepEqual(history.map(c=>c.after),proposed.map(c=>c.after));
    assert.throws(()=>store.command(otherDesk,competing),/stale_revision/);
    assert.equal(store.command(admin,batch).replayed,true);
    assert.throws(()=>store.command(admin,{...competing,key:batch.key}),/idempotency_mismatch/);
    assert.deepEqual(read(),saved);
    assert.deepEqual(otherSites(),neighborsBefore);
  }
  for(const batch of batches)assert.equal(store.command(admin,batch).replayed,true);
  const afterRates=read();
  assert.equal(afterRates.rateChanges.length,initial.rateChanges.length+24);
  assert.deepEqual(afterRates.orders,final.orders);
  assert.equal(afterRates.orders.reduce((sum,o)=>sum+folio(o).paid,0),184100);
  console.log('PASS 24 rate cells, 3 stale edits, 3 changed replays and 1 cross-site edit rejected. 6 safe retries. All 16 orders and MYR 1841.00 preserved.');
  checkLastRoom();
  assert.equal(blocked,0);
  console.log('PASS synthetic 3 properties / 6 rooms / 4 stays / MYR 401.00 paid. Same labels and channel reference, 7-day previews, extension, cancellation, multi-room, Saturday and two closure ranges. No network.');
}finally{
  globalThis.fetch=originalFetch;
  store.close();
}

// Illustrative scale only. These counts do not describe any actual hotel.
// Every room except the last has passed its scheduled departure time but
// is still occupied. No reservation may silently check the previous guest out.
function checkLastRoom(){
  const properties=['TEST-SCALE-A','TEST-SCALE-B','TEST-SCALE-C'];
  const today='2029-01-02',end='2029-01-03',yesterday='2029-01-01';
  const n=400,ids=i=>'R'+String(i).padStart(3,'0');
  const src=seed(),s=seed();
  const typeOf=pid=>pid+'-T',rid=(pid,i)=>pid+'-'+ids(i);
  const make=pid=>({id:'new-'+pid,type:'create_reservation',mode:'checkin',date:today,at:today+'T07:00:00Z',guest:'TEST',source:'direct',bookingKind:'individual',autoAssign:true,propertyId:pid,
   stays:[{productId:'room',roomTypeId:typeOf(pid),gender:'any',start:today,end,arrivalTime:'15:00',departureTime:'12:00',
   nightly:8650,adults:1,children:0,infants:0,occupants:[{name:'TEST',gender:'any'}]}]});
  s.properties=[];s.resources=[];s.physicalRooms=[];s.roomTypes=[];s.orders=[];s.reservations=[];
  for(const pid of properties){
   s.properties.push({...src.properties[0],id:pid,name:pid});
   s.roomTypes.push({...src.roomTypes[0],propertyId:pid,id:typeOf(pid)});
   for(let i=1;i<=n;i++){
    const id=rid(pid,i),row={propertyId:pid,id,label:ids(i),atoms:[id]};
    s.physicalRooms.push({...src.physicalRooms[0],...row});
    s.resources.push({...src.resources[0],...row,roomId:id,roomTypeId:typeOf(pid)});
    if(i<n)s.orders.push({id:'prior-'+id,guest:'TEST',source:'direct',propertyId:pid,resourceId:id,roomTypeId:typeOf(pid),productId:'room',gender:'any',status:'checked_in',
     start:yesterday,end:today,arrivalTime:'15:00',departureTime:'12:00',nightly:12300,transactions:[],locked:false,notes:''});
   }
  }
  const before=structuredClone(s),times=[];
  let working=s;
  for(const pid of properties){
   const command=make(pid),t=performance.now();
   const after=apply(working,command);
   const ms=performance.now()-t;
   const added=after.orders.at(-1);
   assert.equal(added.resourceId,rid(pid,n));
   assert.equal(added.status,'checked_in');
   assert.equal(folio(added).charge,8650);
   assert.equal(folio(added).paid,0);
   assert.deepEqual(after.orders.slice(0,-1),working.orders);
   const snapshot=structuredClone(after);
   assert.throws(()=>apply(after,{...command,id:'full-'+pid}),/occupied|No continuous allocation/);
   assert.deepEqual(after,snapshot);
   assert.equal(preview(after,pid).length,n);
   times.push(Math.round(ms));
   working=after;
  }
  assert.equal(working.orders.length,1200);
  assert.deepEqual(s,before);
  console.log('PASS synthetic 3 x 400. 1197 unprocessed departures. Last free unit R400 per property, next walk-in refused. Old stays preserved. In-process milliseconds',times);
}
