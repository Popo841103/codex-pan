// node verification/dom-bulk-types.mjs <path to jsdom/lib/api.js>
// Only synthetic data. Commands are captured locally, then applied to a copied fixture.
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {apply,seed} from '../src/demo-store.js';
import {createComposer,reservationWords} from '../web/reservation-ui.js';
const {JSDOM}=await import(pathToFileURL(resolve(process.argv[2])).href);
const propertyId='TEST-KL',day='2027-03-04',end='2027-03-06';
const labels=new Set(),reviews=new Set(),restoredWarnings=new Set(),failures=[];
for(const language of ['zh','en','ms']){
  const dom=new JSDOM('<body></body>');
  globalThis.document=dom.window.document;globalThis.window=dom.window;
  window.HTMLDialogElement.prototype.showModal=function(){this.open=true;};
  window.HTMLDialogElement.prototype.close=function(){this.open=false;};
  const state=seed(),[room,bed]=state.roomTypes;
  room.defaultRatePlanCode='';
  state.ratePlans=[
    {propertyId,roomTypeIds:[room.id],code:'ROOM',name:'TEST Room',defaultAmount:11100},
    {propertyId,roomTypeIds:[bed.id],code:'BED',name:'TEST Bed',defaultAmount:5200},
    {propertyId,roomTypeIds:[room.id],code:'ALT',name:'TEST Room',defaultAmount:11100}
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
  // Equal names and equal prices still represent different plan choices.
  start();
  for(const selector of ['[data-field=ratePlanCode]','[data-bulk=ratePlanCode]',cell(room,'ratePlanCode')]){
    assert.deepEqual([...$(selector).options].slice(1).map(o=>[o.value,o.textContent]),
      [['ROOM','TEST Room · ROOM'],['ALT','TEST Room · ALT']]);
  }
  composer.close();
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
  // An existing row's times can change without rebuilding the hidden picker.
  // Inherit the last row only on opening, never overwrite a live bulk choice.
  for(const multiple of [false,true]){
    const prior=commands.length;
    composer.open({day,end,resourceId:propertyId+'-R2'});
    set('[data-field=guestFirst]','TEST');
    set('[data-field=arrivalTime]','18:21');
    set('[data-field=departureTime]','09:45');
    command('toggle-bulk').click();
    if(multiple)command('bulk-multiple').click();
    assert.equal($('[data-bulk=arrivalTime]').value,'18:21');
    assert.equal($('[data-bulk=departureTime]').value,'09:45');
    set('[data-bulk=arrivalTime]','19:01');
    set('[data-bulk=departureTime]','10:03');
    set(multiple?cell(bed,'quantity'):'[data-bulk=quantity]',1);
    assert(command('bulk-stage').disabled&&command('bulk-assign').disabled);
    set(multiple?cell(bed,'nightly'):'[data-bulk=nightly]','0');
    set('[data-row="0"] [data-field=arrivalTime]','18:22');
    set('[data-row="0"] [data-field=adults]',1);
    assert.equal($('[data-bulk=arrivalTime]').value,'19:01');
    assert.equal($('[data-bulk=departureTime]').value,'10:03');
    command('bulk-stage').click();
    assert.equal(count(),2);
    set('[data-row="1"] [data-field=end]',day);
    command('add').click();
    assert.equal(count(),2);
    assert($('#reservation-error').textContent);
    set('[data-row="1"] [data-field=end]',end);
    set('[data-row="1"] [data-field=arrivalTime]','20:15');
    command('add').click();
    assert.equal(count(),3);
    assert.equal($('[data-row="2"] [data-field=arrivalTime]').value,'20:15');
    assert.equal($('[data-row="2"] [data-field=departureTime]').value,'10:03');
    set('[data-row="2"] [data-field=departureTime]','11:37');
    for(const i of [0,2]){
      const price='[data-row="'+i+'"] [data-field=nightly]';
      assert.equal($(price).value,'');
      set(price,'70');
    }
    reserve().click();await Promise.resolve();
    assert.equal(commands.length,prior+1);
    assert.deepEqual(commands.at(-1).stays.map(r=>[r.start,r.end,r.arrivalTime,r.departureTime]),[
      [day,end,'18:22','09:45'],[day,end,'20:15','10:03'],[day,end,'20:15','11:37']
    ]);
    assert.deepEqual(state,before);
  }
  // Repricing must stop at the staging boundary, before the updated plan
  // can become the draft's accepted price. A price range alone misses swaps.
  for(const multiple of [false,true]){
    const kind=multiple?'multiple':'single';
    const value=k=>multiple?cell(bed,k):'[data-bulk="'+k+'"]';
    function openBatch(){
      start();
      if(multiple)fill();
      else{
        command('bulk-single').click();
        set('[data-bulk=type]',bed.id);
        set(value('quantity'),1);
        set(value('ratePlanCode'),'BED');
      }
    }
    const action=multiple?'bulk-assign':'bulk-stage';
    try{
      const prior=commands.length;
      openBatch();
      const initial=$('[data-bulk-total]').textContent;
      state.rateCells[0].amount=multiple?5200:20000;
      if(multiple){
        state.ratePlans[1].defaultAmount=6025;
        // Refreshing another row must not silently accept the new nightly split.
        set(cell(room,'adults'),1);
      }
      command(action).click();
      assert.equal(count(),1,'changed prices entered the draft without review');
      assert(!$('#composer-bulk').hidden&&reserve().disabled);
      assert.equal(commands.length,prior);
      const message=$('#reservation-error').textContent;
      assert(message.trim());
      if(multiple)reviews.add(message);
      const panel=$('#composer-bulk').textContent;
      assert.match(panel,/2027-03-05/);
      assert.match(panel,/60\.25/);
      if(multiple)assert.equal($('[data-bulk-total]').textContent,initial);
      else{
        assert.match($('[data-bulk-total]').textContent,/252\.00/);
        state.rateCells[0].amount=20100;
        command(action).click();
        assert.equal(count(),1,'a second change requires a fresh review');
        assert.match($('[data-bulk-total]').textContent,/253\.00/);
      }
      command(action).click();
      assert.equal(count(),multiple?4:2);
      reserve().click();await Promise.resolve();
      assert.equal(commands.length,prior+1);
      const saved=commands.at(-1);
      assert.equal(saved.autoAssign,multiple);
      assert.deepEqual(saved.stays.at(-1).nightlyRates.map(r=>r.amount),multiple?[6025,5200]:[5200,20100]);
      if(multiple)assert.deepEqual(saved.stays[1].nightlyRates.map(r=>r.amount),[4700,4700]);
    }catch(error){failures.push(language+' '+kind+' reprice: '+error.message);}
    finally{
      state.ratePlans[1].defaultAmount=5200;
      state.rateCells[0].amount=6025;
      composer.close();
    }
    try{
      const prior=commands.length;
      openBatch();
      command(action).click();
      const row=multiple?'[data-row="2"] ':'[data-row="1"] ';
      set(row+'[data-field=ratePlanCode]','');
      assert.equal($(row+'[data-field=nightly]').value,'','an untouched plan must not create a free stay');
      reserve().click();await Promise.resolve();
      assert.equal(commands.length,prior);
      set(row+'[data-field=nightly]','0');
      set(row+'[data-rate="2027-03-05"]','38.75');
      set(row+'[data-field=ratePlanCode]','BED');
      set(row+'[data-field=ratePlanCode]','');
      reserve().click();await Promise.resolve();
      assert.equal(commands.length,prior+1);
      assert.deepEqual(commands.at(-1).stays[multiple?2:1].nightlyRates.map(r=>r.amount),[0,3875]);
      openBatch();
      set(value('ratePlanCode'),'');
      assert.equal($(value('nightly')).value,'');
      assert(command(action).disabled);
      const amount=multiple?'0':'41.25';
      set(value('nightly'),amount);
      set(value('ratePlanCode'),'BED');
      $(value('nightly')).value='99'; // disabled fields cannot overwrite the manual draft
      command(action).click();
      set(row+'[data-field=ratePlanCode]','');
      assert.equal($(row+'[data-field=nightly]').value,amount);
      reserve().click();await Promise.resolve();
      assert.equal(commands.length,prior+2);
      assert.deepEqual(commands.at(-1).stays[multiple?2:1].nightlyRates.map(r=>r.amount),multiple?[0,0]:[4125,4125]);
    }catch(error){failures.push(language+' '+kind+' manual: '+error.message);}
    finally{composer.close();}
    assert.deepEqual(state,before);
  }
  // Browsers can restore a field without input/change events. A second field
  // edited normally must not acknowledge it, even on a full form redraw.
  for(const changed of ['manual','quantity','dates','plan','type']){
    const prior=commands.length;
    try{
      const multiple=['manual','quantity'].includes(changed);
      start();
      if(multiple)fill();
      else{
        command('bulk-single').click();
        set('[data-bulk=quantity]',1);
        set('[data-bulk=nightly]','111');
      }
      const action=multiple?'bulk-assign':'bulk-stage';
      if(changed==='manual'){
        const price=$(cell(room,'nightly'));
        price.dispatchEvent(new window.Event('input',{bubbles:true}));
        // A pending change can fire on blur *after* the browser restored a
        // different value, before the click that stages the selected rooms.
        price.value='0';
        price.dispatchEvent(new window.Event('change',{bubbles:true}));
      }
      if(changed==='quantity'){
        $(cell(bed,'quantity')).value='1';
        set('[data-row="0"] [data-field=adults]',1);
      }
      if(changed==='dates'){
        $('[data-bulk=start]').value='2027-03-09';
        $('[data-bulk=end]').value='2027-03-11';
      }
      if(changed==='plan'){
        set('[data-bulk=ratePlanCode]','ROOM');
        $('[data-bulk=ratePlanCode]').value='ALT';
      }
      if(changed==='type')$('[data-bulk=type]').value=bed.id;
      command(action).click();
      assert.equal(count(),1,'unreviewed batch entered the draft');
      assert.equal(commands.length,prior);
      assert(!$('#composer-bulk').hidden&&reserve().disabled&&!command(action).disabled);
      assert($('#reservation-error').textContent.trim());
      restoredWarnings.add($('#reservation-error').textContent.trim());
      const expected={manual:'224.50',quantity:'206.25',dates:'222.00',plan:'222.00',type:'222.00'}[changed];
      assert($('[data-bulk-total]').textContent.includes(expected),'missing revised preview');
      if(changed==='type')assert.deepEqual([...$('[data-bulk=ratePlanCode]').options].map(o=>o.value),['','BED']);
      if(multiple)assert.equal($(cell(room,'children')).value,'1');
      command(action).click();
      assert.equal(count(),multiple?(changed==='quantity'?3:4):2);
      reserve().click();await Promise.resolve();
      assert.equal(commands.length,prior+1);
      const saved=commands.at(-1).stays[1];
      if(changed==='manual')assert.deepEqual(saved.nightlyRates.map(r=>r.amount),[0,0]);
      if(changed==='quantity')assert.deepEqual(saved.nightlyRates.map(r=>r.amount),[4700,4700]);
      if(changed==='dates')assert.deepEqual([saved.start,saved.end],['2027-03-09','2027-03-11']);
      if(changed==='plan')assert.equal(saved.ratePlanCode,'ALT');
      if(changed==='type')assert.equal(saved.roomTypeId,bed.id);
    }catch(error){failures.push(language+' restored '+changed+' '+error.message);}
    finally{composer.close();}
    assert.deepEqual(state,before);
  }
  // Only R1 is left beside the draft's R2, and it turns over at 12:01.
  // Previews, both staging buttons and the actual allocation must agree.
  const priorStay=apply(state,{propertyId,date:day,id:'HANDOFF',at:day+'T00:15:00Z',type:'create_reservation',
    bookingKind:'individual',mode:'reserve',autoAssign:false,guest:'TEST',stays:[{
      productId:'room',roomTypeId:room.id,resourceId:propertyId+'-R1',gender:'any',start:'2027-03-03',end:day,
      adults:1,occupants:[{name:'TEST',gender:'any'}],arrivalTime:'15:00',departureTime:'12:01'}]});
  state.orders=priorStay.orders;
  state.blocks.push({propertyId,start:day,end,atoms:state.resources.filter(r=>r.propertyId===propertyId&&
    r.roomTypeId===room.id&&![propertyId+'-R1',propertyId+'-R2'].includes(r.id)).flatMap(r=>r.atoms)});
  const setup=structuredClone(state);
  for(const multiple of [true,false]){
    const prior=commands.length;
    composer.open({day,end,resourceId:propertyId+'-R2'});
    set('[data-field=guestFirst]','TEST');
    set('[data-field=nightly]','70');
    command('toggle-bulk').click();
    if(multiple)command('bulk-multiple').click();
    const value=k=>multiple?cell(room,k):'[data-bulk="'+k+'"]';
    const available=()=>$(line(room)+' [data-bulk-remaining]').textContent;
    set('[data-bulk=arrivalTime]','12:00');
    if(multiple)assert.equal(available(),'0');
    set('[data-bulk=arrivalTime]','12:01');
    if(multiple)assert.equal(available(),'1');
    set(value('quantity'),1);
    set(value('nightly'),'47');
    assert(!command('bulk-stage').disabled&&!command('bulk-assign').disabled);
    set('[data-bulk=arrivalTime]','12:00');
    assert(command('bulk-stage').disabled&&command('bulk-assign').disabled);
    assert($('[data-bulk-total]').classList.contains('error'));
    assert.equal(count(),1);
    set('[data-bulk=arrivalTime]','12:01');
    assert(!command('bulk-stage').disabled&&!command('bulk-assign').disabled);
    // Editing a stay already in the draft must invalidate the same trial.
    set('[data-row="0"] [data-field=arrivalTime]','12:00');
    set('[data-row="0"] [data-field=resourceId]',propertyId+'-R1');
    assert(command('bulk-assign').disabled);
    set('[data-row="0"] [data-field=arrivalTime]','12:01');
    assert(!command('bulk-assign').disabled);
    set('[data-row="0"] [data-field=resourceId]',propertyId+'-R2');
    state.orders[0].departureTime='12:02';
    command('bulk-assign').click();
    assert.equal(count(),1);
    assert(command('bulk-stage').disabled&&command('bulk-assign').disabled);
    assert.equal(commands.length,prior);
    state.orders[0].departureTime='12:01';
    set('[data-bulk=arrivalTime]','12:01');
    assert(!command('bulk-assign').disabled);
    command('bulk-assign').click();
    assert.equal(count(),2);
    reserve().click();await Promise.resolve();
    assert.equal(commands.length,prior+1);
    const local=apply(state,{...commands.at(-1),propertyId,date:day,id:'TIMED-'+multiple,at:day+'T00:15:00Z'});
    assert.equal(local.orders.at(-1).resourceId,propertyId+'-R1');
    assert.equal(local.orders.at(-1).arrivalTime,'12:01');
    assert.deepEqual(state,setup);
  }
  dom.window.close();
}
assert.equal(labels.size,3);
assert(!labels.has(''));
assert.deepEqual(failures,[]);
assert.equal(reviews.size,3);
assert.equal(restoredWarnings.size,3);
console.log('Bulk types passed in zh/en/ms: scoped rows, mixed rates, nightly review, manual overrides, atomic staging and assignment, MYR 458.50.');
