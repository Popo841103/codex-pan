// node pms/verification/dom-rate-conflict.mjs <jsdom/lib/api.js>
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
const manager=username=>store.createUser({username,password:randomUUID(),role:'admin',propertyIds:[propertyId,'TEST-PG']});
const first=manager('TEST-first'),second=manager('TEST-second');
const read=()=>store.read(second),revision=()=>read().revisions[propertyId];
const write=(type,fields)=>store.command(second,{key:randomUUID(),expectedRevision:revision(),command:{type,propertyId,...fields}});
const room=read().resources.find(r=>r.productId==='room'&&r.propertyId===propertyId).roomTypeId;
for(const code of ['WK','ARC'])write('rate_plan_save',{code,name:'TEST '+code,roomTypeIds:[room]});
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

const dates=['2028-02-28','2028-02-29','2028-03-01'];
const ranges=[{from:dates[0],to:dates[1]},{from:dates[1],to:dates[2]}];
const postRates=amount=>write('rates_bulk_update',{
  planCode:'WK',roomTypeIds:[room],ranges,weekdays:[1,2,3,4,5,6,7],amount,sale:'open'
});
function set(form,key,value){
  const input=form.elements[key];input.value=value;
  for(const type of ['input','change'])input.dispatchEvent(new window.Event(type,{bubbles:true}));
}
function change(input,value){
  input.value=value;
  input.dispatchEvent(new window.Event('change',{bubbles:true}));
}
const calendarPrice=(root,day)=>Number(get(root+' [data-rate-plan=WK] [data-rate-cell="'+day+'"] strong').textContent.replace(/\D/g,''));
function prepareManager(){
  get('#rate-plan-form [name=code]').value='DRAFT';
  change(get('#utility-body [data-rate-type-filter]'),room);
  change(get('#utility-body [data-rate-plan-search]'),'WK');
  change(get('#utility-body [data-rate-view]'),'restrictions');
  get('#utility-body [data-rate-multi]').click();
  get('#utility-body [data-rate-plan=WK] [data-rate-cell="'+dates[1]+'"] [data-rate-select]').click();
  get('#utility-body .rate-calendar .table-wrap').scrollLeft=90;
}
function checkManager(lang,previous,current){
  for(const date of dates){
    assert.equal(calendarPrice('#content',date),current);
    assert.equal(calendarPrice('#utility-body',date),current,'dialog calendar still has old price for '+date);
  }
  const table=[...document.querySelectorAll('#utility-body table')].at(-1);
  assert.equal(table.tHead.rows[0].cells[3].textContent,{zh:'新值',en:'After',ms:'Selepas'}[lang]);
  const rows=[...table.tBodies[0].rows];
  assert.deepEqual(rows.slice(0,3).map(r=>r.cells[0].textContent),[...dates].reverse());
  for(const row of rows.slice(0,3)){
    assert(row.cells[2].textContent.includes('MYR '+(previous/100).toFixed(2)));
    assert(row.cells[3].textContent.includes('MYR '+(current/100).toFixed(2)));
  }
  assert(!table.textContent.includes('999.98'),'history from another hotel');
  assert.equal(get('#rate-plan-form [name=code]').value,'DRAFT');
  assert.equal(get('#utility-body [data-rate-type-filter]').value,room);
  assert.equal(get('#utility-body [data-rate-plan-search]').value,'WK');
  assert(get('#utility-body [data-rate-plan=ARC]').hidden);
  assert.equal(get('#utility-body [data-rate-view]').value,'restrictions');
  assert(!get('#utility-body [data-rate-plan=WK] [data-rate-restrictions]').hidden);
  assert(get('#utility-body [data-rate-plan=WK] [data-rate-cell="'+dates[1]+'"] [data-rate-select]').checked);
  assert.equal(get('#utility-body .rate-calendar .table-wrap').scrollLeft,90);
}
function fill(base){
  const form=get('#rate-bulk-form');
  const chosen=[...form.querySelectorAll('[data-rate-target]')].find(t=>t.closest('[data-plan-choice]').textContent.includes('WK'));
  chosen.click();
  form.querySelector('[data-add-rate-range]').click();
  for(const [key,value] of [['from',dates[0]],['to',dates[1]],['extraFrom',dates[1]],['extraTo',dates[2]],
    ['priceMode','delta'],['amount','4.25']])set(form,key,value);
  const rows=Array.from(form.querySelectorAll('[data-rate-preview] tbody tr'));
  assert.deepEqual(rows.map(r=>r.cells[1].textContent),dates);
  const cents=cell=>Number(cell.textContent.replace(/\D/g,''));
  assert(rows.every(r=>cents(r.cells[2])===base&&cents(r.cells[3])===base+425));
  form.elements.confirmed.click();
  const submit=form.querySelector('[data-apply-rates]');
  assert(!submit.disabled);
  return [form,submit];
}
const warnings={
  zh:'数据已更新，请重新打开并核对。',
  en:'Data changed. Reopen and review.',
  ms:'Data berubah. Buka semula dan semak.'
};
try{
  let base=6000;
  postRates(base);
  const pg='TEST-PG',other=read().resources.find(r=>r.productId==='room'&&r.propertyId===pg).roomTypeId;
  const otherWrite=command=>store.command(second,{key:randomUUID(),expectedRevision:read().revisions[pg],command:{propertyId:pg,...command}});
  otherWrite({type:'rate_plan_save',code:'WK',name:'TEST other',roomTypeIds:[other]});
  otherWrite({type:'rates_bulk_update',planCode:'WK',roomTypeIds:[other],ranges,weekdays:[1,2,3,4,5,6,7],amount:99998});
  await import('../web/app.js');
  get('[data-property="TEST-KL"]').click();
  for(const [lang,text] of Object.entries(warnings)){
    get('#language').value=lang;
    get('#language').dispatchEvent(new window.Event('change',{bubbles:true}));
    get('#global-nav [data-view=calendar]').click();
    get('#nav [data-view=rates]').click();
    change(get('#rate-page-date'),dates[0]);
    for(const open of ['[data-rate-batch-open]','[data-rates-open]']){
      get(open).click();
      const [form,button]=fill(base);
      const inline=open==='[data-rates-open]',previous=base;
      if(inline)prepareManager();
      const old=revision(),count=attempts.length;
      // A second manager changes the same three dates after the first review.
      base=12000+old;
      postRates(base);
      const after=read();
      await click(button);
      assert.deepEqual(attempts.at(-1),{type:'rates_bulk_update',revision:old,status:409,error:'stale_revision'});
      assert.equal(attempts.length,count+1);
      assert(button.disabled&&!form.elements.confirmed.checked&&form.elements.confirmed.disabled);
      const preview=form.querySelector('[data-rate-preview]');
      assert(!preview.querySelector('table'));
      assert.equal(preview.textContent.trim(),text,'Show the conflict once, even when refreshing the preview also fails');
      assert.equal(preview.querySelector('[role=alert]')?.textContent,text);
      assert.equal(get('#rate-bulk-form'),form,'do not replace the stale draft');
      assert.equal(form.elements.amount.value,'4.25');
      assert.equal(form.elements.extraFrom.value,dates[1]);
      assert.equal(form.elements.extraTo.value,dates[2]);
      assert.equal(form.querySelector('[data-rate-current]').textContent.trim(),'—');
      if(inline)checkManager(lang,previous,base);
      else assert(!dialog().querySelector('.rate-calendar'));
      set(form,'amount','55.25');
      form.elements.confirmed.click();
      assert(button.disabled);
      await click(button);
      form.requestSubmit();
      await new Promise(done=>setTimeout(done,0));
      assert.equal(attempts.length,count+1);
      assert.deepEqual(read(),after);
      close();

      // Only a new preview may use the latest revision and the new base amount.
      get(open).click();
      const [fresh,apply]=fill(base);
      assert.notEqual(fresh,form);
      await click(apply);
      assert.equal(attempts.length,count+2);
      assert.deepEqual(attempts.at(-1),{type:'rates_bulk_update',revision:old+1});
      assert.equal(revision(),old+2);
      const local=r=>r.propertyId===propertyId;
      const last=read().rateChanges.filter(local).slice(after.rateChanges.filter(local).length);
      assert.deepEqual(last.map(r=>r.after.date),dates);
      assert.equal(new Set(last.map(r=>r.batchId)).size,1);
      assert(last.every(r=>r.after.planCode==='WK'&&r.after.roomTypeId===room&&r.before.amount===base&&r.after.amount===base+425));
      base+=425;
      close();
    }
  }
  assert.deepEqual(errors,[]);
  for(const k of ['orders','blocks','resources','businessDates'])assert.deepEqual(read()[k],before[k]);
  console.log('PASS rate conflict: zh/en/ms, two entry points, one 409 alert, retained draft, refreshed scoped calendar and history, overlapping days and fresh delta preview.');
}finally{
  globalThis.fetch=originalFetch;
  window.close();
  store.close();
}
