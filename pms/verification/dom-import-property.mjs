// No customer information, upload or production calls. Two in-memory properties.
// Simulate delayed local file reads while changing the property, file or category.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {randomUUID} from 'node:crypto';
import {Store} from '../server/store.js';
import {makeServer} from '../server/http.js';
import {syncCommand} from '../src/smartorder-sync.js';
import {mapHeaders,parseCsv} from '../src/import-center.js';
if(!process.argv[2])throw Error('Supply the jsdom module path for this optional verification.');
const {JSDOM,VirtualConsole}=await import(pathToFileURL(resolve(process.argv[2])).href);
const store=new Store(':memory:');store.seedTestProperties();
const adminName='test-dom-'+randomUUID().slice(0,8),adminPassword=randomUUID();
const admin=store.createUser({username:adminName,password:adminPassword,role:'admin',propertyIds:['TEST-KL','TEST-PG']});
const server=makeServer(store);await new Promise(done=>server.listen(0,'127.0.0.1',done));
const base=`http://127.0.0.1:${server.address().port}`,realFetch=fetch,errors=[];
let cookie='';
const dom=new JSDOM(readFileSync(new URL('../web/index.html',import.meta.url),'utf8'),{url:base+'/web/',runScripts:'outside-only',virtualConsole:new VirtualConsole().on('jsdomError',error=>errors.push(error))});
dom.window.HTMLDialogElement.prototype.showModal=function(){this.setAttribute('open','');};
dom.window.HTMLDialogElement.prototype.close=function(){this.removeAttribute('open');};

const writes=[],checks=[];
const propertyId='TEST-KL',alt='TEST-EXTRA-007';
const command=command=>store.command(admin,{key:randomUUID(),expectedRevision:store.read(admin).revisions[command.propertyId],command});
command({propertyId,type:'business_date_init',date:'2029-01-02'});
command({propertyId:'TEST-PG',type:'business_date_init',date:'2029-01-01'});
command({propertyId:'TEST-PG',type:'night_audit',date:'2029-01-01'});
const fixture=syncCommand(store.read(admin),propertyId,{orderNum:'SIM-7',channelName:'Booking.com',
  channelOrderNums:['TEST-PRIMARY',alt],reserveStatus:2,currency:'MYR',totalPaidAmount:80,
  accomOrderInfos:[{roomOrderNum:1,roomSerialNum:'R01',status:40,checkInTime:'2029-04-05',
    checkOutTime:'2029-04-06',roomTotalAmount:150}]},'synthetic');
store.command(admin,{key:randomUUID(),expectedRevision:store.read(admin).revisions[propertyId],command:fixture.command});
assert(!JSON.stringify(store.read(admin)).includes(alt));
global.window=dom.window;global.document=dom.window.document;global.FormData=dom.window.FormData;global.localStorage=dom.window.localStorage;
global.fetch=async(path,options={})=>{
  assert.equal(new URL(path,base).origin,base);
  if(path==='/api/commands')writes.push(JSON.parse(options.body).command);
  if(path==='/api/import/booking-references'){
    const body=JSON.parse(options.body);
    assert.equal(body.propertyId,propertyId);
    assert(body.rows.every(r=>Object.keys(r).sort().join(',')==='channelOrderId,row,source'));
    assert(!options.body.includes('TEST GUEST'));checks.push(body);
  }
  const response=await realFetch(new URL(path,base),{...options,signal:AbortSignal.timeout(8000),headers:{Origin:base,Cookie:cookie,...options.headers}});
  if(response.headers.has('set-cookie'))cookie=response.headers.get('set-cookie').split(';')[0];return response;
};
const $=selector=>{const node=document.querySelector(selector);assert(node,`Missing DOM control: ${selector}`);return node;};
const until=async(check,title)=>{for(let n=0;n<1000;n++){if(check())return;await new Promise(done=>setTimeout(done,10));}throw Error('Timed out: '+title+'; UI message: '+(document.querySelector('#message')?.textContent||'')+'; DOM errors: '+errors.map(e=>e.message).join('; '));};

const open=()=>{
  $('#global-nav [data-view=resourcesSettings]').click();$('#nav [data-view=importCenter]').click();
};
const choose=(s,v)=>{
  const el=$(s);el.value=v;el.dispatchEvent(new dom.window.Event('change',{bubbles:true}));
};
const read=(name,text)=>{
  const input=$('#import-file');
  Object.defineProperty(input,'files',{configurable:true,value:name?[{name,text}]:[]});
  return input.onchange();
};
const sample='Nama jenis bilik,Nama Inggeris,Nama Melayu,Jenis jualan,Jantina,Tetamu maksimum,Kadar lalai\n测试湖景,Test Lake,Ujian Tasik,Bilik,Semua,2,180.00';
try{
  const response=await fetch('/api/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username:adminName,password:adminPassword})});
  assert.equal(response.status,200,'the administrator should be able to sign in');
  await import(new URL('../web/app.js?import-scope='+randomUUID(),import.meta.url).href);
  $('[data-property="TEST-KL"]').click();


  const original=store.read(admin);
  let downloaded;
  dom.window.HTMLAnchorElement.prototype.click=function(){downloaded=fetchBlob(this.href);};
  const fetchBlob=async url=>parseCsv(await (await realFetch(url)).text());
  open();
  let release;
  const stale=read('other.csv',()=>new Promise(resolve=>release=resolve));
  choose('#property','TEST-PG');open();
  release('Room type,Product\nTEST Other,room');await stale;
  assert(!document.querySelector('#import-run'),'a delayed file must not reach the other property');
  choose('#property','TEST-KL');open();
  for(const lang of ['zh','en','ms']){
    choose('#language',lang);
    for(const kind of ['rooms','roomTypes']){
      choose('#import-kind',kind);$('#import-template').click();
      const [headers]=await downloaded;
      const fields=mapHeaders(kind,headers);
      assert.deepEqual(fields.missing,[]);assert.deepEqual(fields.unknown,[]);
      assert.equal((await downloaded)[1][fields.map.propertyId],propertyId);
      if(lang==='ms')assert.equal(headers[0],kind==='rooms'?'Nombor bilik':'Nama jenis bilik');
      if(kind==='roomTypes')assert.equal(fields.map.nameMs,2);
    }
    const old=read('old.csv',()=>new Promise(resolve=>release=resolve));
    await read('sample.csv',async()=>sample);
    release('Room type,Product\nTEST Old,room');await old;
    assert.match($('#import-preview').textContent,/sample\.csv/);
    assert.equal($('[data-import-property]').dataset.importProperty,'TEST-KL');
    assert.ok($('[data-import-property]').textContent.includes(original.properties.find(p=>p.id==='TEST-KL').name));
    assert(!$('#import-run').disabled);
    assert.match($('#import-preview').textContent,/Ujian Tasik/);
    assert.match($('[data-import-price]').textContent,/180\.00/);
    await read('weekly.csv',async()=>'Room type,Default rate,Sun\nTest Lake,120,189.99');
    assert.match($('[data-import-price]').textContent,/120\.00/);
    assert.match($('[data-import-price]').textContent,/189\.99/);
    await read('no-plan.csv',async()=>'Room type,Default rate\nTest Lake,');
    assert($('[data-import-unpriced]').textContent.trim());assert(!$('#import-run').disabled);
    for(const csv of ['Room type,Rate,Rate\nTest Lake,120,150','Room type,Rate\nTest Lake,"180,50"','Room type,Rate\nTest Lake,180,50','Room type,Sat\nTest Lake,150']){
      await read('bad-price.csv',async()=>csv);
      assert($('#import-run').disabled);assert($('#import-preview tbody').textContent.trim());
    }
    await read('quotes.csv',async()=>'Room type,Rate\n"Test Lake,180');
    assert(!document.querySelector('#import-run'));assert($('#import-error').textContent.trim());
    await read('sample.csv',async()=>sample);
    choose('#import-kind','bookings');
    assert(!document.querySelector('#import-run'));
    $('#import-template').click();
    const [heads,example]=await downloaded;
    const info=mapHeaders('bookings',heads);
    assert.deepEqual(info.missing,[]);assert.deepEqual(info.unknown,[]);
    assert.equal(example[info.map.propertyId],propertyId);
    assert.equal(heads[info.map.arrivalTime],{zh:'入住时间',en:'Arrival time',ms:'Masa daftar masuk'}[lang]);
    assert.equal(heads[info.map.departureTime],{zh:'离店时间',en:'Departure time',ms:'Masa daftar keluar'}[lang]);
    assert.equal(heads[0],{zh:'客人姓名',en:'Guest name',ms:'Nama tetamu'}[lang]);
    assert.equal(heads[info.map.channelOrderId],{zh:'渠道订单号',en:'Channel order ID',ms:'Nombor tempahan saluran'}[lang]);
    // Use the actual downloaded sample with just the room and dates replaced.
    const sampleBooking=[...example];sampleBooking[info.map.room]='R02';
    sampleBooking[info.map.start]='2029-05-11';sampleBooking[info.map.end]='2029-05-13';
    const fromSample=()=>heads.join(',')+'\n'+sampleBooking.join(',');
    const beforePreview=checks.length;
    sampleBooking[info.map.source]='';
    await read('missing-channel.csv',async()=>fromSample());
    assert($('#import-run').disabled);
    assert.match($('#import-preview tbody').textContent,{zh:/请填写渠道/,en:/provide the channel/i,ms:/nyatakan saluran/i}[lang]);
    sampleBooking[info.map.source]='Booking.com';
    const idHeading=heads[info.map.channelOrderId];
    const alternate=label=>fromSample().replace(idHeading,label);
    await read('ambiguous.csv',async()=>alternate('Reservation number'));
    assert($('#import-run').disabled);
    assert.match($('#import-preview tbody').textContent,{zh:/无法判断/,en:/cannot tell/i,ms:/tidak dapat/i}[lang]);
    await read('explicit.csv',async()=>alternate('OTA order ID'));
    assert(!$('#import-run').disabled);
    assert($('[data-import-reference]').textContent.includes(sampleBooking[info.map.channelOrderId]));
    await read('with-channel.csv',async()=>fromSample());
    assert(!$('#import-run').disabled);
    assert.match($('[data-import-source]').textContent,/Booking\.com/);
    assert.match($('[data-import-method]').textContent,{zh:/OTA代收/,en:/Collected by OTA/,ms:/Dikutip OTA/}[lang]);
    assert(!document.querySelector('[data-import-default-method]'));
    assert.match($('[data-import-paid]').textContent,/360\.00/);
    assert.match($('[data-import-total]').textContent,/360\.00/);
    assert.equal(checks.length,beforePreview);assert.equal(writes.length,0);
    assert.deepEqual(store.read(admin),original);
    // The work calendar may be pointed at any date. Only this store's
    // business day determines whether a stay is currently in house.
    $('#date').value='2029-01-04';
    const inHouse=arrival=>'Property ID,Guest,Room,Arrival,Departure,Total,Paid,Status\nTEST-KL,TEST,R02,'+arrival+',2029-01-05,100,75,In house';
    await read('wrong-day.csv',async()=>inHouse('2029-01-03'));
    assert($('#import-run').disabled);
    assert.equal($('#import-preview [data-import-issue]').dataset.importIssue,'in_house_date');
    await read('valid-day.csv',async()=>inHouse('2029-01-01'));
    assert(!$('#import-run').disabled,'the other property audit cannot block this stay');
    assert.equal($('[data-import-business-day]').textContent.trim().slice(-10),'2029-01-02');
    assert.equal($('#date').value,'2029-01-04');
    const stay='Guest,Room,Arrival,Departure,Total,Paid\nTEST,R01,2029-01-01,2029-01-04,';
    await read('stay.csv',async()=>stay+',0');
    assert($('#import-run').disabled);
    await read('stay.csv',async()=>stay+'100.01,25');
    assert.match($('[data-import-total]').textContent,/100\.01/);
    assert.match($('[data-import-default-method]').textContent,{zh:/默认/,en:/default/i,ms:/lalai/i}[lang]);
    assert.match($('[data-import-paid]').textContent,/25\.00/);
    assert.match($('[data-import-method]').textContent,{zh:/银行转账/,en:/Bank transfer/,ms:/Pindahan bank/}[lang]);
    await read('stay.csv',async()=>stay+'0,0');
    assert.match($('[data-import-total]').textContent,/0\.00/);
    assert(!document.querySelector('[data-import-method]'));
    assert.equal($('[data-import-paid]').dataset.importPaid,'0');
    await read('not-reported.csv',async()=>stay+'35,');
    assert.equal($('[data-import-sum=paid]').textContent,'—');
    assert.equal($('[data-import-unreported]').textContent,'1');
    const header='Property ID,Guest,Room,Arrival,Arrival time,Departure,Departure time,Total,Paid amount,Source,channelOrderId,Booking status';
    const valid='TEST-KL,TEST,R02,2029-01-04,14:30,2029-01-05,18:50,101.25,75.35,Hotels.com,00007,';
    const rowsFor=async(name,data,h=header)=>read(name,async()=>h+'\n'+data);
    for(const [name,data,h,expected] of [
      ['foreign-paid',valid,header.replace('Paid amount','Paid amount (US$)'),'currency'],
      ['foreign-rate',valid,header.replace('Total','Total (SGD/night)'),'currency'],
      ['wrong-site',valid.replace('TEST-KL','TEST-PG'),header,'property_mismatch'],
      ['wrong-status',valid+'Cancelled',header,'status'],
      ['unclear',valid,header.replace('Paid amount','Payment status'),'critical_heading'],
      ['time',valid.replace('2029-01-04','2029-01-04 13:00'),header,'time_conflict']
    ]){
      await rowsFor(name+'.csv',data,h);
      assert($('#import-run').disabled,name);
      const error=$('#import-preview [data-import-issue]');
      assert.equal(error.dataset.importIssue,expected);
      const hints={
        currency:{zh:/马币/,en:/MYR/,ms:/MYR/},
        property_mismatch:{zh:/门店编号/,en:/property ID/,ms:/ID penginapan/},
        status:{zh:/取消/,en:/cancellations/,ms:/pembatalan/},
        critical_heading:{zh:/模板列名/,en:/template heading/,ms:/tajuk dalam templat/},
        time_conflict:{zh:/不一致/,en:/differs/,ms:/berbeza/}
      };
      assert.match(error.textContent,hints[expected][lang],lang+' '+name+' '+error.textContent);
    }
    await rowsFor('time-overlap.csv',valid+'\n'+valid.replace('2029-01-05','2029-01-06').replace('2029-01-04','2029-01-05').replace('00007','00008'));
    assert($('#import-run').disabled);
    await rowsFor('times.csv',valid);
    assert(!$('#import-run').disabled);
    assert.match($('[data-import-source]').textContent,/Hotels\.com/);
    assert.match($('[data-import-reference]').textContent,/00007/);
    assert.match($('[data-import-paid]').textContent,/75\.35/);
    assert.match($('[data-import-items]').textContent,/14:30.*18:50/);
    assert.equal($('[data-import-property-matches]').dataset.importPropertyMatches,'1');
    assert.equal($('[data-import-sum=charges]').dataset.amount,'10125');
    assert.equal($('[data-import-sum=paid]').dataset.amount,'7535');
    // File-wide review includes page two. An omitted amount is not explicit 0.
    const date=i=>new Date(Date.UTC(2029,7,i+1)).toISOString().slice(0,10);
    const many=Array.from({length:51},(_,i)=>[(i?'TEST-KL':''),'TEST','R02',date(i),'14:00',date(i+1),'12:00',
      '1.01',i===0?'':i===1?'0':'0.50',i===50?'Hotels.com':'Agoda','REF-'+i,''].join(','));
    await rowsFor('paged.csv',many.join('\n'));
    assert(!$('#import-run').disabled);
    assert.equal($('[data-import-sum=charges]').dataset.amount,'5151');
    assert.equal($('[data-import-sum=paid]').dataset.amount,'2450');
    assert.equal($('[data-import-property-matches]').dataset.importPropertyMatches,'50');
    assert.equal($('[data-import-unreported]').dataset.importUnreported,'1');
    assert.equal($('[data-import-paid]').dataset.importPaid,'unknown');
    assert(!/0\.00/.test($('[data-import-paid]').textContent));
    assert.match(document.querySelectorAll('[data-import-paid]')[1].textContent,/0\.00/);
    assert.equal(document.querySelectorAll('[data-import-items] li').length,50);
    assert($('[data-import-page=prev]').disabled);
    $('[data-import-page=next]').click();
    assert.equal(document.querySelectorAll('[data-import-items] li').length,1);
    assert.match($('[data-import-items]').textContent,/Hotels\.com.*REF-50/);
    assert($('[data-import-page=next]').disabled);
    $('[data-import-page=prev]').click();
    assert.equal(document.querySelectorAll('[data-import-items] li').length,50);
    assert.equal(checks.length,beforePreview);assert.equal(writes.length,0);
    assert.deepEqual(store.read(admin),original);
    // A browser can restore the import category without firing change.
    $('#import-kind').value='rooms';
    await $('#import-run').onclick();
    assert.equal(checks.length,beforePreview);
    assert.equal(writes.length,0);
    assert(!document.querySelector('#import-run')&&$('#import-error').textContent.trim());
    choose('#import-kind','bookings');
    const previous=checks.length;
    const rows=Array.from({length:16},(_,n)=>{
      const day=v=>'2029-05-'+String(v).padStart(2,'0');
      return ['TEST GUEST','R02',day(n+1),day(n+2),'180','80','Booking.com',
        n===15?alt:'LOCAL-'+n,'x'.repeat(1700)].join(',');
    });
    await read('several.csv',async()=>'Guest,Room,Arrival,Departure,Total,Paid,Source,OTA order number,Notes\n'+rows.join('\n'));
    assert(!$('#import-run').disabled);
    assert.equal(checks.length,previous,'file selection must stay local');
    await $('#import-run').onclick();
    assert.equal(writes.length,0,'a duplicate on the last part must prevent the first part from writing');
    assert.equal(checks.length-previous,2);
    assert.match($('#import-error').textContent,/17/);
    assert(!$('#import-error').textContent.includes(alt));
    assert.deepEqual(store.read(admin),original);
    choose('#import-kind','roomTypes');await read('sample.csv',async()=>sample);
    const staleButton=$('#import-run');
    await read('',null);
    assert(!document.querySelector('#import-run'));staleButton.click();
    await read('fail.csv',async()=>{throw Error('TEST INTERNAL');});
    assert(!document.querySelector('#import-run'));assert($('#import-error').textContent.trim());
    assert(!$('#import-error').textContent.includes('TEST INTERNAL'));
    choose('#import-kind','rooms');
    await read('room.csv',async()=>'Nombor bilik,Jenis bilik,Tingkat,Katil\n101,Missing,1,');
    assert($('#import-run').disabled);assert.match($('#import-preview').textContent,/Missing/);
  }
  assert.deepEqual(writes,[]);
  assert.deepEqual(store.read(admin),original);
  assert.deepEqual(errors,[]);
  choose('#import-kind','roomTypes');
  await read('sample.csv',async()=>sample);$('#import-run').click();
  await until(()=>document.querySelector('[data-import-log] tbody')?.textContent.includes('sample.csv'),'synthetic import persisted');
  assert.equal(writes.length,1);
  const added=store.read(admin).roomTypes.filter(t=>t.names.ms==='Ujian Tasik');
  assert.equal(added.length,1);assert.equal(added[0].propertyId,'TEST-KL');
  choose('#import-kind','rooms');
  await read('sample-rooms.csv',async()=>'Nombor bilik,Jenis bilik,Tingkat,Katil\nTEST 101,Ujian Tasik,1,');
  assert(!$('#import-run').disabled);
  assert.match($('[data-import-room-target]').textContent,/Ujian Tasik/);
  $('#import-run').click();
  await until(()=>document.querySelectorAll('[data-import-log] tbody tr').length===2,'room saved under its Malay type');
  assert.deepEqual(writes.map(w=>w.propertyId),['TEST-KL','TEST-KL']);
  assert.equal(store.read(admin).resources.find(r=>r.label==='TEST 101').roomTypeId,added[0].id);
  assert.deepEqual(errors,[]);
  choose('#import-kind','bookings');
  $('#date').value='2029-01-04';
  await read('actual-day.csv',async()=>'Property ID,Guest,Room,Arrival,Departure,Total,Paid,Status\nTEST-KL,TEST,R02,2029-01-01,2029-01-03,100,75,In house');
  assert(!$('#import-run').disabled);
  $('#import-run').click();
  await until(()=>document.querySelector('[data-import-log] tbody')?.textContent.includes('actual-day.csv'),'in-house stay saved');
  assert.equal(writes.at(-1).date,'2029-01-02');
  assert.equal(writes.at(-1).rows[0].commands.at(-1).date,'2029-01-02');
  const arrived=store.read(admin).orders.find(o=>o.resourceId==='TEST-KL-R2');
  assert.equal(arrived.status,'checked_in');
  assert.deepEqual(arrived.transactions.map(r=>[r.businessDate,r.amount]),[['2029-01-02',7500]]);
  assert.equal(store.read(admin).revisions['TEST-PG'],original.revisions['TEST-PG']);
  assert.deepEqual(errors,[]);
  console.log('PASS scoped import previews, three languages, late file reads, empty and failed selection, Malay room type and room');
}finally{
  dom.window.close();server.closeAllConnections();await new Promise(r=>server.close(r));store.close();
}
