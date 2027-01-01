// Synthetic accommodation and transaction reports. In-memory store only.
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
const server=makeServer(store);await new Promise(done=>server.listen(0,'127.0.0.1',done));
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
const set=(selector,value)=>{const node=$(selector);node.value=value;node.dispatchEvent(new dom.window.Event('input',{bubbles:true}));node.dispatchEvent(new dom.window.Event('change',{bubbles:true}));};
const until=async(check,title)=>{for(let n=0;n<1000;n++){if(check())return;await new Promise(done=>setTimeout(done,10));}throw Error('Timed out: '+title+'; UI message: '+(document.querySelector('#message')?.textContent||'')+'; DOM errors: '+errors.map(e=>e.message).join('; '));};
const revision=()=>store.read(operator).revisions['TEST-KL'];
const send=command=>store.command(operator,{key:randomUUID(),expectedRevision:revision(),command:{propertyId:'TEST-KL',...command}});
const malaysianDay=value=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kuala_Lumpur',year:'numeric',month:'2-digit',day:'2-digit'}).format(value);
const shiftDay=(day,days)=>malaysianDay(new Date(Date.parse(day+'T00:00:00Z')+days*86400000));
const today=malaysianDay(new Date());
const roomType='TEST-KL-legacy-room-any';
const openView=async view=>{
  await import(new URL('../web/app.js?report-reconciliation='+randomUUID(),import.meta.url).href);
  $('[data-property="TEST-KL"]').click();
  $('#global-nav [data-view="dataCenter"]').click();
  await until(()=>document.querySelector(`#nav [data-view="${view}"]`),`${view} entry in the statistics group`);
  $(`#nav [data-view="${view}"]`).click();
  await until(()=>document.body.dataset.view===view,`${view} view active`);
  await until(()=>document.querySelector('#content .panel'),`${view} page rendered`);
};
const text=()=>$('#content').textContent;
try {
  const login=await fetch('/api/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username,password})});
  assert.equal(login.status,200);

  send({type:'business_date_init',date:today});

  // A penalty row can only carry a policy if a plan with a policy and a price exists,
  // so both are created before the booking that must show them.
  send({type:'rate_plan_save',code:'DOMPEN',name:'DOM penalty plan',roomTypeIds:[roomType],
    cancellationPolicy:{kind:'flexible',percent:5000,basis:'total',days:1,time:'18:00'}});
  send({type:'rates_bulk_update',planCode:'DOMPEN',roomTypeIds:[roomType],ranges:[{from:today,to:shiftDay(today,10)}],
    weekdays:[1,2,3,4,5,6,7],priceMode:'fixed',amount:10000,sale:'open'});

  // One live stay with an extra and a discount, both landing on the arrival business date.
  const stay=send({type:'create_reservation',id:'order-extra',guest:'TEST extra guest',bookingKind:'individual',companyName:'',
    source:'direct',mode:'reserve',autoAssign:false,reminders:[],date:today,
    stays:[{productId:'room',roomTypeId:roomType,gender:'any',start:today,end:shiftDay(today,2),
      nightlyRates:[{date:today,amount:10000},{date:shiftDay(today,1),amount:10000}],
      occupants:[{name:'TEST A',gender:'any'}],
      extraCharges:[{kind:'charge',name:'TEST extra bed',quantity:1,unitAmount:3000},
        {kind:'discount',name:'TEST coupon',quantity:1,unitAmount:1000}]}]});

  // A stay booked on the plan, then cancelled with a penalty. Its own extra is superseded
  // by the final charge, so it must not appear in the other-charge page.
  // The service assigns the command id itself, so the stay id is derived from what it
  // returns instead of being assumed.
  const penalty=send({type:'create_reservation',id:'order-pen',guest:'TEST penalty guest',bookingKind:'individual',companyName:'',
    source:'booking',mode:'reserve',autoAssign:false,reminders:[],date:today,
    stays:[{productId:'room',roomTypeId:roomType,gender:'any',start:today,end:shiftDay(today,2),ratePlanCode:'DOMPEN',
      occupants:[{name:'TEST B',gender:'any'}],
      extraCharges:[{kind:'charge',name:'TEST extra bed',quantity:1,unitAmount:3000}]}]});
  send({type:'cancel',orderId:`${penalty.id}-stay-1`,reason:'TEST late cancel',finalCharge:5000});

  const orderId=`${stay.id}-stay-1`;
  for(const [kind,amount] of [['payment',10200],['deposit_in',1900],['refund',500]])send({type:'payment',orderId,kind,method:'cash',amount});
  const before=revision();
  const view=k=>$(`#nav [data-view="${k}"]`).click();
  const filter=(k,v)=>set(`[data-finance-filter="${k}"]`,v);
  await openView('roomCharge');
  filter('from',today);filter('to',shiftDay(today,1));filter('roomTypeId',roomType);
  filter('query','TEST extra guest');
  assert.equal(document.querySelectorAll('[data-open-stay]').length,2);
  assert.match($('[data-room-charge-totals]').textContent,/200\.00/);
  filter('stayType','hourly');assert.equal(document.querySelectorAll('[data-open-stay]').length,0);
  $('[data-report-reset]').click();assert.equal($('[data-finance-filter=query]').value,'');
  filter('from',shiftDay(today,1));filter('to',today);assert($('#content [role=alert]'));assert(!document.querySelector('[data-room-charge-totals]'));
  $('[data-report-reset]').click();
  view('extraCharge');filter('from',today);filter('to',today);filter('itemName','TEST coupon');
  assert.match(text(),/10\.00/);assert.doesNotMatch($('#content table:last-of-type').textContent,/30\.00/);
  assert.equal($('#content [data-report-operator]').textContent,'—','no actor was recorded on the original draft extra');
  view('cancellation');filter('from',today);filter('to',today);filter('actor',username);
  assert.match(text(),/50\.00/);assert.match($('#content [data-report-operation-time]').textContent,new RegExp(today));
  assert(!text().includes('<small>'));
  view('roomMovement');filter('from',today);filter('to',today);
  for(const key of ['operator','beforeRoomType','afterRoomType'])assert($(`[data-finance-filter="${key}"]`));
  filter('movement','cancel');assert($('[data-movement-kind="cancel"]'));
  view('parityWorkspace');
  const field=k=>`[data-parity-query] [name="${k}"]`;
  const choose=(k,v)=>set(field(k),v);
  for(const lang of ['en','ms','zh']){
    set('#language',lang);
    $('[data-transaction-view="transactionDetail"]').click();
    assert.equal($(field('dateType')).value,'start');
    assert.equal($(field('operationFrom')).disabled,true);
    choose('from',today);choose('to',today);
    assert.equal(document.querySelectorAll('[data-parity-results] tbody tr').length,3);
    assert.match($('[data-receipt-totals]').textContent,/97\.00/);
    assert.match($('[data-receipt-totals]').textContent,/19\.00/);
    choose('dateType','end');assert.equal(document.querySelectorAll('[data-parity-results] tbody tr').length,0);
    choose('dateType','transaction');
    choose('lineKind','deposit_in');
    assert.equal(document.querySelectorAll('[data-parity-results] tbody tr').length,1);
    assert.match($('[data-parity-results] tbody').textContent,/19\.00/);
    choose('lineKind','');choose('kind','transactionSummary');
    assert.equal($(field('dateType')).disabled,true);
    assert.match($('[data-receipt-totals]').textContent,/97\.00/);
    $('[data-transaction-drill]').click();
    assert.equal($(field('dateType')).value,'transaction');assert.equal($(field('method')).value,'cash');
    assert.equal(document.querySelectorAll('[data-parity-results] tbody tr').length,3);
    choose('lineKind','refund');
    const create=URL.createObjectURL,revoke=URL.revokeObjectURL,anchor=dom.window.HTMLAnchorElement.prototype.click;
    let blob;
    try{
      URL.createObjectURL=v=>{blob=v;return 'blob:fixture';};URL.revokeObjectURL=()=>{};
      dom.window.HTMLAnchorElement.prototype.click=()=>{};
      $('[data-parity-csv]').click();
      const csv=await blob.text();assert.match(csv,/5\.00/);assert.doesNotMatch(csv,/19\.00|102\.00/);
    }finally{URL.createObjectURL=create;URL.revokeObjectURL=revoke;dom.window.HTMLAnchorElement.prototype.click=anchor;}
    $('[data-receipt-back]').click();
    assert.equal($(field('kind')).value,'transactionSummary');
    assert.equal($(field('method')).value,'');
    choose('dimension','roomTypeId');choose('dimension2','actor');
    assert.match($('[data-parity-results] tbody').textContent,new RegExp(username));
    $('[data-transaction-drill]').click();
    assert.match($('[data-receipt-group]').textContent,new RegExp(username));
    assert.equal(document.querySelectorAll('[data-parity-results] tbody tr').length,3);
    $('[data-receipt-back]').click();
    assert.equal($(field('dimension2')).value,'actor');
    choose('kind','dailyInventory');assert.equal($(field('lineKind')).value,'');
    for(const kind of ['dailyInventory','rateHistory']){
      if(kind==='rateHistory')choose('kind',kind);
      for(const key of ['operationFrom','operationTo','adjustmentItem']){
        const control=$(field(key));
        assert.equal(control.disabled,kind!=='rateHistory',kind+' '+key);
        assert.equal(control.closest('label').hidden,kind!=='rateHistory',kind+' '+key);
      }
    }
  }
  assert.equal(revision(),before);assert.deepEqual(errors,[]);
  console.log('PASS accommodation details, movements, cashier drill and filtered CSV, zh/en/ms, no writes');
}finally {
  global.fetch=realFetch;server.closeAllConnections();await new Promise(done=>server.close(done));store.close();dom.window.close();
}
