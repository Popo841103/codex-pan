// Calendar preferences and room-drag checks, synthetic data only.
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
  productId:'room',resourceId:'TEST-KL-R1',gender:'any',start:day,end:'2028-03-02',nightly:10000});
state.orders[0].occupants=[{name:' '},{name:'TEST <West>'}];
const fixture=apply(state,{type:'create',propertyId,id:'overlap',at:'2028-02-26T01:00:00Z',date:day,guest:'TEST B',
  productId:'room',gender:'any',resourceId:'TEST-KL-R2',start:next,end:'2028-03-02',nightly:1000});
localStorage.setItem(key,JSON.stringify(fixture));
localStorage.setItem('jovian.calendarScheme','channelOnly');
const original=globalThis.fetch;
globalThis.fetch=async path=>{assert.equal(path,'/api/mode');return new Response('',{status:404});};
const get=s=>{const el=document.querySelector(s);assert(el,'Missing '+s);return el;};
const click=s=>get(s).click();
const set=(s,x)=>{const el=get(s);if(el.type==='checkbox')el.checked=x;else el.value=x;el.dispatchEvent(new w.Event('change',{bubbles:true}));};
const display=()=>click('[data-cal-tool=display]');
const field=k=>'#display-form [name="'+k+'"]';
const drag=(from,to)=>{
  const transfer={setData(){}};
  for(const [node,type] of [[from,'dragstart'],[to,'dragover'],[to,'drop'],[from,'dragend']]){
    const e=new w.Event(type,{bubbles:true,cancelable:true});
    Object.defineProperty(e,'dataTransfer',{value:transfer});node.dispatchEvent(e);
  }
};
const stay='[data-id=synthetic].calendar-booking';
try{
  await import('../web/app.js');
  for(let i=0;i<100&&!document.querySelector('[data-home-queue=created]');i++)await new Promise(r=>setTimeout(r,10));
  set('#date',day);click('#global-nav [data-view=calendar]');
  assert(get(stay).textContent.includes('TEST A'));
  display();assert.equal(get(field('scheme')).value,'channelOnly');
  set(field('occupants'),true);set(field('tone'),'dark');
  click('#utility-close');assert(!get(stay).textContent.includes('West'));
  for(const lang of ['en','ms','zh']){
    set('#language',lang);display();
    assert.equal(get(field('scheme')).options.length,4);
    assert.equal(get(field('dailyGroup')).options.length,3);
    assert.equal(get(field('group')).options.length,3);
    assert.equal(get(field('occupants')).checked,false);click('#utility-close');
  }
  display();set(field('span'),'7');set(field('dailyGroup'),'room');set(field('group'),'group');
  set(field('scheme'),'status');set(field('tone'),'dark');set(field('occupants'),true);
  set(field('color-confirmed'),'violet');click('#display-form .primary');
  assert(get(stay).textContent.includes('TEST <West>'));assert(!get(stay).querySelector('west'));
  assert(get(stay).title.includes('TEST <West>'));
  assert(get('.calendar').classList.contains('tone-dark'));
  assert(get(stay).classList.contains('status-violet'));
  assert.equal(get('.calendar').dataset.span,'7');
  assert.equal(localStorage.getItem('jovian.calendarScheme'),'channelOnly');
  set('#calendar-search','West');assert(get(stay));
  assert(!document.querySelector('[data-id=overlap].calendar-booking'));set('#calendar-search','');
  const cell=id=>get('[data-cell="TEST-KL-R'+id+'"][data-day="'+day+'"]');
  drag(get(stay),cell(2));
  assert(get('#utility-dialog').open);assert(get('#utility-error').textContent.trim());
  assert(!document.querySelector('#confirm-room-drag'));click('#utility-close');
  drag(get(stay),cell(3));assert(get('#confirm-room-drag'));
  assert(get('#utility-body').textContent.includes('2028-03-02'));click('#utility-close');
  click('[data-cal-view=dailyStays]');
  assert(get('[data-daily-stays]').textContent.includes('TEST <West>'));
  display();assert.equal(get(field('dailyGroup')).value,'room');
  assert.equal(get(field('group')).value,'group');click('#utility-close');
  get('[data-daily-query]').requestSubmit();
  assert(get('[data-daily-stays]').textContent.includes('TEST <West>'));
  set('#property','TEST-PG');click('#global-nav [data-view=calendar]');display();
  assert.equal(get(field('occupants')).checked,false);
  assert.equal(get(field('dailyGroup')).value,'product');
  assert.equal(get(field('tone')).value,'light');
  assert.equal(get(field('scheme')).value,'channelOnly');
  set(field('scheme'),'statusOnly');click('#display-form .primary');
  set('#property','TEST-KL');click('#global-nav [data-view=calendar]');display();
  assert.equal(get(field('tone')).value,'dark');
  assert.equal(get(field('scheme')).value,'status');
  assert.equal(get(field('dailyGroup')).value,'room');
  assert.equal(get(field('occupants')).checked,true);click('[data-display-cancel]');
  assert.deepEqual(JSON.parse(localStorage.getItem(key)).orders,JSON.parse(JSON.stringify(fixture.orders)));
  assert.deepEqual(errors.map(e=>e.message),[]);
  console.log('Calendar display, localized forms, occupant labels, conflict preview and cancellation passed');
}finally{globalThis.fetch=original;w.close();}
