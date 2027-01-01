// Local-only order/contact display checks. Synthetic data only.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {seed,apply} from '../src/demo-store.js';
import {languageOptions,countryOptions} from '../web/guest-locales.js';
const {JSDOM,VirtualConsole}=await import(pathToFileURL(resolve(process.argv[2])).href);
const errors=[];
const dom=new JSDOM(readFileSync(new URL('../web/index.html',import.meta.url),'utf8'),{
 url:'https://test.invalid/web/',runScripts:'outside-only',virtualConsole:new VirtualConsole().on('jsdomError',e=>errors.push(e))
});
const w=dom.window;
w.HTMLDialogElement.prototype.showModal=function(){this.open=true;};
w.HTMLDialogElement.prototype.close=function(){this.open=false;};
Object.assign(globalThis,{window:w,document:w.document,localStorage:w.localStorage,FormData:w.FormData,innerWidth:1440,innerHeight:940});
const day='2028-02-29',propertyId='TEST-KL',key='cohub-pms-demo-v1';
const stay={productId:'room',roomTypeId:'TEST-KL-legacy-room-any',gender:'any',start:day,end:'2028-03-01',
  occupants:[{name:'TEST',gender:'any'}],nightly:10000};
const actor={propertyId,date:day,at:day+'T09:00:00Z'};
const state=apply(seed(),{...actor,type:'create_reservation',id:'test-parent',guest:'ORIGINAL',bookingKind:'individual',
  country:'MY',guestLanguage:'ms',phone:'+60 12-300 1234',email:'untouched@example.test',source:'direct',autoAssign:false,
  mode:'reserve',stays:[stay,stay]});
Object.assign(state.orders[0],{guest:'TEST <A>',email:'updated@example.test',phone:'+60 18-900 2345',country:'ID',guestLanguage:'id'});
Object.assign(state.orders[1],{guest:'TEST B',email:'legacy-invalid',source:'other'});
Object.assign(state.orders[0],{source:'other',importedChannel:'Hotels.com',channelOrderId:'0007'});
localStorage.setItem(key,JSON.stringify(state));
const initial=localStorage.getItem(key);
const original=globalThis.fetch,originalURL=URL.createObjectURL;
globalThis.fetch=async path=>{assert.equal(path,'/api/mode');return new Response('',{status:404});};
const get=s=>{const el=document.querySelector(s);assert(el,'Missing '+s);return el;};
const click=s=>get(s).click();
const set=(s,x)=>{const el=get(s);el.value=x;el.dispatchEvent(new w.Event('change',{bubbles:true}));};
let csv;
URL.createObjectURL=blob=>{csv=blob.text();return 'blob:synthetic';};
w.HTMLAnchorElement.prototype.click=()=>{};
try{
 await import('../web/app.js');
 for(let i=0;i<150&&!document.querySelector('[data-home-queue=created]');i++)await new Promise(r=>setTimeout(r,10));
 set('#date',day);
 click('#global-nav [data-view=orders]');
 for(const lang of ['zh','en','ms']){
  set('#language',lang);
  set('#order-query','');
  set('#order-source','other');
  click('[data-order-export]');
  assert.equal((await csv).split('\r\n').length,3);
  assert.match(get('#order-source option[value="recorded:Hotels.com"]').textContent,/Hotels\.com/);
  set('#order-source','recorded:Hotels.com');
  click('[data-order-export]');
  const filtered=(await csv).split('\r\n');
  assert.equal(filtered.length,2);
  assert.deepEqual(filtered[1].split(',').slice(1,3),['0007','Hotels.com']);
  set('#order-source','all');
  set('#order-query','hoTels.com');
  assert.equal(document.querySelectorAll('#content [data-open-reservation]').length,1);
  set('#order-query','ORIGINAL');
  assert.equal(document.querySelectorAll('#content [data-open-reservation]').length,0);
  set('#order-query','updated@example.test');
  assert.equal(get('#content tbody tr td').textContent,'TEST <A> / TEST B');
  set('#order-query','+60189002345');
  const country=countryOptions(lang).find(o=>o.value==='ID').label;
  const language=languageOptions(lang).find(o=>o.value==='id').label;
  click('[data-order-export]');
  const lines=(await csv).split('\r\n');
  assert.equal(lines.length,2);
  const fields=lines[1].split(',');
  assert.equal(fields[3],'TEST <A>');assert.equal(fields[6],'ID');
  assert.equal(fields[12],'100.00');assert.equal(fields[14],'100.00');
  assert.deepEqual(fields.slice(15),['id',country,language]);
  assert(!lines[1].includes('legacy-invalid'));
  click('#content [data-open-reservation]');
  assert.equal(get('[data-bill-parent]').textContent,'TEST <A> / TEST B');
  for(const o of state.orders){
   const card=get('#utility-body [data-open-stay="'+o.id+'"]').closest('.stay-card');
   assert(card.textContent.includes(o.guest));
  }
  click('#utility-body [data-open-stay="'+state.orders[0].id+'"]');
  const info=get('#detail-body .guest-info').textContent;
  assert(info.includes(language)&&info.includes(country));
  const email=get('#edit-form [name=email]');
  assert.equal(email.inputMode,'email');
  assert.equal(get('#edit-form [name=country]').value,'ID');
  assert.equal(get('#edit-form [name=guestLanguage]').value,'id');
  assert.equal(get('#edit-form [name=source]').value,'other');
  assert(!document.querySelector('#edit-form [name=source] option[value="recorded:Hotels.com"]'));
  email.value='not-an-email';
  click('#edit-form button.primary');
  assert.match(get('#detail-error').textContent,{zh:/邮箱/,en:/email/i,ms:/e-mel/i}[lang]);
  click('#detail-tab-channel');
  assert.match(get('#detail-body .order-meta').textContent,/Hotels\.com.*0007/);
  click('#detail-tab-details');
  click('#back-reservation');
  click('#utility-body [data-open-stay="'+state.orders[1].id+'"]');
  assert.equal(get('#edit-form [name=email]').value,'legacy-invalid');
  assert(get('#edit-form [name=email]').checkValidity());
  click('#back-reservation');click('#utility-close');
  click('#new');
  const newEmail=get('#reservation-dialog [data-field=email]');
  newEmail.value='not-an-email';
  assert(!newEmail.checkValidity());
  assert.match(get('#reservation-error').textContent,{zh:/邮箱/,en:/email/i,ms:/e-mel/i}[lang]);
  newEmail.value='corrected@example.test';
  newEmail.dispatchEvent(new w.Event('input',{bubbles:true}));
  assert.equal(get('#reservation-error').textContent,'');
  w.confirm=()=>true;
  click('#reservation-dialog [data-command=close]');
  assert(!get('#reservation-dialog').open);
 }
 assert.deepEqual(errors,[]);
 assert.deepEqual(JSON.parse(localStorage.getItem(key)).orders,JSON.parse(initial).orders);
 assert.deepEqual(JSON.parse(localStorage.getItem(key)).reservations,JSON.parse(initial).reservations);
 console.log('PASS synthetic contacts zh/en/ms, mixed stays, formatted phone, detail, filtered CSV, historical data unchanged');
}finally{URL.createObjectURL=originalURL;globalThis.fetch=original;w.close();}
