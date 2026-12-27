// Exercise full-list paging, local export and hourly dates with synthetic data only.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {seed,apply} from '../src/demo-store.js';
const {JSDOM,VirtualConsole}=await import(pathToFileURL(resolve(process.argv[2])).href);
const errors=[];
const dom=new JSDOM(readFileSync(new URL('../web/index.html',import.meta.url),'utf8'),{
  url:'https://test.invalid/web/',runScripts:'outside-only',virtualConsole:new VirtualConsole().on('jsdomError',e=>errors.push(e))
});
const w=dom.window;
w.HTMLDialogElement.prototype.showModal=function(){this.open=true;};
w.HTMLDialogElement.prototype.close=function(){this.open=false;};
Object.assign(globalThis,{window:w,document:w.document,localStorage:w.localStorage,FormData:w.FormData,innerWidth:1440,innerHeight:940});
const day='2028-02-29',next='2028-03-01',propertyId='TEST-KL',key='cohub-pms-demo-v1';
const state=apply(seed(),{type:'create',propertyId,id:'synthetic',date:day,at:day+'T00:00:00Z',guest:'TEST A',
  productId:'room',resourceId:'TEST-KL-R1',gender:'any',start:day,end:next,nightly:10000});
const first=state.orders[0];
state.orders=Array.from({length:51},(_,i)=>({...first,id:'fixture-'+i,guest:'SYNTHETIC '+i,status:i===50?'checked_in':'cancelled',
  createdBy:i===50?'operator-b':'operator-a',hourly:i===50?{name:'Short',startTime:'11:00',endTime:'15:00',usageDate:day}:undefined}));
localStorage.setItem(key,JSON.stringify(state));
const original=globalThis.fetch,originalURL=URL.createObjectURL;
globalThis.fetch=async path=>{assert.equal(path,'/api/mode');return new Response('',{status:404});};
const get=s=>{const el=document.querySelector(s);assert(el,'Missing '+s);return el;};
const click=s=>get(s).click();
const set=(s,x)=>{const el=get(s);el.value=x;el.dispatchEvent(new w.Event('change',{bubbles:true}));};
const count=()=>document.querySelectorAll('#content tbody tr').length;
let csv;
URL.createObjectURL=blob=>{csv=blob.text();return 'blob:synthetic';};
w.HTMLAnchorElement.prototype.click=()=>{};
try{
  await import('../web/app.js');
  for(let i=0;i<100&&!document.querySelector('[data-home-queue=created]');i++)await new Promise(r=>setTimeout(r,10));
  set('#date',next);
  click('[data-home-queue=exceptions]');
  const row=get('#utility-body tbody tr');
  assert.equal(row.cells[3].textContent,day);
  click('#utility-close');click('#global-nav [data-view=orders]');
  assert.equal(count(),50);
  click('[data-list-page="1"]');assert.equal(count(),1);
  click('[data-order-export]');assert.equal((await csv).split('\r\n').length,52);
  set('#list-creator','operator-a');assert.equal(count(),50);
  set('#list-creator','all');
  for(const lang of ['zh','en','ms']){
    set('#language',lang);
    click('[data-order-tab=exceptions]');set('#list-exception','late-departure');
    assert.equal(count(),1);
    click('[data-order-export]');
    const lines=(await csv).split('\r\n');
    assert.equal(lines.length,2);assert.equal(lines[1].split(',')[10],day);
    set('#list-exception','late-arrival');assert.equal(count(),0);
    click('[data-order-tab=all]');assert.equal(count(),50);
  }
  assert.equal(errors.length,0,errors.map(e=>e.message).join('\n'));
  assert.deepEqual(JSON.parse(localStorage.getItem(key)).orders,JSON.parse(JSON.stringify(state.orders)));
  console.log('Order paging, filtered details, hourly displays and trilingual exceptions passed');
}finally{
  URL.createObjectURL=originalURL;globalThis.fetch=original;w.close();
}
