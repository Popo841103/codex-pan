// Optional in-process DOM verification. This does not operate a browser or the
// user's logged-in sessions. Supply an installed jsdom module path as argv[2].
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {randomUUID} from 'node:crypto';
import {Store} from '../server/store.js';
import {makeServer} from '../server/http.js';
if(!process.argv[2])throw Error('Supply the jsdom module path for this optional verification.');
const {JSDOM,VirtualConsole}=await import(pathToFileURL(resolve(process.argv[2])).href);
const store=new Store(':memory:');store.seedTestProperties();
const username='test-dom-'+randomUUID().slice(0,8),password=randomUUID();
const operator=store.createUser({username,password,role:'admin',propertyIds:['TEST-KL','TEST-PG']});
const propertyId='TEST-KL',read=()=>store.read(operator),revision=()=>read().revisions[propertyId];
const room=read().resources.find(r=>r.propertyId===propertyId&&r.productId==='room').roomTypeId;
const bed=read().resources.find(r=>r.propertyId===propertyId&&r.productId==='bed').roomTypeId;
for(const [code,ids,extra] of [['STD',[room,bed]],['WK',[room]],['DER',[room],{parentCode:'STD',adjustmentMode:'percent',adjustment:1000}]]){
  store.command(operator,{key:randomUUID(),expectedRevision:revision(),command:{type:'rate_plan_save',propertyId,code,name:code+' <TEST>',roomTypeIds:ids,...extra}});
}
const before=read();
const server=makeServer(store);await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const base=`http://127.0.0.1:${server.address().port}`,realFetch=fetch,errors=[];
let cookie='';
function loadDocument(){
  const dom=new JSDOM(readFileSync(new URL('../web/index.html',import.meta.url),'utf8'),{url:base+'/web/',runScripts:'outside-only',virtualConsole:new VirtualConsole().on('jsdomError',error=>errors.push(error))});
  dom.window.HTMLDialogElement.prototype.showModal=function(){this.setAttribute('open','');};
  dom.window.HTMLDialogElement.prototype.close=function(){this.removeAttribute('open');};
  dom.window.confirm=()=>true;
  global.window=dom.window;global.document=dom.window.document;global.FormData=dom.window.FormData;global.localStorage=dom.window.localStorage;
  return dom;
}
let dom=loadDocument();
// Drive the desk's notification poll deterministically, including the branch
// where the unread count changes while an already reviewed form remains open.
const realInterval=global.setInterval;
let tick;
global.setInterval=(callback,ms,...args)=>{
 if(ms===60000&&!tick){tick=callback;return null;}
 return realInterval(callback,ms,...args);
};
global.fetch=async(path,options={})=>{
  const response=await realFetch(new URL(path,base),{...options,signal:AbortSignal.timeout(8000),headers:{Origin:base,Cookie:cookie,...options.headers}});
  if(response.headers.has('set-cookie'))cookie=response.headers.get('set-cookie').split(';')[0];return response;
};
const $=selector=>{const node=document.querySelector(selector);assert(node,`Missing DOM control: ${selector}`);return node;};
const set=(selector,value)=>{const node=$(selector);if(node.type==='checkbox')node.checked=value;else node.value=value;node.dispatchEvent(new dom.window.Event('input',{bubbles:true}));node.dispatchEvent(new dom.window.Event('change',{bubbles:true}));};
const until=async(check,title)=>{for(let n=0;n<1000;n++){if(check())return;await new Promise(resolve=>setTimeout(resolve,10));}throw Error('Timed out: '+title+'; UI error: '+(document.querySelector('#utility-error')?.textContent||document.querySelector('#reservation-error')?.textContent||'')+'; DOM errors: '+errors.map(e=>e.message).join('; '));};
try {
 const login=await fetch('/api/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username,password})});assert.equal(login.status,200);await import(new URL('../web/app.js?rates='+randomUUID(),import.meta.url).href);$('[data-property="TEST-KL"]').click();$('#global-nav [data-view="calendar"]').click();$('#nav [data-view="rates"]').click();
 const f='#rate-bulk-form ',n=k=>f+'[name="'+k+'"]';
 async function backgroundPriceReview(){
  const pg='TEST-PG',other=read().resources.find(r=>r.propertyId===pg&&r.productId==='room').roomTypeId;
  const peer=store.createUser({username:'peer-'+randomUUID(),password:randomUUID(),role:'admin',propertyIds:[propertyId,pg]});
  const write=(pid,command)=>store.command(peer,{key:randomUUID(),expectedRevision:read().revisions[pid],command:{propertyId:pid,...command}});
  write(pg,{type:'rate_plan_save',code:'WK',name:'TEST peer rate',roomTypeIds:[other]});
  const days=['2032-02-28','2032-02-29','2032-03-01'];
  const price=(pid,amount)=>write(pid,{type:'rates_bulk_update',planCode:'WK',amount,roomTypeIds:[pid===pg?other:room],
   weekdays:[1,2,3,4,5,6,7],ranges:[{from:days[0],to:days[1]},{from:days[1],to:days[2]}]});
  const original=global.fetch;
  let unread=0,requests=0,reads=0,readOnlyRates=false;
  global.fetch=async(path,options)=>{
   if(path==='/api/notifications')return Response.json({unread});
   if(path==='/api/commands')requests++;
   if(path==='/api/state'){
    reads++;
    if(readOnlyRates){
     const data=await (await original(path,options)).json();
     const grants=data.deskAccess.allowedActionsByProperty;
     grants[propertyId]=grants[propertyId].filter(action=>action!=='rates_bulk_update');
     return Response.json(data);
    }
   }
   return original(path,options);
  };
  const main='#content .rate-calendar ',embedded='#utility-body .rate-calendar ';
  function markGrid(root){
   const modal=root===embedded,plan=modal?'STD':'WK',type=modal?bed:room;
   const grid=selector=>$(root+selector);
   const cell=day=>'[data-rate-plan="'+plan+'"][data-rate-type="'+type+'"] [data-rate-cell="'+day+'"]';
   set(root+'[data-rate-type-filter]',type);
   set(root+'[data-rate-plan-search]',plan);
   set(root+'[data-rate-view]','restrictions');
   set(root+'[data-rate-multi]',true);
   for(const day of [days[0],days[2]])set(root+cell(day)+' [data-rate-select]',true);
   const scrollLeft=modal?120:280,scrollTop=modal?42:97;
   Object.assign(grid('.table-wrap'),{scrollLeft,scrollTop});
   return ()=>{
    assert.equal(grid('[data-rate-type-filter]').value,type,root+'room type');
    assert.equal(grid('[data-rate-plan-search]').value,plan);
    assert.equal(grid('[data-rate-view]').value,'restrictions');
    assert(grid('[data-rate-multi]').checked);
    assert.equal(grid('[data-rate-match-count]').textContent,'1 / 4');
    assert(!grid(cell(days[0])).closest('tr').hidden);
    assert.equal(grid('.table-wrap').scrollLeft,scrollLeft);
    assert.equal(grid('.table-wrap').scrollTop,scrollTop);
    assert.equal(document.querySelectorAll(root+'[data-selected]').length,2);
    for(const day of [days[0],days[2]])assert(grid(cell(day)+'[data-selected] [data-rate-select]').checked);
    if(!modal)assert(!grid(cell(days[0])+' [data-rate-restrictions]').hidden);
   };
  }
  function plainGrid(){
   assert.equal($(main+'[data-rate-type-filter]').value,'');
   assert.equal($(main+'[data-rate-plan-search]').value,'');
   assert.equal($(main+'[data-rate-view]').value,'price');
   assert(!$(main+'[data-rate-multi]').checked);
   assert(!document.querySelector(main+'[data-selected]'));
   assert.equal($(main+'.table-wrap').scrollLeft,0);
   assert.equal($(main+'.table-wrap').scrollTop,0);
  }
  try{
   await tick();
   for(const open of ['[data-rate-batch-open]','[data-rates-open]']){
    price(propertyId,12000);
    await $('#refresh').onclick();
    set('#rate-page-date',days[0]);
    const checkMain=markGrid(main);
    await $('#refresh').onclick();
    checkMain();
    if(open==='[data-rate-batch-open]'){
     const saved=read();
     $(open).click();
     set(f+'[data-rate-search]','WK');$(f+'[data-rate-all]').click();
     $(f+'[data-cancel-rates]').click();
     for(const locale of ['ms','en','zh']){
      set('#language',locale);
      assert.equal(document.documentElement.lang,locale);
      assert(!$('#utility-dialog').open,'language switch must not reopen a cancelled batch');
      assert.equal($('#rate-page-date').value,days[0]);
      checkMain();
      assert.equal($(main+'[data-rate-view] option:checked').textContent,
       {zh:'价格和限制',en:'Prices and restrictions',ms:'Harga dan sekatan'}[locale]);
     }
     assert.equal(requests,0);
     assert.deepEqual(read(),saved);
    }
    $(open).click();
    const checkModal=open==='[data-rates-open]'?markGrid(embedded):null;
    set(f+'[data-rate-search]','WK');$(f+'[data-rate-all]').click();
    set(n('from'),days[0]);set(n('to'),days[1]);$(f+'[data-add-rate-range]').click();
    set(n('extraFrom'),days[1]);set(n('extraTo'),days[2]);
    set(n('priceMode'),'percent');set(n('amount'),'10');set(n('confirmed'),true);
    const form=$('#rate-bulk-form'),preview=$(f+'[data-rate-preview]'),apply=$(f+'[data-apply-rates]'),confirm=$(n('confirmed'));
    assert(confirm.checked&&!apply.disabled);
    const initial=revision(),initialReads=reads;
    price(pg,87000+unread);
    unread++;await tick();
    assert.equal(reads,initialReads+1);
    checkMain();checkModal?.();
    assert.equal(revision(),initial);
    assert(confirm.checked&&!apply.disabled,'another property must not invalidate the local preview');
    assert.equal(preview.querySelectorAll('tbody tr').length,3);
    assert.match(preview.textContent,/132[.,]00/);
    price(propertyId,18000);
    unread++;await tick();
    assert.equal(reads,initialReads+2);
    checkMain();checkModal?.();
    assert.match($('#content [data-rate-plan=WK] [data-rate-cell="'+days[0]+'"] strong').textContent,/180[.,]00/);
    assert.equal($('#rate-bulk-form'),form);
    assert($('#utility-dialog').open);
    assert(!confirm.checked&&confirm.disabled&&apply.disabled,'notification refresh must immediately retire the old rate confirmation');
    assert.equal($(f+'[data-rate-current]').textContent.trim(),'—');
    assert(!preview.querySelector('table'));
    assert(preview.textContent.trim(),'explain the stale preview before another submit');
    assert.doesNotMatch(preview.textContent,/120[.,]00|132[.,]00/);
    assert.equal($(n('amount')).value,'10');
    assert.equal($(n('priceMode')).value,'percent');
    assert.equal($(n('extraFrom')).value,days[1]);
    assert.equal($(n('extraTo')).value,days[2]);
    assert.equal($(f+'[data-rate-amount]').value,'10');
    if(open==='[data-rates-open]'){
     for(const day of days)assert.match($('#utility-body [data-rate-plan=WK] [data-rate-cell="'+day+'"] strong').textContent,/180[.,]00/);
    }
    confirm.click();form.requestSubmit();
    assert.equal(requests,0);
    assert.equal(revision(),initial+1);
    $('#utility-close').click();
   }
   set('#rate-page-date',days[1]);plainGrid();
   set('#rate-page-date',days[0]);markGrid(main);
   readOnlyRates=true;await $('#refresh').onclick();plainGrid();
   assert($('[data-rate-batch-open]').disabled);
   readOnlyRates=false;await $('#refresh').onclick();
   assert(!$('[data-rate-batch-open]').disabled);
   markGrid(main);
   for(const id of [pg,propertyId]){
    set('#property',id);$('#global-nav [data-view="calendar"]').click();$('#nav [data-view="rates"]').click();
    plainGrid();
   }
  }finally{global.fetch=original;}
 }
 await backgroundPriceReview();
 // Delay the reply until the busy state and all close paths have been checked.
 // Only the successful attempt reaches the in-memory server.
 async function withDelayedReply(refused,send){
  const original=global.fetch,form=$('#rate-bulk-form'),dialog=$('#utility-dialog');
  const gate=Promise.withResolvers();
  let waiting=false,posts=0;
  global.fetch=async(path,options)=>{
   if(path!=='/api/commands')return original(path,options);
   posts++;
   const result=refused?Response.json({error:'rate_input'},{status:400}):await original(path,options);
   waiting=true;
   await gate.promise;
   return result;
  };
  try{
   send();
   await until(()=>waiting,'delayed rate reply');
   assert.equal(form.getAttribute('aria-busy'),'true');
   const controls=[$(n('amount')),$(n('from')),$(f+'[data-rate-amount]'),$(f+'[data-rate-target]'),
    $(n('confirmed')),$(f+'[data-apply-rates]'),$(f+'[data-cancel-rates]')];
   for(const control of controls){
    assert(control.matches(':disabled')||control.closest('[inert]'),'rate controls must be locked until the reply');
   }
   $(f+'[data-cancel-rates]').click();
   assert(dialog.open);
   $('#utility-close').click();
   assert(dialog.open);
   const escape=new dom.window.Event('cancel',{cancelable:true});
   dialog.dispatchEvent(escape);
   assert(escape.defaultPrevented&&dialog.open);
   assert.equal(posts,1);
  }finally{
   global.fetch=original;
   gate.resolve();
  }
 }
 for(const [year,lang] of [[2027,'zh'],[2028,'en'],[2029,'ms']]){
  set('#language',lang);
  $('[data-rate-batch-open]').click();
  assert($(f+'.rate-quick').hidden&&$(n('amount')).disabled);
  const original=revision();
  $(f+'[data-rate-all]').click();
  set(n('amount'),'187');
  assert.equal($(f+'[data-cancel-rates]').textContent,({zh:'取消',en:'Cancel',ms:'Batal'})[lang]);
  $(f+'[data-cancel-rates]').click();
  assert(!$('#utility-dialog').open);
  assert.equal(revision(),original);
  $('[data-rate-batch-open]').click();
  assert.equal($(n('amount')).value,'');
  assert($(f+'.rate-quick').hidden);
  const apply=$(f+'[data-apply-rates]'),confirm=$(n('confirmed'));
  assert(apply.disabled&&confirm.disabled);
  const rev=revision();
  set(f+'[data-rate-search]','WK');
  $(f+'[data-rate-all]').click();
  assert.equal(document.querySelectorAll(f+'[data-rate-target]:checked').length,1);
  assert(!$(f+'.rate-quick').hidden&&!$(n('amount')).disabled);
  assert.equal(document.querySelectorAll(f+'[data-rate-linked]').length,0);
  set(f+'[data-rate-search]','');
  assert($(f+'[data-rate-all]').indeterminate);
  $(f+'[data-rate-all]').click();
  assert.equal(document.querySelectorAll(f+'[data-rate-target]:checked').length,3);
  assert(!$(f+'.rate-tree').textContent.includes('DER'));
  assert.equal(document.querySelectorAll(f+'[data-rate-linked]').length,1);
  assert($(f+'[data-rate-linked]').textContent.includes('DER <TEST>'));
  assert(!$(f+'[data-rate-linked]').querySelector('input,button,test'));
  assert.equal($(f+'.rate-tree').querySelector('test'),null);
  set(n('from'),year+'-02-01');set(n('to'),year+'-02-04');
  set(n('amount'),'231.45');set(n('maxStay'),'4');
  set(n('confirmed'),true);assert(!apply.disabled);
  $(f+'[data-add-rate-range]').click();
  assert(apply.disabled&&confirm.disabled&&!confirm.checked);
  set(n('extraFrom'),year+'-02-06');set(n('extraTo'),year+'-02-05');
  assert(confirm.disabled);
  set(n('extraFrom'),year+'-02-03');
  assert.equal($(f+'[data-rate-preview]').dataset.days,'5');
  $(f+'[data-all-weekdays]').click();
  assert(confirm.disabled);
  $(f+'[data-all-weekdays]').click();
  set(n('minStay'),'6');assert(confirm.disabled);
  set(n('minStay'),'3');set(n('ctd'),'true');
  // A change event without input must update the visible price before confirmation.
  const firstAmount=$(f+'[data-rate-amount]');
  const shownPrice=()=>$(f+'[data-rate-preview] tbody tr td:nth-child(4)').textContent;
  firstAmount.value='119.23';
  firstAmount.dispatchEvent(new dom.window.Event('change',{bubbles:true}));
  assert.match(shownPrice(),/119[.,]23/,'change-only amount must refresh the preview');
  assert(!confirm.checked&&!confirm.disabled&&apply.disabled);
  // A silent value change before the first click cannot confirm an unseen price.
  firstAmount.value='147.57';
  confirm.click();
  assert(!confirm.checked&&apply.disabled,'recheck a silently changed amount before confirmation');
  assert.match(shownPrice(),/147[.,]57/);
  assert.equal(revision(),rev);
  // Restoring a checkbox selection silently can swap plans without changing the count.
  $(f+'[data-rate-all]').click();
  const [oldTarget,newTarget]=document.querySelectorAll(f+'[data-rate-target]');
  oldTarget.click();
  set(f+'[data-rate-amount]','112.34');
  assert.equal($(f+'[data-rate-amount]').dataset.rateAmount,oldTarget.value);
  oldTarget.checked=false;
  newTarget.checked=true;
  confirm.click();
  assert(!confirm.checked&&apply.disabled,'a different target requires a new review even at the same count');
  assert.deepEqual([...document.querySelectorAll(f+'[data-rate-amount]')].map(i=>i.dataset.rateAmount),[newTarget.value]);
  set(f+'[data-rate-amount]','125.67');
  assert.match(shownPrice(),/125[.,]67/);
  confirm.click();
  assert(confirm.checked&&!apply.disabled);
  assert.equal(revision(),rev);
  $(f+'[data-rate-all]').click();
  set(n('amount'),'231.45');
  assert(!confirm.checked&&apply.disabled);
  set(f+'[data-rate-amount]','100.01');
  set(n('confirmed'),true);assert(!apply.disabled);
  $(n('to')).value=year+'-02-09';
  $('#rate-bulk-form').requestSubmit();
  assert(apply.disabled&&!confirm.checked);
  assert.equal(revision(),rev);
  set(n('to'),year+'-02-04');set(n('confirmed'),true);
  await withDelayedReply(true,()=>$('#rate-bulk-form').requestSubmit());
  await until(()=>document.querySelector(f+'[role=alert]'),'recover after refused rate batch');
  assert.equal(revision(),rev);
  assert($('#utility-dialog').open);
  assert.notEqual($('#rate-bulk-form').getAttribute('aria-busy'),'true');
  assert(!$(n('amount')).matches(':disabled')&&!$(n('amount')).closest('[inert]'));
  assert(!$(f+'[data-cancel-rates]').disabled&&!$('#utility-close').disabled);
  assert.equal($(n('amount')).value,'231.45');
  assert.equal($(f+'[data-rate-amount]').value,'100.01');
  assert.equal($(n('to')).value,year+'-02-04');
  assert.equal($(n('extraFrom')).value,year+'-02-03');
  assert.equal($(n('ctd')).value,'true');
  assert.equal(document.querySelectorAll(f+'[data-rate-target]:checked').length,3);
  assert(!confirm.disabled&&!confirm.checked&&apply.disabled);
  set(n('confirmed'),true);assert(!apply.disabled);
  await withDelayedReply(false,()=>{
   $('#rate-bulk-form').requestSubmit();$('#rate-bulk-form').requestSubmit();
  });
  await until(()=>!$('#utility-dialog').open,'save batch');
  assert.equal(revision(),rev+1);
  const affected=read().rateChanges.filter(r=>r.after.date.startsWith(String(year)));
  assert.equal(affected.length,20);assert.equal(new Set(affected.map(r=>r.batchId)).size,1);
  assert(affected.every(r=>r.after.ctd&&r.after.minStay===3&&r.after.maxStay===4));
  assert.equal(affected.filter(r=>r.after.amount===10001).length,5);
  $('[data-rate-batch-open]').click();
  assert(!$('#utility-close').disabled);
  assert($('#utility-dialog').dispatchEvent(new dom.window.Event('cancel',{cancelable:true})),
   'Esc must be available again after a successful save');
  $(f+'[data-rate-all]').click();set(n('from'),year+'-02-01');set(n('to'),year+'-02-05');
  const prices=()=>[...document.querySelectorAll(f+'[data-rate-current]')];
  assert.equal(prices().length,3,'show each selected plan’s current price before entering a new amount');
  assert.match(prices()[0].textContent,/100[.,]01/);
  assert.match(prices()[1].textContent,/231[.,]45/);
  assert(prices().every(p=>p.dataset.days==='5'));
  assert.equal($(n('amount')).value,'');
  set(n('to'),year+'-02-06');
  assert(prices().every(p=>p.dataset.missing==='1'));
  set(n('to'),year+'-02-05');
  $(f+'[data-add-rate-range]').click();
  assert(prices().every(p=>!p.dataset.days&&!/100[.,]01/.test(p.textContent)));
  set(n('extraFrom'),year+'-02-03');set(n('extraTo'),year+'-02-05');
  assert(prices().every(p=>p.dataset.days==='5'));
  // Each changed rule is checked on the matching dates and plan, including
  // the linked plan. Do not confuse a room-type filter with the submitted scope.
  set(n('priceMode'),'delta');set(n('amount'),'0');
  set(n('sale'),'closed');set(n('minStay'),'0');set(n('ctd'),'false');set(n('cta'),'true');
  const ruleRows=()=>[...document.querySelectorAll(f+'[data-rate-preview] tbody tr')];
  assert.equal(ruleRows().length,20);
  const labels=[...$(f+'[data-rate-preview] thead tr').cells].map(c=>c.textContent);
  assert.equal(labels.length,5);
  for(const line of ruleRows())assert.deepEqual([...line.cells].map(c=>c.dataset.ratePreviewLabel),labels);
  assert.equal($(f+'[data-rate-limit-count]').dataset.rateLimitCount,'20');
  for(const row of ruleRows()){
    const rule=key=>row.querySelector('[data-rate-rule="'+key+'"]');
    assert(rule('sale').textContent.includes({zh:'停售',en:'Closed',ms:'Ditutup'}[lang]));
    assert.match(rule('minStay').textContent,/3\s*→/);
    assert.equal(rule('maxStay'),null,'unchanged restriction should not look modified');
    assert.match(rule('cta').textContent,/✓\s*→\s*×/);
    assert.match(rule('ctd').textContent,/×\s*→\s*✓/);
    assert.equal(row.cells[2].textContent,row.cells[3].textContent);
  }
  set(n('confirmed'),true);assert(!$(f+'[data-apply-rates]').disabled);
  set(f+'[data-rate-search]','WK');
  assert(!$(n('confirmed')).checked&&$(f+'[data-apply-rates]').disabled,'filter hiding a checked target must invalidate confirmation');
  assert.equal($(f+'[data-rate-hidden]').dataset.rateHidden,'2');
  assert.equal(ruleRows().length,20);
  set(f+'[data-rate-search]','');
  assert($(f+'[data-rate-hidden]').hidden);
  set(n('sale'),'unchanged');set(n('minStay'),'');set(n('ctd'),'');set(n('cta'),'');
  assert.equal($(f+'[data-rate-limit-count]').dataset.rateLimitCount,'0');
  assert.equal(document.querySelectorAll(f+'[data-rate-rule]').length,0);
  assert.equal(revision(),rev+1);
  set(n('priceMode'),'fixed');
  // Rebuilding the selected rows must not turn an invalid negative fixed rate positive.
  $(f+'[data-rate-all]').click();
  assert($(f+'.rate-quick').hidden&&$(n('amount')).disabled);
  assert.equal(document.querySelectorAll(f+'[data-rate-linked]').length,0);
  set(n('amount'),'-101.50');
  $(f+'[data-rate-all]').click();
  assert(!$(f+'.rate-quick').hidden&&!$(n('amount')).disabled);
  assert.equal($(f+'[data-rate-amount]').value,'-101.50');
  assert($(n('confirmed')).disabled&&$(f+'[data-apply-rates]').disabled);
  assert.equal(document.querySelector(f+'[data-rate-preview] tbody'),null);
  // Browser-restored quick controls can change without input/change events.
  // Neither an old preview nor a prior confirmation authorizes a new direction.
  set(n('priceMode'),'percent');set(n('amount'),'10');
  assert.match(shownPrice(),/110[.,]01/);
  // A restored mode cannot turn +10% into MYR 10, or keep a percent
  // label on a currency adjustment. It must behave like a fresh selection.
  const readyForNewAmount=(mode,unit,signs)=>{
    assert.equal($(n('priceMode')).value,mode);
    assert.equal($(n('amount')).value,'','changing the rate unit requires a new amount');
    assert.equal($(n('quickSign')).hidden,signs===0);
    assert.equal($(n('quickSign')).value,'plus');
    assert($(f+'[data-quick-label]').textContent.endsWith(unit));
    assert.equal(document.querySelectorAll(f+'[data-rate-sign]').length,signs);
    const rows=[...document.querySelectorAll(f+'[data-rate-row]')];
    assert.equal(rows.length,3);
    for(const row of rows){
      assert.equal(row.querySelector('[data-rate-amount]').value,'');
      assert(row.querySelector('label').textContent.endsWith(unit));
      if(signs)assert.equal(row.querySelector('[data-rate-sign]').value,'plus');
    }
    assert.equal(document.querySelector(f+'[data-rate-preview] tbody'),null);
    assert(!$(n('confirmed')).checked&&$(n('confirmed')).disabled);
    $(n('confirmed')).click();
    assert(!$(n('confirmed')).checked&&$(f+'[data-apply-rates]').disabled);
    assert.equal(revision(),rev+1);
  };
  set(n('confirmed'),true);
  $(n('priceMode')).value='fixed';
  $('#rate-bulk-form').requestSubmit();
  readyForNewAmount('fixed','MYR',0);
  set(n('amount'),'150');set(f+'[data-rate-amount]','132.25');
  $(n('priceMode')).value='percent';
  $(n('quickSign')).value='minus';$(n('amount')).value='15';
  $(n('confirmed')).click();
  readyForNewAmount('percent','%',3);
  set(n('amount'),'10');set(f+'[data-rate-sign]','minus');
  $(n('priceMode')).value='delta';
  set(n('minStay'),'2');
  readyForNewAmount('delta','MYR',3);
  set(n('amount'),'3');assert.match(shownPrice(),/103[.,]01/);
  set(n('minStay'),'');set(n('priceMode'),'percent');
  readyForNewAmount('percent','%',3);
  set(n('amount'),'10');
  assert.match(shownPrice(),/110[.,]01/);
  $(n('quickSign')).value='minus';
  $(n('confirmed')).click();
  assert(!$(n('confirmed')).checked&&$(f+'[data-apply-rates]').disabled);
  assert.match(shownPrice(),/90[.,]01/);
  set(n('confirmed'),true);
  $(n('quickSign')).value='plus';
  $('#rate-bulk-form').requestSubmit();
  assert(!$(n('confirmed')).checked&&$(f+'[data-apply-rates]').disabled);
  assert.match(shownPrice(),/110[.,]01/);
  set(n('confirmed'),true);
  $(n('amount')).value='20';
  $('#rate-bulk-form').requestSubmit();
  assert(!$(n('confirmed')).checked&&$(f+'[data-apply-rates]').disabled);
  assert.match(shownPrice(),/120[.,]01/);
  assert.equal(revision(),rev+1);
  set(f+'[data-rate-sign]','minus');set(f+'[data-rate-amount]','3');
  set(n('confirmed'),true);
  assert(!$(f+'[data-apply-rates]').disabled,'legitimate per-plan overrides remain confirmable');
  assert.match(shownPrice(),/97[.,]01/);
  $(f+'[data-remove-rate-range]').click();
  set(n('priceMode'),'percent');set(n('amount'),'-100.01');
  assert($(n('confirmed')).disabled);
  set(n('amount'),'-10');assert(!$(n('confirmed')).disabled);
  const signs=()=>[...document.querySelectorAll(f+'[data-rate-sign]')];
  assert(signs().every(s=>s.value==='minus'));
  assert.match(shownPrice(),/90[.,]01/);
  set(n('confirmed'),true);
  signs()[0].value='plus';
  $('#rate-bulk-form').requestSubmit();
  assert(!$(n('confirmed')).checked&&$(f+'[data-apply-rates]').disabled);
  assert.equal(revision(),rev+1);
  set(f+'[data-rate-sign]','plus');
  assert.match(shownPrice(),/110[.,]01/);
  set(n('priceMode'),'delta');
  set(n('quickSign'),'minus');set(n('amount'),'2.25');
  assert.match(shownPrice(),/97[.,]76/);
  set(f+'[data-rate-sign]','plus');
  assert.match(shownPrice(),/102[.,]26/);
  assert(signs().slice(1).every(s=>s.value==='minus'));
  set(n('amount'),'-3.25');
  assert.match(shownPrice(),/96[.,]76/);
  set(f+'[data-rate-amount]','-1.25');
  assert.equal(signs()[0].value,'minus');
  assert.match(shownPrice(),/98[.,]76/);
  set(n('quickSign'),'plus');
  assert.match(shownPrice(),/101[.,]26/);
  assert(signs().every(s=>s.value==='plus'));
  set(n('priceMode'),'percent');
  set(n('quickSign'),'minus');set(n('amount'),'100.01');
  assert($(n('confirmed')).disabled);
  set(n('amount'),'10');assert.match(shownPrice(),/90[.,]01/);
  $(f+'[data-add-rate-range]').click();$(f+'[data-remove-rate-range]').click();
  assert(!$(n('confirmed')).disabled);
  set(n('priceMode'),'fixed');set(n('amount'),'100');set(n('to'),year+'-02-21');
  const previewRows=()=>document.querySelectorAll(f+'[data-rate-preview] tbody tr').length;
  assert.equal(previewRows(),50);
  $(f+'[data-rate-step="1"]').click();
  assert.equal(previewRows(),34);
  $('#utility-close').click();assert.equal(revision(),rev+1);
 }
 // Start with an empty browser document and storage. Only the in-memory
 // HTTP service and synthetic operator session carry across the reload.
 const send=command=>store.command(operator,{key:randomUUID(),expectedRevision:revision(),command:{propertyId,...command}});
 const meal={type:'directory_entry_save',kind:'meal',name:'TEST breakfast',unitAmount:1000,pricingMethod:'person'};
 const mealId=send({...meal,active:true}).id;
 for(const planCode of ['WK','DER'])send({type:'rate_plan_update',planCode,name:planCode,roomTypeIds:[room],
   inclusions:[{mealId,quantity:1,per:'room'}]});
 send({...meal,entryId:mealId,active:false});
 const roomTypeId=send({type:'room_type_save',productId:'room',gender:'any',maxGuests:2,
  names:{zh:'测试默认价',en:'TEST default',ms:'TEST lalai'},defaultRate:12000}).id;
 const code=read().roomTypes.find(r=>r.id===roomTypeId).defaultRatePlanCode;
 send({type:'rates_bulk_update',planCode:code,roomTypeIds:[roomTypeId],amount:13300,sale:'closed',ctd:true,minStay:3,
  ranges:[{from:'2030-03-02',to:'2030-03-02'}],weekdays:[1,2,3,4,5,6,7]});
 send({type:'rates_bulk_update',planCode:'WK',roomTypeIds:[room],amount:10562,sale:'closed',minStay:2,
  ranges:[{from:'2030-03-01',to:'2030-03-01'}],weekdays:[1,2,3,4,5,6,7]});
 // Historical invalid policies may exist even though a new plan cannot be saved that way.
 for(const id of ['OLD','MAIN','PLUS']){
   send({type:'rate_plan_save',code:id,name:'Test '+id,roomTypeIds:[room],
     ...id==='PLUS'?{parentCode:'MAIN',adjustmentMode:'percent',adjustment:1000}:{}});
 }
 const repairDays=['2031-01-01','2034-02-02'];
 send({type:'rate_plan_save',code:'FIX',name:'TEST base',roomTypeIds:[room]});
 send({type:'rate_plan_save',code:'LINK',name:'TEST repair',parentCode:'FIX',adjustmentMode:'delta',adjustment:1000,roomTypeIds:[room]});
 send({type:'rates_bulk_update',planCode:'FIX',roomTypeIds:[room],amount:10000,
   ranges:repairDays.map(date=>({from:date,to:date})),weekdays:[1,2,3,4,5,6,7]});
 const fixture=JSON.parse(store.db.prepare('SELECT body FROM properties WHERE id=?').get(propertyId).body);
 const linked=date=>fixture.rateCells.find(r=>r.planCode==='LINK'&&r.date===date);
 linked(repairDays[0]).ctd=null;
 delete linked(repairDays[1]).ctd;
 for(const plan of fixture.ratePlans.filter(p=>['OLD','PLUS'].includes(p.code)))plan.cancellationPolicy={kind:'partial',percent:-1};
 store.db.prepare('UPDATE properties SET body=? WHERE id=?').run(JSON.stringify(fixture),propertyId);
 const saved=read(),batch=saved.rateChanges.find(c=>c.after.date==='2028-02-01');
 dom.window.close();
 dom=loadDocument();
 await import(new URL('../web/app.js?reloaded='+randomUUID(),import.meta.url).href);
 $('[data-property="TEST-KL"]').click();
 $('#global-nav [data-view=calendar]').click();
 $('#nav [data-view=rateHistory]').click();
 const filter=(name,value)=>set('#rate-history-filter [name="'+name+'"]',value);
 filter('from','2028-02-01');filter('to','2028-02-05');filter('item','ctd');
 const dates=[...document.querySelectorAll('[data-rate-history-row] [data-history-dates]')];
 assert.equal(dates.length,4);
 for(const cell of dates)assert.equal(cell.textContent,'2028-02-01 → 2028-02-05');
 filter('to','2028-02-06');filter('from','2028-02-06');
 assert.equal(document.querySelectorAll('[data-rate-history-row]').length,0);
 $('#global-nav [data-view=dataCenter]').click();
 $('#nav [data-view=parityWorkspace]').click();
 const change=(name,value)=>set('[data-parity-query] [name="'+name+'"]',value);
 change('kind','rateHistory');change('from','2028-02-01');change('to','2028-02-05');change('adjustmentItem','ctd');
 const items=()=>Array.from(document.querySelectorAll('[data-parity-results] tbody tr'));
 assert.equal(items().length,20);
 assert(items().every(row=>row.textContent.includes(batch.batchId.slice(0,8))&&row.textContent.includes('MYT')));
 assert.equal(items().filter(row=>row.textContent.includes('MYR 100.01')).length,5);
 change('planCode','DER');
 assert.equal(items().length,5);
 for(const [lang,warning,initial,allowed] of [['zh','不可预订','开售','允许'],['en','Not bookable','Open','Allowed'],['ms','Tidak boleh ditempah','Dibuka','Dibenarkan']]){
  set('#language',lang);
  $('#global-nav [data-view=calendar]').click();$('#nav [data-view=rates]').click();
   const policy={zh:'取消政策',en:'cancellation policy',ms:'polisi pembatalan'}[lang];
   const mentionsPolicy=node=>node.textContent.toLowerCase().includes(policy);
   for(const [id,bad] of [['OLD','OLD'],['MAIN','PLUS']]){
     assert(mentionsPolicy($('[data-rate-plan="'+bad+'"] [data-rate-policy-warning]')));
     const count=$('[data-rate-plan="'+bad+'"] [data-rate-type-inventory]');
     assert(count.textContent.startsWith({zh:'房型余量',en:'Room type remaining',ms:'Baki jenis bilik'}[lang]));
     $('[data-rate-batch-open]').click();
     set(n('planCode'),id);$(f+'[data-rate-all]').click();
     set(n('from'),'2031-01-01');set(n('to'),'2031-01-01');
     $(f+'[data-add-rate-range]').click();set(n('extraFrom'),'2034-02-02');set(n('extraTo'),'2034-02-02');
     set(n('amount'),'130');
     const preview=()=>$(f+'[data-rate-preview]');
     if(id==='OLD')assert(mentionsPolicy($(f+'[data-rate-current]')));
     const warnings=()=>[...preview().querySelectorAll('[data-rate-unbookable]')];
     assert.equal(warnings().length,2);
     assert(warnings().every(node=>mentionsPolicy(node)&&node.closest('tr').textContent.includes(bad)));
     set(n('sale'),'open');
     assert($(n('confirmed')).disabled&&$(f+'[data-apply-rates]').disabled);
     assert(mentionsPolicy(preview()));
     set(n('sale'),'closed');
     assert(!$(n('confirmed')).disabled);
     assert.equal(warnings().length,2);
     $('#utility-close').click();
   }
  // A missing CTD already means allowed. A null CTD blocks a quote and
  // must show one linked correction, even when neither price changes.
  $('[data-rate-batch-open]').click();
  set(n('planCode'),'FIX');$(f+'[data-rate-all]').click();
  set(n('from'),repairDays[0]);set(n('to'),repairDays[0]);
  $(f+'[data-add-rate-range]').click();set(n('extraFrom'),repairDays[1]);set(n('extraTo'),repairDays[1]);
  set(n('amount'),'100');set(n('ctd'),'false');
  const rows=[...$(f+'[data-rate-preview]').querySelectorAll('tbody tr')];
  assert.equal(rows.length,3);
  const affected=rows.filter(row=>row.querySelector('[data-rate-rule="ctd"]'));
  assert.equal(affected.length,1);
  assert(affected[0].textContent.includes('LINK')&&affected[0].textContent.includes(repairDays[0]));
  assert.match(affected[0].textContent,/CTD — → ✓/);
  assert.equal($(f+'[data-rate-limit-count]').dataset.rateLimitCount,'1');
  assert(!$(n('confirmed')).disabled);
  $('#utility-close').click();
  assert.deepEqual(read(),saved);
  for(const plan of ['WK','STD']){
   $('[data-rate-batch-open]').click();
   set(n('planCode'),plan);$(f+'[data-rate-all]').click();
   set(n('from'),'2028-02-01');set(n('to'),'2028-02-02');
   $(f+'[data-add-rate-range]').click();set(n('extraFrom'),'2030-03-01');set(n('extraTo'),'2030-03-01');
   set(n('amount'),'110');
   if(plan==='WK'){
    const value=$(f+'[data-rate-current]');
    assert.equal(value.dataset.closed,'1');
    assert.equal(value.dataset.mealUnavailable,'3');
    assert(value.textContent.includes(warning));
    assert.match(value.textContent,/105[.,]62/);
   }
   const preview=()=>$(f+'[data-rate-preview]');
   const marked=()=>Array.from(preview().querySelectorAll('[data-rate-unbookable]'));
   assert.equal(marked().length,3);
   assert(marked().every(node=>node.textContent.includes(warning)&&node.closest('tr').textContent.includes(plan==='WK'?'WK':'DER')));
   assert(!$(n('confirmed')).disabled);
   set(n('sale'),'open');
   assert($(n('confirmed')).disabled&&$(f+'[data-apply-rates]').disabled);
   assert.match(preview().textContent,/含餐|meal|[Hh]idangan/);
   set(n('sale'),'closed');
   assert(!$(n('confirmed')).disabled);
   $('#utility-close').click();
  }
  $('#nav [data-view=rateHistory]').click();
  filter('from','2030-03-02');filter('to','2030-03-02');filter('item','ctd');
  const detail=$('[data-history-detail]').textContent;
  assert(detail.includes(initial)&&detail.includes(allowed)&&!detail.includes('— →'));
  $('#global-nav [data-view=dataCenter]').click();$('#nav [data-view=parityWorkspace]').click();
  change('kind','rateHistory');change('from','2030-03-02');change('to','2030-03-02');
  assert.equal(items().length,1);
  const prior=items()[0].cells[6].textContent;
  assert(prior.includes('120.00')&&prior.includes(initial)&&prior.includes(allowed));
 }
 assert.equal(revision(),saved.revisions[propertyId]);
 assert.deepEqual(read().rateChanges,saved.rateChanges);
 assert.deepEqual(errors,[]);
 for(const key of ['orders','blocks','resources','businessDates'])assert.deepEqual(read()[key],before[key]);
 console.log('Rate batch zh/en/ms passed: independent main and modal grid refresh, property/date/access changes, plan tree, weekdays, invalid ranges, stale review, double submit, cancel and fresh-document history (4 groups / 20 rows / 5 derived).');
}finally {
 global.setInterval=realInterval;global.fetch=realFetch;server.closeAllConnections();await new Promise(resolve=>server.close(resolve));store.close();dom.window.close();
}
