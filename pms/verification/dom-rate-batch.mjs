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
const propertyId='TEST-KL',read=()=>store.read(operator),revision=()=>read().revisions[propertyId];
const room=read().resources.find(r=>r.productId==='room').roomTypeId;
const bed=read().resources.find(r=>r.productId==='bed').roomTypeId;
for(const [code,ids,extra] of [['STD',[room,bed]],['WK',[room]],['DER',[room],{parentCode:'STD',adjustmentMode:'percent',adjustment:1000}]]){
  store.command(operator,{key:randomUUID(),expectedRevision:revision(),command:{type:'rate_plan_save',propertyId,code,name:code+' <TEST>',roomTypeIds:ids,...extra}});
}
const before=read();
const server=makeServer(store);await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const base=`http://127.0.0.1:${server.address().port}`,realFetch=fetch,errors=[];
let cookie='';
const dom=new JSDOM(readFileSync(new URL('../web/index.html',import.meta.url),'utf8'),{url:base+'/web/',runScripts:'outside-only',virtualConsole:new VirtualConsole().on('jsdomError',error=>errors.push(error))});
dom.window.HTMLDialogElement.prototype.showModal=function(){this.setAttribute('open','');};
dom.window.HTMLDialogElement.prototype.close=function(){this.removeAttribute('open');};
dom.window.confirm=()=>true;
global.window=dom.window;global.document=dom.window.document;global.FormData=dom.window.FormData;global.localStorage=dom.window.localStorage;
global.fetch=async(path,options={})=>{
  const response=await realFetch(new URL(path,base),{...options,signal:AbortSignal.timeout(8000),headers:{Origin:base,Cookie:cookie,...options.headers}});
  if(response.headers.has('set-cookie'))cookie=response.headers.get('set-cookie').split(';')[0];return response;
};
const $=selector=>{const node=document.querySelector(selector);assert(node,`Missing DOM control: ${selector}`);return node;};
const set=(selector,value)=>{const node=$(selector);if(node.type==='checkbox')node.checked=value;else node.value=value;node.dispatchEvent(new dom.window.Event('input',{bubbles:true}));node.dispatchEvent(new dom.window.Event('change',{bubbles:true}));};
const until=async(check,title)=>{for(let n=0;n<1000;n++){if(check())return;await new Promise(resolve=>setTimeout(resolve,10));}throw Error('Timed out: '+title+'; UI error: '+(document.querySelector('#utility-error')?.textContent||document.querySelector('#reservation-error')?.textContent||'')+'; DOM errors: '+errors.map(e=>e.message).join('; '));};
try {
 const login=await fetch('/api/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username,password})});assert.equal(login.status,200);await import(new URL('../web/app.js?rates='+randomUUID(),import.meta.url).href);$('[data-property="TEST-KL"]').click();$('#global-nav [data-view="calendar"]').click();$('#nav [data-view="rates"]').click();
 const f='#rate-bulk-form ',n=k=>f+'[name="'+k+'"]';
 for(const [year,lang] of [[2027,'zh'],[2028,'en'],[2029,'ms']]){
  set('#language',lang);
  $('[data-rate-batch-open]').click();
  const apply=$(f+'[data-apply-rates]'),confirm=$(n('confirmed'));
  assert(apply.disabled&&confirm.disabled);
  const rev=revision();
  set(f+'[data-rate-search]','WK');
  $(f+'[data-rate-all]').click();
  assert.equal(document.querySelectorAll(f+'[data-rate-target]:checked').length,1);
  set(f+'[data-rate-search]','');
  assert($(f+'[data-rate-all]').indeterminate);
  $(f+'[data-rate-all]').click();
  assert.equal(document.querySelectorAll(f+'[data-rate-target]:checked').length,3);
  assert(!$(f+'.rate-tree').textContent.includes('DER'));
  assert.equal($(f+'.rate-tree').querySelector('test'),null);
  set(n('from'),year+'-02-01');set(n('to'),year+'-02-04');
  set(n('amount'),'231.45');set(n('maxStay'),'4');
  set(n('confirmed'),true);assert(!apply.disabled);
  $(f+'[data-add-rate-range]').click();
  assert(apply.disabled&&confirm.disabled&&!confirm.checked);
  set(n('extraFrom'),year+'-02-06');set(n('extraTo'),year+'-02-05');
  assert(confirm.disabled);
  set(n('extraFrom'),year+'-02-03');
  assert.equal($(f+'[data-rate-preview]').dataset.days,'5');
  $(f+'[data-all-weekdays]').click();
  assert(confirm.disabled);
  $(f+'[data-all-weekdays]').click();
  set(n('minStay'),'6');assert(confirm.disabled);
  set(n('minStay'),'3');set(n('ctd'),'true');
  set(f+'[data-rate-amount]','100.01');
  set(n('confirmed'),true);assert(!apply.disabled);
  $(n('to')).value=year+'-02-09';
  $('#rate-bulk-form').requestSubmit();
  assert(apply.disabled&&!confirm.checked);
  assert.equal(revision(),rev);
  set(n('to'),year+'-02-04');set(n('confirmed'),true);
  $('#rate-bulk-form').requestSubmit();$('#rate-bulk-form').requestSubmit();
  await until(()=>!$('#utility-dialog').open,'save batch');
  assert.equal(revision(),rev+1);
  const affected=read().rateChanges.filter(r=>r.after.date.startsWith(String(year)));
  assert.equal(affected.length,20);assert.equal(new Set(affected.map(r=>r.batchId)).size,1);
  assert(affected.every(r=>r.after.ctd&&r.after.minStay===3&&r.after.maxStay===4));
  assert.equal(affected.filter(r=>r.after.amount===10001).length,5);
  $('[data-rate-batch-open]').click();
  $(f+'[data-rate-all]').click();set(n('from'),year+'-02-01');set(n('to'),year+'-02-05');
  set(n('priceMode'),'percent');set(n('amount'),'-100.01');
  assert($(n('confirmed')).disabled);
  set(n('amount'),'-10');assert(!$(n('confirmed')).disabled);
  $(f+'[data-add-rate-range]').click();$(f+'[data-remove-rate-range]').click();
  assert(!$(n('confirmed')).disabled);
  set(n('priceMode'),'fixed');set(n('amount'),'100');set(n('to'),year+'-02-21');
  const previewRows=()=>document.querySelectorAll(f+'[data-rate-preview] tbody tr').length;
  assert.equal(previewRows(),50);
  $(f+'[data-rate-step="1"]').click();
  assert.equal(previewRows(),34);
  $('#utility-close').click();assert.equal(revision(),rev+1);
 }
 assert.deepEqual(errors,[]);
 for(const key of ['orders','blocks','resources','businessDates'])assert.deepEqual(read()[key],before[key]);
 console.log('Rate batch zh/en/ms passed: plan tree, weekdays, invalid ranges, stale review, double submit and cancel.');
}finally {
  global.fetch=realFetch;server.closeAllConnections();await new Promise(resolve=>server.close(resolve));store.close();dom.window.close();
}
