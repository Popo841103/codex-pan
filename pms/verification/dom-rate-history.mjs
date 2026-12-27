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
const operator=store.createUser({username,password,role:'admin',propertyIds:['TEST-KL','TEST-PG']});
const send=(propertyId,command)=>store.command(operator,{key:randomUUID(),expectedRevision:store.read(operator).revisions[propertyId],command:{propertyId,...command}});
for(const [propertyId,code] of [['TEST-KL','KLPLAN'],['TEST-PG','PGPLAN']]){
 const roomTypeIds=[propertyId+'-legacy-room-any'];
 send(propertyId,{type:'rate_plan_save',roomTypeIds,code,name:code+' <test>'});
 send(propertyId,{type:'rate_plan_save',roomTypeIds,code:'CHILD',name:'TEST derived',parentCode:code,adjustmentMode:'percent',adjustment:1000});
 const bulk={type:'rates_bulk_update',planCode:code,roomTypeIds,ranges:[{from:'2027-02-01',to:'2027-02-03'},{from:'2027-02-12',to:'2027-02-12'}],weekdays:[1,3,5],amount:15000};
 send(propertyId,{...bulk,minStay:2,ctd:true});
 send(propertyId,{...bulk,ctd:false});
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
  const response=await realFetch(url,{...options,signal:AbortSignal.timeout(8000),headers:{Origin:base,Cookie:cookie,...options.headers}});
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
  assert.doesNotMatch($('.rate-history').textContent,/PGPLAN/);
  assert.equal($(field('item')).value,'amount');
  assert.deepEqual(Array.from($(field('item')).options,o=>o.value),['','amount','minStay','maxStay','sale','cta','ctd']);
  assert.equal(document.querySelector('.rate-history test'),null);
  set(field('planCode'),'KLPLAN');
  assert.equal(rows().length,1);
  const dates=()=>rows()[0].querySelector('[data-history-dates]').textContent;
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
  const after=store.read(operator);
  for(const key of ['rateChanges','rateCells','revisions','orders'])assert.deepEqual(after[key],before[key]);
  assert.equal(errors.length,0,errors.map(e=>e.message).join('\n'));
  console.log('Rate history passed in zh/en/ms: date gaps, derived rates, restriction-only updates, property switch and read-only filters.');
}finally{
  global.fetch=realFetch;server.closeAllConnections();await new Promise(resolve=>server.close(resolve));store.close();dom.window.close();
}
