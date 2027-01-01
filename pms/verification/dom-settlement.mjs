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
const server=makeServer(store);await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const base=`http://127.0.0.1:${server.address().port}`,realFetch=fetch,errors=[];
let cookie='',stateReads=0;
const writes=[];
const dom=new JSDOM(readFileSync(new URL('../web/index.html',import.meta.url),'utf8'),{url:base+'/web/',runScripts:'outside-only',virtualConsole:new VirtualConsole().on('jsdomError',error=>errors.push(error))});
dom.window.HTMLDialogElement.prototype.showModal=function(){this.setAttribute('open','');};
dom.window.HTMLDialogElement.prototype.close=function(){this.removeAttribute('open');};
dom.window.confirm=()=>true;
global.window=dom.window;global.document=dom.window.document;global.FormData=dom.window.FormData;global.localStorage=dom.window.localStorage;
global.fetch=async(path,options={})=>{
  const url=new URL(path,base);
  assert.equal(url.origin,base);
  if(url.pathname==='/api/state')stateReads++;
  if(url.pathname==='/api/commands')writes.push(JSON.parse(options.body).command.type);
  const response=await realFetch(url,{...options,signal:AbortSignal.timeout(8000),headers:{Origin:base,Cookie:cookie,...options.headers}});
  if(response.headers.has('set-cookie'))cookie=response.headers.get('set-cookie').split(';')[0];return response;
};
const $=selector=>{const node=document.querySelector(selector);assert(node,`Missing DOM control: ${selector}`);return node;};
const set=(selector,value)=>{const node=$(selector);if(node.type==='checkbox')node.checked=value;else node.value=value;node.dispatchEvent(new dom.window.Event('input',{bubbles:true}));node.dispatchEvent(new dom.window.Event('change',{bubbles:true}));};
const until=async(check,title)=>{for(let n=0;n<1000;n++){if(check())return;await new Promise(resolve=>setTimeout(resolve,10));}throw Error('Timed out: '+title+'; UI error: '+(document.querySelector('#reservation-error')?.textContent||'')+'; DOM errors: '+errors.map(e=>e.message).join('; '));};
try {
 store.command(operator,{key:randomUUID(),expectedRevision:0,command:{type:'create_reservation',propertyId:'TEST-KL',id:'test-edit-locales',date:'2027-01-10',guest:'TEST locale editor',bookingKind:'individual',companyName:'',autoAssign:false,source:'direct',mode:'reserve',stays:[{productId:'room',roomTypeId:'TEST-KL-legacy-room-any',gender:'any',start:'2027-01-10',end:'2027-01-12',adults:1,children:0,infants:0,occupants:[{name:'TEST A',gender:'any'}],nightly:10000}]}});
 const orderForCash=store.read(operator).orders[0];store.command(operator,{key:'cash-dom-payment',expectedRevision:1,command:{type:'payment',propertyId:'TEST-KL',orderId:orderForCash.id,kind:'payment',method:'cash',amount:10000}});store.command(operator,{key:'cash-dom-deposit',expectedRevision:2,command:{type:'payment',propertyId:'TEST-KL',orderId:orderForCash.id,kind:'deposit_in',method:'cash',amount:5000}});
 const login=await fetch('/api/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username,password})});assert.equal(login.status,200);
 await import(new URL('../web/app.js?settlement-check='+randomUUID(),import.meta.url).href);
 $('[data-property="TEST-KL"]').click();$('#global-nav [data-view="orders"]').click();
 const parentSelector='#content [data-open-reservation]';
 function openBill(){
   assert.equal(document.querySelectorAll(parentSelector).length,1);
   assert.equal($(parentSelector).dataset.openReservation,orderForCash.reservationId);
   $(parentSelector).click();
   const stay=$('#utility-body [data-open-stay]');
   assert.equal(stay.dataset.openStay,orderForCash.id);
   stay.click();$('#detail-tab-bill').click();
 }
 // Keep a single instance of the desk, as in a browser. Reimporting app.js
 // in the existing document registered both old and new order handlers.
 async function recordAtOtherDesk(kind,amount){
   const prior=$(parentSelector),reads=stateReads;
   const revision=store.read(operator).revisions['TEST-KL'];
   store.command(operator,{key:randomUUID(),expectedRevision:revision,command:{type:'payment',propertyId:'TEST-KL',orderId:orderForCash.id,kind,method:'cash',amount}});
   $('#refresh').click();
   await until(()=>!prior.isConnected&&document.querySelector(parentSelector),'fresh order after '+kind);
   assert.equal(stateReads,reads+1);
   assert.equal(store.read(operator).revisions['TEST-KL'],revision+1);
   assert.deepEqual(writes,[]);
 }
 openBill();
 assert($('#settle-form button').disabled);$('#detail-close').click();$('#utility-close').click();
 await recordAtOtherDesk('payment',10000);
 openBill();
 const depositOnly=$('#settle-form button');
 assert(depositOnly.disabled,'deposit alone still blocks settlement');
 await recordAtOtherDesk('deposit_out',5000);
 assert.equal(depositOnly.isConnected,false,'refresh retires the previous bill');
 assert.equal($('#detail-dialog').open,false);
 openBill();
 assert.equal($('#settle-form button').disabled,false);set('#settle-form [name="confirmed"]',true);$('#settle-form button').click();
 await until(()=>store.read(operator).orders[0].folioClosed&&document.querySelector('#reopen-folio-form'),'explicit settlement');
 set('#reopen-folio-form [name="reason"]','TEST correction audit');set('#reopen-folio-form [name="confirmed"]',true);$('#reopen-folio-form button').click();
 await until(()=>!store.read(operator).orders[0].folioClosed&&document.querySelector('#settle-form'),'administrator reopening');
 assert.deepEqual(writes,['settle','reopen_folio']);
 assert.deepEqual(errors,[]);
 assert.equal(store.read(operator).orders[0].folioEvents.length,2);$('#detail-tab-audit').click();assert($('#detail-panel').textContent.includes('TEST correction audit'));assert($('#detail-panel').textContent.includes(username));console.log('Settlement DOM passed: outstanding balance/deposit blocks settlement, explicit close, administrator reasoned reopening and retained audit.');
 // Suspend the response after a real refund has been committed. A clerk can
 // change tabs or return to the parent while the network is still busy.
 async function delayedPayment(kind,changeView){
   const sent=Promise.withResolvers(),resume=Promise.withResolvers();
   const normal=global.fetch;
   const rows=()=>store.read(operator).orders[0].transactions;
   const previous=rows().length;
   global.fetch=async(path,options)=>{
     const result=await normal(path,options);
     if(new URL(path,base).pathname==='/api/commands'){
       sent.resolve(result.status);
       await resume.promise;
     }
     return result;
   };
   try{
     const prior=$(parentSelector);
     set('#payment-form [name=kind]',kind);
     set('#payment-form [name=method]','cash');
     set('#payment-form [name=amount]','35.00');
     const form=$('#payment-form');
     assert(!form.querySelector('button.primary').disabled);
     const done=form.onsubmit({preventDefault(){}});
     await until(()=>rows().length===previous+1,'single committed '+kind);
     assert.equal(await sent.promise,200);
     const stale=changeView();
     assert(stale.isConnected);
     resume.resolve();
     await done;
     assert(!prior.isConnected,'desk refreshed');
     assert(!stale.isConnected,'a new revision must not make an old balance actionable');
     assert.equal(rows().length,previous+1);
     assert.equal(rows().at(-1).kind,kind);
   }finally{resume.resolve();global.fetch=normal;}
 }
 $('#detail-tab-bill').click();
 await delayedPayment('refund',()=>{
   $('#detail-tab-channel').click();$('#detail-tab-bill').click();
   assert($('#payment-form').isConnected);
   return $('#payment-form');
 });
 if($('#detail-dialog').open)$('#detail-close').click();
 openBill();
 assert($('#settle-form button').disabled);
 await delayedPayment('payment',()=>{
   $('#detail-close').click();$(parentSelector).click();
   return $('#utility-body [data-bill-parent]');
 });
 if($('#utility-dialog').open)$('#utility-close').click();
 openBill();
 assert(!$('#settle-form button').disabled);
 assert.deepEqual(writes,['settle','reopen_folio','payment','payment']);
 assert.deepEqual(errors,[]);
 console.log('Payment response latency passed: changed tabs and parent cannot reuse stale balances.');
}finally {
  global.fetch=realFetch;server.closeAllConnections();await new Promise(resolve=>server.close(resolve));store.close();dom.window.close();
}
