// Use only synthetic in-memory state and local app controls.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {seed,apply} from '../src/demo-store.js';
const {JSDOM,VirtualConsole}=await import(pathToFileURL(resolve(process.argv[2])).href);
const propertyId='TEST-KL',day='2028-02-29',key='cohub-pms-demo-v1';
const s=seed(),[room,bed,retired]=s.roomTypes.filter(t=>t.propertyId===propertyId);
const codes=['OLD','BED','HIDDEN'];
[room,bed,retired].forEach((type,index)=>{
  type.defaultRatePlanCode=codes[index];
  s.ratePlans.push({propertyId,kind:'independent',roomTypeIds:[type.id],code:codes[index],name:codes[index],
    defaultAmount:9000,weekdayAmounts:[1210,1245,1500,1500,1500,1500,1500],archived:index===2});
});
const cell=(type,code,date,amount,sale='open')=>({propertyId,roomTypeId:type.id,planCode:code,date,amount,sale});
s.rateCells=[cell(room,'OLD',day,9870),cell(retired,'HIDDEN',day,4520),cell(bed,'BED','2028-03-01',1599),cell(bed,'BED','2028-03-02',1899,'closed')];
s.rateCells.push({...cell(bed,'BED','2028-03-03',99999),minStay:6,maxStay:3},
  {...cell(bed,'BED','2028-03-04',12345),minStay:3,cta:true});
const noPrice='TEST-no-price';
const added=apply(s,{type:'room_type_save',propertyId,at:day+'T00:20:00Z',id:noPrice,productId:'room',
  gender:'any',names:{en:'TEST Pending price'},maxGuests:2});
const state=apply(added,{type:'rate_plan_update',propertyId,at:day+'T01:00:00Z',id:'TEST-detach',planCode:'OLD',name:'TEST remap',roomTypeIds:[bed.id]});
const unit=t=>state.resources.find(r=>r.propertyId===propertyId&&r.roomTypeId===t.id&&!r.archived).id;
const errors=[],originalFetch=globalThis.fetch,fixture=JSON.stringify(state);
const {window}=new JSDOM(readFileSync(new URL('../web/index.html',import.meta.url),'utf8'),{
  url:'https://test.invalid/web/',runScripts:'outside-only',virtualConsole:new VirtualConsole().on('jsdomError',e=>errors.push(e))});
window.HTMLDialogElement.prototype.showModal=function(){this.open=true;};
window.HTMLDialogElement.prototype.close=function(){this.open=false;};
Object.assign(globalThis,{window,document:window.document,localStorage:window.localStorage,FormData:window.FormData,innerWidth:1440,innerHeight:940});
localStorage.setItem(key,fixture);localStorage.setItem('jovian.calendarPrice','1');
globalThis.fetch=async path=>{assert.equal(path,'/api/mode');return new Response('',{status:404});};
const get=s=>{const el=document.querySelector(s);assert(el,s);return el;};
const set=(s,v)=>{const el=get(s);el.value=v;el.dispatchEvent(new window.Event('change',{bubbles:true}));};
try{
  await import('../web/app.js');
  for(let i=0;i<250&&!document.querySelector('[data-home-queue=created]');i++)await new Promise(r=>setTimeout(r,10));
  get('#global-nav [data-view=calendar]').click();
  set('#calendar-date',day);
  const price=(t,d=day)=>get('[data-cell="'+unit(t)+'"][data-day="'+d+'"]').querySelector('.cell-price');
  for(const lang of ['zh','en','ms']){
    set('#language',lang);
    assert.equal(price(room),null,'detached explicit price must disappear');
    assert.equal(price(retired),null,'archived explicit price must disappear');
    assert.equal(price(bed).textContent,'12.45');
    assert.equal(price(bed,'2028-03-01').textContent,'15.99');
    assert(price(bed,'2028-03-02').classList.contains('closed'));
    const invalid=price(bed,'2028-03-03');
    assert(invalid.hasAttribute('data-rate-cell-invalid'));
    assert.equal(invalid.textContent,{zh:'价格待核',en:'Check rate',ms:'Semak kadar'}[lang]);
    assert.equal(price(bed,'2028-03-04').textContent,'123.45','a valid minimum stay and CTA still have a rate');
  }
  get('#global-nav [data-view=resourcesSettings]').click();
  for(const [lang,monday,friday,notice] of [['zh','一','五',/七天/],['en','Mon','Fri',/seven/i],['ms','Isn','Jum',/tujuh/i]]){
    set('#language',lang);
    const edit=t=>get('[data-catalog=type][data-id="'+t.id+'"]').click();
    for(const type of [room,retired]){
      edit(type);
      assert.equal(document.querySelector('#catalog-form [name=wk0]'),null);
      get('#utility-close').click();
    }
    edit({id:noPrice});
    for(let i=0;i<7;i++)assert.equal(get('#catalog-form [name=wk'+i+']').value,'');
    get('#utility-close').click();
    edit(bed);
    const form=get('#catalog-form'),fields=form.elements;
    assert.equal(fields.wk1.value,'12.45');
    fields.wk4.value='';
    form.querySelector('input[type=checkbox]').checked=true;
    await form.onsubmit(new window.Event('submit',{cancelable:true}));
    assert.match(get('#utility-error').textContent,notice);
    assert.equal(fields.wk1.value,'12.45');
    assert.equal(form.querySelector('button').disabled,false);
    assert.equal(fields.wk0.closest('label').textContent.trim(),monday);
    assert.equal(fields.wk4.closest('label').textContent.trim(),friday);
    get('#utility-close').click();
  }
  assert.deepEqual(errors,[]);
  assert.equal(localStorage.getItem(key),fixture);
  // First default entered after the type already exists. Test the actual editor, including a free day.
  get('[data-catalog=type][data-id="'+noPrice+'"]').click();
  const form=get('#catalog-form');
  form.elements.fillAll.value='86.50';
  form.elements.fillAll.dispatchEvent(new window.Event('input',{bubbles:true}));
  form.elements.wk0.value='0';
  assert.equal(form.elements.wk6.value,'86.50');
  form.querySelector('input[type=checkbox]').checked=true;
  await form.onsubmit(new window.Event('submit',{cancelable:true}));
  const saved=JSON.parse(localStorage.getItem(key));
  const code=saved.roomTypes.find(r=>r.id===noPrice).defaultRatePlanCode;
  assert(code);
  assert.deepEqual(saved.ratePlans.find(p=>p.propertyId===propertyId&&p.code===code).weekdayAmounts,[0,...Array(6).fill(8650)]);
  for(const name of ['orders','rateCells','resources'])assert.deepEqual(saved[name],state[name]);
  assert.deepEqual(errors,[]);
  console.log('PASS zh/en/ms calendar: inactive and invalid prices protected, first default after setup, free day, valid limits and closed cells');
}finally{globalThis.fetch=originalFetch;window.close();}
