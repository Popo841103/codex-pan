// Run with node verification/dom-composer-parity.mjs <path to jsdom/lib/api.js>.
// A synthetic draft only. The transport below captures the command in memory.
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {apply,seed} from '../src/demo-store.js';
import {createComposer,reservationWords} from '../web/reservation-ui.js';
const {JSDOM}=await import(pathToFileURL(resolve(process.argv[2])).href);
const propertyId='TEST-KL',day='2027-03-04',end='2027-03-06';
for(const language of ['zh','en','ms']){
  const dom=new JSDOM('<body></body>');
  globalThis.document=dom.window.document;globalThis.window=dom.window;
  dom.window.HTMLDialogElement.prototype.showModal=function(){this.open=true;};
  dom.window.HTMLDialogElement.prototype.close=function(){this.open=false;};
  const state=seed(),room=state.roomTypes[0],bed=state.roomTypes[1];
  room.defaultRatePlanCode='ROOM';
  state.ratePlans=[{propertyId,roomTypeIds:[room.id],code:'ROOM',name:'TEST Room',defaultAmount:11100},
    {propertyId,roomTypeIds:[bed.id],code:'BED',name:'TEST Bed',defaultAmount:5200}];
  state.rateCells=[{propertyId,roomTypeId:room.id,planCode:'ROOM',date:'2027-03-05',amount:12575,sale:'open'}];
  state.directoryHistory=[{propertyId,kind:'corporate',entryId:'a',name:'TEST Corporate',active:true},
    {propertyId:'TEST-PG',kind:'corporate',entryId:'b',name:'TEST Different property',active:true}];
  const before=structuredClone(state),commands=[];
  const t=key=>reservationWords[language][key]??key;
  const composer=createComposer({getState:()=>state,getProperty:()=>propertyId,getLanguage:()=>language,
    businessDate:()=>day,t,can:()=>true,currency:n=>(n/100).toFixed(2),sources:['direct','booking'],
    commit:async command=>{commands.push(command);},onSaved:()=>{}});
  const $=s=>{const n=document.querySelector(s);assert(n,s);return n;};
  const set=(s,v)=>{const n=$(s);assert(!n.disabled && !n.readOnly,s);n.value=v;for(const event of ['input','change'])n.dispatchEvent(new window.Event(event,{bubbles:true}));};
  const bulk=k=>'[data-bulk="'+k+'"]',field=k=>'[data-field="'+k+'"]';
  composer.open({day:'2027-03-05',end});
  assert.equal(document.querySelector('#reservation-dialog button[value=checkin]:not([hidden])'),null);
  $('[data-kind=hourly]').click();assert($('#hourly-reservation-form').textContent.includes(t('hourlySetup')));
  composer.close();
  composer.open({day,end});
  assert(!$('#reservation-dialog button[value=checkin]').disabled);
  set(field('guestFirst'),'TEST');set(field('guestLast'),'Guest');
  const enter=new window.KeyboardEvent('keydown',{key:'Enter',cancelable:true,bubbles:true});
  $(field('guestFirst')).dispatchEvent(enter);
  assert(enter.defaultPrevented,'Typing a name must not trigger direct check-in');
  $('[data-kind=company]').click();
  assert.deepEqual([...$(field('companyName')).list.options].map(o=>o.value),['TEST Corporate']);
  $('[data-kind=individual]').click();
  const second='[data-rate="2027-03-05"]';
  assert.equal($(second).value,'125.75');assert($(second).readOnly);
  assert.equal($('[data-stay-charge]').textContent,'236.75');
  set(field('ratePlanCode'),'');set(field('nightly'),'');set(field('ratePlanCode'),'ROOM');
  assert.equal($('[data-stay-charge]').textContent,'236.75');
  set(field('ratePlanCode'),'');assert.equal($(field('nightly')).value,'');
  set(field('ratePlanCode'),'');set(field('nightly'),'70');set(second,'82.50');
  assert.equal($('[data-stay-charge]').textContent,'152.50');
  set(field('ratePlanCode'),'ROOM');assert.equal($(second).value,'125.75');
  set(field('ratePlanCode'),'');assert.equal(Number($(second).value),82.5);
  $('[data-command=toggle-bulk]').click();
  assert($('#reservation-form button[value=reserve]').disabled);
  $('[data-command=bulk-cancel]').click();
  assert(!$('#reservation-form button[value=reserve]').disabled);
  assert.equal(document.querySelectorAll('[data-row]').length,1);
  $('[data-command=toggle-bulk]').click();
  set(bulk('quantity'),'0');
  for(const k of ['nightly','ratePlanCode','adults','children'])assert($(bulk(k)).disabled);
  assert($('[data-command=bulk-stage]').disabled);assert($('[data-command=bulk-assign]').disabled);
  set(bulk('quantity'),'2');set(bulk('type'),bed.id);
  set(bulk('nightly'),'17');set(field('adults'),'2');
  assert(!$('#composer-bulk').hidden);
  assert.equal($(bulk('quantity')).value,'2');assert.equal($(bulk('nightly')).value,'17');
  assert.equal($(bulk('type')).value,bed.id);
  assert($('#reservation-form button[value=reserve]').disabled);
  assert($('#reservation-form button[value=checkin]').disabled);
  $('#reservation-form').requestSubmit();
  assert.equal(commands.length,0);
  set(field('adults'),'1');
  set(bulk('nightly'),'');
  assert.equal($(bulk('ratePlanCode')).querySelector('[value=ROOM]'),null);
  set(bulk('ratePlanCode'),'BED');set(bulk('arrivalTime'),'17:15');set(bulk('departureTime'),'10:45');
  assert.match($('[data-bulk-total]').textContent,/208\.00/);
  $('[data-command=bulk-assign]').click();
  assert.equal(document.querySelectorAll('[data-row]').length,3);
  assert.match($('#reservation-total').textContent,/360\.50/);
  $('[data-command=toggle-bulk]').click();set(bulk('type'),room.id);set(bulk('quantity'),'1');
  assert.equal($(bulk('ratePlanCode')).value,'ROOM');
  set(bulk('ratePlanCode'),'');set(bulk('children'),'1');set(bulk('nightly'),'47');
  $('[data-command=bulk-stage]').click();
  assert.match($('#reservation-total').textContent,/454\.50/);
  assert.equal(commands.length,0);
  $('#reservation-form button[value=reserve]').click();await Promise.resolve();
  assert.equal(commands.length,1);const [command]=commands;
  assert.equal(command.guest,'TEST Guest');assert.equal(command.autoAssign,true);
  assert.deepEqual(command.stays[0].nightlyRates.map(r=>r.amount),[7000,8250]);
  assert.equal(command.stays.length,4);
  for(const row of command.stays.slice(1,3)){
    assert.equal(row.arrivalTime,'17:15');assert.equal(row.departureTime,'10:45');
    assert.equal(row.roomTypeId,bed.id);assert.equal(row.ratePlanCode,'BED');
    assert.deepEqual(row.nightlyRates.map(r=>r.amount),[5200,5200]);
  }
  assert.equal(command.stays[3].occupants.length,2);assert.equal(command.stays[3].children,1);
  assert.equal(command.stays[3].ratePlanCode,undefined);assert.equal(command.stays[3].nightly,4700);
  const settledDraft=apply(state,{...command,propertyId,date:day,id:'TEST-PARITY',at:'2027-03-04T00:15:00Z'});
  assert.deepEqual(settledDraft.orders.map(o=>o.nightlyRates.map(r=>r.amount)),
    [[7000,8250],[5200,5200],[5200,5200],[4700,4700]]);
  assert(settledDraft.orders.every(o=>o.status==='confirmed'&&o.resourceId&&!o.transactions.length));
  assert.deepEqual(state,before);
  // Replacing a number via backspace can produce two input events and
  // no change event when the final value is identical. Visible occupants
  // and the payload must still agree, including after rebuilding the form.
  const occupant=(n,k)=>'[data-row="0"] [data-person="'+n+'"] [data-person-field="'+k+'"]';
  for(const key of ['adults','children','infants']){
    composer.open({day,end});
    set(field('guestFirst'),'TEST');
    const total=key==='adults'?'2':'1';
    set(field(key),total);
    set(occupant(0,'name'),'TEST first');
    set(occupant(1,'name'),'TEST second');
    set(occupant(1,'gender'),'female');
    const input=$(field(key));
    for(const value of [key==='adults'?'1':'',total]){
      input.value=value;
      input.dispatchEvent(new window.Event('input',{bubbles:true}));
    }
    assert.equal($(occupant(1,'name')).value,'TEST second');
    if(key==='infants'){
      $('[data-kind=company]').click();
      $('[data-kind=individual]').click();
      assert.equal($(occupant(1,'name')).value,'TEST second');
      assert.equal($(occupant(1,'gender')).value,'female');
    }
    const prior=commands.length;
    $('#reservation-form button[value=reserve]').click();await Promise.resolve();
    assert.equal(commands.length,prior+1);
    const entry=commands.at(-1);
    assert.deepEqual(entry.stays[0].occupants,[{name:'TEST first',gender:'any'},{name:'TEST second',gender:'female'}]);
    const booked=apply(state,{...entry,propertyId,date:day,id:'TEST-'+key,at:'2027-03-04T00:15:00Z'});
    assert.deepEqual(booked.orders[0].occupants,entry.stays[0].occupants);
  }
  composer.open({day,end});
  set(field('guestFirst'),'TEST');
  set(field('children'),'1');
  set(occupant(0,'name'),'TEST retained');
  set(occupant(1,'name'),'TEST removed');
  set(occupant(1,'gender'),'male');
  set(field('children'),'0');
  assert.equal(document.querySelector(occupant(1,'name')),null);
  set(field('children'),'1');
  assert.equal($(occupant(1,'name')).value,'');
  assert.equal($(occupant(1,'gender')).value,'any');
  $('#reservation-form button[value=reserve]').click();await Promise.resolve();
  assert.deepEqual(commands.at(-1).stays[0].occupants,[{name:'TEST retained',gender:'any'},{name:'',gender:'any'}]);
  assert.deepEqual(state,before);
  dom.window.close();
}
console.log('Composer parity passed in zh/en/ms: date actions, company scope, manual and plan rates, bulk stops, guests, times, totals.');
