// Optional in-process DOM verification. This does not operate a browser or the
// user's logged-in sessions. Supply an installed jsdom module path as argv[2].
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {randomUUID} from 'node:crypto';
import {Store} from '../server/store.js';
import {makeServer} from '../server/http.js';
if(!process.argv[2])throw Error('Supply the jsdom module path for this optional verification.');
const {JSDOM,VirtualConsole}=await import(pathToFileURL(resolve(process.argv[2])).href);
const store=new Store(':memory:');store.seedTestProperties();
const username='test-dom-7.89-'+randomUUID().slice(0,8),password=randomUUID();
const operator=store.createUser({username,password,role:'admin',propertyIds:['TEST-KL','TEST-PG']});
const send=(propertyId,command)=>store.command(operator,{key:randomUUID(),expectedRevision:store.read(operator).revisions[propertyId],command:{propertyId,...command}});
for(const [propertyId,code] of [['TEST-KL','KLPLAN'],['TEST-PG','PGPLAN']]){
 const roomTypeIds=[propertyId+'-legacy-room-any'];
 send(propertyId,{type:'rate_plan_save',roomTypeIds,code,name:code+' <test>'});
 send(propertyId,{type:'rate_plan_save',roomTypeIds,code:'CHILD',name:'TEST derived',parentCode:code,adjustmentMode:'percent',adjustment:1000});
 const bulk={type:'rates_bulk_update',planCode:code,roomTypeIds,ranges:[{from:'2027-02-01',to:'2027-02-03'},{from:'2027-02-12',to:'2027-02-12'},{from:'2031-01-01',to:'2031-01-01'}],weekdays:[1,3,5],amount:15000};
 send(propertyId,{...bulk,minStay:2,ctd:true});
 send(propertyId,{...bulk,ctd:false});
}
// Viewing a different day must not put an overdue room back on sale.
const pg='TEST-PG',arrival='2028-02-28',cutoff='2028-03-02';
const stay=send(pg,{type:'create',guest:'TEST overdue',date:arrival,start:arrival,end:'2028-02-29',
  roomTypeId:pg+'-legacy-room-any',resourceId:pg+'-R1',productId:'room',nightly:8000,gender:'any'});
send(pg,{type:'checkin',date:arrival,orderId:stay.id});
send(pg,{type:'business_date_init',date:cutoff});
// Two overdue suites leave one alternative for two unassigned bookings.
// Its component rooms must not look like ordinary empty calendar cells.
const kl='TEST-KL',suiteKind=send(kl,{type:'room_type_save',names:{en:'TEST combined suites'},productId:'suite',gender:'any',maxGuests:4});
const suites=[1,3,5].map(n=>{
  const roomIds=[kl+'-R'+n,kl+'-R'+(n+1)];
  const {id}=send(kl,{type:'suite_save',roomTypeId:suiteKind.id,roomIds,label:'TEST pair '+n});
  return {id,roomIds};
}).sort((a,b)=>a.id.localeCompare(b.id));
const combined={type:'create',guest:'TEST pending suite',productId:'suite',roomTypeId:suiteKind.id,gender:'any',nightly:23500,date:arrival};
for(let i=0;i<2;i++)send(kl,{...combined,start:cutoff,end:'2028-03-03'});
for(const {id} of suites.slice(0,2)){
  const late=send(kl,{...combined,resourceId:id,start:arrival,end:'2028-03-01'});
  send(kl,{type:'checkin',orderId:late.id,date:arrival});
}
const before=store.read(operator);
const server=makeServer(store);await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const base=`http://127.0.0.1:${server.address().port}`,realFetch=fetch,errors=[];
let cookie='';
const dom=new JSDOM(readFileSync(new URL('../web/index.html',import.meta.url),'utf8'),{url:base+'/web/',runScripts:'outside-only',virtualConsole:new VirtualConsole().on('jsdomError',error=>errors.push(error))});
dom.window.HTMLDialogElement.prototype.showModal=function(){this.setAttribute('open','');};
dom.window.HTMLDialogElement.prototype.close=function(){this.removeAttribute('open');};
dom.window.confirm=()=>true;
global.window=dom.window;global.document=dom.window.document;global.FormData=dom.window.FormData;global.localStorage=dom.window.localStorage;
global.innerWidth=window.innerWidth;global.innerHeight=window.innerHeight;
global.fetch=async(path,options={})=>{
  const url=new URL(path,base);assert.equal(url.origin,base);
  const response=await realFetch(url,{...options,signal:AbortSignal.timeout(8000),headers:{Origin:base,Cookie:cookie,Connection:'close',...options.headers}});
  if(response.headers.has('set-cookie'))cookie=response.headers.get('set-cookie').split(';')[0];return response;
};
const $=selector=>{const node=document.querySelector(selector);assert(node,`Missing DOM control: ${selector}`);return node;};
const set=(selector,value)=>{const node=$(selector);if(node.type==='checkbox')node.checked=value;else node.value=value;node.dispatchEvent(new dom.window.Event('input',{bubbles:true}));node.dispatchEvent(new dom.window.Event('change',{bubbles:true}));};
try {
  const login=await fetch('/api/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username,password})});assert.equal(login.status,200);
  await import(new URL('../web/app.js?dom-check='+randomUUID(),import.meta.url).href);
  $('[data-property="TEST-KL"]').click();
  const open=()=>{$('#global-nav [data-view=calendar]').click();$('#nav [data-view=rateHistory]').click();};
  const field=k=>'#rate-history-filter [name="'+k+'"]';
  const rows=()=>Array.from(document.querySelectorAll('[data-rate-history-row]'));
  open();
  assert.equal(rows().length,2);
  const firstBatch=before.rateChanges.find(r=>r.propertyId==='TEST-KL'&&r.after.planCode==='KLPLAN').batchId;
  for(const row of rows()){
    assert(row.textContent.includes(firstBatch.slice(0,8)));
    assert(!row.textContent.includes(firstBatch));
  }
  assert.doesNotMatch($('.rate-history').textContent,/PGPLAN/);
  assert.equal($(field('item')).value,'amount');
  assert.deepEqual(Array.from($(field('item')).options,o=>o.value),['','amount','minStay','maxStay','sale','cta','ctd']);
  assert.equal(document.querySelector('.rate-history test'),null);
  set(field('planCode'),'KLPLAN');
  assert.equal(rows().length,1);
  const dates=()=>rows()[0].querySelector('[data-history-dates]').textContent;
  assert.equal(dates(),'2027-02-01, 2027-02-03, 2027-02-12, 2031-01-01');
  set(field('to'),'2027-02-12');
  assert.equal(dates(),'2027-02-01, 2027-02-03, 2027-02-12');
  set(field('from'),'2027-02-02');set(field('to'),'2027-02-02');
  assert.equal(rows().length,0);
  set(field('to'),'2027-02-03');
  assert.equal(dates(),'2027-02-03');
  set(field('item'),'ctd');
  assert.equal(rows().length,2); // Include restriction-only save.
  for(const [lang,heading] of [['en','Local room type'],['ms','Jenis bilik tempatan'],['zh','本地房型']]){
    set('#language',lang);
    assert.equal($('.rate-history th').textContent,heading);
    assert.equal(rows().length,2);
    assert.equal($(field('item')).value,'ctd');
    assert.equal(dates(),'2027-02-03');
  }
  set(field('item'),'');
  assert.equal($(field('item')).value,'');
  set(field('to'),'2027-02-01');assert($('.rate-history [role=alert]'));
  $('[data-rate-history-reset]').click();
  assert.equal($(field('item')).value,'amount');
  assert.equal($(field('to')).value,'');
  set(field('planCode'),'KLPLAN');set(field('item'),'ctd');
  set('#property','TEST-PG');open();
  assert.equal($(field('planCode')).value,'');
  assert.equal($(field('item')).value,'amount');
  assert.equal(rows().length,2);
  assert.doesNotMatch($('.rate-history').textContent,/KLPLAN/);
  assert.match($('.rate-history').textContent,/PGPLAN/);
  set('#property','TEST-KL');
  for(const lang of ['zh','en','ms']){
    set('#language',lang);
    $('#global-nav [data-view=calendar]').click();
    $('#nav [data-view=rates]').click();
    $('[data-rates-open]').click();
    const records=[...document.querySelectorAll('#utility-body table')].at(-1).textContent;
    const latestRoom=[...document.querySelectorAll('#utility-body table')].at(-1).tBodies[0].rows[0].cells[1].textContent.split(' / ').slice(1).join(' / ');
    assert(latestRoom);
    assert.match(records,/MYT/);
    assert.doesNotMatch(records,/T\d\d:\d\d:\d\d|[a-f0-9]{8}-[a-f0-9]{4}-/);
    $('#utility-close').click();
    $('#global-nav [data-view=dataCenter]').click();
    $('#nav [data-view=parityWorkspace]').click();
    const input=name=>'[data-parity-query] [name="'+name+'"]';
    const change=(name,value)=>set(input(name),value);
    change('kind','failedReservations');
    change('status','confirmed');change('lineKind','room');change('planCode','TEST-prior');
    const endLabel=()=>$(input('to')).closest('label').textContent;
    assert.match(endLabel(),/366/);
    change('kind','dailyInventory');
    assert.match(endLabel(),/31/);
    assert.doesNotMatch(endLabel(),/366/);
    change('kind','rateHistory');
    assert.doesNotMatch(endLabel(),/31|366/);
    assert.match(endLabel(),/价格日|rate date|tarikh kadar/i);
    for(const key of ['status','lineKind','method','customerId','source','dimension']){
      assert($(input(key)).disabled&&$(input(key)).closest('label').hidden,key);
    }
    for(const key of ['from','to','actor','roomTypeId','planCode','operationFrom','operationTo','adjustmentItem']){
      assert(!$(input(key)).disabled&&!$(input(key)).closest('label').hidden,key);
    }
    const plan=$(input('planCode'));
    assert.equal(plan.tagName,'SELECT');
    assert.deepEqual(Array.from(plan.options,o=>o.value).sort(),['','CHILD','KLPLAN']);
    assert.equal(plan.querySelector('test'),null);
    assert.notEqual($(input('adjustmentItem')).querySelector('[value=minStay]').textContent,'minStay');
    change('from','2027-02-01');change('to','2027-02-03');
    change('planCode','KLPLAN');change('adjustmentItem','ctd');
    const results=()=>$('[data-parity-results]').textContent;
    const checkPriceLabels=()=>{
      const table=$('[data-parity-results] table');
      const row=table.tBodies[0].rows[0];
      assert(row);
      const headers=Array.from(table.tHead.rows[0].cells,c=>c.textContent);
      assert.deepEqual(Array.from(row.cells,c=>c.dataset.label),headers);
      assert(row.querySelector('[data-price-field=before]'));
      assert(row.querySelector('[data-price-field=after]').textContent.includes('MYR'));
    };
    const batch=before.rateChanges.find(r=>r.propertyId==='TEST-KL'&&r.after.planCode==='KLPLAN');
    const date=new Date(Date.parse(batch.at)+8*3600000).toISOString().slice(0,10);
    change('operationFrom',date);change('operationTo',date);
    assert.equal(document.querySelectorAll('[data-parity-results] tbody tr').length,4);
    assert.match(results(),/MYR 150\.00/);
    assert.match(results(),/MYT/);
    assert(results().includes(batch.batchId.slice(0,8)));
    assert.doesNotMatch(results(),/propertyId|PGPLAN|CHILD|2027-02-02|2027-02-12/);
    change('operationFrom','2099-01-01');
    assert($('[data-parity-csv]').disabled&&!results());
    change('operationFrom',date);
    change('adjustmentItem','amount');
    change('search','7.89');
    assert.equal(document.querySelectorAll('[data-parity-results] tbody tr').length,0);
    change('search',username);
    assert.equal(document.querySelectorAll('[data-parity-results] tbody tr').length,2);
    change('search',latestRoom);
    assert.equal(document.querySelectorAll('[data-parity-results] tbody tr').length,2);
    assert(!latestRoom.includes('legacy-room-any'));
    change('search',batch.batchId.slice(0,8));
    assert.equal(document.querySelectorAll('[data-parity-results] tbody tr').length,2);
    const create=URL.createObjectURL,revoke=URL.revokeObjectURL,anchor=window.HTMLAnchorElement.prototype.click;
    let csvBlob;
    try{
      URL.createObjectURL=value=>{csvBlob=value;return 'blob:fixture';};
      URL.revokeObjectURL=()=>{};window.HTMLAnchorElement.prototype.click=()=>{};
      change('search','7.89');
      $('[data-parity-csv]').click();
      assert.equal((await csvBlob.text()).trim().split(/\r?\n/).length,1,'no transactions in header-only export');
      csvBlob=null;
      change('search',batch.batchId.slice(0,8));
      $('[data-parity-csv]').click();
      const csv=await csvBlob.text();
      assert.match(csv,/MYR 150\.00/);
      assert.match(csv,/MYT/);
      assert(!csv.includes(batch.batchId));
      assert.doesNotMatch(csv,/propertyId|PGPLAN|CHILD|2027-02-02|2027-02-12/);
      const [fixed,linked,parent]={zh:['固定金额','派生','母计划'],en:['Fixed amount','Derived','Parent plan'],ms:['Jumlah tetap','Terbitan','Pelan induk']}[lang];
      assert(csv.includes(fixed)&&csv.includes(parent));
      assert(csv.includes(latestRoom));
      change('planCode','CHILD');
      assert.equal(document.querySelectorAll('[data-parity-results] tbody tr').length,2);
      assert(results().includes(linked)&&results().includes('KLPLAN'));
      csvBlob=null;
      $('[data-parity-csv]').click();
      const derivedCsv=await csvBlob.text();
      assert(derivedCsv.includes(linked)&&derivedCsv.includes('KLPLAN')&&derivedCsv.includes('CHILD'));
      assert(!derivedCsv.includes(batch.batchId)&&derivedCsv.includes(batch.batchId.slice(0,8)));
      assert.doesNotMatch(derivedCsv,/propertyId|PGPLAN|priceMode|parentCode|2027-02-02|2027-02-12/);
      change('to','2031-01-01');
      assert(!$('[data-parity-csv]').disabled);
      assert.equal(document.querySelectorAll('[data-parity-results] tbody tr').length,4);
      csvBlob=null;
      $('[data-parity-csv]').click();
      const across=await csvBlob.text();
      checkPriceLabels();
      assert.equal(across.trim().split(/\r?\n/).length,5);
      for(const day of ['2027-02-01','2027-02-03','2027-02-12','2031-01-01']){
        assert(across.includes(day)&&results().includes(day));
      }
      assert(!across.includes(batch.batchId)&&across.includes(batch.batchId.slice(0,8)));
      assert.doesNotMatch(across,/PGPLAN|2027-02-02|2030-12-31/);
      change('to','2027-02-03');
    }finally{URL.createObjectURL=create;URL.revokeObjectURL=revoke;window.HTMLAnchorElement.prototype.click=anchor;}
    change('kind','failedReservations');
    assert(!document.querySelector('[data-parity-results] [data-price-field]'));
    assert(!$(input('status')).disabled&&$(input('planCode')).tagName==='INPUT');
    assert.equal($(input('status')).value,'confirmed');
    assert.equal($(input('planCode')).value,'TEST-prior');
  }
  for(const lang of ['zh','en','ms']){
    set('#language',lang);
    set('#date',cutoff);
    $('#global-nav [data-view=calendar]').click();
    set('#calendar-date',cutoff);
    for(const id of suites[2].roomIds){
      const cell=$('[data-calendar-conflict="'+id+'"][data-day="'+cutoff+'"]');
      assert.equal(cell.textContent,{zh:'分房冲突',en:'Allocation conflict',ms:'Konflik penempatan'}[lang]);
      assert(!cell.querySelector('button,[data-cell]'));
      assert(!document.querySelector('[data-cell="'+id+'"][data-day="'+cutoff+'"]'));
      $('[data-cell="'+id+'"][data-day="2028-03-03"]');
    }
    $('[data-cell="TEST-KL-R7"][data-day="'+cutoff+'"]');
  }
  set('#property',pg);
  for(const lang of ['zh','en','ms']){
    set('#language',lang);
    set('#date',arrival);
    $('#global-nav [data-view=calendar]').click();
    set('#calendar-date',arrival);
    assert.equal(document.querySelector('[data-cell="TEST-PG-R1"][data-day="'+cutoff+'"]'),null,'late guest cannot appear as a free cell');
    const unavailable=$('[data-calendar-overdue="TEST-PG-R1"][data-day="'+cutoff+'"]');
    assert(!unavailable.querySelector('[data-cell],[data-stay-drag],.cell-price'));
    assert(!unavailable.textContent.includes('TEST overdue'));
    assert.match(unavailable.textContent,/未退房|still in house|masih menginap/i);
    $('[data-cell="TEST-PG-R2"][data-day="'+cutoff+'"]');
    assert.match(document.querySelectorAll('.availability-count')[3].textContent,/ 1 · .* 6$/);
    $('[data-cal-tool=share]').click();
    assert.match($('#share-text').value,/03-02 (?:剩|left|baki) 1(?:\n|$)/);
    assert.match($('#utility-body [data-inventory-business-day]').textContent,/2028-03-02/);
    $('#utility-close').click();
    $('#nav [data-view=rates]').click();
    set('#rate-page-date',cutoff);
    const cell='[data-rate-plan="PGPLAN"] [data-rate-cell="2028-03-02"] [data-rate-type-inventory]';
    assert.match($('#content '+cell).textContent,/ 1$/);
    assert.match($('#content [data-inventory-business-day]').textContent,/2028-03-02/);
    $('[data-rates-open]').click();
    assert.match($('#utility-body '+cell).textContent,/ 1$/);
    $('#utility-close').click();
    $('#global-nav [data-view=dataCenter]').click();
    $('#nav [data-view=parityWorkspace]').click();
    const change=(key,value)=>set('[data-parity-query] [name="'+key+'"]',value);
    for(const kind of ['dailyInventory','futureInventory']){
      change('kind',kind);
      change('from',cutoff);change('to',cutoff);
      $('[data-parity-query]').requestSubmit();
      assert.match($('[data-parity-note]').textContent,/2028-03-02/);
      const row=$('[data-parity-results] tbody tr');
      assert.equal(row.cells[5].textContent.trim(),'1');
      assert.equal(row.cells[18].textContent.trim(),'1');
    }
    assert.equal($('#date').value,arrival);
  }
  const after=store.read(operator);
  for(const key of ['rateChanges','rateCells','revisions','orders'])assert.deepEqual(after[key],before[key]);
  // A first explicit price can leave the effective amount unchanged while
  // changing arrival rules. Compare both views with the saved defaults.
  const effective=JSON.parse(store.db.prepare('SELECT body FROM properties WHERE id=?').get(pg).body);
  effective.ratePlans.find(p=>p.code==='PGPLAN').weekdayAmounts=[12000,10000,9000,9000,9000,9000,9000];
  store.db.prepare('UPDATE properties SET body=? WHERE id=?').run(JSON.stringify(effective),pg);
  send(pg,{type:'rates_bulk_update',roomTypeIds:[pg+'-legacy-room-any'],planCode:'PGPLAN',amount:12000,
    ranges:[{from:arrival,to:'2028-02-29'},{from:'2028-02-29',to:'2028-03-01'}],weekdays:[1,2],cta:true});
  const savedRates=store.read(operator).rateChanges;
  await $('#refresh').onclick();
  set('#property',pg);
  for(const lang of ['zh','en','ms']){
    set('#language',lang); open();
    set(field('planCode'),'PGPLAN');set(field('from'),arrival);set(field('to'),'2028-03-01');
    set(field('item'),'amount');
    assert.equal(rows().length,1);assert.equal(dates(),'2028-02-29');
    set(field('item'),'cta');
    assert(dates().includes(arrival)&&dates().includes('2028-02-29'));
    $('#global-nav [data-view=dataCenter]').click();
    $('#nav [data-view=parityWorkspace]').click();
    const change=(key,value)=>set('[data-parity-query] [name="'+key+'"]',value);
    change('kind','rateHistory');change('from',arrival);change('to','2028-03-01');
    change('planCode','PGPLAN');change('adjustmentItem','amount');
    const matches=()=>document.querySelectorAll('[data-parity-results] table tbody tr');
    assert.equal(matches().length,1);
    assert(matches()[0].textContent.includes('2028-02-29'));
    change('adjustmentItem','cta');assert.equal(matches().length,2);
  }
  assert.deepEqual(store.read(operator).rateChanges,savedRates);
  // Corrupt historical room bindings and a duplicate local plan code
  // must not break the administrator's list or pick the first plan to edit.
  const stored=()=>store.db.prepare('SELECT body FROM properties WHERE id=?').get(pg).body;
  const legacy=JSON.parse(stored()),source=legacy.ratePlans.find(p=>p.code==='PGPLAN');
  legacy.ratePlans.push({...source,code:'OLD',name:'TEST invalid rooms',roomTypeIds:pg+'-legacy-room-any'},
    {...source,code:'GOOD',name:'TEST valid plan'},
    {...source,archived:true,name:'TEST duplicate plan'});
  store.db.prepare('UPDATE properties SET body=? WHERE id=?').run(JSON.stringify(legacy),pg);
  const saved=stored();
  await $('#refresh').onclick();
  $('#global-nav [data-view=resourcesSettings]').click();
  $('#nav [data-view=ratePlans]').click();
  for(const lang of ['zh','en','ms']){
    set('#language',lang);
    const duplicate=$('[data-plan-edit="PGPLAN"]');
    assert(duplicate.disabled);
    assert(duplicate.closest('tr').querySelector('[data-rate-plan-warning]'));
    assert($('[data-plan-edit="OLD"]').closest('tr').querySelector('[data-rate-plan-warning]'));
    assert(!$('[data-plan-edit="GOOD"]').disabled);
    $('[data-plan-edit="OLD"]').click();
    assert(!document.querySelector('#plan-edit [name=roomTypeIds]:checked'),'invalid legacy strings cannot preselect a room');
    $('#utility-close').click();
    $('[data-rates-open]').click();
    for(const form of ['#rate-plan-form [name=parentCode]','#rate-archive-form [name=planCode]']){
      assert(!document.querySelector(form+' option[value=PGPLAN]'));
      $(form+' option[value=GOOD]');
    }
    $('#utility-close').click();
  }
  assert.equal(stored(),saved);
  assert.equal(errors.length,0,errors.map(e=>e.message).join('\n'));
  console.log('Rate history passed in zh/en/ms: date gaps, derived rates, restriction-only updates, property switch and read-only filters.');
}finally{
  global.fetch=realFetch;server.closeAllConnections();await new Promise(resolve=>server.close(resolve));store.close();dom.window.close();
}
