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
const username='test-dom-'+randomUUID().slice(0,8),password=randomUUID();
const operator=store.createUser({username,password,role:'admin',propertyIds:['TEST-KL']});
const revision=()=>store.read(operator).revisions['TEST-KL'];
const seedCommand=command=>store.command(operator,{key:randomUUID(),expectedRevision:revision(),command:{propertyId:'TEST-KL',...command}});
seedCommand({type:'display_preferences_save',preferences:{groups:[{id:'g1',name:'TEST North',roomIds:['TEST-KL-R1']}]}});
seedCommand({type:'create',guest:'TEST day',source:'booking',productId:'room',gender:'any',resourceId:'TEST-KL-R1',start:'2027-01-10',end:'2027-01-11',nightly:17000});
seedCommand({type:'create',guest:'TEST day unassigned',source:'direct',productId:'room',gender:'any',start:'2027-01-10',end:'2027-01-11',nightly:9500});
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
  const response=await realFetch(url,{...options,signal:AbortSignal.timeout(8000),headers:{Origin:base,Cookie:cookie,...options.headers}});
  if(response.headers.has('set-cookie'))cookie=response.headers.get('set-cookie').split(';')[0];return response;
};
const $=selector=>{const node=document.querySelector(selector);assert(node,`Missing DOM control: ${selector}`);return node;};
const set=(selector,value)=>{const node=$(selector);if(node.type==='checkbox')node.checked=value;else node.value=value;node.dispatchEvent(new dom.window.Event('input',{bubbles:true}));node.dispatchEvent(new dom.window.Event('change',{bubbles:true}));};
try {
  const login=await fetch('/api/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username,password})});assert.equal(login.status,200);
  await import(new URL('../web/app.js?dom-check='+randomUUID(),import.meta.url).href);
  $('[data-property="TEST-KL"]').click();
  assert.equal(document.body.dataset.view,'home');assert($('[data-home-queue="created"]'));set('#date','2027-01-10');

  const all=selector=>Array.from(document.querySelectorAll(selector));


  const before=store.read(operator);
  $('[data-home="overview"]').click();
  assert($('[data-daily-stays]'));
  const queue=key=>$('[data-daily-queue="'+key+'"]');
  const rows=()=>all('[data-daily-stays] tbody tr');
  assert.equal(queue('arrivals').querySelector('strong').textContent,'2');
  assert.equal(queue('unassigned').querySelector('strong').textContent,'1');
  queue('unassigned').click();
  assert.equal(queue('unassigned').getAttribute('aria-pressed'),'true');
  assert.equal(rows().length,1);
  assert.match(rows()[0].textContent,/TEST day unassigned/);
  assert.equal(all('[data-daily-unit]').length,0);
  queue('').click();
  const filter=(key,val)=>set('[data-daily-query] [name="'+key+'"]',val);
  filter('roomGroup','g1');filter('roomType','TEST-KL-legacy-room-any');
  filter('source','booking');filter('roomState','clean');filter('query','r01');
  $('[data-daily-query] button').click();
  assert.equal(rows().length,1);
  assert.equal(all('[data-daily-unit]').length,1);
  assert($('[data-daily-unit="TEST-KL-R1"]'));
  queue('departures').click();
  assert.equal(rows().length,0);
  assert.equal($('[data-daily-query] [name=roomGroup]').value,'g1');
  queue('arrivals').click();
  assert.equal(rows().length,1);
  $('[data-daily-stays] [data-cal-view="calendar"]').click();
  assert.equal(document.body.dataset.view,'calendar');
  const openTypes=()=>$('[data-filter-toggle]').click();
  const choices=()=>all('[data-type-choice]');
  openTypes();
  assert(choices().length>=3);
  assert(choices().every(c=>c.checked&&c.value.startsWith('TEST-KL-')));
  $('[data-type-all]').click();
  assert($('[data-type-apply]').disabled);
  for(const kind of ['room-any','bed-female']) $('[data-type-choice][value="TEST-KL-legacy-'+kind+'"]').click();
  assert($('[data-type-all]').indeterminate);
  $('[data-type-apply]').click();
  assert(!$('[data-type-apply]').closest('dialog').open);
  assert($('[data-cell="TEST-KL-R2"]'));
  assert($('[data-cell="TEST-KL-B1"]'));
  assert.equal(all('[data-cell="TEST-KL-B13"]').length,0);
  assert.match($('#calendar-queue').textContent,/TEST day unassigned/);
  openTypes();
  assert.equal(choices().filter(c=>c.checked).length,2);
  $('[data-type-reset]').click();
  assert(choices().every(c=>c.checked));
  $('#utility-close').click();
  assert.equal(all('[data-cell="TEST-KL-B13"]').length,0,'cancel discards draft');
  openTypes();
  $('[data-type-reset]').click();
  $('[data-type-apply]').click();
  assert($('[data-cell="TEST-KL-B13"]'));
  $('[data-cal-view="dailyStays"]').click();
  for(const lang of ['en','ms','zh']){
    set('#language',lang);
    assert.equal(all('[data-daily-queue]').length,5);
    assert.doesNotMatch($('[data-daily-stays]').textContent,/undefined|NaN/);
  }
  filter('date','2027-01-12');
  $('[data-daily-query] button').click();
  assert.equal(rows().length,0);
  const after=store.read(operator);
  assert.deepEqual(after.revisions,before.revisions);
  assert.deepEqual(after.businessDates,before.businessDates);
  assert.deepEqual(after.orders,before.orders);
  assert.equal(errors.length,0,errors.map(error=>error.message).join('\n'));
  console.log('Single-day DOM passed: home, calendar, four queues, filtered cards, selected date and immutable stays.');
}finally{
  global.fetch=realFetch;server.closeAllConnections();await new Promise(done=>server.close(done));store.close();dom.window.close();
}
