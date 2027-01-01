// node verification/dom-cashier-lines.mjs <path to jsdom/lib/api.js>
// Only the offline demo store inside jsdom. No shared service, gateway or real receipts.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {apply,seed} from '../src/demo-store.js';

const {JSDOM,VirtualConsole}=await import(pathToFileURL(resolve(process.argv[2])).href);
const day='2028-02-29',propertyId='TEST-KL',key='cohub-pms-demo-v1';
const languages=['zh','en','ms'];
let state=seed();
for(const [i,lang] of languages.entries()){
  state=apply(state,{type:'create',id:'TEST-'+lang,guest:'TEST '+lang,propertyId,resourceId:'TEST-KL-R'+(i+1),
    actor:'TEST desk',date:day,at:day+'T00:00:00Z',start:day,end:'2028-03-01',productId:'room',
    gender:'any',source:'direct',nightly:5500});
}
const errors=[],requests=[],originalFetch=globalThis.fetch;
const {window}=new JSDOM(readFileSync(new URL('../web/index.html',import.meta.url),'utf8'),{
  url:'https://test.invalid/web/',runScripts:'outside-only',
  virtualConsole:new VirtualConsole().on('jsdomError',err=>errors.push(err.message))});
window.HTMLDialogElement.prototype.showModal=function(){this.open=true;};
window.HTMLDialogElement.prototype.close=function(){this.open=false;};
Object.assign(globalThis,{window,document:window.document,localStorage:window.localStorage,FormData:window.FormData,
  innerWidth:1440,innerHeight:940});
globalThis.fetch=async path=>{requests.push(path);assert.equal(path,'/api/mode');return new Response('',{status:404});};
localStorage.setItem(key,JSON.stringify(state));
const get=(selector,root=document)=>{const el=root.querySelector(selector);assert(el,'Missing '+selector);return el;};
const click=selector=>get(selector).click();
const set=(selector,value,root)=>{
  const el=get(selector,root);el.value=value;assert.equal(el.value,value,selector);
  for(const event of ['input','change'])el.dispatchEvent(new window.Event(event,{bubbles:true}));
};
const read=()=>JSON.parse(localStorage.getItem(key));
const form=()=>get('#detail-dialog[open] #payment-form');
const lines=()=>[...form().querySelectorAll('.pay-line')];
const submit=()=>get('button.primary',form());
const total=()=>get('[data-pay-total]',form()).textContent.replace(/\s/g,'');
const amount=(i,value)=>set('[name=amount]',value,lines()[i]);
const method=(i,value)=>set('[name=method]',value,lines()[i]);
const add=()=>get('[data-pay-add]',form()).click();
const openBill=id=>{
  click('#content [data-open-stay="'+id+'"]');
  click('#detail-dialog [data-detail-tab="bill"]');
  assert.equal(lines().length,1);
};
const until=async(check,note)=>{
  for(let i=0;i<300;i++){
    if(check())return;
    await new Promise(resolve=>setTimeout(resolve,10));
  }
  throw Error(note+' '+errors.join(' '));
};
try{
  await import('../web/app.js');
  await until(()=>document.querySelector('[data-home-queue=created]'),'home');
  set('#date',day);
  click('#global-nav [data-view=orders]');
  for(const lang of languages){
    const id='TEST-'+lang;
    set('#language',lang);
    openBill(id);
    const before=localStorage.getItem(key);
    // A valid cash line must not survive a rejected refund of a nonexistent deposit.
    amount(0,'35.25');method(0,'cash');add();
    set('[name=kind]','deposit_out',lines()[1]);method(1,'card');amount(1,'19.75');
    if(!submit().disabled){
      submit().click();
      await until(()=>get('#detail-error').textContent.trim()||localStorage.getItem(key)!==before,'deposit rejection');
    }
    assert.equal(read().orders.find(o=>o.id===id).transactions.length,0,lang+' rejected refund cannot leave a cash receipt');
    assert.equal(localStorage.getItem(key),before,lang+' rejected batch leaves no audit event or state change');
    click('#detail-close');
    openBill(id);
    assert.equal(get('[name=method]',lines()[0]).value,'',lang+' payment method starts empty');
    assert.equal(get('[name=amount]',lines()[0]).value,'');
    assert.equal(get('[name=kind]',lines()[0]).value,'payment');
    assert(submit().disabled);
    amount(0,'35.25');assert(submit().disabled,'payment method is required');
    method(0,'cash');assert(!submit().disabled);
    assert.match(total(),/(?:MYR|RM)35\.25/);
    add();assert.equal(lines().length,2);assert(submit().disabled,'incomplete second line');
    method(1,'card');assert(submit().disabled,'amount is required on every line');
    amount(1,'19.75');assert(!submit().disabled);
    assert.match(total(),/(?:MYR|RM)55\.00/);
    set('[name=kind]','deposit_in',lines()[1]);
    assert.match(total(),/(?:MYR|RM)35\.25/);
    assert.match(total(),/(?:MYR|RM)19\.75/);
    get('[data-pay-remove]',lines()[1]).click();
    assert.equal(lines().length,1);
    assert.match(total(),/(?:MYR|RM)35\.25/);
    assert.doesNotMatch(total(),/19\.75/);
    add();method(1,'card');amount(1,'19.75');
    assert.match(total(),/(?:MYR|RM)55\.00/);
    assert(!submit().disabled);
    assert.equal(localStorage.getItem(key),before,'editing a batch is a draft');
    const old=read(),submitted=form();
    submit().click();
    await until(()=>!submitted.isConnected,'batch form refresh');
    const after=read(),tx=after.orders.find(o=>o.id===id).transactions;
    assert.deepEqual(tx.map(t=>[t.kind,t.method,t.amount]),[['payment','cash',3525],['payment','card',1975]]);
    assert.equal(new Set(tx.map(t=>t.id)).size,2);
    assert(tx[0].cashierBatchId);
    assert.equal(tx[0].cashierBatchId,tx[1].cashierBatchId);
    assert.equal(after.audit.length,old.audit.length+1);
    assert.equal(after.audit[0].orderId,id);
    assert.deepEqual(after.orders.filter(o=>o.id!==id),old.orders.filter(o=>o.id!==id));
    click('#detail-close');
  }
  assert.deepEqual(errors,[]);
  assert.deepEqual(requests,['/api/mode']);
  console.log('PASS cashier: required fields, per-kind totals, remove and retry, atomic failure and one two-line audit in zh/en/ms');
}finally{
  globalThis.fetch=originalFetch;window.close();
}
