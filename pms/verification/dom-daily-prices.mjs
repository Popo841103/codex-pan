// Synthetic reservation draft only. Pass a path to jsdom/lib/api.js.
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {apply,seed} from '../src/demo-store.js';
import {createComposer,reservationWords} from '../web/reservation-ui.js';

const {JSDOM}=await import(pathToFileURL(resolve(process.argv[2])).href);
const propertyId='TEST-KL',day='2027-03-04',second='2027-03-05',end='2027-03-06';
for(const language of ['zh','en','ms']){
  const dom=new JSDOM('<body></body>');
  globalThis.document=dom.window.document;globalThis.window=dom.window;
  window.HTMLDialogElement.prototype.showModal=function(){this.open=true;};
  window.HTMLDialogElement.prototype.close=function(){this.open=false;};
  let prompts=0;
  window.confirm=()=>{prompts++;return true;};
  const state=seed(),type=state.roomTypes[0],commands=[];
  type.defaultRatePlanCode='ROOM';
  state.ratePlans=[{propertyId,roomTypeIds:[type.id],code:'ROOM',name:'TEST <B>Room</B>',defaultAmount:11100}];
  state.rateCells=[{propertyId,roomTypeId:type.id,planCode:'ROOM',date:second,amount:12575,sale:'open'}];
  const before=structuredClone(state);
  const t=key=>reservationWords[language][key]??key;
  const composer=createComposer({getState:()=>state,getProperty:()=>propertyId,getLanguage:()=>language,
    businessDate:()=>day,t,can:()=>true,currency:n=>(n/100).toFixed(2),sources:['direct'],
    commit:async command=>{commands.push(command);},onSaved:()=>{}});
  const $=s=>{const node=document.querySelector(s);assert(node,s);return node;};
  const set=(s,v)=>{
    const el=$(s);assert(!el.disabled&&!el.readOnly,s);el.value=v;
    for(const e of ['input','change'])el.dispatchEvent(new window.Event(e,{bubbles:true}));
  };
  const field=k=>'[data-row="0"] [data-field="'+k+'"]';
  const modal='#daily-prices-dialog',price=d=>'[data-daily-price="'+d+'"]';
  const open=(i=0)=>{
    const b=$('[data-row="'+i+'"] [data-daily-prices]');
    b.closest('details').open=true;b.click();assert($(modal).open);
    assert.equal($(modal).closest('form'),null);
    assert.equal(document.querySelectorAll(modal+' tbody tr').length,2);
    assert.equal(document.querySelectorAll(modal+' thead th').length,4);
    assert.equal(document.querySelector(price(end)),null);
    assert($(modal).textContent.includes(t('dailyRates')));
    assert.equal(document.querySelector('.daily-prices-source b'),null);
  };
  composer.open({day});
  assert.equal(document.querySelector('[data-daily-prices]'),null);
  composer.close();
  composer.open({day,end});open();
  assert($(price(day)).readOnly);assert.equal($(price(second)).value,'125.75');
  assert.equal($('[data-daily-total]').textContent,'236.75');
  assert($('.daily-prices-source').textContent.includes('TEST <B>Room</B>'));
  $('[data-daily-apply]').click();assert(!document.querySelector(modal));
  $('#reservation-dialog [data-command=close]').click();assert.equal(prompts,0);

  composer.open({day,end});
  set('[data-field=guestFirst]','TEST');
  set(field('ratePlanCode'),'');
  for(const bad of ['-1','0.001','1000000.01','']){
    set(field('nightly'),bad);
    const trigger=$('[data-row="0"] [data-daily-prices]');
    trigger.closest('details').open=true;trigger.click();
    assert(!document.querySelector(modal),'An invalid manual base cannot be replaced by a daily quote');
    assert.equal(document.activeElement,$(field('nightly')));
    assert.notEqual(t('dailyBaseInvalid'),'dailyBaseInvalid');
    assert.equal($('#reservation-error').textContent,t('dailyBaseInvalid'));
    assert.equal(commands.length,0);
  }
  set(field('ratePlanCode'),'ROOM');open();
  assert($(price(day)).readOnly);assert.equal($('[data-daily-total]').textContent,'236.75');
  $('[data-daily-cancel]').click();set(field('ratePlanCode'),'');
  assert.equal($(field('nightly')).value,'');
  set(field('nightly'),'0');assert.equal($('#reservation-error').textContent,'');
  open();assert.equal($('[data-daily-total]').textContent,'0.00');
  assert(!$('[data-daily-apply]').disabled);$('[data-daily-apply]').click();
  set(field('nightly'),'70');set('[data-rate="'+second+'"]','82.50');
  const original=$('#reservation-total').textContent;
  for(const exit of ['cancel','escape','close']){
    open();
    assert.deepEqual([...document.querySelectorAll('[data-daily-reference]')].map(n=>n.textContent),['111.00','125.75']);
    assert.equal($('[data-daily-total]').textContent,'152.50');
    set(price(day),'0.01');assert.equal($('[data-daily-total]').textContent,'82.51');
    $('#reservation-form').requestSubmit();assert.equal(commands.length,0);
    if(exit==='escape')$(modal).dispatchEvent(new window.Event('cancel',{cancelable:true}));
    else $(exit==='cancel'?'[data-daily-cancel]':'[data-daily-close]').click();
    assert(!document.querySelector(modal));assert(composer.isOpen());
    assert.equal($('#reservation-total').textContent,original);
    assert.equal($('[data-rate="'+day+'"]').value,'70');
  }
  $('[data-command=add]').click();
  $('[data-command=toggle-bulk]').click();set('[data-bulk=quantity]','2');
  open();set(price(day),'0.01');
  for(const bad of ['','-1','0.001','1000000.01']){
    set(price(second),bad);assert($('[data-daily-apply]').disabled);
    assert($('[data-daily-error]').textContent.trim());
    $('[data-daily-apply]').click();assert($(modal).open);
    assert.equal($('[data-rate="'+day+'"]').value,'70');
  }
  set(price(second),'0');assert.equal($('[data-daily-total]').textContent,'0.01');
  set(price(second),'82.50');$('[data-daily-apply]').click();
  assert(!document.querySelector(modal));assert.equal($(field('nightly')).value,'70');
  assert.equal($('[data-row="0"] [data-stay-charge]').textContent,'82.51');
  assert.equal($('[data-row="1"] [data-stay-charge]').textContent,'236.75');
  assert.match($('#reservation-total').textContent,/319\.26/);
  assert.equal($('[data-bulk=quantity]').value,'2');assert(!$('#composer-bulk').hidden);
  assert($('#reservation-form button[value=reserve]').disabled);
  $('[data-command=bulk-cancel]').click();
  set(field('ratePlanCode'),'ROOM');open();assert($(price(day)).readOnly);
  $('[data-daily-cancel]').click();set(field('ratePlanCode'),'');
  assert.equal($('[data-rate="'+day+'"]').value,'0.01');
  assert.equal(commands.length,0);
  $('#reservation-form button[value=reserve]').click();await Promise.resolve();
  assert.equal(commands.length,1);
  const saved=apply(state,{...commands[0],propertyId,date:day,id:'TEST-PRICES',at:'2027-03-04T00:15:00Z'});
  assert.deepEqual(saved.orders.map(o=>o.nightlyRates.map(r=>r.amount)),[[1,8250],[11100,12575]]);
  assert.deepEqual(state,before);
  state.rateCells[0].sale='closed';
  composer.open({day,end});open();
  assert($('[data-daily-error]').textContent.includes(t('rate_closed')));
  assert($('[data-daily-apply]').disabled);
  $('[data-daily-cancel]').click();set(field('ratePlanCode'),'');
  assert.equal($(field('nightly')).value,'');
  set(field('nightly'),'70');open();
  assert.equal($(price(second)).readOnly,false);
  assert.equal(document.querySelectorAll('[data-daily-reference]')[1].textContent,t('dailyClosed'));
  composer.close();assert(!document.querySelector(modal));
  assert.equal(commands.length,1);
  dom.window.close();
}
console.log('Daily prices passed in zh/en/ms: references, draft isolation, manual cents, plan lock, cancel, commit and closed nights.');
