// node verification/dom-hourly-boundary.mjs <path to jsdom/lib/api.js>
// Synthetic, offline, read-only UI walkthrough. No audit or cashier action is clicked.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {apply,directoryEntries,seed} from '../src/demo-store.js';

const {JSDOM,VirtualConsole}=await import(pathToFileURL(resolve(process.argv[2])).href);
const day='2028-02-29',next='2028-03-01',propertyId='TEST-KL',key='cohub-pms-demo-v1';
let state=seed();
const send=(type,id,fields={})=>{
  state=apply(state,{type,id,propertyId,date:day,at:day+'T03:00:00Z',actor:'TEST desk',...fields});
};
send('business_date_init','TEST-opening');
const roomTypeId=state.resources.find(r=>r.id==='TEST-KL-R1').roomTypeId;
send('directory_entry_save','TEST-clock',{kind:'hourly',name:'TEST two hours',roomTypeId,
  minHours:1,maxHours:4,unitHours:1,baseAmount:4000,unitAmount:1500});
const hourlyId=directoryEntries(state,propertyId,'hourly')[0].entryId;
const left='TEST-left',due='TEST-due',night='TEST-night';
for(const [id,resourceId,startTime] of [[left,'TEST-KL-R1','09:00'],[due,'TEST-KL-R2','10:00']]){
  send('create_hourly',id,{resourceId,guest:id,hourlyId,usageDate:day,startTime,hours:2});
  send('checkin',id+'-arrival',{orderId:id});
  assert.equal(state.orders.find(o=>o.id===id).end,next,'exclusive inventory boundary');
}
send('payment','TEST-receipt',{orderId:left,kind:'payment',method:'cash',amount:5500});
send('checkout','TEST-departure',{orderId:left});
send('create',night,{guest:night,resourceId:'TEST-KL-R3',productId:'room',gender:'any',source:'direct',
  start:day,end:next,nightly:12000});
send('checkin','TEST-overnight',{orderId:night});
send('create','TEST-next',{guest:'TEST-next',resourceId:'TEST-KL-R3',productId:'room',gender:'any',
  source:'direct',start:next,end:'2028-03-02',nightly:10000});

const errors=[],requests=[],originalFetch=globalThis.fetch,fixture=JSON.stringify(state);
const {window}=new JSDOM(readFileSync(new URL('../web/index.html',import.meta.url),'utf8'),{
  url:'https://test.invalid/web/',runScripts:'outside-only',
  virtualConsole:new VirtualConsole().on('jsdomError',err=>errors.push(err.message))});
window.HTMLDialogElement.prototype.showModal=function(){this.open=true;};
window.HTMLDialogElement.prototype.close=function(){this.open=false;};
Object.assign(globalThis,{window,document:window.document,localStorage:window.localStorage,FormData:window.FormData,
  innerWidth:1440,innerHeight:940});
globalThis.fetch=async path=>{requests.push(path);assert.equal(path,'/api/mode');return new Response('',{status:404});};
localStorage.setItem(key,fixture);
const get=selector=>{const el=document.querySelector(selector);assert(el,'Missing '+selector);return el;};
const click=selector=>get(selector).click();
const set=(selector,value)=>{
  const el=get(selector);el.value=value;el.dispatchEvent(new window.Event('change',{bubbles:true}));
};
const showReport=view=>{
  click('#global-nav [data-view="dataCenter"]');
  click('#nav [data-view="'+view+'"]');
  assert.deepEqual(errors,[]);
  assert.equal(document.body.dataset.view,view);
};
const row=id=>get('#content [data-open-stay="'+id+'"]').closest('tr');
const audit=id=>document.querySelector('#content [data-action="details"][data-id="'+id+'"]')?.closest('tr');
const originalURL=URL.createObjectURL;
let csv;
URL.createObjectURL=blob=>{csv=blob.text();return 'blob:synthetic-export';};
window.HTMLAnchorElement.prototype.click=()=>{};
const mismatches=[];
const check=(label,actual,expected)=>{if(actual!==expected)mismatches.push({label,actual,expected});};
try{
  await import('../web/app.js');
  for(let i=0;i<200&&!document.querySelector('[data-home-queue=created]');i++)await new Promise(done=>setTimeout(done,10));
  set('#date',day);
  for(const lang of ['zh','en','ms']){
    set('#language',lang);
    click('#global-nav [data-view="home"]');
    click('[data-home="nightAudit"]');
    assert.equal(get('[data-night-audit-workbench] .badge').textContent,day);
    check(lang+' required departure',audit(due)?.cells[0].textContent,day);
    check(lang+' unsettled advisory',audit(left)?.cells[0].textContent,day);
    const [required,advisory]=audit(due).closest('section').querySelectorAll(':scope > h3 + .table-wrap > table');
    assert(required.contains(audit(due)),'in-house hourly checkout requires action');
    assert(advisory.contains(audit(left)),'checked-out, unsettled hourly stay is advisory');
    assert(!audit(night),'overnight order is not due to depart today');
    showReport('guestLedger');
    assert.equal(get('[data-finance-filter="date"]').value,day);
    check(lang+' guest ledger',row(left).cells[2].textContent,day+' → '+day);
    assert.match(row(left).cells[4].textContent,/55\.00/,'original receipt kept');
    // Read the same stay through each front-desk preview. Never issue a print or submit checkout.
    const period=day+' 10:00 → 12:00';
    click('#content [data-open-stay="'+due+'"]');
    click('#detail-dialog [data-reservation-history]');
    check(lang+' reservation history',get('[data-reservation-history-query] > p').textContent.includes(period),true);
    click('#utility-close');
    click('#detail-dialog [data-stay-preview="print"]');
    for(const kind of ['general','registration']){
      click('[data-print-tab="'+kind+'"]');
      const fields=get('[data-stay-print-card]').querySelectorAll('dd');
      check(lang+' '+kind+' arrival',fields[2].textContent,day+' 10:00');
      check(lang+' '+kind+' departure',fields[3].textContent,day+' 12:00');
    }
    click('#utility-close');
    click('#detail-dialog [data-action="checkout"]');
    await new Promise(r=>setTimeout(r,0));
    check(lang+' checkout',get('#checkout-review > p').textContent.includes(period),true);
    check(lang+' no overnight choice',get('#checkout-review').querySelector('[name=earlyChoice]'),null);
    click('#utility-close');
    click('#detail-close');
    click('#content [data-open-stay="'+night+'"]');
    click('#detail-dialog [data-action="checkout"]');
    await new Promise(r=>setTimeout(r,0));
    assert(get('#checkout-review > p').textContent.includes(day+' → '+next));
    assert.deepEqual([...get('#checkout-review [name=earlyChoice]').options].map(o=>o.value),['keep','recompute','half','day']);
    click('#utility-close');
    click('#detail-close');
    showReport('registration');
    set('[data-finance-filter="basis"]','overlap');
    assert.equal(get('[data-finance-filter="basis"]').value,'overlap');
    for(const id of [left,due,night]){
      check(lang+' registration '+id,row(id).cells[5].textContent,day+' → '+(id===night?next:day));
    }
    set('[data-finance-filter="to"]',next);
    set('[data-finance-filter="from"]',next);
    assert.deepEqual([...document.querySelectorAll('#content [data-open-stay]')].map(el=>el.dataset.openStay),
      ['TEST-next'],'only the new arrival occupies the next night');
    set('[data-finance-filter="from"]',day);
    set('[data-finance-filter="to"]',day);
    assert.equal(localStorage.getItem(key),fixture,'night audit and reports must not mutate orders or receipts');
  }
  assert.deepEqual(errors,[]);
  click('#global-nav [data-view="calendar"]');
  click('#export');
  const lines=(await csv).split(/\r?\n/);
  for(const id of [due,left,night]){
    const cols=lines.find(s=>s.startsWith('"'+id+'",')).split('","');
    check(id+' CSV departure',cols[4],id===night?next:day);
  }
  assert.equal(localStorage.getItem(key),fixture,'export does not mutate stays');
  assert.deepEqual(requests,['/api/mode']);
  assert.deepEqual(mismatches,[]);
  console.log('PASS hourly checkout day: audit, ledger, registration, history, print preview, checkout, CSV and overnight control in zh/en/ms');
}finally{
  URL.createObjectURL=originalURL;globalThis.fetch=originalFetch;window.close();
}
