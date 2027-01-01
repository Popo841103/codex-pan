import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {Store} from '../server/store.js';
import {seed,apply} from '../src/demo-store.js';
import {buildImport,parseCsv} from '../src/import-center.js';
const propertyId='TEST-KL',at='2029-01-01T00:00:00Z',date='2029-01-01';
const fresh=()=>apply(seed(),{type:'business_date_init',propertyId,at,date,id:'start'});
const header='guest,room,arrival,departure,total,paid,source,channel order id\n';
const left='Test,R01,2029-01-02 14:10,2029-01-03T20:30:00,180,50,Booking.com,TEST-01';
const right='Test,R01,2029-01-03 20:30,2029-01-04 10:00,150,0,Agoda,TEST-01';
const rows=(s,lines,id='IMP-TIME')=>buildImport(s,propertyId,'bookings',parseCsv(header+lines.join('\n')),id,{requireBookingPrice:true});
const write=(s,items,importId='IMP-TIME')=>apply(s,{type:'import_batch',id:importId+'-1',importId,propertyId,at,date,kind:'bookings',fileName:'TEST.csv',part:1,parts:1,rows:items});

function importDesk(t){
  const store=new Store(':memory:'),other='TEST-PG';
  t.after(()=>store.close());
  store.seedTestProperties();
  const user=store.createUser({username:'test-import-audit',password:randomUUID(),role:'admin',propertyIds:[propertyId,other]});
  const read=()=>store.read(user);
  const send=command=>store.command(user,{key:randomUUID(),expectedRevision:read().revisions[command.propertyId],command});
  return {read,send,other};
}

test('a shared CSV in-house preview only applies the destination property audit history, just like the stored batch',t=>{
  const {read,send,other}=importDesk(t),today='2029-01-02';
  send({type:'business_date_init',propertyId,date:today});
  send({type:'business_date_init',propertyId:other,date});
  send({type:'night_audit',propertyId:other,date});
  const merged=read(),before=structuredClone(merged);
  assert.deepEqual(merged.nightAudits.map(r=>r.propertyId),[other]);
  const batch=pid=>{
    const importId='IMP-AUDIT-'+pid;
    const built=buildImport(merged,pid,'bookings',[
      ['Guest','Room','Arrival','Departure','Total','Paid','Status','Property ID'],
      ['TEST','R01',date,'2029-01-04','180','75','Checked in',pid]
    ],importId,{businessDate:merged.businessDates[pid],requireBookingPrice:true});
    assert.deepEqual(built.errors,[]);
    return {propertyId:pid,type:'import_batch',kind:'bookings',importId,fileName:'TEST.csv',part:1,parts:1,rows:built.items};
  };
  const dry=(command,snapshot=merged)=>apply({...snapshot,businessDate:today},{...command,id:'dry',at,actor:'preview'});
  const local=batch(propertyId),foreign=batch(other);
  assert.throws(()=>dry(foreign),/import_row:2:audited/);
  assert.throws(()=>send(foreign),/import_row:2:audited/);
  assert.throws(()=>dry(local,{...merged,nightAudits:[{businessDate:date}]}),/import_row:2:audited/);
  assert.equal(read().orders.length,0);
  const planned=dry(local);
  assert.deepEqual(merged,before);
  assert.deepEqual(planned.nightAudits,merged.nightAudits);
  send(local);
  for(const state of [planned,read()]){
    assert.equal(state.orders.length,1);
    const [stay]=state.orders;
    assert.deepEqual([stay.propertyId,stay.resourceId,stay.status],[propertyId,propertyId+'-R1','checked_in']);
    assert.deepEqual(stay.transactions.map(r=>[r.amount,r.businessDate]),[[7500,today]]);
  }
});

test('an old CSV client cannot put a stay in house on the wrong business date or post an earlier row in that part',t=>{
  const {read,send,other}=importDesk(t),today='2029-01-02';
  send({type:'business_date_init',propertyId,date:today});
  const before=read(),importId='IMP-OLD-DATE';
  const batch=(pid,clientDate,start,end)=>{
    const parsed=buildImport(before,pid,'bookings',[
      ['Guest','Room','Arrival','Departure','Total','Paid','Status'],
      ['TEST','R02','2029-02-01','2029-02-03','90','50','Confirmed'],
      ['TEST','R01',start,end,'180','75','Checked in']
    ],importId,{businessDate:clientDate,requireBookingPrice:true});
    assert.deepEqual(parsed.errors,[]);
    return {propertyId:pid,type:'import_batch',kind:'bookings',date:clientDate,importId,
      fileName:'TEST.csv',part:1,parts:1,rows:parsed.items};
  };
  for(const [clientDate,start,end] of [
    ['2029-01-04','2029-01-03','2029-01-06'], // future arrival
    [date,date,today], // checkout is exclusive
    [date,date,'2029-01-04'] // both dates in range but stale arrival operation
  ]){
    const stale=batch(propertyId,clientDate,start,end);
    assert.throws(()=>send(stale),/import_row:3:in_house_date/);
    assert.throws(()=>apply({...before,businessDate:clientDate},{...stale,id:'dry',at}),/import_row:3:in_house_date/);
    if(start>today||end<=today){
      stale.rows[1].commands.at(-1).date=today;
      assert.throws(()=>send(stale),/import_row:3:in_house_date/);
    }
    assert.deepEqual(read(),before);
  }
  // Without an initialized date, keep the older explicit-date behavior.
  assert.equal(before.businessDates[other],null);
  send(batch(other,'2029-01-04','2029-01-03','2029-01-06'));
  const orders=read().orders;
  assert.deepEqual(orders.map(o=>[o.propertyId,o.status,o.transactions[0].amount]),
    [[other,'confirmed',5000],[other,'checked_in',7500]]);
});

test('check-in retains legacy and local audit protection but ignores another property’s closure',()=>{
  const initial=fresh(),stay=rows(initial,[left.replace('2029-01-02','2029-01-01')]);
  const state=write(initial,stay.items),orderId=state.orders[0].id;
  const check=nightAudits=>apply({...state,businessDate:'2029-01-02',nightAudits},
    {type:'checkin',propertyId,orderId,date,at,id:'test-checkin'});
  const foreign={propertyId:'TEST-PG',businessDate:date};
  assert.throws(()=>check([{propertyId,businessDate:date},foreign]),/audited/);
  assert.throws(()=>check([{businessDate:date},foreign]),/audited/);
  assert.equal(check([foreign]).orders[0].status,'checked_in');
  assert.equal(state.orders[0].status,'confirmed');
});

test('qualified source and payment values cannot turn a channel stay into a second direct booking or a bank receipt',()=>{
  const s=fresh(),prior=write(s,rows(s,[left]).items),before=structuredClone(prior);
  const values=(source,method='')=>buildImport(prior,propertyId,'bookings',
    parseCsv(header.trim()+',Method\n'+left.replace('R01','R02').replace('Booking.com',source)+','+method),'IMP-PARENS');
  for(const channel of ['(Booking.com)','（Booking.com）','direct (Booking.com)','（Agoda）','Terus (Booking.com)']){
    const parsed=values(channel);
    assert.equal(parsed.items[0].commands[0].source,'other',channel);
    assert.throws(()=>write(prior,parsed.items,'IMP-PARENS'),/import_row:2:duplicate_channel/);
  }
  for(const method of ['(Cash)','（Tunai）','Bank (OTA)','现金（待定）']){
    const rejected=values('Booking.com',method);
    assert.deepEqual(rejected.items,[]);
    assert.equal(rejected.errors[0].code,'method');
  }
  assert.equal(values('Booking.com','Cash').items[0].commands[1].method,'cash');
  assert.deepEqual(prior,before);
});
test('a currency qualifier cannot be stripped from stay and room prices or paid amounts and then posted as ringgit',()=>{
  const s=fresh();
  for(const tag of ['(USD/night)','(US$)','（每晚 SGD）','(RM) (EUR)','(THB excl. tax)','(USD 0.00)','[SGD]','USD','($)']){
    for(const [col,kind] of [['Total','bookings'],['Paid','bookings'],['Rate','roomTypes']]){
      const csv=kind==='roomTypes'?'Room type,Rate '+tag+'\nTwin,200':
        header.replace(col.toLowerCase(),col+' '+tag)+left;
      const check=buildImport(s,propertyId,kind,parseCsv(csv),'IMP-CURRENCY');
      assert.deepEqual(check.items,[],col+tag);
      assert.equal(check.errors[0]?.code,'currency',col+tag);
    }
  }
  for(const tag of ['(MYR)','（RM）','(MYR/night)']){
    const check=buildImport(s,propertyId,'bookings',parseCsv(header.replace('paid','Paid '+tag)+left),'IMP-MYR');
    assert.equal(check.items[0].commands[1].amount,5000);
  }
});

test('separate arrival and departure clocks preserve the same inventory boundary as inline timestamps',()=>{
  const s=fresh();
  for(const names of [['Arrival time','Departure time'],['check_in_time','Check-out time'],['入住时间','离店时间'],
      ['Masa daftar masuk','Masa daftar keluar']]){
    const parse=(arrival,exit,firstDate='2029-01-02')=>buildImport(s,propertyId,'bookings',[
      ['Guest','Room','Arrival','Departure','Total','Paid',...names],
      ['TEST','R01',firstDate,'2029-01-03','180','50','9:10:00',exit],
      ['TEST','R01','2029-01-03','2029-01-04','160','25',arrival,'11:00']
    ],'IMP-TIME',{requireBookingPrice:true});
    const conflict=parse('14:00','20:30');
    assert.deepEqual(conflict.unknown,[]);assert.deepEqual(conflict.errors,[]);
    assert.throws(()=>write(s,conflict.items),/import_row:3:/);assert.equal(s.orders.length,0);
    const exact=parse('20:30','20:30:00.0','2029-01-02T09:10');
    assert.deepEqual(exact.errors,[]);
    assert.match(exact.items[0].label,/09:10.*20:30/);
    assert.deepEqual(write(s,exact.items).orders.map(o=>[o.arrivalTime,o.departureTime]),[['09:10','20:30'],['20:30','11:00']]);
    assert.equal(parse('20:30','20:30','2029-01-02 09:11').errors[0]?.code,'time_conflict');
    for(const bad of ['24:00','11:00:01','14:00Z','12:60','09:00+08:00','not a time']){
      assert.equal(parse(bad,'20:30').errors[0]?.code,'dates');
      assert.equal(parse('20:30',bad).errors[0]?.code,'dates');
    }
  }
});

test('explicit reference, payment and reservation status labels cannot discard a receipt or revive a cancellation',()=>{
  const s=fresh(),prior=write(s,rows(s,[left]).items);
  for(const [ref,amount,status,cancel] of [
    ['channelOrderId','Paid amount','Booking status','Cancelled'],
    ['channelorderid','PAIDAMOUNT','bookingstatus','Cancelled'],
    ['OTA Reference','Amount paid','Reservation status','Cancelled'],
    ['OTAReference','totalPaidAmount','Order status','Canceled'],
    ['渠道订单号','已收款金额','预订状态','已取消'],
    ['Nombor tempahan OTA','Jumlah dibayar','Status tempahan','Dibatalkan']
  ]){
    const parse=(statusValue,code='TEST-01')=>buildImport(prior,propertyId,'bookings',[
      ['Guest','Room','Arrival','Departure','Total','Source',ref,amount,status],
      ['TEST','R02','2029-01-02','2029-01-03','180','Booking.com',code,'75.10',statusValue]
    ],'IMP-NEXT');
    const duplicate=parse('Reserved');
    assert.deepEqual(duplicate.unknown,[]);assert.deepEqual(duplicate.errors,[]);
    assert.throws(()=>write(prior,duplicate.items,'IMP-NEXT'),/import_row:2:duplicate_channel/);
    const accepted=write(prior,parse('Confirmed','00078').items,'IMP-NEXT').orders.at(-1);
    assert.equal(accepted.channelOrderId,'00078');assert.equal(accepted.transactions[0].amount,7510);
    assert.equal(parse(cancel).errors[0]?.code,'status');
    assert.equal(parse('Confirmed (Cancelled)').errors[0]?.code,'status');
  }
  assert.equal(prior.orders.length,1);
});

test('ambiguous operational columns with values require review while empty and unrelated extra columns remain safe',()=>{
  const s=fresh();
  for(const [label,expected] of [['Channel ID','reference_heading'],['Channel confirmation number','reference_heading'],
    ['外部订单号','reference_heading'],['Payment status','critical_heading'],['Room ID','critical_heading'],
    ['Bed number','critical_heading'],['Reservation state','critical_heading']]){
    const parse=value=>buildImport(s,propertyId,'bookings',[
      ['Guest','Room','Arrival','Departure','Total',label,'Arrival instructions'],
      ['TEST','R01','2029-01-02','2029-01-03','180',value,'TEST']
    ],'IMP-NEXT');
    assert.equal(parse('TEST').errors[0]?.code,expected,label);
    assert.equal(parse('TEST').items.length,0);
    assert.deepEqual(parse('').errors,[]);
  }
});

test('preview metadata distinguishes missing and zero prepayments, only for valid rows and never in the commands',()=>{
  const s=fresh(),seen=[];
  const file=[['Guest','Room','Arrival','Departure','Total','Paid','Property ID'],
    ...[['',''],['0',propertyId],['32.10',propertyId],['10','TEST-PG'],['invalid',propertyId]]
      .map(([paid,property])=>['TEST','R01','2029-01-02','2029-01-03','180',paid,property])];
  const check=ctx=>buildImport(s,propertyId,'bookings',file,'IMP-TIME',ctx);
  const parsed=check({onBookingRow:entry=>seen.push(entry)});
  assert.deepEqual(seen,[{row:2,paid:null,propertyMatched:false},{row:3,paid:0,propertyMatched:true},{row:4,paid:3210,propertyMatched:true,defaultMethod:true}]);
  assert.deepEqual(parsed.errors.map(e=>e.code),['property_mismatch','amount']);
  assert.deepEqual(parsed,check({}));
  assert(!JSON.stringify(parsed.items).includes('propertyMatched'));
  assert(!JSON.stringify(parsed.items).includes('defaultMethod'));
});

test('same-day room handoff respects local times and an exact boundary succeeds',()=>{
 const s=fresh();
 const overlap=rows(s,[left,right.replace('20:30','20:29')]);
 assert.deepEqual(overlap.errors,[]);
 assert.throws(()=>write(s,overlap.items),/import_row:3:/);
 assert.equal(s.orders.length,0);
 const accepted=write(s,rows(s,[left,right]).items);
 assert.deepEqual(accepted.orders.map(o=>[o.arrivalTime,o.departureTime]),[['14:10','20:30'],['20:30','10:00']]);
 assert.equal(accepted.orders[0].transactions.length,1);
 assert.equal(accepted.orders[1].transactions.length,0);
});
test('unreadable clocks cannot become midnight, and pure dates remain valid',()=>{
 const s=fresh();
 for(const time of ['24:00','25:30','02:60','15:00Z','15:00:01','n/a']){
   const result=rows(s,[left.replace('14:10',time)]);
   assert.equal(result.errors[0]?.code,'dates',time);assert.equal(result.items.length,0);
 }
 const result=rows(s,[left.replace(' 14:10','').replace('T20:30:00','')]);
 assert.deepEqual(result.errors,[]);assert.equal(result.items[0].commands[0].arrivalTime,undefined);
 const bad=rows(s,[left]);bad.items[0].commands[0].arrivalTime='25:00';
 assert.throws(()=>write(s,bad.items),/import_row:2:/);
});
test('duplicate channel references never import a second full payment, including from a later file',()=>{
 const s=fresh(),second=left.replace('R01','R02').replace('Booking.com','booking');
 const batch=rows(s,[left,second]);
 assert.throws(()=>write(s,batch.items),/import_row:3:duplicate_channel/);
 assert.equal(s.orders.length,0);
 const accepted=write(s,rows(s,[left]).items);
 const next=rows(accepted,[second],'IMP-OTHER');
 assert.throws(()=>write(accepted,next.items,'IMP-OTHER'),/import_row:2:duplicate_channel/);
 assert.equal(accepted.orders.length,1);assert.equal(accepted.orders[0].transactions.length,1);
 const remote=fresh();remote.orders.push({...accepted.orders[0],propertyId:'TEST-PG',id:'remote',resourceId:null});
 assert.equal(write(remote,rows(remote,[left]).items).orders.length,2);
});

test('a channel reference with no source cannot silently become a new direct booking and bank receipt',()=>{
 const existing=write(fresh(),rows(fresh(),[left]).items),before=structuredClone(existing);
 const incoming=left.replace('R01','R02');
 for(const [head,line] of [[header,incoming.replace('Booking.com','  ')],
   [header.replace('source,',''),incoming.replace('Booking.com,','')]]){
   const parsed=buildImport(existing,propertyId,'bookings',parseCsv(head+line),'IMP-LATER',{requireBookingPrice:true});
   assert.deepEqual(parsed.errors.map(e=>[e.row,e.code]),[[2,'channel_source']]);
   assert.deepEqual(parsed.items,[]);
 }
 const two=rows(existing,[right,incoming.replace('Booking.com','')],'IMP-SECOND');
 assert.deepEqual(two.errors.map(e=>[e.row,e.code]),[[3,'channel_source']]);
 assert.deepEqual(two.items.map(r=>r.row),[2]);
 assert.deepEqual(existing,before);
});

test('a missing reference still permits direct rows and an explicit but unknown source retains collision checks',()=>{
 const s=fresh(),incoming=left.replace('R01','R02');
 const local=rows(s,[left.replace('Booking.com,TEST-01',',')]);
 assert.deepEqual(local.errors,[]);
 assert.equal(local.items[0].commands[0].source,'direct');
 assert.equal(local.items[0].commands[1].method,'bank');
 const explicit=rows(s,[left.replace('Booking.com','Direct')]);
 assert.deepEqual(explicit.errors,[]);
 assert.equal(explicit.items[0].commands[0].channelOrderId,'TEST-01');
 const mixed=rows(s,[left,incoming.replace('Booking.com','Hotels.com')]);
 assert.equal(mixed.items[1].commands[0].source,'other');
 assert.throws(()=>write(s,mixed.items),/import_row:3:duplicate_channel/);
});

test('explicit OTA reference headings cannot bypass duplicate booking and paid amount checks after a room change',()=>{
 for(const source of ['Booking.com','Agoda','Trip.com','Hotels.com']){
  const s=fresh(),row=left.replace('Booking.com',source).replace('TEST-01','000073').replace(',50,',',120,');
  const prior=write(s,rows(s,[row]).items),before=structuredClone(prior);
  for(const alias of ['OTA order ID','Channel order number','OTA order no.','OTA_booking_id','OTA Reservation Number','OTA 订单号','Nombor tempahan OTA']){
   const h=header.replace('channel order id',alias);
   const incoming=buildImport(prior,propertyId,'bookings',parseCsv(h+row.replace('R01','R02')),'IMP-NEXT');
   assert.deepEqual(incoming.errors,[]);
   assert.equal(incoming.items[0].commands[0].channelOrderId,'000073',source+' '+alias);
   assert.throws(()=>write(prior,incoming.items,'IMP-NEXT'),/import_row:2:duplicate_channel/);
   assert.deepEqual(prior,before);
   assert.equal(prior.orders[0].transactions[0].amount,12000);
  }
 }
});
test('ambiguous populated booking references require review before importing, unrelated columns remain optional',()=>{
 const s=fresh();
 const withColumn=(field,value,explicit='')=>buildImport(s,propertyId,'bookings',
  parseCsv(header.trim()+','+field+'\n'+left.replace('TEST-01',explicit)+','+value),'IMP-HEADINGS');
 for(const field of ['Reservation number','Reservation ID (PMS)','Booking no.','reservation_id','订单号','预订号','Nombor tempahan']){
   const rejected=withColumn(field,'UNVERIFIED-123');
   assert.deepEqual(rejected.errors,[{row:2,code:'reference_heading',detail:field}]);
   assert.deepEqual(rejected.items,[]);
   assert.deepEqual(withColumn(field,'').errors,[]);
   assert.equal(withColumn(field,'INTERNAL','OTA-REF').items[0].commands[0].channelOrderId,'OTA-REF');
 }
 const repeated=withColumn('OTA Order ID','SECOND','FIRST');
 assert.equal(repeated.errors[0]?.code,'duplicate_column');
 assert.deepEqual(repeated.items,[]);
 const ordinary=withColumn('Arrival instructions','TEST');
 assert.deepEqual(ordinary.errors,[]);
 assert.deepEqual(ordinary.unknown,['Arrival instructions']);
});

const msHeaders=['Nama tetamu','Nombor bilik','Tarikh daftar masuk','Tarikh daftar keluar','Kadar semalam','Jumlah harga bilik','Saluran','Nombor tempahan saluran','E-mel','Telefon','Negara','Catatan','Telah dibayar','Kaedah bayaran','Status'];
const msLine=['TEST','R01','2029-01-01 14:00','2029-01-03','90.00','180.00','Booking.com','00027','guest@example.test','+60 12 000 0000','MY','TEST','50.00','Dikutip OTA','Ditempah'];
const msBooking=(state,input)=>buildImport(state,propertyId,'bookings',[msHeaders,input],'IMP-TIME',{requireBookingPrice:true});
test('a Malay booking file preserves the same stay, original channel reference, contact fields and prepayment',()=>{
 const s=fresh(),parsed=msBooking(s,msLine);
 assert.deepEqual(parsed.errors,[]);
 assert.deepEqual(parsed.unknown,[]);
 const [stay,payment]=parsed.items[0].commands;
 assert.deepEqual([stay.guest,stay.arrivalTime,stay.start,stay.end,stay.nightly,stay.source,stay.channelOrderId],
   ['TEST','14:00',date,'2029-01-03',9000,'booking','00027']);
 assert.deepEqual([stay.email,stay.phone,stay.country,stay.notes],msLine.slice(8,12));
 assert.deepEqual([payment.method,payment.amount],['ota',5000]);
 const order=write(s,parsed.items).orders[0];
 assert.equal(order.status,'confirmed');
 assert.equal(order.transactions[0].method,'ota');
 const noChannel=msLine.with(6,'');
 assert.equal(msBooking(s,noChannel).errors[0]?.code,'channel_source');
 assert.equal(msBooking(s,msLine.with(5,'179')).errors[0]?.code,'amount_conflict');
});

test('Malay booking labels match existing payment methods and in-house actions without guessing a cancelled status',()=>{
 const s=fresh();
 for(const [label,method] of [['Tunai','cash'],['Pindahan bank','bank'],['Kad','card'],['Dikutip OTA','ota']]){
   const data=msBooking(s,msLine.with(13,label).with(14,'Menginap'));
   assert.deepEqual(data.errors,[]);
   const [order]=write(s,data.items).orders;
   assert.equal(order.status,'checked_in');
   assert.equal(order.transactions[0].method,method);
 }
 for(const [status,expected] of [['Dalam penginapan','checked_in'],['Disahkan','confirmed'],['Dijangka tiba','confirmed']]){
   const data=msBooking(s,msLine.with(6,'Terus').with(7,'').with(13,'').with(14,status));
   assert.deepEqual(data.errors,[]);
   const [order]=write(s,data.items).orders;
   assert.equal(order.source,'direct');
   assert.equal(order.transactions[0].method,'bank');
   assert.equal(order.status,expected);
 }
 assert.equal(msBooking(s,msLine.with(14,'Dibatalkan')).errors[0]?.code,'status');
 assert.equal(msBooking(s,msLine.with(13,'Unknown')).errors[0]?.code,'method');
});
