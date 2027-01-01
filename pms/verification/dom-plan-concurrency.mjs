// node pms/verification/dom-plan-concurrency.mjs <jsdom/lib/api.js>
// No sockets. Two synthetic managers share an in-memory Store, one uses the real desk DOM.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {Store} from '../server/store.js';

if(!process.argv[2])throw Error('Supply the jsdom module path.');
const {JSDOM,VirtualConsole}=await import(pathToFileURL(process.argv[2]).href);
const store=new Store(':memory:');
store.seedTestProperties();
const propertyId='TEST-KL';
const manager=username=>store.createUser({username,password:randomUUID(),role:'admin',propertyIds:[propertyId]});
const first=manager('TEST-first'),second=manager('TEST-second');
const read=()=>store.read(second),revision=()=>read().revisions[propertyId];
const write=(type,fields)=>store.command(second,{key:randomUUID(),expectedRevision:revision(),command:{type,propertyId,...fields}});
const type=id=>read().resources.find(r=>r.productId===id&&r.propertyId===propertyId).roomTypeId;
const room=type('room'),bed=type('bed');
const plan=code=>read().ratePlans.find(p=>p.code===code);
for(const code of ['WK','ARC'])write('rate_plan_save',{code,name:'TEST '+code,roomTypeIds:[room]});
for(const code of ['AA','BB'])write('rate_plan_save',{code,name:'Standard <TEST>',roomTypeIds:[room]});
const before=read(),attempts=[],errors=[],originalFetch=globalThis.fetch;
const {window}=new JSDOM(readFileSync(new URL('../web/index.html',import.meta.url),'utf8'),{
  url:'https://test.invalid/web/',runScripts:'outside-only',virtualConsole:new VirtualConsole().on('jsdomError',e=>errors.push(e))
});
window.HTMLDialogElement.prototype.showModal=function(){this.open=true;};
window.HTMLDialogElement.prototype.close=function(){this.open=false;};
window.confirm=()=>true;
Object.assign(globalThis,{window,document:window.document,FormData:window.FormData,localStorage:window.localStorage,
  location:window.location,history:window.history,confirm:window.confirm});
globalThis.fetch=async(path,options={})=>{
  if(path==='/api/mode')return Response.json({mode:'shared-development'});
  if(path==='/api/session')return Response.json({user:store.publicUser(first)});
  if(path==='/api/state')return Response.json(store.read(first));
  if(path==='/api/commands'){
    const envelope=JSON.parse(options.body);
    const event={type:envelope.command.type,revision:envelope.expectedRevision};
    attempts.push(event);
    try{return Response.json(store.command(first,envelope));}
    catch(e){
      if(!e.status)throw e;
      event.error=e.message;event.status=e.status;
      return Response.json({error:e.message},{status:e.status});
    }
  }
  return Response.json({},{status:404});
};
const get=s=>{const el=document.querySelector(s);assert(el,s);return el;};
const dialog=()=>get('#utility-dialog');
const close=()=>{if(dialog().open)get('#utility-close').click();};
const click=async button=>{button.click();await new Promise(resolve=>setTimeout(resolve,0));};
const failures=[];
async function scenario(name,run){
  try{await run();}
  catch(error){failures.push(name+' — '+error.message);}
  finally{close();}
}

async function conflict(form,button,code,type){
  const old=revision(),count=attempts.length;
  write('rate_plan_update',{planCode:code,name:'TEST second '+code,roomTypeIds:[room,bed]});
  const latest=plan(code);
  assert.deepEqual(new Set(latest.roomTypeIds),new Set([room,bed]));
  await click(button);
  assert.equal(attempts.length,count+1);
  assert.deepEqual(attempts.at(-1),{type,revision:old,status:409,error:'stale_revision'});
  assert.deepEqual(plan(code),latest);
  const retired=!form.isConnected||!dialog().open||button.disabled;
  // A second click on the *old* control must never attach the refreshed revision to stale data.
  await click(button);
  assert.equal(attempts.length,count+1,'Old '+code+' control submitted twice. Current plan: '+JSON.stringify(plan(code)));
  assert(retired,'Stale form still appears editable');
  assert.deepEqual(plan(code),latest);
  assert.equal(revision(),old+1);
  close();
}

try{
  await import('../web/app.js');
  get('[data-property="TEST-KL"]').click();
  get('#global-nav [data-view=resourcesSettings]').click();
  get('#nav [data-view=ratePlans]').click();
  await scenario('Edit conflict',async()=>{
    const edit=()=>{get('[data-plan-edit=WK]').click();return get('#plan-edit');};
    const form=edit();
    form.elements.name.value='TEST first rename';
    await conflict(form,form.querySelector('button.primary'),'WK','rate_plan_update');
    const fresh=edit();
    assert.notEqual(fresh,form);
    assert.equal(fresh.elements.name.value,'TEST second WK');
    assert.deepEqual(new Set(new FormData(fresh).getAll('roomTypeIds')),new Set([room,bed]));
    fresh.elements.name.value='TEST first reviewed';
    const rev=revision();
    await click(fresh.querySelector('button.primary'));
    assert.equal(revision(),rev+1);
    assert.equal(plan('WK').name,'TEST first reviewed');
    assert.deepEqual(new Set(plan('WK').roomTypeIds),new Set([room,bed]));
  });
  await scenario('Archive conflict',async()=>{
    get('[data-rates-open]').click();
    const form=get('#rate-archive-form');
    form.elements.planCode.value='ARC';
    form.elements.planCode.dispatchEvent(new window.Event('change',{bubbles:true}));
    form.elements.confirmed.click();
    await conflict(form,form.querySelector('button'),'ARC','rate_plan_archive');
    get('[data-rates-open]').click();
    const fresh=get('#rate-archive-form');
    assert(!fresh.elements.confirmed.checked);
    assert.equal(fresh.querySelector('option[value=ARC]').textContent,'TEST second ARC · ARC');
    assert(!plan('ARC').archived);
  });
  await scenario('Same-name archive choices',async()=>{
    get('[data-rates-open]').click();
    const select=get('#rate-archive-form [name=planCode]');
    for(const code of ['AA','BB'])assert.equal(select.querySelector('[value='+code+']').textContent,'Standard <TEST> · '+code);
  });
  await scenario('Restored selection cannot archive the wrong plan',async()=>{
    const rev=revision(),count=attempts.length;
    for(const [lang,warning] of [['zh',/重新核对/],['en',/review/i],['ms',/semak/i]]){
      const change=el=>el.dispatchEvent(new window.Event('change',{bubbles:true}));
      get('#language').value=lang;change(get('#language'));
      get('[data-rates-open]').click();
      const form=get('#rate-archive-form'),{planCode,confirmed}=form.elements,button=form.querySelector('button');
      planCode.value='AA';change(planCode);confirmed.click();
      assert(confirmed.checked);
      planCode.value='BB'; // browser restores a different value without input/change
      await click(button);
      assert.equal(attempts.length,count);
      assert.equal(revision(),rev);
      assert(!confirmed.checked&&!plan('AA').archived&&!plan('BB').archived);
      assert.match(get('#utility-error').textContent,warning);
      planCode.value='AA';change(planCode);confirmed.click();
      planCode.value='BB';planCode.dispatchEvent(new window.Event('input',{bubbles:true}));
      assert(!confirmed.checked);
      confirmed.checked=true; // a checkbox restored without an operator confirmation
      await click(button);
      assert.equal(attempts.length,count);
      assert(!confirmed.checked);
      if(lang==='ms'){
        planCode.value='AA';change(planCode);confirmed.click();
        await click(button);
        assert.equal(attempts.length,count+1);
        assert.equal(revision(),rev+1);
        assert(plan('AA').archived&&!plan('BB').archived);
      }
      close();
    }
  });
  await scenario('Permission revoked after batch confirmation',async()=>{
    get('#global-nav [data-view=calendar]').click();
    get('#nav [data-view=rates]').click();
    get('[data-rate-batch-open]').click();
    const form=get('#rate-bulk-form');
    form.querySelector('[data-rate-all]').click();
    for(const [name,value] of [['from','2028-01-01'],['to','2028-01-02'],['amount','234']]){
      form.elements[name].value=value;
      form.elements[name].dispatchEvent(new window.Event('input',{bubbles:true}));
    }
    form.elements.confirmed.click();
    const button=form.querySelector('[data-apply-rates]');
    assert(!button.disabled);
    const rev=revision();
    write('member_save',{username:first.username,propertyRoles:{[propertyId]:'viewer'}});
    await click(button);
    assert.deepEqual(attempts.at(-1),{type:'rates_bulk_update',revision:rev,status:403,error:'forbidden'});
    assert.equal(revision(),rev);
    assert.deepEqual(read().rateChanges,before.rateChanges);
    assert(!dialog().open);
    assert.match(get('#message').textContent,/权限|未保存|not permitted|not saved|tidak dibenarkan|tidak disimpan/i);
  });
  assert.deepEqual(errors,[]);
  for(const key of ['orders','blocks','resources','businessDates','rateChanges'])assert.deepEqual(read()[key],before[key]);
  assert.deepEqual(failures,[]);
  console.log('Plan concurrency passed: stale edit and archive retired, reviewed rename kept the new bed, revoked batch visibly refused.');
}finally{
  globalThis.fetch=originalFetch;
  window.close();
  store.close();
}
