// Offline draft only. Replace the in-memory snapshot exactly as a successful
// background refresh or a rejected edit followed by a refresh would do.
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {apply,seed,folio} from '../src/demo-store.js';
import {createComposer,reservationWords} from '../web/reservation-ui.js';

const {JSDOM,VirtualConsole}=await import(pathToFileURL(resolve(process.argv[2])).href);
const propertyId='TEST-KL',day='2028-02-28',second='2028-02-29',end='2028-03-01';
const at=day+'T03:00:00Z';
const cases=['plan','swapped nights','contact edit','direct checkin','409','closed','manual','hourly','redisplay','count edit','archived','unmapped','meal change','stopped meal','cancellation','two plans','compare nightly'];
const hourlyWarnings=new Map(['hourly silent','hourly blur','hourly unit','hourly unit blur'].map(k=>[k,new Set()]));
cases.push(...hourlyWarnings.keys());
cases.push('stay limit','bulk limit','discount limit');
cases.push('invalid policy on open','invalid policy reserve','invalid policy checkin','invalid policy 409');
const policyWarnings=new Set();
const stayWarnings=new Set();
const failures=[];
for(const lang of ['zh','en','ms'])for(const kind of cases){
  const errors=[];
  const dom=new JSDOM('<body></body>',{virtualConsole:new VirtualConsole().on('jsdomError',e=>errors.push(e.message))});
  try{
    globalThis.window=dom.window;globalThis.document=window.document;globalThis.FormData=window.FormData;
    window.HTMLDialogElement.prototype.showModal=function(){this.open=true;};
    window.HTMLDialogElement.prototype.close=function(){this.open=false;};
    let state=seed(),attempts=0,saved=0;
    const room=state.resources.find(r=>r.id===propertyId+'-R1');
    const type=state.roomTypes.find(t=>t.id===room.roomTypeId);
    type.defaultRatePlanCode='ALT';
    state.ratePlans=[{propertyId,roomTypeIds:[type.id],name:'TEST rate',code:'ALT',defaultAmount:6000}];
    const reprice=(a,b,sale='open')=>{
      state={...state,rateCells:[day,second].map((date,i)=>({propertyId,roomTypeId:type.id,
        planCode:'ALT',date,amount:[a,b][i],sale:i?sale:'open'}))};
    };
    reprice(6000,7025);
    const invalidatePolicy=()=>{state.ratePlans[0].cancellationPolicy={kind:'partial',percent:-1};};
    if(kind==='invalid policy on open')invalidatePolicy();
    if(kind==='stay limit'||kind==='bulk limit'){
      state.ratePlans[0].kind='independent';
      const common={propertyId,at,date:day,roomTypeIds:[type.id]};
      state=apply(state,{...common,id:'TEST-child',type:'rate_plan_save',code:'ADD',name:'TEST child',
        parentCode:'ALT',adjustmentMode:'delta',adjustment:1});
      state=apply(state,{...common,id:'TEST-prices',type:'rates_bulk_update',planCode:'ALT',amount:50000000,
        ranges:[{from:day,to:second},{from:second,to:second}],weekdays:[1,2,3,4,5,6,7]});
    }
    function hourly(baseAmount,entryId){
      state=apply(state,{type:'directory_entry_save',kind:'hourly',propertyId,at,date:day,entryId,
        id:'TEST-HOUR-'+baseAmount,name:'TEST hour',baseAmount,minHours:2,maxHours:8,
        unitHours:2,unitAmount:500,roomTypeId:type.id});
      return state.directoryHistory.at(-1).entryId;
    }
    const isHourly=kind.startsWith('hourly');
    const planId=isHourly?hourly(2000):null;
    const withBreakfast=kind==='meal change'||kind==='stopped meal';
    const mealFields={type:'directory_entry_save',kind:'meal',propertyId,at,date:day,name:'TEST breakfast',unitAmount:900};
    let mealId;
    if(withBreakfast){
      state=apply(state,{...mealFields,id:'BREAKFAST'});
      mealId=state.directoryHistory.at(-1).entryId;
      state.ratePlans[0].inclusions=[{mealId,quantity:1,per:'room'}];
    }
    const t=key=>reservationWords[lang][key]??key;
    const composer=createComposer({getState:()=>state,getProperty:()=>propertyId,getLanguage:()=>lang,
      t,businessDate:()=>day,can:()=>true,sources:['direct'],currency:n=>(n/100).toFixed(2),
      commit:async command=>{
        attempts++;
        if(kind==='invalid policy 409'&&attempts===1){
          invalidatePolicy();
          state.rateCells.find(c=>c.planCode==='BB').amount=9999;
          throw Object.assign(new Error('stale_revision'),{status:409});
        }
        if(kind==='409'&&attempts===1){
          reprice(6000,9200);
          throw Object.assign(new Error('stale_revision'),{status:409});
        }
        state=apply(state,{...command,id:'TEST-BOOK',propertyId,at,date:day});
        return {id:'TEST-BOOK'};
      },onSaved:()=>saved++});
    function get(s){const el=document.querySelector(s);assert(el,s);return el;}
    function set(s,value){
      const el=get(s);assert(!el.disabled&&!el.readOnly,s);
      el.value=value;
      for(const e of ['input','change'])el.dispatchEvent(new window.Event(e,{bubbles:true}));
    }
    const amount=(i,d)=>{
      const v=get('[data-row="'+i+'"] [data-rate="'+d+'"]').value;
      return v===''?null:Number(v);
    };
    const nights=i=>[amount(i,day),amount(i,second)];
    const mode=['direct checkin','discount limit','invalid policy checkin'].includes(kind)?'checkin':'reserve';
    const submit=async()=>{
      const b=get(isHourly?'#hourly-reservation-form button:not([type=button])':'#reservation-form button[value='+mode+']');
      assert(!b.disabled);b.click();await new Promise(resolve=>setTimeout(resolve,0));
    };
    const pending=()=>{
      assert.equal(state.orders.length,0,'unreviewed price saved');
      assert.equal(saved,0);assert(composer.isOpen());
      assert(get('#reservation-error').textContent.trim(),'missing review message');
    };
    composer.open({day,end,resourceId:room.id});
    set('[data-field=guestFirst]','TEST');
    if(kind.startsWith('invalid policy')){
      const failed='[data-row="0"] ',other='[data-row="1"] ';
      const conflict=kind==='invalid policy 409';
      if(mode==='checkin')set('[data-person-field=name]','TEST occupant');
      if(kind==='invalid policy on open'){
        assert.deepEqual(nights(0),[null,null]);
        assert.notEqual(get(failed+'[role=alert]').textContent,'policy_input');
      }else{
        assert.deepEqual(nights(0),[60,70.25]);
        assert.match(get('#reservation-total').textContent,/130\.25/);
        if(conflict){
          state.ratePlans.push({...state.ratePlans[0],code:'BB',name:'TEST other'});
          state.rateCells.push(...state.rateCells.map(c=>({...c,planCode:'BB',amount:8050})));
          get('[data-command=add]').click();
          set(other+'[data-field=ratePlanCode]','BB');
        }else invalidatePolicy();
      }
      await submit();pending();
      assert.deepEqual(nights(0),[null,null]);
      assert.equal(get(failed+'[data-field=nightly]').value,'');
      assert(get(failed+'[data-field=nightly]').readOnly);
      assert.equal(get(failed+'[data-field=ratePlanCode]').value,'ALT');
      assert.equal(get(failed+'[data-stay-charge]').textContent,'—');
      assert(!document.querySelector(failed+'[data-plan-terms]'));
      assert.match(get('#reservation-total').textContent,/—$/);
      const warning=get(failed+'[role=alert]').textContent;
      assert.match(warning,/取消政策|cancellation policy|polisi pembatalan/i);
      assert.equal(get('#reservation-error').textContent,warning);
      policyWarnings.add(warning);
      if(conflict){
        assert.deepEqual(nights(1),[80.5,80.5]);
        assert.equal(get(other+'[data-stay-charge]').textContent,'161.00');
        assert(!document.querySelector(other+'[role=alert]'));
      }
      await submit();pending();
      assert.equal(attempts,conflict?1:0,'an invalid quote cannot fall back to a manual rate');
      state.ratePlans[0].cancellationPolicy={kind:'free'};
      state.rateCells.find(c=>c.planCode==='ALT').amount=7500;
      await submit();pending();
      assert.equal(attempts,conflict?1:0,'review the recovered quote before saving');
      assert.deepEqual(nights(0),[75,70.25]);
      assert.equal(get(failed+'[data-stay-charge]').textContent,'145.25');
      if(conflict)assert.deepEqual(nights(1),[99.99,80.5]);
      assert(!document.querySelector(failed+'[role=alert]'));
      if(mode==='checkin')assert.equal(get('[data-person-field=name]').value,'TEST occupant');
      await submit();
      assert.equal(saved,1);
      assert.equal(state.orders[0].status,mode==='checkin'?'checked_in':'confirmed');
      assert.equal(state.orders[0].cancellationPolicy.kind,'free');
      assert.equal(state.orders[0].ratePlanCode,'ALT');
      assert.deepEqual(state.orders.map(o=>folio(o).charge),conflict?[14525,18049]:[14525]);
      assert.deepEqual(errors,[]);continue;
    }
    if(kind.endsWith(' limit')){
      const bulk=kind==='bulk limit',discount=kind==='discount limit';
      const line=bulk?'[data-row="1"] ':'[data-row="0"] ';
      const reserve=()=>get('button[value=reserve]'),arrival=()=>get('button[value=checkin]');
      assert(!reserve().disabled&&!arrival().disabled);
      if(discount)set('[data-person-field=name]','TEST');
      else if(!bulk)set('[data-row="0"] [data-field=ratePlanCode]','ADD');
      else{
        get('[data-command=toggle-bulk]').click();
        set('[data-bulk=quantity]','1');set('[data-bulk=ratePlanCode]','ADD');
        assert.match(get('[data-bulk-stay-limit]').textContent,/1,000,000/);
        get('[data-command=bulk-multiple]').click();
        const field='[data-bulk-type="'+type.id+'"] ';
        set(field+'[data-bulk-field=quantity]','1');set(field+'[data-bulk-field=ratePlanCode]','ADD');
        assert.match(get('[data-bulk-stay-limit]').textContent,/1,000,000/);
        get('[data-command=bulk-stage]').click();
        assert(!document.querySelector('[data-row="2"]'));
      }
      const check=()=>{
        const warning=get('[data-stay-limit]');
        assert.equal(warning.dataset.stayLimit,bulk?'2':'1');
        assert.match(warning.textContent,/1,000,000/);
        stayWarnings.add(warning.textContent.replace(/\d/g,''));
        assert(reserve().disabled&&arrival().disabled);
        assert.equal(attempts,0);
      };
      if(!discount)check();
      get(line+'[data-command=extra]').click();
      set('[data-extra-line] [name=kind]','discount');
      set('[data-extra-line] [name=name]','TEST');
      set('[data-extra-line] [name=unitAmount]',discount?'130.26':'0.01');
      get('[data-item-apply]').click();
      check();
      set(line+'[data-extra-field=unitAmount]',discount?'130.25':'0.02');
      assert(!document.querySelector('[data-stay-limit]'));
      assert(!reserve().disabled&&!arrival().disabled);
      await submit();
      assert.equal(saved,1);
      assert.deepEqual(state.orders.map(o=>folio(o).charge),discount?[0]:bulk?[100000000,100000000]:[100000000]);
      assert.deepEqual(errors,[]);
    }else if(isHourly&&kind!=='hourly'){
      get('[data-command=booking-kind][data-kind=hourly]').click();
      const form=get('#hourly-reservation-form'),unit=kind.includes('unit');
      set('[name=guest]','TEST hour');set('[name=startTime]','10:00');
      set('[name=resourceId]',room.id);
      if(unit)set('[name=hours]','3');
      const field=get(unit?'[name=resourceId]':'[name=hours]');
      field.focus();
      field.value=unit?room.id:'3';
      field.dispatchEvent(new window.Event('input',{bubbles:true}));
      assert.match(get('[data-hourly-quote]').textContent,/25\.00/);
      // A tab restore may be silent, or followed by a deferred change on blur.
      field.value=unit?propertyId+'-R2':'8';
      assert(field.value);
      if(kind.endsWith('blur'))field.dispatchEvent(new window.Event('change',{bubbles:true}));
      field.blur();
      await submit();pending();
      assert.equal(attempts,0);
      assert.equal(get('#hourly-reservation-form'),form);
      hourlyWarnings.get(kind).add(get('#reservation-error').textContent.trim());
      assert.equal(get('[name=guest]').value,'TEST hour');
      assert.equal(get('[name=startTime]').value,'10:00');
      assert.equal(get('[name=hours]').value,unit?'3':'8');
      assert.equal(get('[name=resourceId]').value,unit?propertyId+'-R2':room.id);
      assert.match(get('[data-hourly-quote]').textContent,unit?/25\.00/:/35\.00/);
      await submit();
      assert.equal(attempts,1);assert.equal(saved,1);
      assert.equal(state.orders.length,1);
      assert.equal(state.orders[0].resourceId,unit?propertyId+'-R2':room.id);
      assert.equal(state.orders[0].hourly.hours,unit?3:8);
      assert.equal(folio(state.orders[0]).charge,unit?2500:3500);
    }else if(kind==='hourly'){
      get('[data-command=booking-kind][data-kind=hourly]').click();
      set('[name=guest]','TEST hour');set('[name=hours]','3');
      set('[name=startTime]','10:00');
      assert.match(get('[data-hourly-quote]').textContent,/25\.00/);
      hourly(3000,planId);
      await submit();pending();
      assert.equal(attempts,0);
      assert.equal(get('[name=guest]').value,'TEST hour');
      assert.equal(get('[name=hours]').value,'3');
      assert.equal(get('[name=startTime]').value,'10:00');
      assert.match(get('[data-hourly-quote]').textContent,/35\.00/);
      await submit();
      assert.equal(attempts,1);assert.equal(saved,1);
      assert.equal(folio(state.orders[0]).charge,3500);
    }else{
      assert.deepEqual(nights(0),[60,70.25]);
      assert.match(get('#reservation-total').textContent,/130\.25/);
      if(kind==='manual'){
        get('[data-command=add]').click();
        set('[data-row="1"] [data-field=ratePlanCode]','');
        set('[data-row="1"] [data-field=nightly]','80');
        set('[data-row="1"] [data-rate="'+second+'"]','85.01');
        assert.match(get('#reservation-total').textContent,/295\.26/);
      }
      if(mode==='checkin')set('[data-person-field=name]','TEST occupant');
      if(kind==='two plans'){
        state.ratePlans.push({...state.ratePlans[0],code:'BB',name:'TEST other',defaultAmount:8050});
        state.rateCells.push(...state.rateCells.map(c=>({...c,planCode:'BB',amount:8050})));
        get('[data-command=add]').click();
        set('[data-row="1"] [data-field=ratePlanCode]','BB');
        assert.deepEqual(nights(1),[80.5,80.5]);
        state.ratePlans[0].archived=true;
        state.rateCells.find(c=>c.planCode==='BB').amount=9999;
        await submit();pending();
        assert.deepEqual(nights(1),[80.5,80.5],'a disabled plan must not silently adopt another price');
        set('[data-row="0"] [data-field=ratePlanCode]','');
        set('[data-row="0"] [data-field=nightly]','45.15');
        await submit();pending();assert.deepEqual(nights(1),[99.99,80.5]);
        assert.equal(attempts,0);await submit();assert.equal(saved,1);
        assert.deepEqual(state.orders.map(o=>folio(o).charge),[9030,18049]);continue;
      }
      if(kind==='compare nightly'){
        reprice(6000,9200);
        get('[data-daily-prices]').click();
        assert.equal(Number(get('[data-daily-price="'+second+'"]').value),70.25);
        assert.equal(document.querySelectorAll('[data-daily-reference]')[1].textContent,'92.00');
        get('[data-daily-close]').click();await submit();pending();
        assert.deepEqual(nights(0),[60,92]);assert.equal(attempts,0);continue;
      }
      if(kind==='archived'||kind==='unmapped'){
        if(kind==='archived')state.ratePlans[0].archived=true;
        else state.ratePlans[0].roomTypeIds=[];
        await submit();pending();
        const selector='[data-row="0"] [data-field=ratePlanCode]',plan=get(selector);
        assert.equal(plan.value,'ALT','visibly retain the unavailable plan until explicitly changed');
        assert(plan.selectedOptions[0].disabled);
        assert(get('[data-row="0"] [data-field=nightly]').readOnly);
        assert.equal(attempts,0);
        set(selector,'');
        assert(!get('[data-row="0"] [data-field=nightly]').readOnly);
        set('[data-row="0"] [data-field=nightly]','45.15');
        await submit();assert.equal(saved,1);
        assert.equal(folio(state.orders[0]).charge,9030);
        assert(!state.orders[0].ratePlanCode);
        assert.deepEqual(errors,[]);continue;
      }
      if(withBreakfast||kind==='cancellation'){
        const terms=()=>get('[data-plan-terms]').textContent;
        const before=terms();
        if(withBreakfast)assert.match(before,/TEST breakfast/);
        if(kind==='stopped meal')state=apply(state,{...mealFields,id:'STOP',entryId:mealId,active:false});
        else if(kind==='meal change')state.ratePlans[0].inclusions[0].quantity=3;
        else state.ratePlans[0].cancellationPolicy={kind:'partial',percent:2750};
        get('[data-command=booking-kind][data-kind=individual]').click();
        await submit();pending();assert.equal(attempts,0);
        if(kind==='stopped meal'){
          assert.equal(get('#reservation-error').textContent,t('rate_meal_unavailable'));
          assert.notEqual(t('rate_meal_unavailable'),'rate_meal_unavailable');continue;
        }
        assert.notEqual(terms(),before);
        assert.match(terms(),withBreakfast?/3/:/27\.5%/);
        assert.deepEqual(nights(0),[60,70.25]);
        await submit();assert.equal(saved,1);
        if(withBreakfast)assert.equal(state.orders[0].planInclusions[0].quantity,3);
        else assert.equal(state.orders[0].cancellationPolicy.percent,2750);
        assert.deepEqual(errors,[]);continue;
      }
      const swapped=['swapped nights','redisplay','count edit'].includes(kind),closed=kind==='closed';
      if(kind!=='409')reprice(swapped?7025:6000,swapped?6000:9200,closed?'closed':'open');
      if(kind==='contact edit')set('[data-field=phone]','0000123');
      if(kind==='redisplay')get('[data-command=booking-kind][data-kind=individual]').click();
      if(kind==='count edit')set('[data-field=adults]','2');
      await submit();pending();
      if(kind==='409'){
        // A conflict can refresh the price as part of rejecting the request,
        // or require one more review click before the updated price is shown.
        if(nights(0)[1]!==92){await submit();pending();}
      }
      assert.equal(attempts,kind==='409'?1:0,'draft must be checked before sending');
      assert.equal(get('[data-field=guestFirst]').value,'TEST');
      if(kind==='contact edit')assert.equal(get('[data-field=phone]').value,'0000123');
      if(mode==='checkin')assert.equal(get('[data-person-field=name]').value,'TEST occupant');
      if(closed){
        assert.match(get('#reservation-error').textContent,new RegExp(t('rate_closed'),'i'));
        await submit();pending();assert.equal(attempts,0);
      }else{
        const expected=swapped?[70.25,60]:[60,92];
        assert.deepEqual(nights(0),expected);
        assert.equal(get('[data-row="0"] [data-stay-charge]').textContent,swapped?'130.25':'152.00');
        assert(get('#reservation-total').textContent.includes(kind==='manual'?'317.01':swapped?'130.25':'152.00'));
        if(kind==='manual')assert.deepEqual(nights(1),[80,85.01]);
        await submit();
        assert.equal(saved,1);assert.equal(attempts,kind==='409'?2:1);assert(!composer.isOpen());
        assert.equal(state.orders[0].status,mode==='checkin'?'checked_in':'confirmed');
        if(kind==='contact edit')assert.equal(state.orders[0].phone,'0000123');
        const totals=state.orders.map(o=>o.nightlyRates.map(r=>r.amount));
        const expectedRows=[expected.map(n=>Math.round(n*100))];
        if(kind==='manual')expectedRows.push([8000,8501]);
        assert.deepEqual(totals,expectedRows);
      }
    }
    assert.deepEqual(errors,[]);
  }catch(e){failures.push(lang+' '+kind+': '+e.message.slice(0,140));}
  finally{dom.window.close();}
}
assert.deepEqual(failures,[]);
assert.equal(policyWarnings.size,3,'invalid policy warning must be localized');
assert.equal(stayWarnings.size,3,'localised limits per stay');
for(const messages of hourlyWarnings.values())assert.equal(messages.size,3,'hourly restoration warning must be localized');
console.log('PASS draft price review (zh/en/ms)',cases.length*3,'scenarios including stale rates, changed terms and detached plans');
