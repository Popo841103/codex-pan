// Synthetic direct arrival, compared with reserve-only and later settings changes.
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {seed,apply,folio} from '../src/demo-store.js';
import {createComposer,reservationWords} from '../web/reservation-ui.js';

const {JSDOM,VirtualConsole}=await import(pathToFileURL(resolve(process.argv[2])).href);
const propertyId='TEST-KL',day='2028-02-28',end='2028-03-01';
const errors=[],warnings=new Set(),cases=['reserve','direct','missing','local','platform','refresh','409','disabled','future','forbidden'];
for(const lang of ['zh','en','ms'])for(const scenario of cases){
  const dom=new JSDOM('<body></body>',{virtualConsole:new VirtualConsole().on('jsdomError',e=>errors.push(e.message))});
  try{
    const win=dom.window;
    globalThis.window=win;globalThis.document=win.document;globalThis.FormData=win.FormData;
    win.HTMLDialogElement.prototype.showModal=function(){this.open=true;};
    win.HTMLDialogElement.prototype.close=function(){this.open=false;};
    let state=seed(),attempts=0,saved=0,n=0;
    const run=c=>state=apply(state,{id:'TEST-'+(++n),actor:'TEST-clerk',date:day,propertyId,at:day+'T03:00:00Z',...c});
    const changeTax=amount=>run({type:'display_preferences_save',preferences:{taxes:{tourism:{
      amount,enabled:true,exemptCountries:['MY'],platformCollected:['agoda']
    }}}});
    run({type:'business_date_init'});
    if(scenario!=='disabled')changeTax(1025);
    const composer=createComposer({getState:()=>state,getProperty:()=>propertyId,getLanguage:()=>lang,
      t:key=>reservationWords[lang][key]??key,businessDate:()=>day,can:k=>scenario!=='forbidden'||k!=='checkin',
      sources:['direct','agoda'],currency:n=>(n/100).toFixed(2),
      commit:async c=>{
        attempts++;
        if(scenario==='409'&&attempts===1){changeTax(1250);throw Error('stale_revision');}
        run(c);return {id:'TEST-'+n};
      },onSaved:()=>saved++});
    const get=s=>{const el=document.querySelector(s);assert(el,s);return el;};
    const set=(selector,value)=>{
      const el=get(selector);el.value=value;
      for(const e of ['input','change'])el.dispatchEvent(new win.Event(e,{bubbles:true}));
    };
    const button=m=>get('button[value="'+m+'"]');
    const submit=async mode=>{button(mode).click();await new Promise(r=>setTimeout(r,0));};
    composer.open({day:scenario==='future'?'2028-02-29':day,end,resourceId:propertyId+'-R1'});
    set('[data-field=guestFirst]','TEST');
    set('[data-person-field=name]','TEST');
    set('[data-field=nightly]','60');
    if(!['missing','reserve'].includes(scenario))set('[data-field=country]',scenario==='local'?'my':'SG');
    if(scenario==='platform')set('[data-field=source]','agoda');
    if(scenario==='future'||scenario==='forbidden'){
      assert(button('checkin').disabled);
      if(scenario==='future')assert(button('checkin').hidden);
      assert(!document.querySelector('[data-direct-quote]'));
      assert.equal(attempts,0);continue;
    }
    const quote=()=>get('[data-direct-quote]').textContent;
    if(scenario==='missing'||scenario==='reserve'){
      assert(button('checkin').disabled);
      assert(!button('reserve').disabled);
      assert.match(quote(),/国籍|nationality|kewarganegaraan/i);
      await submit('checkin');assert.equal(attempts,0);
      if(scenario==='reserve'){
        await submit('reserve');assert.equal(state.orders.length,1);
        assert.equal(state.orders[0].status,'confirmed');
        assert.equal(folio(state.orders[0]).charge,12000);continue;
      }
      set('[data-field=country]','SG');
    }
    const free=['local','platform','disabled'].includes(scenario);
    if(scenario==='disabled')assert(!document.querySelector('[data-direct-quote]'));
    else if(free){
      assert.match(quote(),scenario==='local'?/免收|Exempt|Dikecualikan/i:/平台|platform/i);
      assert.doesNotMatch(quote(),/140\.50/);
    }else{
      assert.match(quote(),/20\.50/);assert.match(quote(),/140\.50/);
      assert.match(quote(),/旅游税|tourism tax|cukai pelancongan/i);
    }
    if(scenario==='refresh'){
      changeTax(1250);set('[data-field=phone]','000000');
      assert.match(quote(),/140\.50/);
    }
    const changed=['refresh','409'].includes(scenario);
    if(changed){
      await submit('checkin');
      assert.equal(saved,0);assert.equal(state.orders.length,0);
      assert.equal(attempts,scenario==='409'?1:0);
      const warning=get('#reservation-error').textContent;
      assert.match(warning,/旅游税|tourism tax|cukai pelancongan/i);warnings.add(warning);
      assert.match(quote(),/25\.00/);assert.match(quote(),/145\.00/);
      assert.equal(get('[data-person-field=name]').value,'TEST');
    }
    assert(!button('checkin').disabled);
    await submit('checkin');assert.equal(saved,1);
    assert.equal(state.orders.length,1);
    assert.equal(state.orders[0].status,'checked_in');
    assert.equal(folio(state.orders[0]).charge,free?12000:changed?14500:14050);
    assert.equal(state.orders[0].extraCharges.length,free?0:1);
  }catch(e){errors.push([lang,scenario,e.message]);}finally{dom.window.close();}
}
assert.deepEqual(errors,[]);
assert.equal(warnings.size,3);
console.log('Arrival totals verified in three languages:',cases.length*3);
