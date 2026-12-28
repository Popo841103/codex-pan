// node verification/dom-bulk-types.mjs <path to jsdom/lib/api.js>
// Only synthetic data. Commands are captured locally, then applied to a copied fixture.
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {apply,seed} from '../src/demo-store.js';
import {createComposer,reservationWords} from '../web/reservation-ui.js';
const {JSDOM}=await import(pathToFileURL(resolve(process.argv[2])).href);
const propertyId='TEST-KL',day='2027-03-04',end='2027-03-06';
const labels=new Set();
for(const language of ['zh','en','ms']){
  const dom=new JSDOM('<body></body>');
  globalThis.document=dom.window.document;globalThis.window=dom.window;
  window.HTMLDialogElement.prototype.showModal=function(){this.open=true;};
  window.HTMLDialogElement.prototype.close=function(){this.open=false;};
  const state=seed(),[room,bed]=state.roomTypes;
  room.defaultRatePlanCode='';
  state.ratePlans=[
    {propertyId,roomTypeIds:[room.id],code:'ROOM',name:'TEST Room',defaultAmount:11100},
    {propertyId,roomTypeIds:[bed.id],code:'BED',name:'TEST Bed',defaultAmount:5200}
  ];
  state.rateCells=[{propertyId,roomTypeId:bed.id,planCode:'BED',date:'2027-03-05',amount:6025,sale:'open'}];
  const before=structuredClone(state),commands=[];
  const composer=createComposer({getState:()=>state,getProperty:()=>propertyId,getLanguage:()=>language,
    businessDate:()=>day,t:k=>reservationWords[language][k]??k,can:()=>true,currency:n=>(n/100).toFixed(2),
    sources:['direct'],commit:async cmd=>{commands.push(cmd);},onSaved:()=>{}});
  const $=s=>{const el=document.querySelector(s);assert(el,s);return el;};
  const set=(s,v)=>{
    const el=$(s);
    assert(!el.disabled&&!el.readOnly,s);
    el.value=v;
    assert.equal(el.value,String(v),s);
    for(const event of ['input','change'])el.dispatchEvent(new window.Event(event,{bubbles:true}));
  };
  const command=name=>$('[data-command="'+name+'"]');
  const line=type=>'[data-bulk-matrix] [data-bulk-type="'+type.id+'"]';
  const cell=(type,k)=>line(type)+' [data-bulk-field="'+k+'"]';
  const count=()=>document.querySelectorAll('[data-row]').length;
  const reserve=()=>$('#reservation-form button[value=reserve]');
  function start(){
    composer.open({day,end});
    set('[data-field=guestFirst]','TEST');
    set('[data-field=nightly]','70');
    assert.match($('#reservation-total').textContent,/140\.00/);
    command('toggle-bulk').click();
    const toggle=command('bulk-multiple');
    labels.add(toggle.textContent.trim());
    toggle.click();
    assert(!$('[data-bulk-matrix]').hidden);
    assert(reserve().disabled&&$('#reservation-form button[value=checkin]').disabled);
    assert.equal($('[data-bulk=start]').value,day);
    assert.equal($('[data-bulk=end]').value,end);
    for(const type of state.roomTypes){
      if(type.propertyId!==propertyId){
        assert.equal(document.querySelector(line(type)),null);
        continue;
      }
      assert.equal($(cell(type,'quantity')).value,'0');
      assert.match($(line(type)+' [data-bulk-remaining]').textContent,/\d/);
      for(const k of ['ratePlanCode','adults','children','nightly'])assert($(cell(type,k)).disabled,k);
    }
    assert(command('bulk-stage').disabled&&command('bulk-assign').disabled);
  }
  function fill(){
    set('[data-bulk=arrivalTime]','17:15');set('[data-bulk=departureTime]','10:45');
    set(cell(room,'quantity'),1);
    assert($(cell(bed,'nightly')).disabled&&$(cell(bed,'adults')).disabled);
    set(cell(room,'ratePlanCode'),'');set(cell(room,'adults'),1);
    set(cell(room,'children'),1);set(cell(room,'nightly'),'47');
    assert.match($(line(room)+' [data-bulk-subtotal]').textContent,/94\.00/);
    set(cell(bed,'quantity'),2);
    assert.equal($(cell(bed,'ratePlanCode')).querySelector('[value=ROOM]'),null);
    set(cell(bed,'adults'),1);set(cell(bed,'ratePlanCode'),'BED');
    assert($(cell(bed,'nightly')).disabled||$(cell(bed,'nightly')).readOnly);
    assert.match($(line(bed)+' [data-bulk-subtotal]').textContent,/224\.50/);
    assert.match($('[data-bulk-total]').textContent,/318\.50/);
    assert(!command('bulk-stage').disabled&&!command('bulk-assign').disabled);
  }
  start();fill();
  assert.match($('[data-bulk-estimate]').textContent,/318\.50/);
  assert($('#reservation-total').hidden);
  command('bulk-single').click();
  assert($('[data-bulk-matrix]').hidden&&command('bulk-stage').disabled);
  command('bulk-multiple').click();
  assert.match($('[data-bulk-total]').textContent,/318\.50/);
  set(cell(room,'quantity'),29);
  assert(command('bulk-stage').disabled&&command('bulk-assign').disabled);
  set(cell(room,'quantity'),1);
  // State can change between opening the panel and adding to the draft.
  const stock=state.resources.filter(r=>r.roomTypeId===bed.id);
  const previousBlocks=state.blocks;
  state.blocks=[...previousBlocks,{propertyId,start:day,end,atoms:stock.flatMap(r=>r.atoms)}];
  command('bulk-stage').click();
  assert.equal(count(),1);
  assert(command('bulk-stage').disabled&&command('bulk-assign').disabled);
  assert.equal(commands.length,0);
  state.blocks=previousBlocks;
  set(cell(bed,'quantity'),1);set(cell(bed,'quantity'),2);
  assert(!command('bulk-stage').disabled);
  // A bad second line must never append the good first one, even in assign mode.
  set(cell(bed,'adults'),2);
  for(const action of ['bulk-stage','bulk-assign']){
    command(action).click();
    assert.equal(count(),1);
    assert(!$('#composer-bulk').hidden&&reserve().disabled);
    assert.equal(commands.length,0);
  }
  set(cell(bed,'adults'),1);
  assert.match($('[data-bulk-total]').textContent,/318\.50/);
  command('bulk-cancel').click();
  assert(!$('#reservation-total').hidden&&$('[data-bulk-estimate]').hidden);
  assert(!reserve().disabled);
  assert.equal(count(),1);
  assert.match($('#reservation-total').textContent,/140\.00/);
  assert.equal(commands.length,0);
  composer.close();
  for(const assign of [false,true]){
    start();fill();
    const prior=commands.length;
    command(assign?'bulk-assign':'bulk-stage').click();
    assert.equal(count(),4);
    assert.equal(commands.length,prior,'Adding to a draft may not submit a reservation');
    assert(!reserve().disabled);
    assert.match($('#reservation-total').textContent,/458\.50/);
    assert.deepEqual(state,before);
    reserve().click();await Promise.resolve();
    assert.equal(commands.length,prior+1);
    const cmd=commands.at(-1),added=cmd.stays.slice(1);
    assert.equal(cmd.autoAssign,assign);
    assert.equal(cmd.stays.length,4);
    assert(added.every(r=>r.arrivalTime==='17:15'&&r.departureTime==='10:45'&&r.start===day&&r.end===end));
    const manual=added.find(r=>r.roomTypeId===room.id);
    assert.equal(manual.children,1);
    assert.equal(manual.occupants.length,2);
    assert.equal(manual.nightly,4700);
    const beds=added.filter(r=>r.roomTypeId===bed.id);
    assert.equal(beds.length,2);
    for(const stay of beds){
      assert.equal(stay.ratePlanCode,'BED');
      assert.deepEqual(stay.nightlyRates.map(r=>r.amount),[5200,6025]);
    }
    const local=apply(state,{...cmd,propertyId,date:day,id:'MATRIX-'+assign,at:'2027-03-04T00:15:00Z'});
    assert.equal(local.orders.length,4);
    assert(local.orders.every(o=>o.status==='confirmed'&&Boolean(o.resourceId)===assign&&!o.transactions.length));
    assert.equal(local.orders.flatMap(o=>o.nightlyRates).reduce((n,r)=>n+r.amount,0),45850);
    assert.deepEqual(state,before);
  }
  dom.window.close();
}
assert.equal(labels.size,3);
assert(!labels.has(''));
console.log('Bulk types passed in zh/en/ms: scoped rows, mixed rates, atomic validation, draft and assignment, MYR 458.50.');
