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
const first=apply(state,{type:'create',propertyId,id:'overlap',at:'2028-02-26T01:00:00Z',date:day,guest:'TEST B',
  productId:'room',gender:'any',resourceId:'TEST-KL-R2',start:next,end:'2028-03-02',nightly:1000});
const fixture=apply(first,{type:'create',propertyId:'TEST-PG',id:'pg-only',at:'2028-02-26T01:00:00Z',date:day,guest:'PG ONLY',
  productId:'room',gender:'any',resourceId:'TEST-PG-R1',start:day,end:next,nightly:1000});
fixture.businessDates={'TEST-KL':'2028-02-25','TEST-PG':'2028-02-26'};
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
  // A date jump and a customer search must never hide the next property's stays.
  click('#global-nav [data-view=customers]');set('#customer-query','TEST A');
  click('#global-nav [data-view=calendar]');
  set('#calendar-date','2029-07-10');click('[data-collapse-rooms]');
  assert(get('.collapsed-calendar-group'));
  set('#property','TEST-PG');click('#global-nav [data-view=customers]');
  assert.equal(get('#customer-query').value,'','search from previous hotel');
  assert(get('.directory-panel').textContent.includes('PG ONLY'));
  click('#global-nav [data-view=calendar]');
  assert.equal(get('#date').value,day);
  assert(get('#staff-context').textContent.includes('2028-02-26'));
  assert.equal(get('#calendar-date').value,'2028-02-27','window follows test date, not business date');
  assert(!document.querySelector('.collapsed-calendar-group'));
  assert(get('[data-id=pg-only].calendar-booking'));
  // Simulate keyboard selection and hotel change with no outside pointerdown.
  click('[data-cell="TEST-PG-R2"][data-day="'+day+'"]');
  assert(get('#cell-popover'));
  set('#property','TEST-KL');
  assert(!document.querySelector('#cell-popover'),'previous hotel range still actionable');
  for(const [lang,label] of [['en','Default view'],['ms','Paparan lalai'],['zh','默认视图']]){
    set('#language',lang);click('#global-nav [data-view=calendar]');display();
    const control=get(field('defaultView'));
    assert(control.closest('label').textContent.includes(label));
    assert.deepEqual([...control.options].map(o=>o.value),['calendar','dailyStays']);
    assert.equal(control.value,'calendar');set(field('defaultView'),'dailyStays');click('[data-display-cancel]');
  }
  display();set(field('defaultView'),'dailyStays');click('#display-form .primary');
  assert(get(stay),'saving a preference should not navigate away');
  click('#global-nav [data-view=home]');click('#global-nav [data-view=dailyStays]');
  assert(get('[data-daily-stays]'));click('#nav [data-view=calendar]');assert(get(stay));
  click('#global-nav [data-view=home]');click('[data-home=calendar]');assert(get(stay));
  set('#property','TEST-PG');click('#global-nav [data-view=calendar]');
  assert(get('[data-id=pg-only].calendar-booking'));
  click('#global-nav [data-view=home]');click('[data-home=overview]');assert(get('[data-daily-stays]'));
  click('#choose-property');click('[data-property="TEST-KL"]');click('#global-nav [data-view=dailyStays]');
  assert(get('[data-daily-stays]'));
  set('[data-daily-query] [name=query]','West');get('[data-daily-query]').requestSubmit();
  display();assert.equal(get(field('defaultView')).value,'dailyStays');
  set(field('defaultView'),'calendar');click('#display-form .primary');
  assert.equal(get('[data-daily-query] [name=query]').value,'West');
  click('#global-nav [data-view=calendar]');assert(get(stay));
  assert.deepEqual(JSON.parse(localStorage.getItem(key)).orders,JSON.parse(JSON.stringify(fixture.orders)));
  assert.deepEqual(errors.map(e=>e.message),[]);
  console.log('Calendar display, per-hotel default views, search isolation, localized forms, occupant labels, conflict preview and cancellation passed');
}finally{globalThis.fetch=original;w.close();}
