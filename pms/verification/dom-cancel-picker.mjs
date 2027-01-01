// node verification/dom-cancel-picker.mjs <path to jsdom/lib/api.js>
// Offline preview only. Never submit a cancellation.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {apply,preview,seed} from '../src/demo-store.js';

const {JSDOM,VirtualConsole}=await import(pathToFileURL(resolve(process.argv[2])).href);
const propertyId='TEST-KL',day='2028-02-29',key='cohub-pms-demo-v1';
const stay=(resourceId,end,nightly)=>({
  resourceId,productId:'room',roomTypeId:'TEST-KL-legacy-room-any',gender:'any',start:day,end,nightly,
  adults:1,children:0,infants:0,occupants:[{name:'Synthetic',gender:'any'}]
});
const state=apply(seed(),{type:'create_reservation',id:'TEST-parent',propertyId,date:day,actor:'TEST desk',
  at:day+'T01:00:00Z',mode:'reserve',guest:'Synthetic',bookingKind:'individual',source:'direct',autoAssign:false,
  stays:[stay('TEST-KL-R1','2028-03-02',12525),stay('TEST-KL-R2','2028-03-01',8530)]});
const ids=state.reservations[0].stayIds;
// A same-ID resource and a sibling with the same parent ID in another property must not appear.
state.resources.unshift({...state.resources.find(r=>r.id==='TEST-PG-R1'),id:'TEST-KL-R1',label:'OTHER',archived:true});
state.orders.unshift({...state.orders[0],propertyId:'TEST-PG',id:'TEST-other',resourceId:'TEST-PG-R1',
  roomTypeId:'TEST-PG-legacy-room-any',roomSegments:[]});
for(const property of state.properties)preview(state,property.id);
const fixture=JSON.stringify(state);
const errors=[],requests=[],originalFetch=globalThis.fetch;
const {window}=new JSDOM(readFileSync(new URL('../web/index.html',import.meta.url),'utf8'),{
  url:'https://test.invalid/web/',runScripts:'outside-only',virtualConsole:new VirtualConsole().on('jsdomError',e=>errors.push(e))
});
window.HTMLDialogElement.prototype.showModal=function(){this.open=true;};
window.HTMLDialogElement.prototype.close=function(){this.open=false;};
Object.assign(globalThis,{window,document:window.document,localStorage:window.localStorage,FormData:window.FormData,
  innerWidth:1440,innerHeight:940});
document.head.appendChild(document.createElement('style')).textContent=readFileSync(new URL('../web/workspace.css',import.meta.url),'utf8');
localStorage.setItem(key,fixture);
globalThis.fetch=async path=>{requests.push(path);assert.equal(path,'/api/mode');return new Response('',{status:404});};
function get(selector,root=document){
  const el=root.querySelector(selector);
  assert(el,'Missing '+selector);
  return el;
}
function set(selector,value){
  const el=get(selector);
  el.value=value;
  el.dispatchEvent(new window.Event('change',{bubbles:true}));
}
try{
  await import('../web/app.js');
  for(let i=0;i<200&&!document.querySelector('[data-home-queue=created]');i++)await new Promise(done=>setTimeout(done,10));
  set('#date',day);
  get('#global-nav [data-view=orders]').click();
  for(const lang of ['zh','en','ms']){
    set('#language',lang);
    const currency=n=>new Intl.NumberFormat(lang+'-MY',{style:'currency',currency:'MYR'}).format(n/100);
    for(const original of [0,1]){
      get('#content [data-open-reservation="TEST-parent"]').click();
      get('#utility-dialog[open] [data-open-stay="'+ids[original]+'"]').click();
      const form=get('#detail-dialog[open] #cancel-form');
      get('summary',form.closest('details')).click();
      const rows=[...form.querySelectorAll('.cancel-room')];
      const boxes=rows.map(row=>get('[name=cancelRoom]',row)),all=get('[data-cancel-all]',form);
      assert.deepEqual(boxes.map(x=>x.value),ids);
      assert.deepEqual(rows.map(row=>get('b',row).textContent),['R01','R02']);
      const charges=[25050,8530];
      assert.deepEqual(rows.map(row=>get('em',row).textContent),charges.map(currency));
      const note=get('[data-cancel-fee-room]',form);
      const fee=value=>{
        form.elements.finalCharge.value=value;
        form.elements.finalCharge.dispatchEvent(new window.Event('input',{bubbles:true}));
      };
      assert(note.hidden);
      fee('12.75');
      const check=(...selected)=>{
        const label={zh:'违约金只计入所选列表的第一间',en:'Cancellation fee applies only to the first selected room',ms:'Caj pembatalan hanya dikenakan pada bilik pertama yang dipilih'}[lang];
        assert.equal(note.hidden,selected.length===0);
        assert.equal(note.textContent,selected.length?label+' · R0'+(selected[0]+1):'');
        assert.equal(all.checked,selected.length===2);
        assert.equal(all.indeterminate,selected.length===1);
        assert.equal(get('[data-cancel-count]',form).textContent,String(selected.length));
        assert.equal(get('[data-cancel-total]',form).textContent,currency(selected.reduce((n,i)=>n+charges[i],0)));
        rows.forEach((row,i)=>{
          assert.equal(boxes[i].checked,selected.includes(i));
          for(const tag of ['b','em']){
            const style=window.getComputedStyle(get(tag,row));
            assert.equal(style.textDecoration.includes('line-through'),selected.includes(i));
          }
        });
      };
      check(original);
      all.click();check(0,1);
      boxes[original].click();check(1-original);
      boxes[1-original].click();check();
      boxes[0].click();boxes[1].click();check(0,1);
      all.click();check();
      boxes[1].click();check(1);
      fee('0');
      assert(note.hidden);
      assert.equal(note.textContent,'');
      get('#detail-close').click();
    }
  }
  assert.equal(localStorage.getItem(key),fixture,'closing the preview must leave all bookings untouched');
  assert.deepEqual(requests,['/api/mode']);
  assert.deepEqual(errors.map(e=>e.message),[]);
  console.log('PASS cancellation preview: scoped room labels, selection, partial/all/none, strike-through and totals in zh/en/ms, no submit');
}finally{
  globalThis.fetch=originalFetch;
  window.close();
}
