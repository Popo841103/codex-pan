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
seedCommand({type:'create',guest:'TEST home parity',productId:'room',gender:'any',resourceId:'TEST-KL-R1',start:'2027-01-10',end:'2027-01-11',nightly:17000});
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
  const tileLabels=()=>all('.shortcut-grid button').map(b=>b.querySelector('span:last-of-type').textContent.trim());
  const before=revision();
  assert.equal(before,2);
  assert.deepEqual(tileLabels(),['日历房态','单日房态','房情表','住宿订单','营业总览','流水汇总','夜审']);
  assert.deepEqual(all('[data-home-queue] span').map(n=>n.textContent),['今日预抵','今日预离','今日新办','未排房','待处理','异常订单']);
  assert.equal(all('[data-home-turnover]').length,7);
  assert.deepEqual(all('[data-home-product="room"] dt').map(n=>n.textContent),['房费收入','ADR','Occ','RevPAR']);
  for(const [lang,turnover] of [['en','Today’s turnover'],['ms','Hasil hari ini'],['zh','今日营业额']]){
    set('#language',lang);
    assert.equal($('.revenue-hero h3').textContent,turnover);
    assert.doesNotMatch($('.home-layout').textContent,/NaN|Infinity|homeCalendar|todayTurnover|homePending/);
  }
  $('[data-home="room-summary"]').click();
  assert.equal(document.body.dataset.view,'overview');
  assert($('[data-room-type-summary]'));
  assert.equal(all('[data-room-type-summary] tbody tr').length,4);
  $('#global-nav [data-view="home"]').click();
  $('[data-home="business"]').click();
  assert.equal($('[data-data-center]').dataset.overviewCurrent,'revenue');
  $('#nav [data-view="business"]').click();
  assert.equal($('[data-financial-basis]').dataset.financialBasis,'business-day');
  $('#global-nav [data-view="home"]').click();
  $('[data-home="cashflow"]').click();
  assert.equal($('[data-financial-basis]').dataset.financialBasis,'transaction-day');
  $('#global-nav [data-view="home"]').click();
  $('[data-home="configure"]').click();
  assert.equal(all('#shortcut-form input:checked').length,6);
  assert.equal($('#shortcut-form [data-shortcut-count]').textContent,'6');
  assert(!document.querySelector('#shortcut-form input[value=nightAudit]'));
  const chosen=()=>all('[data-shortcut-selected] input:checked').map(n=>n.value);
  const drag=(source,target)=>{
    const transfer={setData(){}};
    for(const [node,type] of [[source,'dragstart'],[target,'dragover'],[target,'drop'],[source,'dragend']]){
      const e=new dom.window.Event(type,{bubbles:true,cancelable:true});
      Object.defineProperty(e,'dataTransfer',{value:transfer});node.dispatchEvent(e);
    }
  };
  drag($('[data-shortcut-id=orders]'),$('[data-shortcut-id=calendar]'));
  assert.deepEqual(chosen().slice(0,2),['orders','calendar']);
  $('[data-shortcut-cancel]').click();
  assert.equal(tileLabels()[0],'日历房态');
  $('[data-home=configure]').click();
  for(const id of chosen())set('#shortcut-form input[value="'+id+'"]',false);
  assert.equal($('#shortcut-form [data-shortcut-count]').textContent,'0');
  $('#shortcut-form button.primary').click();
  assert($('#utility-dialog').open);assert($('#utility-error').textContent.trim());
  $('#utility-close').click();
  $('[data-home=configure]').click();
  drag($('[data-shortcut-id=orders]'),$('[data-shortcut-id=calendar]'));
  $('[data-shortcut-id=calendar] [data-direction="-1"]').click();
  assert.equal(chosen()[0],'calendar');
  $('[data-shortcut-id=orders] [data-direction="-1"]').click();
  set('#shortcut-form input[value="rateHistory"]',true);
  $('#shortcut-form button.primary').click();
  assert.equal(tileLabels().length,8);
  assert.equal(tileLabels()[0],'住宿订单');
  assert.equal(tileLabels().at(-1),'夜审');
  assert.equal($('[data-source-window]').textContent.trim().includes('2027-01-03'),true);
  assert.equal($('[data-source-window]').textContent.trim().includes('2027-01-09'),true);
  $('[data-source-help] summary').click();assert($('[data-source-help]').open);
  assert.equal(revision(),before);
  set('#language','en');
  assert($('[data-home="rateHistory"]'));
  $('[data-home="orders"]').click();
  $('[data-order-columns]').click();
  for(const id of ['roomType','bundle','ratePlan','roomGroup'])set('#order-columns-form input[value="'+id+'"]',true);
  $('#order-columns-form button.primary').click();
  const table=$('[data-open-stay]').closest('table');
  const headers=Array.from(table.querySelectorAll('th'),node=>node.textContent);
  const row=table.tBodies[0].rows[0];
  assert(headers.includes('Room type'));
  assert.equal(row.cells[headers.indexOf('Bundle')].textContent,'No');
  assert.equal(row.cells[headers.indexOf('Rate plan')].textContent,'—');
  assert.equal(row.cells[headers.indexOf('Room group')].textContent,'TEST North');
  assert.equal(revision(),before);
  assert.equal(errors.length,0,errors.map(error=>error.message).join('\n'));
  console.log('Home DOM passed: local shortcut preferences, six queues, multilingual comparisons, business and transaction links, order columns.');
}finally{
  global.fetch=realFetch;server.closeAllConnections();await new Promise(done=>server.close(done));store.close();dom.window.close();
}
