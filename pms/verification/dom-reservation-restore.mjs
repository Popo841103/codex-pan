// Synthetic only. A browser restore can change form values without input/change.
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {apply,seed} from '../src/demo-store.js';
import {createComposer,reservationWords} from '../web/reservation-ui.js';

const {JSDOM}=await import(pathToFileURL(resolve(process.argv[2])).href);
const propertyId='TEST-KL',day='2027-03-04',end='2027-03-06';
const messages=new Set();
for(const language of ['zh','en','ms']){
  const dom=new JSDOM('<body></body>');
  globalThis.document=dom.window.document;globalThis.window=dom.window;
  window.HTMLDialogElement.prototype.showModal=function(){this.open=true;};
  window.HTMLDialogElement.prototype.close=function(){this.open=false;};
  const commands=[],state=seed(),type=state.roomTypes[0];
  type.defaultRatePlanCode='';
  state.ratePlans=[{propertyId,roomTypeIds:[type.id],code:'ROOM',name:'Synthetic',defaultAmount:11100}];
  const before=structuredClone(state);
  const composer=createComposer({getState:()=>state,getProperty:()=>propertyId,getLanguage:()=>language,
    businessDate:()=>day,t:k=>reservationWords[language][k]??k,can:()=>true,currency:n=>(n/100).toFixed(2),
    sources:['direct'],commit:async cmd=>{commands.push(cmd);},onSaved:()=>{}});
  const $=s=>{const el=document.querySelector(s);assert(el,s);return el;};
  const set=(selector,value)=>{
    const el=$(selector);el.value=value;
    for(const event of ['input','change'])el.dispatchEvent(new window.Event(event,{bubbles:true}));
  };
  const submit=async mode=>{
    const button=$('#reservation-form button[value="'+mode+'"]');
    assert(!button.disabled&&!button.hidden);
    button.click();await Promise.resolve();
  };
  const first=k=>'[data-row="0"] [data-field="'+k+'"]';
  const second=k=>'[data-row="1"] [data-field="'+k+'"]';
  const start=()=>{
    composer.open({day,end,resourceId:propertyId+'-R1'});
    set('[data-field=guestFirst]','TEST');
    set(first('nightly'),'99');
  };
  start();
  $('[data-command=add]').click();
  set(second('nightly'),'75');
  set('[data-row="1"] [data-rate="2027-03-05"]','80.25');
  // Deliberately no DOM events. A later ordinary edit must not acknowledge these.
  $(first('start')).value='2027-03-05';
  $(first('arrivalTime')).value='18:21';
  $(first('resourceId')).value=propertyId+'-R2';
  $(first('nightly')).value='175';
  set('[data-field=phone]','1234');
  await submit('reserve');
  assert.equal(commands.length,0,'never submit the stale dates, unit or manual rate');
  assert(composer.isOpen());
  messages.add($('#reservation-error').textContent);
  assert.equal($(first('resourceId')).value,propertyId+'-R2');
  assert.equal($(first('start')).value,'2027-03-05');
  assert.equal($(first('arrivalTime')).value,'18:21');
  assert.match($('#reservation-total').textContent,/330\.25/);
  assert($('#reservation-form button[value=checkin]').hidden);
  await submit('reserve');
  assert.equal(commands.length,1);
  const [a,b]=commands[0].stays;
  assert.deepEqual([a.start,a.arrivalTime,a.resourceId,a.nightlyRates.map(r=>r.amount)],
    ['2027-03-05','18:21',propertyId+'-R2',[17500]]);
  assert.deepEqual(b.nightlyRates.map(r=>r.amount),[7500,8025]);
  const local=apply(state,{...commands[0],propertyId,date:day,id:'TEST',at:day+'T00:10:00Z'});
  assert.equal(local.orders[0].resourceId,propertyId+'-R2');
  assert.equal(local.orders[0].start,'2027-03-05');
  start();
  $('[data-rate="2027-03-05"]').value='123.45';
  await submit('checkin');
  assert.equal(commands.length,1);
  assert.match($('#reservation-total').textContent,/222\.45/);
  await submit('reserve');
  assert.equal(commands.length,2);
  assert.deepEqual(commands.at(-1).stays[0].nightlyRates.map(r=>r.amount),[9900,12345]);
  start();
  $(first('ratePlanCode')).value='ROOM';
  await submit('reserve');
  assert.equal(commands.length,2);
  assert($('#reservation-error').textContent);
  // Explicit plan selection must still freeze a normal quote on retry.
  set(first('ratePlanCode'),'ROOM');
  assert.match($('#reservation-total').textContent,/222\.00/);
  await submit('reserve');
  assert.equal(commands.length,3);
  assert.equal(commands.at(-1).stays[0].ratePlanCode,'ROOM');
  // A restored base price cannot silently wipe the clerk's nightly override.
  start();
  set('[data-rate="2027-03-05"]','72.90');
  $(first('nightly')).value='333';
  await submit('reserve');
  assert.equal(commands.length,3);
  assert.equal($(first('nightly')).value,'99');
  assert.equal($('[data-rate="2027-03-05"]').value,'72.90');
  assert.match($('#reservation-total').textContent,/171\.90/);
  // An explicit uniform-price edit still replaces individual nightly values.
  set(first('nightly'),'88');
  await submit('reserve');
  assert.equal(commands.length,4);
  assert.deepEqual(commands.at(-1).stays[0].nightlyRates.map(r=>r.amount),[8800,8800]);
  // Imported and historical rows can be incomplete. Do not sell a malformed
  // price or show the clerk an internal error identifier.
  const snapshot=structuredClone(state.ratePlans);
  for(const [extra,pattern] of [
    [{weekdayAmounts:[100]}, {zh:/价格或限制/,en:/rate or restriction/i,ms:/kadar atau sekatan/i}],
    [{kind:'derived',parentCode:'MISSING'}, {zh:/基础价格计划/,en:/base rate plan/i,ms:/pelan kadar asas/i}]
  ]){
    state.ratePlans=[{...snapshot[0],...extra}];
    start();
    set(first('ratePlanCode'),'ROOM');
    await submit('reserve');
    assert.equal(commands.length,4);
    assert.match($('#reservation-form').textContent,pattern[language]);
  }
  state.ratePlans=snapshot;
  // A late change on blur may commit an unrelated restored value instead
  // of the text actually entered. Test both prices and non-price fields.
  for(const [selector,typed,restored] of [
    [first('nightly'),'47','0'],['[data-rate="2027-03-04"]','47','0'],
    [first('arrivalTime'),'14:01','23:59'],['[data-field=guestFirst]','TEST A','TEST B']
  ]){
    start();
    const field=$(selector),prior=commands.length;
    field.value=typed;
    field.dispatchEvent(new window.Event('input',{bubbles:true}));
    field.value=restored;
    field.dispatchEvent(new window.Event('change',{bubbles:true}));
    await submit('reserve');
    assert.equal(commands.length,prior,selector+' changed on blur and was saved without review');
    assert(composer.isOpen()&&$('#reservation-error').textContent);
    composer.close();
  }
  assert.deepEqual(state,before);
  dom.window.close();
}
assert.equal(messages.size,3);
assert(!messages.has(''));
console.log('PASS reservation form restore zh/en/ms, room and times, manual and planned prices, explicit review before saving.');
