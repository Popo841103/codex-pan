// Synthetic payment-method summary and scoped overview, in-memory SQLite only.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {randomUUID} from 'node:crypto';
import {directoryEntries} from '../src/demo-store.js';
import {financialPage,financialWords} from '../web/financial-ui.js';
import {Store} from '../server/store.js';
import {makeServer} from '../server/http.js';
if(!process.argv[2])throw Error('Supply the jsdom module path for this optional verification.');
const {JSDOM,VirtualConsole}=await import(pathToFileURL(resolve(process.argv[2])).href);
const store=new Store(':memory:');store.seedTestProperties();
const username='test-dom-'+randomUUID().slice(0,8),password=randomUUID();
const operator=store.createUser({username,password,role:'admin',propertyIds:['TEST-KL']});
const server=makeServer(store);await new Promise(done=>server.listen(0,'127.0.0.1',done));
const base=`http://127.0.0.1:${server.address().port}`,realFetch=fetch,errors=[];
let cookie='';
const dom=new JSDOM(readFileSync(new URL('../web/index.html',import.meta.url),'utf8'),{url:base+'/web/',runScripts:'outside-only',virtualConsole:new VirtualConsole().on('jsdomError',error=>errors.push(error))});
dom.window.HTMLDialogElement.prototype.showModal=function(){this.setAttribute('open','');};
dom.window.HTMLDialogElement.prototype.close=function(){this.removeAttribute('open');};
dom.window.confirm=()=>true;
global.window=dom.window;global.document=dom.window.document;global.FormData=dom.window.FormData;global.localStorage=dom.window.localStorage;
global.fetch=async(path,options={})=>{
  const url=new URL(path,base);assert.equal(url.origin,base);
  const response=await realFetch(url,{...options,signal:AbortSignal.timeout(8000),headers:{Origin:base,Cookie:cookie,...options.headers}});
  if(response.headers.has('set-cookie'))cookie=response.headers.get('set-cookie').split(';')[0];return response;
};
const $=selector=>{const node=document.querySelector(selector);assert(node,`Missing DOM control: ${selector}`);return node;};
const set=(selector,value)=>{const node=$(selector);node.value=value;node.dispatchEvent(new dom.window.Event('input',{bubbles:true}));node.dispatchEvent(new dom.window.Event('change',{bubbles:true}));};
const revision=()=>store.read(operator).revisions['TEST-KL'];
const send=command=>store.command(operator,{key:randomUUID(),expectedRevision:revision(),command:{propertyId:'TEST-KL',...command}});
const malaysianDay=value=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kuala_Lumpur',year:'numeric',month:'2-digit',day:'2-digit'}).format(value);
const shiftDay=(day,days)=>malaysianDay(new Date(Date.parse(day+'T00:00:00Z')+days*86400000));
const today=malaysianDay(new Date());

const propertyId='TEST-KL';
const table='[data-source-summary]';
const filter=(key,value)=>set(`[data-finance-filter="${key}"]`,value);
const metrics=(selector,key='total')=>{
  const node=$(`${table} ${selector}`);
  return ['count','amount'].map(k=>node.querySelector(`[data-${k}="${key}"]`).textContent.replace(/[^\d.-]/g,''));
};
try {
  const login=await fetch('/api/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username,password})});
  assert.equal(login.status,200);
  const tomorrow=shiftDay(today,1);
  send({type:'business_date_init',date:today});
  const stay=nightly=>send({type:'create',guest:'TEST party',source:'direct',productId:'room',gender:'any',start:shiftDay(today,-1),end:today,nightly}).id;
  const orderId=stay(9000);
  const entry=(kind,fields)=>{
    send({type:'directory_entry_save',kind,...fields});
    return directoryEntries(store.read(operator),propertyId,kind).find(r=>r.name===fields.name).entryId;
  };
  const corporateId=entry('corporate',{name:'TEST Company',corpType:'agency'});
  send({type:'corporate_topup',corporateId,method:'cash',amount:7000});
  send({type:'corporate_topup_refund',corporateId,method:'bank',amount:2000});
  for(const [kind,amount,method] of [['payment',1000,'card'],['refund',125,'card'],['deposit_in',800,'cash'],['payment',550,'corporate'],['refund',150,'corporate']])
    send({type:'payment',orderId,kind,amount,method,...(method==='corporate'?{corporateId}:{})});
  const accountId=send({type:'ar_account_save',name:'TEST A/R'}).id;
  for(let i=0;i<2;i++)send({type:'ar_post',orderId:stay(800),accountId,dueDate:tomorrow});
  send({type:'ar_write_off',accountId,amount:1200,method:'cash'});
  const income=entry('noteItem',{name:'TEST event',direction:'income',active:true});
  const expense=entry('noteItem',{name:'TEST laundry',direction:'expense',active:true});
  const note=(itemId,direction,amount,method,date=today)=>send({type:'cash_note',itemId,direction,date,amount,method}).id;
  note(income,'income',600,'cash');
  note(expense,'expense',50,'card');
  const voided=note(income,'income',200,'bank');
  send({type:'cash_note_void',noteId:voided,reason:'TEST duplicate'});
  note(income,'income',444,'cash',tomorrow);

  const before=revision();
  await import(new URL('../web/app.js?source-summary='+randomUUID(),import.meta.url).href);
  $('[data-property="TEST-KL"]').click();
  set('#date',today);
  $('[data-home="cashflow"]').click();
  assert.equal($('[data-financial-basis]').dataset.financialBasis,'transaction-day');
  assert.deepEqual(metrics('[data-source-total]'),['7','76.25']);
  assert.deepEqual(metrics('[data-source-method=cash]'),['3','88.00']);
  assert.deepEqual(metrics('[data-source-method=card]'),['3','8.25']);
  assert.deepEqual(metrics('[data-source-method=bank]'),['1','-20.00']);
  for(const [key,counts] of [['regular',['2','8.75']],['ar',['1','12.00']],['stored',['2','50.00']],['note',['2','5.50']]])
    assert.deepEqual(metrics('[data-source-total]',key),counts);
  assert.match($('[data-stay-receipts]').textContent,/12\.75.*8\.00/s);
  assert.equal(document.querySelectorAll('[data-stay-receipts] [data-finance-detail]').length,5);
  assert(!document.querySelector(`${table} [data-open-stay]`));
  filter('method','card');
  assert.equal(document.querySelectorAll(`${table} [data-source-method]`).length,1);
  assert.deepEqual(metrics('[data-source-total]'),['3','8.25']);
  assert.match($('[data-stay-receipts]').textContent,/8\.75.*0\.00/s);
  filter('transactionKind','refund');
  assert.deepEqual(metrics('[data-source-total]'),['3','8.25']);
  assert.equal(document.querySelectorAll('[data-stay-receipts] [data-finance-detail]').length,1);
  filter('transactionKind','all');filter('method','all');
  filter('from',tomorrow);
  assert(document.querySelector('#content [role=alert]'));assert(!document.querySelector(table));
  filter('to',tomorrow);
  assert.deepEqual(metrics('[data-source-total]'),['1','4.44']);
  filter('from',today);filter('to',today);
  for(const [lang,ar,notice] of [['zh','AR 核销','仅在全部渠道中列示'],['en','AR settlement','all channels'],['ms','Penyelesaian AR','semua saluran']]){
    set('#language',lang);
    assert($(table).textContent.includes(ar));
    assert($('[data-stay-receipts]').textContent.includes({zh:'按操作人',en:'By operator',ms:'Mengikut pengendali'}[lang]));
    assert.deepEqual(metrics('[data-source-total]'),['7','76.25']);
    $('#global-nav [data-view="dataCenter"]').click();
    $('[data-overview-tab="cashflow"]').click();
    filter('source','all');
    assert($('.overview-note').textContent.toLowerCase().includes(notice));
    assert.match($('[data-cashflow-hero] strong').textContent,/18\.25/);
    filter('source','direct');
    assert.match($('[data-cashflow-hero] strong').textContent,/12\.75/);
    assert(!document.querySelector('[data-cashflow-card=cash]'));
    $('#global-nav [data-view="home"]').click();$('[data-home="cashflow"]').click();
  }

  // The same layout must distinguish an unavailable column from a real zero.
  const options={kind:'cashflow',propertyId,from:today,to:today,lang:'en',currency:n=>(n/100).toFixed(2),t:k=>financialWords.en[k]||k};
  const view=store.read(operator);
  for(const [data,can] of [[view,()=>false],[{...view,roomScopeLimited:[propertyId]},()=>true]]){
    const test=JSDOM.fragment(financialPage(data,{...options,can}));
    assert.equal(test.querySelector('[data-source-total] [data-amount=total]').textContent,'8.75');
    for(const key of ['ar','stored','note']){
      assert.equal(test.querySelector(`[data-source-total] [data-amount=${key}]`).textContent,'—');
      assert.equal(test.querySelector(`[data-source-total] [data-count=${key}]`).textContent,'—');
    }
    assert(test.querySelector('[data-source-restricted]'));
    assert(!test.querySelector('[data-source-method=bank]'));
  }
  const namedMethods={...view,operationsHistory:[...view.operationsHistory,
    {id:'h1',propertyId,type:'cash_note',direction:'income',method:'all',amount:1234,date:today},
    {id:'h2',propertyId,type:'cash_note',direction:'expense',method:'<img src=x>',amount:654,date:today}
  ]};
  const named=JSDOM.fragment(financialPage(namedMethods,{...options,method:'method:all',can:()=>true}));
  assert.equal(named.querySelectorAll('[data-source-method]').length,1);
  assert.equal(named.querySelector('[data-source-total] [data-amount=total]').textContent,'12.34');
  assert.equal(named.querySelector('[data-finance-filter=method]').value,'method:all');
  assert(!named.querySelector('img'));
  assert(named.querySelector('option[value="<img src=x>"]'));
  assert.equal(revision(),before);
  assert.deepEqual(errors,[]);
  console.log('PASS home source summary, stay detail, channel filter, permissions and three locales');
}finally{
  global.fetch=realFetch;server.closeAllConnections();await new Promise(done=>server.close(done));store.close();dom.window.close();
}
