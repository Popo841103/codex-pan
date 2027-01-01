// In-memory synthetic drafts. Supply the path to jsdom/lib/api.js.
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {seed,apply} from '../src/demo-store.js';
import {createComposer,reservationWords} from '../web/reservation-ui.js';

const {JSDOM}=await import(pathToFileURL(resolve(process.argv[2])).href);
const propertyId='TEST-KL',day='2028-02-28',next='2028-02-29',end='2028-03-01',at=day+'T00:00:00Z';
function fixture(){
  const s=seed(),[room,bed,retired]=s.roomTypes.filter(t=>t.propertyId===propertyId);
  room.defaultRatePlanCode='OLD';
  bed.defaultRatePlanCode='BED';
  retired.defaultRatePlanCode='RET';
  const plan=(type,code,defaultAmount)=>({propertyId,kind:'independent',roomTypeIds:[type.id],code,name:code,defaultAmount});
  s.ratePlans=[
    {...plan(room,'OLD',9800),propertyId:'TEST-PG'},plan(room,'OLD',9900),
    {...plan(bed,'BED',1500),weekdayAmounts:[1050,1275,1500,1500,1500,1500,1500]},
    {...plan(retired,'RET',5000),archived:true},plan(room,'ALT',6000),plan(room,'CLOSE',4000)
  ];
  const cell=(planCode,date,amount,sale='open')=>({propertyId,roomTypeId:room.id,planCode,date,amount,sale});
  s.rateCells=[cell('OLD',day,9800),cell('ALT',next,7025),cell('CLOSE',next,4000,'closed')];
  const state=apply(s,{type:'rate_plan_update',propertyId,at,id:'TEST-remap',planCode:'OLD',
    name:'Reassigned',roomTypeIds:[bed.id]});
  return {state,room,bed,retired};
}
for(const language of ['zh','en','ms']){
  const dom=new JSDOM('<body></body>');
  const {window}=dom;
  globalThis.window=window;
  globalThis.document=window.document;
  window.HTMLDialogElement.prototype.showModal=function(){this.open=true;};
  window.HTMLDialogElement.prototype.close=function(){this.open=false;};
  const {state,room,bed,retired}=fixture(),before=structuredClone(state),commands=[];
  const t=key=>reservationWords[language][key]??key;
  const composer=createComposer({getState:()=>state,getProperty:()=>propertyId,getLanguage:()=>language,
    businessDate:()=>day,t,can:()=>true,currency:n=>(n/100).toFixed(2),sources:['direct'],
    commit:async c=>{commands.push(c);},onSaved:()=>{}});
  const get=s=>{const el=document.querySelector(s);assert(el,s);return el;};
  const set=(s,value)=>{
    const el=get(s);
    assert(!el.disabled&&!el.readOnly,s+' must be editable');
    el.value=value;
    for(const type of ['input','change'])el.dispatchEvent(new window.Event(type,{bubbles:true}));
  };
  const field=(key,i=0)=>'[data-row="'+i+'"] [data-field="'+key+'"]';
  const manual=i=>{
    assert.equal(get(field('ratePlanCode',i)).value,'');
    assert.equal(get(field('nightly',i)).readOnly,false,'manual selection must allow an explicit quote');
    assert.equal(document.querySelector('[data-row="'+i+'"] [role=alert]'),null);
  };
  composer.open({day,end});
  manual(0);
  set(field('roomTypeId'),bed.id);
  assert.equal(get(field('ratePlanCode')).value,'BED');
  assert(get(field('nightly')).readOnly);
  assert.equal(get('[data-stay-charge]').textContent,'23.25');
  set(field('roomTypeId'),retired.id);
  manual(0);
  set(field('roomTypeId'),room.id);
  manual(0);
  set('[data-field=guestFirst]','TEST');
  set(field('nightly'),'43.21');
  set('[data-rate="'+next+'"]','44.22');
  set(field('ratePlanCode'),'CLOSE');
  assert.equal(get('[data-row="0"] [role=alert]').textContent,t('rate_closed'));
  assert(get(field('nightly')).readOnly);
  set(field('ratePlanCode'),'ALT');
  assert.equal(get('[data-stay-charge]').textContent,'130.25');
  set(field('ratePlanCode'),'');
  assert.equal(get('[data-stay-charge]').textContent,'87.43');
  get('[data-command=toggle-bulk]').click();
  set('[data-bulk=quantity]','1');
  set('[data-bulk=nightly]','31.50');
  assert(!document.querySelector('[data-bulk=ratePlanCode] option[value=OLD]'));
  assert(get('[data-bulk-total]').textContent.includes('63.00'));
  get('[data-command=bulk-stage]').click();
  manual(1);
  get('[data-command=toggle-bulk]').click();
  get('[data-command=bulk-multiple]').click();
  const matrix=k=>'[data-bulk-type="'+room.id+'"] [data-bulk-field="'+k+'"]';
  set(matrix('quantity'),'1');
  assert(!document.querySelector(matrix('ratePlanCode')+' option[value=OLD]'));
  set(matrix('ratePlanCode'),'ALT');
  assert(get('[data-bulk-total]').textContent.includes('130.25'));
  get('[data-command=bulk-stage]').click();
  assert.equal(get(field('ratePlanCode',2)).value,'ALT');
  assert(get(field('nightly',2)).readOnly);
  assert(get('#reservation-total').textContent.includes('280.68'));
  get('#reservation-form button[value=reserve]').click();
  await Promise.resolve();
  assert.equal(commands.length,1);
  const after=apply(state,{...commands[0],propertyId,at,id:'TEST-order',date:day});
  assert.deepEqual(after.orders.map(o=>o.ratePlanCode),[undefined,undefined,'ALT']);
  assert.deepEqual(after.orders.map(o=>o.nightlyRates.map(r=>r.amount)),[[4321,4422],[3150,3150],[6000,7025]]);
  assert.deepEqual(state,before);
  window.close();
}
console.log('PASS zh/en/ms: detached and archived defaults, editable manual nights, weekly and explicit rates, single and multiple bulk drafts.');
