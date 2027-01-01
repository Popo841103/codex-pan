// Use only synthetic in-memory state and local app controls.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {seed,apply} from '../src/demo-store.js';
const {JSDOM,VirtualConsole}=await import(pathToFileURL(resolve(process.argv[2])).href);
const propertyId='TEST-KL',key='cohub-pms-demo-v1';
let state=seed(),seq=0;
function send(type,fields){state=apply(state,{propertyId,id:'TEST-policy-'+(++seq),at:'2028-02-02T02:00:00Z',type,...fields});}
const roomTypeIds=[state.roomTypes.find(r=>r.propertyId===propertyId).id];
const meal={kind:'meal',name:'TEST retired meal',unitAmount:1200,pricingMethod:'person'};
send('directory_entry_save',{...meal,active:true});
const mealId=state.directoryHistory.at(-1).entryId,inclusions=[{mealId,quantity:2,per:'room'}];
const policies={
  PART:{kind:'partial',percent:2500,basis:'total'},
  FLEX:{kind:'flexible',percent:3000,basis:'firstNight',days:2,time:'15:00'},
  CENT:{kind:'partial',percent:2550,basis:'total'},
};
for(const [code,cancellationPolicy] of Object.entries(policies)){
  send('rate_plan_save',{code,name:'TEST '+code,roomTypeIds,cancellationPolicy});
  send('rate_plan_update',{planCode:code,name:'TEST '+code,roomTypeIds,inclusions});
}
send('directory_entry_save',{...meal,entryId:mealId,active:false});
for(const code of ['AA','BB'])send('rate_plan_save',{code,name:'Standard <TEST>',roomTypeIds,cancellationPolicy:policies.PART});
const errors=[],originalFetch=globalThis.fetch,fixture=JSON.stringify(state);
const {window}=new JSDOM(readFileSync(new URL('../web/index.html',import.meta.url),'utf8'),{
  url:'https://test.invalid/web/',runScripts:'outside-only',virtualConsole:new VirtualConsole().on('jsdomError',e=>errors.push(e))});
const style=window.document.createElement('style');
style.textContent=readFileSync(new URL('../web/style.css',import.meta.url),'utf8');
window.document.head.appendChild(style);
window.HTMLDialogElement.prototype.showModal=function(){this.open=true;};
window.HTMLDialogElement.prototype.close=function(){this.open=false;};
Object.assign(globalThis,{window,document:window.document,localStorage:window.localStorage,FormData:window.FormData,innerWidth:1440,innerHeight:940});
localStorage.setItem(key,fixture);
globalThis.fetch=async path=>{assert.equal(path,'/api/mode');return new Response('',{status:404});};
const get=s=>{const el=document.querySelector(s);assert(el,s);return el;};
const set=(s,v)=>{const el=get(s);el.value=v;el.dispatchEvent(new window.Event('change',{bubbles:true}));};
try{
  await import('../web/app.js');
  for(let i=0;i<250&&!document.querySelector('[data-home-queue=created]');i++)await new Promise(r=>setTimeout(r,10));
  get('#global-nav [data-view=resourcesSettings]').click();
  get('#nav [data-view=ratePlans]').click();
  const read=code=>JSON.parse(localStorage.getItem(key)).ratePlans.find(p=>p.code===code);
  const button=code=>get('[data-plan-edit="'+code+'"]');
  const submit=async form=>{
    assert(form.checkValidity(),[...form.elements].filter(x=>!x.validity.valid).map(x=>x.name+' invalid').join(', '));
    await form.onsubmit({preventDefault(){},target:form});
    assert.equal(get('#utility-error').textContent,'');
  };
  const failures=[];
  const check=(test,desc)=>{if(!test)failures.push(desc);};
  for(const [lang,first,total,free] of [['zh',/首晚/,/总房费/,/免费/],['en',/first night/i,/total room/i,/free/i],['ms',/malam pertama/i,/jumlah caj bilik/i,/percuma/i]]){
    set('#language',lang);
    for(const [code,policy] of Object.entries(policies)){
      const tag=lang+' '+code,pct=String(policy.percent/100)+'%',flex=code==='FLEX';
      const summary=text=>text.includes(pct)&&(flex?first.test(text)&&free.test(text)&&text.includes('15:00')&&text.includes('2'):total.test(text));
      check(summary(button(code).closest('tr').cells[5].textContent),tag+' list');
      button(code).click();
      const form=get('#plan-edit'),fields=form.elements;
      check(summary(get('#pol-preview').textContent),tag+' preview');
      check(fields.incMeal.value===mealId,tag+' inactive meal selection');
      get('#inc-add').click();
      assert(![...get('#inc-rows .inc-row:last-child select').options].some(o=>o.value===mealId));
      fields.name.value=tag;
      if(!form.checkValidity()){
        failures.push(tag+' invalid form, polPct.stepMismatch='+fields.polPct.validity.stepMismatch);
        get('#utility-close').click();
        continue;
      }
      await submit(form);
      const saved=read(code);
      assert.equal(saved.name,tag);
      check(saved.cancellationPolicy.kind===policy.kind&&Object.entries(policy).every(([k,v])=>saved.cancellationPolicy[k]===v),tag+' changed to '+JSON.stringify(saved.cancellationPolicy));
      check(saved.inclusions.length===1&&saved.inclusions[0].mealId===mealId&&saved.inclusions[0].quantity===2&&saved.inclusions[0].per==='room',tag+' lost inactive meal');
    }
  }
  assert.deepEqual(failures,[]);
  for(const [lang,first,total] of [['zh',/首晚/,/总房费/],['en',/first night/i,/total room/i],['ms',/malam pertama/i,/jumlah caj bilik/i]]){
    set('#language',lang);
    get('[data-rates-open]').click();
    const form=get('#rate-plan-form'),code='P'+lang.toUpperCase();
    form.elements.code.value=code;form.elements.name.value='TEST creation '+lang;
    const change=(field,value)=>set('#rate-plan-form [name=policy'+field+']',value);
    change('Kind','flexible');change('Percent','25.50');change('Days','3');change('Time','09:15');change('Basis','firstNight');
    const preview=get('#policy-preview').textContent;
    assert.match(preview,first);assert.match(preview,/09:15/);assert.match(preview,/25\.5%/);
    await submit(form);
    const expected={kind:'flexible',percent:2550,days:3,time:'09:15',basis:'firstNight'};
    assert.deepEqual(read(code).cancellationPolicy,expected);
    const derived=get('#rate-plan-form');
    derived.elements.code.value=code+'D';derived.elements.name.value='TEST inherited';
    set('#rate-plan-form [name=parentCode]',code);
    assert.match(get('#policy-preview').textContent,first);
    const parent=derived.elements.parentCode;
    const before=localStorage.getItem(key);
    parent.value='BB'; // silently changing the base would also change the cancellation terms
    await derived.onsubmit({preventDefault(){},target:derived});
    assert(localStorage.getItem(key)===before,'silently restored parent saved');
    assert.match(get('#utility-error').textContent,{zh:/重新核对/,en:/review/i,ms:/semak/i}[lang]);
    assert.equal(parent.querySelector('[value=AA]').textContent,'Standard <TEST> · AA');
    assert.equal(parent.querySelector('[value=BB]').textContent,'Standard <TEST> · BB');
    await derived.onsubmit({preventDefault(){},target:derived});
    assert(localStorage.getItem(key)===before,'retry without an explicit choice must not create a plan');
    assert.equal(derived.elements.code.value,code+'D');
    set('#rate-plan-form [name=parentCode]',code);
    assert.match(get('#policy-preview').textContent,first);
    await submit(derived);
    assert.deepEqual(read(code+'D').cancellationPolicy,expected);
    get('#utility-close').click();
    button(code).click();
    const edit=get('#plan-edit');
    set('#plan-edit [name=polPct]','100.01');assert(!edit.checkValidity());
    set('#plan-edit [name=polPct]','10.257');assert(!edit.checkValidity());
    set('#plan-edit [name=polPct]','.5');
    assert(edit.checkValidity());
    assert.match(get('#pol-preview').textContent,/0\.5%/);
    set('#plan-edit [name=polPct]','10.25');
    set('#plan-edit [name=polTime]','');assert(!edit.checkValidity());
    set('#plan-edit [name=polTime]','19:20');
    set('#plan-edit [name=polBasis]','total');
    assert.match(get('#pol-preview').textContent,total);
    await submit(edit);
    assert.deepEqual(read(code).cancellationPolicy,{...expected,time:'19:20',percent:1025,basis:'total'});
    assert.deepEqual(read(code+'D').cancellationPolicy,expected);
    button(code).click();
    set('#plan-edit [name=polKind]','partial');
    assert(get('#plan-edit [name=polTime]').disabled);
    const timeLabel=get('#plan-edit [name=polTime]').closest('label');
    assert.equal(window.getComputedStyle(timeLabel).display,'none');
    await submit(get('#plan-edit'));
    assert.deepEqual(read(code).cancellationPolicy,{kind:'partial',percent:1025,basis:'total'});
  }
  assert.deepEqual(errors,[]);
  console.log('PASS zh/en/ms rate policy create, inherit, preview, list, rename, edit, retired meals and percentage precision');
}finally{globalThis.fetch=originalFetch;window.close();}
