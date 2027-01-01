// node verification/dom-cancel-atomic.mjs <path to jsdom/lib/api.js>
// The browser, accounts, reservations and HTTP service are disposable, in-process fixtures.
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {Store} from '../server/store.js';
import {makeServer} from '../server/http.js';

const {JSDOM,VirtualConsole}=await import(pathToFileURL(resolve(process.argv[2])).href);
const store=new Store(':memory:');
store.seedTestProperties();
const propertyId='TEST-KL',other='TEST-PG',day='2028-02-29',previous='2028-02-28';
const login={username:'test-synthetic-cancel',password:randomUUID()};
const operator=store.createUser({...login,role:'admin',propertyIds:[propertyId,other]});
const read=()=>store.read(operator);
const send=(command,property=propertyId)=>store.command(operator,{key:randomUUID(),
  expectedRevision:read().revisions[property],command:{propertyId:property,date:day,...command}});
const stay=(index,start=day)=>({productId:'room',roomTypeId:propertyId+'-legacy-room-any',
  resourceId:propertyId+'-R'+index,gender:'any',start,end:'2028-03-01',nightly:10000,
  adults:1,children:0,infants:0,occupants:[{name:'TEST '+index,gender:'any'}]});
const langs=['zh','en','ms'];
const parents=langs.map((lang,i)=>send({type:'create_reservation',guest:'TEST '+lang,
  bookingKind:'individual',source:'direct',mode:'reserve',autoAssign:false,
  stays:[stay(3*i+1),stay(3*i+2,previous),stay(3*i+3)]}).id);
send({type:'create',guest:'TEST other property',productId:'room',resourceId:other+'-R1',
  start:day,end:'2028-03-01',nightly:10500,gender:'any'},other);
// Existing protection: the second room of each parent starts before the business day.
send({type:'business_date_init'});
const server=makeServer(store);
await new Promise(done=>server.listen(0,'127.0.0.1',done));
const base='http://127.0.0.1:'+server.address().port,originalFetch=globalThis.fetch;
const errors=[],commands=[];
const {window}=new JSDOM(readFileSync(new URL('../web/index.html',import.meta.url),'utf8'),{
  url:base+'/web/',runScripts:'outside-only',
  virtualConsole:new VirtualConsole().on('jsdomError',error=>errors.push(error.message))});
window.HTMLDialogElement.prototype.showModal=function(){this.open=true;};
window.HTMLDialogElement.prototype.close=function(){this.open=false;};
Object.assign(globalThis,{window,document:window.document,FormData:window.FormData,
  localStorage:window.localStorage,innerWidth:1440,innerHeight:940});
let session='';
globalThis.fetch=async(path,opts={})=>{
  const url=new URL(path,base);
  assert.equal(url.origin,base,'only the in-memory service is allowed');
  if(url.pathname==='/api/commands')commands.push(JSON.parse(opts.body).command);
  const response=await originalFetch(url,{...opts,redirect:'error',signal:AbortSignal.timeout(12000),
    headers:{Origin:base,Cookie:session,...opts.headers}});
  if(response.headers.has('set-cookie'))session=response.headers.get('set-cookie').split(';')[0];
  return response;
};
const get=(selector,root=document)=>{
  const el=root.querySelector(selector);
  assert(el,'Missing '+selector);
  return el;
};
function set(el,value){
  el.value=value;
  for(const event of ['input','change'])el.dispatchEvent(new window.Event(event,{bubbles:true}));
}
const until=async(check,label)=>{
  for(let i=0;i<500;i++){
    if(check())return;
    await new Promise(done=>setTimeout(done,10));
  }
  assert.fail(label+' '+errors.join(' ')+' '+(document.querySelector('#detail-error')?.textContent||''));
};
try{
  const auth=await fetch('/api/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(login)});
  assert.equal(auth.status,200);
  await import('../web/app.js');
  get('[data-property="'+propertyId+'"]').click();
  get('#global-nav [data-view=orders]').click();
  for(const [i,lang] of langs.entries()){
    set(get('#language'),lang);
    const before=read(),parent=parents[i];
    const [first,protectedStay,third]=before.reservations.find(r=>r.id===parent).stayIds;
    get('#content [data-open-reservation="'+parent+'"]').click();
    get('#utility-dialog[open] [data-open-stay="'+first+'"]').click();
    let form=get('#detail-dialog[open] #cancel-form');
    get('summary',form.closest('details')).click();
    const box=id=>get('[name=cancelRoom][value="'+id+'"]',form);
    assert(box(first).checked&&!box(protectedStay).checked&&!box(third).checked);
    box(protectedStay).click();
    const reason='TEST partial '+lang;
    set(form.elements.reason,reason);
    set(form.elements.finalCharge,'12.75');
    commands.length=0;
    get('button',form).click();
    await until(()=>document.querySelector('#detail-error')?.textContent.trim(),lang+' audited room rejected');
    const rejected=read();
    assert.equal(rejected.orders.find(o=>o.id===first).status,'confirmed',lang+' rejected selection must keep the first room');
    assert.deepEqual(rejected.revisions,before.revisions,lang+' rejected selection must not increment any revision');
    assert.deepEqual(rejected.orders,before.orders,lang+' rejection cannot cancel a sibling');
    assert.deepEqual(rejected.audit,before.audit);
    assert.deepEqual(rejected.reservations,before.reservations);
    assert.equal(commands.length,1);
    assert.deepEqual(commands[0].orderIds,[first,protectedStay]);
    assert.equal(commands[0].orderId,first);
    assert.equal(commands[0].type,'cancel');
    form=get('#detail-dialog[open] #cancel-form');
    assert(form.closest('details').open,'recoverable error keeps the cancellation draft visible');
    assert(box(first).checked&&box(protectedStay).checked&&!box(third).checked);
    assert.equal(form.elements.reason.value,reason);
    assert.equal(form.elements.finalCharge.value,'12.75');
    assert(!get('button',form).disabled);
    box(protectedStay).click();
    box(third).click();
    commands.length=0;
    get('button',form).click();
    await until(()=>!form.isConnected||!document.querySelector('#detail-dialog[open]'),lang+' corrected cancellation');
    const after=read();
    assert.equal(commands.length,1);
    assert.deepEqual(commands[0].orderIds,[first,third]);
    assert.equal(commands[0].orderId,first);
    assert.equal(commands[0].finalCharge,1275);
    assert.deepEqual(after.revisions,{...before.revisions,[propertyId]:before.revisions[propertyId]+1});
    for(const [id,fee] of [[first,1275],[third,0]]){
      const row=after.orders.find(o=>o.id===id);
      assert.equal(row.status,'cancelled');
      assert.equal(row.finalCharge,fee);
      assert.equal(row.cancelReason,reason);
      assert.equal(row.cancelBusinessDate,day);
    }
    const rest=data=>data.orders.filter(o=>o.id!==first&&o.id!==third);
    assert.deepEqual(rest(after),rest(before),'protected sibling, other parents and other property remain unchanged');
    if(document.querySelector('#detail-dialog[open]'))get('#detail-close').click();
  }
  assert.deepEqual(errors,[]);
  console.log('PASS cancellation zh/en/ms: audited sibling rollback, editable draft, corrected pair in one revision, one penalty and other property unchanged');
}finally{
  globalThis.fetch=originalFetch;
  window.close();
  server.closeAllConnections();
  await new Promise(done=>server.close(done));
  store.close();
}
