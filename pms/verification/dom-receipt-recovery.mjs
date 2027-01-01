// Exercise real local HTTP and SQLite. Faults affect the response or the
// request transport only. No outside URL, saved login or live order is used.
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {Store} from '../server/store.js';
import {makeServer} from '../server/http.js';
import {folio} from '../src/demo-store.js';

const {JSDOM,VirtualConsole}=await import(pathToFileURL(resolve(process.argv[2])).href);
const propertyId='TEST-KL',date='2028-02-29';
const store=new Store(':memory:');store.seedTestProperties();
const login={username:'TEST-operator',password:randomUUID()};
const user=store.createUser({...login,role:'operations',propertyIds:[propertyId,'TEST-PG']});
const other={username:'TEST-second-login',password:randomUUID()};
store.createUser({...other,role:'operations',propertyIds:['TEST-PG']});
const signIn=credentials=>fetch('/api/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(credentials)});
async function resume(){
  const form=get('#login-dialog[open] #login-form');
  form.elements.username.value=login.username;form.elements.password.value=login.password;
  await form.onsubmit({target:form,preventDefault(){}});
  assert(!find('#login-dialog[open]'));
  click('[data-property="TEST-KL"]');click('#global-nav [data-view="orders"]');
}
const peer=store.createUser({username:'TEST-other',password:randomUUID(),role:'operations',propertyIds:[propertyId]});
const read=()=>store.read(user);
const submit=(type,fields={})=>store.command(peer,{key:randomUUID(),expectedRevision:read().revisions[propertyId],command:{propertyId,date,type,...fields}});
const orderId=submit('create',{guest:'TEST confidential',start:date,end:'2028-03-01',productId:'room',gender:'any',resourceId:'TEST-KL-R1',nightly:12000}).id;
const current=()=>read().orders.find(o=>o.id===orderId);
const server=makeServer(store),original=globalThis.fetch;
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const base='http://127.0.0.1:'+server.address().port,errors=[],sent=[];
let dom,cookie='',fault='';
globalThis.fetch=async(path,options={})=>{
  const url=new URL(path,base);
  assert.equal(url.origin,base);
  const writing=url.pathname==='/api/commands';
  if(writing){
    sent.push(JSON.parse(options.body));
    if(fault==='before')throw new TypeError('synthetic network down');
  }
  if(url.pathname==='/api/state'&&fault==='read')return Response.json({error:'synthetic'},{status:503});
  const res=await original(url,{...options,redirect:'error',signal:AbortSignal.timeout(15000),headers:{Origin:base,Cookie:cookie,...options.headers}});
  if(res.headers.has('set-cookie'))cookie=res.headers.get('set-cookie').split(';')[0];
  if(writing&&fault==='switch'){
    assert.equal(res.status,200);await res.json();fault='';
    assert.equal((await signIn(other)).status,200);
    throw new TypeError('reply lost while another tab signs in');
  }
  if(writing&&fault==='after'){
    assert.equal(res.status,200);await res.json();
    throw new TypeError('synthetic lost reply');
  }
  return res;
};
const find=s=>document.querySelector(s),get=s=>{const el=find(s);assert(el,'Missing '+s);return el;};
const click=s=>get(s).click();
function set(s,value){
  const el=get(s);el.value=value;
  for(const name of ['input','change'])el.dispatchEvent(new window.Event(name,{bubbles:true}));
}
async function boot(previous={}){
  dom?.window.close();
  dom=new JSDOM(readFileSync(new URL('../web/index.html',import.meta.url),'utf8'),{url:base+'/web/',runScripts:'outside-only',
    virtualConsole:new VirtualConsole().on('jsdomError',e=>errors.push(e.message))});
  const w=dom.window;
  w.HTMLDialogElement.prototype.showModal=function(){this.open=true;};
  w.HTMLDialogElement.prototype.close=function(){this.open=false;};
  Object.assign(globalThis,{window:w,document:w.document,FormData:w.FormData,localStorage:w.localStorage});
  for(const [key,value] of Object.entries(previous))w.sessionStorage.setItem(key,value);
  await import('../web/app.js?receipt='+randomUUID());
  click('[data-property="TEST-KL"]');
  set('#date',date);
  click('#global-nav [data-view="orders"]');
}
function bill(amount){
  click('[data-open-stay="'+orderId+'"]');
  click('[data-detail-tab="bill"]');
  set('#payment-form [name=method]','cash');
  set('#payment-form [name=amount]',amount);
  set('#payment-form [name=note]','TEST confidential');
}
async function pay(){
  const form=get('#payment-form');
  assert(!form.querySelector('button.primary').disabled);
  await form.onsubmit({preventDefault(){}});
}
const blocked=()=>assert(find('[data-desk-refresh-error]')&&!find('#detail-dialog[open]'),'unconfirmed submission must pause writes');
const flag=value=>assert.equal(get('[data-desk-receipt]').dataset.deskReceipt,value);
const workbench=()=>{click('#global-nav [data-view="home"]');click('[data-home="nightAudit"]');};
async function waitForInterruption(){
  for(let i=0;i<1000&&!find('[data-desk-refresh-error]')&&!get('#message').textContent;i++)
    await new Promise(done=>setTimeout(done,10));
  blocked();
}
try{
  const auth=await fetch('/api/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(login)});
  assert.equal(auth.status,200);
  await boot();
  // Do not submit an old bill with the newer property revision after a background read.
  bill('20');
  const old=get('#payment-form');
  submit('payment',{orderId,kind:'payment',method:'cash',amount:2000});
  await get('#refresh').onclick();
  assert(!old.isConnected,'stale collection form must be removed after another clerk collects');
  assert.equal(sent.length,0);
  assert.equal(folio(current()).paid,2000);
  // Both attempts reach the server but neither response reaches the browser.
  bill('30');fault='after';await pay();blocked();
  assert.equal(sent.length,2);
  assert.equal(sent[0].key,sent[1].key);
  assert.equal(folio(current()).paid,5000);
  const metadata={...window.sessionStorage};
  assert(JSON.stringify(metadata).includes(sent[0].key));
  assert(!JSON.stringify(metadata).includes('confidential'));
  assert(!JSON.stringify(metadata).includes(orderId));
  fault='';
  await boot(metadata);
  flag('saved');
  assert.equal(sent.length,2,'recovery must not resubmit a payment');
  assert(!JSON.stringify({...window.sessionStorage}).includes(sent[0].key));
  set('#language','en');
  // The command response arrives but the subsequent shared read fails.
  bill('15');fault='read';await pay();blocked();
  assert.equal(folio(current()).paid,6500);
  fault='';await get('#refresh').onclick();flag('saved');
  assert.equal(sent.length,3);
  assert.match(get('[data-desk-receipt]').textContent,/saved/i);
  set('#language','ms');
  // When neither attempt arrived, re-reading must not send a payment.
  bill('55');fault='before';await pay();blocked();
  const delayed=sent.at(-1);
  fault='';await get('#refresh').onclick();flag('missing');
  assert.equal(sent.length,5);
  assert.equal(folio(current()).paid,6500);
  assert.match(get('[data-desk-receipt]').textContent,/rekod|resit/i);
  bill('55');await pay();
  assert.equal(sent.length,6);
  assert.equal(sent.at(-1).key,delayed.key);
  assert.equal(store.command(user,delayed).replayed,true);
  assert.equal(folio(current()).paid,12000);
  assert.equal(current().transactions.length,4);
  // On a stale rejection the refresh happens during the write's catch block.
  bill('1');const stale=get('#payment-form');
  submit('payment',{orderId,kind:'payment',method:'cash',amount:100});
  await pay();
  assert(!stale.isConnected,'stale rejection must remove the old cashier form');
  assert.equal(folio(current()).paid,12100);
  // The first attempt succeeded, the retry belongs to another login.
  bill('2');fault='switch';await pay();
  assert(find('#login-dialog[open]'),'account change requires reauthentication');
  assert(!find('#detail-dialog[open]'));
  assert(!document.body.textContent.includes('TEST confidential'));
  assert(!get('#session-label').textContent.includes(login.username));
  assert.equal(folio(current()).paid,12300);
  assert(JSON.stringify({...window.sessionStorage}).includes(sent.at(-1).key),'must not forget an uncertain payment on account change');
  const afterSwitch=sent.length;
  await resume();flag('saved');assert.equal(sent.length,afterSwitch);
  // A read with an active old form must never load another operator's desk.
  bill('3');
  assert.equal((await signIn(other)).status,200);
  await get('#refresh').onclick();
  assert(find('#login-dialog[open]'));
  assert(!document.body.textContent.includes('TEST confidential'));
  assert(!find('#payment-form'));
  await resume();
  assert.equal(sent.length,afterSwitch);
  // A second property can keep working while the first request is delayed.
  bill('4');fault='before';await pay();blocked();
  const pendingKL=sent.at(-1);
  fault='';await get('#refresh').onclick();flag('missing');
  set('#property','TEST-PG');
  assert(!find('[data-desk-receipt]'));
  const pg='TEST-PG';
  const pgOrder=store.command(user,{key:randomUUID(),expectedRevision:read().revisions[pg],command:{
    type:'create',propertyId:pg,date,start:date,end:'2028-03-01',guest:'TEST PG',gender:'any',productId:'room',resourceId:pg+'-R1',nightly:10000}}).id;
  await get('#refresh').onclick();
  click('#global-nav [data-view="orders"]');
  click('[data-open-stay="'+pgOrder+'"]');click('[data-detail-tab="bill"]');
  set('#payment-form [name=method]','cash');set('#payment-form [name=amount]','6');
  await pay();
  assert.notEqual(sent.at(-1).key,pendingKL.key);
  assert.equal(folio(read().orders.find(o=>o.id===pgOrder)).paid,600);
  const tabs={...window.sessionStorage};
  assert(JSON.stringify(tabs).includes(pendingKL.key),'PG write must not discard a KL receipt');
  assert(!JSON.stringify(tabs).includes('confidential'));
  await boot(tabs);flag('missing');
  bill('4');await pay();
  assert.equal(sent.at(-1).key,pendingKL.key);
  assert.equal(store.command(user,pendingKL).replayed,true);
  assert.equal(folio(current()).paid,12700);

  // Count only this operator's KL cash, using the transaction clock in Malaysia.
  const adminLogin={username:'TEST-approval',password:randomUUID()};
  const admin=store.createUser({...adminLogin,role:'admin',propertyIds:[propertyId]});
  const setup=command=>store.command(admin,{key:randomUUID(),expectedRevision:read().revisions[propertyId],command:{propertyId,...command}});
  const local=new Date(Date.parse(current().transactions[0].at)+8*3600000).toISOString();
  setup({type:'business_date_init',date:local.slice(0,10)});
  setup({type:'shift_mode_save',mode:'shift_person'});
  setup({type:'shift_save',name:'TEST desk',...(local.slice(11,13)<'12'?{start:'00:00',end:'23:59'}:{start:'12:00',end:'01:00'})});
  await boot();workbench();
  const beforeHandover=sent.length;
  set('#handover-cash','107.00');set('#handover-note','TEST confidential handover');
  fault='after';click('#handover-run');await waitForInterruption();
  const attempts=sent.slice(beforeHandover);
  assert.equal(attempts.length,2);
  assert.equal(attempts[0].command.type,'shift_handover');
  assert.equal(attempts[0].key,attempts[1].key);
  const handoverStorage={...window.sessionStorage};
  assert(JSON.stringify(handoverStorage).includes(attempts[0].key));
  assert(!JSON.stringify(handoverStorage).includes('confidential'));
  fault='';await boot(handoverStorage);flag('saved');workbench();
  assert.equal(sent.length,beforeHandover+2,'reloading must not send a third handover');
  assert.equal(read().handovers.length,1);
  const [h]=read().handovers;
  assert.equal(h.operator,login.username);
  assert.equal(h.summary.count,5);
  assert.deepEqual(h.cashCount,{counted:10700,expected:10600,variance:100,status:'pending',approval:null});
  assert(!find('[data-cash-approve]'),'the operator cannot approve a cash variance');

  // The approval succeeds, then the first state read fails. A refresh must only read.
  assert.equal((await signIn(adminLogin)).status,200);
  await boot();workbench();
  const reason='TEST confidential variance';
  window.confirm=()=>true;
  set('#cash-reason-'+h.id,reason);
  const beforeApproval=sent.length;
  fault='read';click('[data-cash-approve]');await waitForInterruption();
  assert.equal(sent.at(-1).command.type,'cash_variance_approve');
  assert(!JSON.stringify({...window.sessionStorage}).includes(reason));
  fault='';await get('#refresh').onclick();flag('saved');
  assert.equal(sent.length,beforeApproval+1,'refresh must not approve again');
  assert(!find('[data-cash-approve]'));
  assert(get('#content').textContent.includes(reason));
  const checked=store.read(admin);
  assert.equal(checked.handovers.length,1);
  const approved=checked.handovers[0].cashCount;
  assert.equal(approved.status,'approved');
  assert.equal(approved.approval.actor,adminLogin.username);
  assert.equal(approved.approval.reason,reason);
  assert.equal(approved.variance,100);
  for(const type of ['shift_handover','cash_variance_approve'])
    assert.equal(checked.audit.filter(entry=>entry.type===type).length,1);
  assert.equal(folio(current()).paid,12700);
  assert.deepEqual(errors,[]);
  console.log('PASS isolated HTTP desk: stale form, lost reply, reload, failed follow-up read, missing receipt, delayed replay, person handover, variance approval and three languages');
} finally {
  globalThis.fetch=original;dom?.window.close();
  server.closeAllConnections();await new Promise(resolve=>server.close(resolve));store.close();
}
