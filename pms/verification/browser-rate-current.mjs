// Run the shared editor against a fresh loopback-only database per locale.
// The duplicate price is deliberately synthetic. No operator profile or live site is used.
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {randomUUID} from 'node:crypto';
import {Store} from '../server/store.js';
import {localDay,addDays} from '../src/dashboard.js';
import {makeServer} from '../server/http.js';
const {chromium}=await import(pathToFileURL(resolve(process.argv[2])).href);
const output=resolve(process.argv[3]);
mkdirSync(output,{recursive:true});
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH});
async function exercise(lang){
 const width=lang==='ms'?412:1420;
 const page=await browser.newPage({viewport:{width,height:1000},serviceWorkers:'block'});
 const errors=[],outside=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.setDefaultTimeout(25000);
 const store=new Store(':memory:');
 store.seedTestProperties();
 const password=randomUUID();
 const user=store.createUser({username:'synthetic-review',password,role:'admin',propertyIds:['TEST-KL']});
 const propertyId='TEST-KL',read=()=>store.read(user);
 const room=read().resources.find(r=>r.productId==='room').roomTypeId;

 for(const [code,name] of [['STD','Standard'],['WK','Weekday']]){
   store.command(user,{key:randomUUID(),expectedRevision:read().revisions[propertyId],command:{
    type:'rate_plan_save',propertyId,code,name,roomTypeIds:[room]}});
 }
 const db=store.db;
 const body=JSON.parse(db.prepare('SELECT body FROM properties WHERE id=?').get(propertyId).body);
 body.ratePlans.find(p=>p.code==='WK').weekdayAmounts=[0,13579,12000,14000,15000,17000,19000];
 const cell={propertyId,roomTypeId:room,planCode:'STD',date:'2028-02-28',amount:15500,sale:'open'};
 body.rateCells.push(cell,{...cell,date:'2028-02-29',amount:18000},
   {...cell,date:'2028-03-01',amount:15000},{...cell,date:'2028-03-01',amount:25000,sale:'closed'},
   {...cell,date:'2028-03-02',amount:99999,minStay:5,maxStay:2});
 db.prepare('UPDATE properties SET body=? WHERE id=?').run(JSON.stringify(body),propertyId);
 const before=read(),server=makeServer(store);
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const base='http://127.0.0.1:'+server.address().port;
 try{
  await page.route('**/*',r=>{
   if(new URL(r.request().url()).origin===base)return r.continue();
   outside.push(true);return r.abort();
  });
  const loc=s=>page.locator(s),click=s=>loc(s).click(),form=loc('#rate-bulk-form');
  const field=k=>form.locator('[name="'+k+'"]');
  const nav=async()=>{
   await click('[data-property="TEST-KL"]');
   await loc('#language').selectOption(lang);
   await click('#global-nav [data-view=calendar]');await click('#nav [data-view=rates]');
   await loc('#rate-page-date').fill('2028-02-28');
  };
  const shot=async(name,node)=>{
   await node.scrollIntoViewIfNeeded();
   await node.screenshot({path:join(output,lang+'-'+name+'.png'),animations:'disabled',
     style:'main>header.workspace-header,#staff-context,#nav,.floating-new{visibility:hidden!important}'});
  };
  await page.goto(base+'/web/');
  if(process.env.JOVIAN_TEST_BROWSER){
    const edge=await page.evaluate(()=>navigator.userAgent.includes('Edg/'));
    assert.equal(edge,process.env.JOVIAN_TEST_BROWSER==='msedge');
  }
  await loc('#login-form [name=username]').fill(user.username);
  await loc('#login-form [name=password]').fill(password);
  await click('#login-form button');await nav();
  assert.equal(await loc('[data-rate-cell-conflict]').count(),1);
  const suspect=loc('[data-rate-plan="STD"] [data-rate-cell="2028-03-02"]');
  await loc('[data-rate-view]').selectOption('restrictions');
  assert.equal(await suspect.locator('[data-rate-cell-invalid]').count(),1);
  assert.doesNotMatch(await suspect.innerText(),/999[.,]99|CTA|CTD/);
  await shot('invalid-day',suspect);
  await loc('[data-rate-plan-search]').fill('Weekday');
  assert.equal(await loc('[data-rate-plan]:visible').count(),1);
  await loc('[data-rate-plan-search]').fill('');assert.equal(await loc('[data-rate-plan]:visible').count(),2);
  await loc('#rate-page-date').fill('9999-12-19');
  assert.equal(await loc('#rate-page-date').inputValue(),'2028-02-28');
  // Cancelling a filled draft must not update the property or repopulate
  // the next draft, including at the narrowest tested viewport.
  await click('[data-rate-batch-open]');
  assert(await field('amount').isHidden()&&await field('amount').isDisabled());
  await click('[data-rate-all]');await field('amount').fill('187');
  await click('[data-rate-all]');
  assert(await field('amount').isHidden());
  await click('[data-rate-all]');
  assert.equal(await field('amount').inputValue(),'187');
  const cancel=form.locator('[data-cancel-rates]');
  assert.equal(await cancel.innerText(),({zh:'取消',en:'Cancel',ms:'Batal'})[lang]);
  await shot('cancel-actions',form.locator('.rate-final'));
  await cancel.click();await loc('#utility-dialog').waitFor({state:'hidden'});
  assert.deepEqual(read().rateChanges,before.rateChanges);
  assert.deepEqual(read().revisions,before.revisions);
  const open=async()=>{
   await click('[data-rate-batch-open]');
   assert(await field('amount').isHidden());
   await click('[data-rate-all]');
   assert.equal(await field('amount').inputValue(),'');
   await field('from').fill('2028-02-28');await field('to').fill('2028-02-29');
   await click('[data-add-rate-range]');await field('extraFrom').fill('2028-02-29');await field('extraTo').fill('2028-02-29');
  };
  const confirm=field('confirmed'),submit=loc('[data-apply-rates]'),preview=loc('[data-rate-preview]');
  const current=loc('[data-rate-current]'),sign=loc('[data-rate-sign]');
  const apply=async()=>{await confirm.check();await submit.click();await loc('#utility-dialog').waitFor({state:'hidden'});};
  const adjust=form.locator('fieldset').filter({has:loc('[data-rate-values]')});
  await open();
  assert.equal(await current.count(),2);
  assert.equal(await current.last().getAttribute('data-defaults'),'2');
  assert.match(await current.last().innerText(),/0\.00.*135\.79/);
  assert.match(await current.first().innerText(),/155\.00.*180\.00/);
  await field('extraTo').fill('2028-03-01');await field('amount').fill('125.25');
  assert.equal(await current.first().getAttribute('data-conflicts'),'1');
  assert(await confirm.isDisabled());assert(await submit.isDisabled());
  assert.match(await preview.innerText(),{zh:/多条/,en:/More than one/,ms:/Lebih daripada/}[lang]);
  assert.deepEqual(read(),before);
  await shot('conflict',adjust);
  await field('extraFrom').fill('2028-03-02');await field('extraTo').fill('2028-03-02');
  assert.equal(await current.first().getAttribute('data-invalid'),'1');
  assert.match(await current.first().innerText(),/2028-03-02/);
  assert.doesNotMatch(await current.first().innerText(),/999[.,]99/);
  assert(await confirm.isDisabled()&&await submit.isDisabled());
  assert.deepEqual(read(),before);
  await shot('invalid-price',adjust);
  // Only the contradictory old stay limits are unknown. A draft correcting
  // both values must not present the old pair as valid instructions.
  await field('amount').fill('123.45');
  await field('minStay').fill('1');await field('maxStay').fill('3');
  const repaired=preview.locator('tbody tr').filter({hasText:'2028-03-02'}).filter({hasText:'STD'});
  assert.equal(await repaired.count(),1);
  for(const [k,n] of [['minStay',1],['maxStay',3]]){
    assert((await repaired.locator('[data-rate-rule="'+k+'"]').innerText()).includes('— → '+n));
  }
  assert.deepEqual(read(),before);
  for(const key of ['minStay','maxStay','amount'])await field(key).fill('');
  await field('extraFrom').fill('2028-02-29');
  await field('extraTo').fill('2028-02-29');
  assert.equal(await current.first().getAttribute('data-invalid'),'0');
  await field('priceMode').selectOption('percent');await field('quickSign').selectOption('minus');
  await field('amount').fill('10');assert(await confirm.isDisabled());
  await field('priceMode').selectOption('fixed');await field('amount').fill('-101.50');
  await click('[data-rate-all]');await click('[data-rate-all]');
  assert.deepEqual(await loc('[data-rate-amount]').evaluateAll(nodes=>nodes.map(node=>node.valueAsNumber)),[-101.5,-101.5]);
  assert(await confirm.isDisabled()&&await submit.isDisabled());
  assert.deepEqual(read(),before);
  await field('amount').fill('123.45');
  await loc('[data-rate-amount]').first().fill('100.01');
  assert.equal(await preview.getAttribute('data-days'),'2');
  await confirm.check();
  await loc('[data-rate-search]').fill('WK');
  assert(!await confirm.isChecked()&&await submit.isDisabled());
  assert.equal(await form.locator('[data-rate-hidden]').getAttribute('data-rate-hidden'),'1');
  assert.equal(await preview.locator('tbody tr').count(),4);
  assert(await preview.locator('[data-rate-preview-hidden]').isVisible());
  await loc('[data-rate-search]').fill('');
  await field('minStay').fill('2');
  await field('ctd').selectOption('true');
  assert.equal(await preview.locator('[data-rate-limit-count]').getAttribute('data-rate-limit-count'),'4');
  for(const key of ['minStay','ctd'])assert.equal(await preview.locator('[data-rate-rule="'+key+'"]').count(),4);
  const originalViewport=page.viewportSize();
  await page.setViewportSize({width:390,height:930});
  assert(await preview.locator('.table-wrap').evaluate(el=>{
    const cells=Array.from(el.querySelectorAll('tbody td'));
    const parent=el.getBoundingClientRect();
    return cells.length===20&&el.scrollWidth<=el.clientWidth+1&&cells.every(td=>{
      const b=td.getBoundingClientRect();
      return b.width>0&&b.left>=parent.left-1&&b.right<=parent.right+1&&b.right<=innerWidth&&
        td.dataset.ratePreviewLabel&&getComputedStyle(td,'::before').content!=='none';
    });
  }),'On a phone every affected rate and limit must be visible without horizontal scrolling.');
  await shot('rule-changes',preview);
  await page.setViewportSize(originalViewport);
  // The synthetic server has accepted the write, but the desk still has
  // its old view until the reply arrives. Keep that reviewed draft intact.
  const gate=Promise.withResolvers(),accepted=Promise.withResolvers();
  const hold=async route=>{
    try{
      const response=await route.fetch({maxRedirects:0});
      accepted.resolve(response.status());
      await gate.promise;
      await route.fulfill({response});
    }catch(error){accepted.reject(error);}
  };
  const url=base+'/api/commands';
  await page.route(url,hold,{times:1});
  try{
    await confirm.check();await submit.click();
    await form.locator('[data-apply-rates]:disabled').waitFor();
    assert.equal(await accepted.promise,200);
    assert.equal(await form.getAttribute('aria-busy'),'true');
    assert.equal(read().rateChanges.length,4);
    for(const item of [field('amount'),field('from'),field('to'),confirm,submit,
      loc('#utility-close'),form.locator('[data-cancel-rates]'),form.locator('[data-rate-amount]').first()]){
      assert(await item.isDisabled());
    }
    await page.keyboard.press('Escape');
    assert(await loc('#utility-dialog').isVisible());
    assert.equal(await submit.innerText(),({zh:'正在保存…',en:'Saving…',ms:'Sedang menyimpan…'})[lang]);
    await shot('pending',form.locator('.rate-final'));
  }finally{gate.resolve();}
  await loc('#utility-dialog').waitFor({state:'hidden'});
  await page.unroute(url,hold);
  assert(await loc('#utility-close').isEnabled());
  const first=read();
  assert(first.rateChanges.every(r=>r.after.minStay===2&&r.after.ctd));
  assert.equal(first.rateChanges.length,4);assert.equal(first.revisions[propertyId],before.revisions[propertyId]+1);
  assert.deepEqual(first.rateChanges.filter(r=>r.after.planCode==='WK').map(r=>r.defaultBefore),[0,13579]);
  await open();
  await field('priceMode').selectOption('percent');await field('quickSign').selectOption('minus');
  await field('amount').fill('10');await confirm.check();
  const expectFreshMode=async(mode,unit,directions)=>{
   assert.equal(await field('priceMode').inputValue(),mode);
   assert.equal(await field('amount').inputValue(),'');
   assert.equal(await sign.count(),directions);
   assert.equal(await field('quickSign').isVisible(),directions>0);
   assert((await form.locator('[data-quick-label]').textContent()).endsWith(unit));
   const inputs=loc('[data-rate-amount]');
   assert.deepEqual(await inputs.evaluateAll(nodes=>nodes.map(n=>n.value)),['','']);
   assert(!await confirm.isChecked()&&await confirm.isDisabled()&&await submit.isDisabled());
   assert.equal(await preview.locator('tbody').count(),0);
   assert.deepEqual(read(),first);
  };
  await field('priceMode').evaluate(node=>{node.value='fixed';});
  await submit.click();
  await expectFreshMode('fixed','MYR',0);
  await shot('mode-reset',adjust);
  await field('amount').fill('145');
  await form.evaluate(f=>{
   f.elements.priceMode.value='percent';
   f.elements.quickSign.value='minus';
   f.elements.amount.value='15';
  });
  await confirm.click();
  await expectFreshMode('percent','%',2);
  await field('amount').fill('10');await sign.first().selectOption('minus');await confirm.check();
  await field('priceMode').evaluate(node=>{node.value='delta';});
  await submit.click();
  await expectFreshMode('delta','MYR',2);
  await field('priceMode').selectOption('percent');await field('quickSign').selectOption('minus');
  await field('amount').fill('10');await confirm.check();
  // Restore controls with no input/change events, as a browser can do on return.
  // Submitting a stale confirmation must only refresh the preview.
  await field('quickSign').evaluate(node=>{node.value='plus';});
  await submit.click();
  assert(!await confirm.isChecked()&&await submit.isDisabled());
  assert.equal(await sign.last().inputValue(),'plus');
  assert.deepEqual(read(),first);
  await confirm.check();
  await field('amount').evaluate(node=>{node.value='20';});
  await submit.click();
  assert(!await confirm.isChecked()&&await submit.isDisabled());
  assert.deepEqual(await loc('[data-rate-amount]').evaluateAll(nodes=>nodes.map(node=>node.valueAsNumber)),[20,20]);
  assert.deepEqual(read(),first);
  await field('quickSign').selectOption('minus');await field('amount').fill('10');await confirm.check();
  await sign.first().selectOption('plus');
  assert(!await confirm.isChecked()&&await submit.isDisabled());
  assert.match(await preview.innerText(),/110\.01/);assert.match(await preview.innerText(),/111\.11/);
  assert.equal(await sign.last().inputValue(),'minus');
  assert(await adjust.evaluate(e=>e.scrollWidth<=e.clientWidth+1),'rate inputs should fit');
  await shot('directions',adjust);
  await field('minStay').fill('0');await field('ctd').selectOption('false');
  assert.equal(await preview.locator('[data-rate-limit-count]').getAttribute('data-rate-limit-count'),'4');
  assert(await preview.locator('[data-rate-rule=ctd]').evaluateAll(nodes=>nodes.length===4&&nodes.every(n=>n.textContent.includes('× → ✓'))));
  await apply();
  await page.reload();await nav();
  const after=read();
  assert.deepEqual(after.rateChanges.slice(4).map(r=>r.adjustment),[1000,1000,-1000,-1000]);
  assert.deepEqual(after.rateChanges.slice(4).map(r=>r.after.amount),[11001,11001,11111,11111]);
  assert.equal(new Set(after.rateChanges.map(r=>r.batchId)).size,2);
  assert(after.rateChanges.slice(4).every(r=>r.before.minStay===2&&r.before.ctd&&r.after.minStay===0&&r.after.ctd===false));
  const receiptCount=store.db.prepare('SELECT count(*) AS n FROM receipts').get().n;
  assert.equal(receiptCount,4,'two initial plans and two saved batches');
  assert.equal(after.revisions[propertyId],before.revisions[propertyId]+2);
  assert.deepEqual(after.rateCells.filter(r=>r.date==='2028-03-01'),before.rateCells.filter(r=>r.date==='2028-03-01'));
  await click('#nav [data-view=rateHistory]');
  assert.equal(await loc('[data-rate-history-row]').count(),4);
  const history=await loc('.rate-history').innerText();
  assert.match(history,/135\.79/);assert.match(history,/\+10\.00%/);assert.match(history,/-10\.00%/);
  await loc('#rate-history-filter [name=planCode]').selectOption('WK');
  assert.equal(await loc('[data-rate-history-row]').count(),2);
  await loc('#rate-history-filter [name=item]').selectOption('ctd');
  assert.equal(await loc('[data-rate-history-row]').count(),2);
  assert.equal(await loc('[data-history-batch]').count(),2);
  assert((await loc('[data-history-detail]').allTextContents()).every(text=>text.includes('CTD')));
  await loc('#rate-history-filter [name=item]').selectOption('amount');
  await page.setViewportSize({width:390,height:1000});
  assert(await loc('.rate-history .table-wrap').evaluate(e=>e.scrollWidth<=e.clientWidth+1),'price changes and prior values must fit the mobile viewport');
  assert(await loc('[data-history-detail]').evaluateAll(cells=>cells.length===2&&cells.every(c=>{
    const b=c.getBoundingClientRect();
    return b.width>0&&b.left>=0&&b.right<=innerWidth&&c.dataset.label&&getComputedStyle(c,'::before').content!=='none';
  })),'the change label and prior amount must stay visible');
  const panel=loc('.rate-history');
  await page.setViewportSize({width,height:lang==='ms'?1740:1120});
  await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));
  // Check that the real header does not cover the filters on first view.
  assert(await loc('#rate-history-filter input').first().evaluate(el=>{
   const b=el.getBoundingClientRect();
   return document.elementFromPoint(b.left+b.width/2,b.top+b.height/2)===el;
  }),'date control hidden beneath a fixed header');
  await shot('history',panel);
  for(const key of ['orders','blocks','resources','businessDates'])assert.deepEqual(read()[key],before[key]);
  assert.deepEqual(read().rateChanges,after.rateChanges);assert.deepEqual(errors,[]);assert.deepEqual(outside,[]);
  // A property that first entered inventory without default rates can add
  // them later. Validate the saved amount through a real synthetic arrival.
  const today=localDay(new Date().toISOString()),yesterday=addDays(today,-1);
  const post=command=>store.command(user,{key:randomUUID(),expectedRevision:read().revisions[propertyId],
    command:{propertyId,...command}});
  const occupied=post({type:'create',date:today,guest:'TEST Previous',productId:'room',gender:'any',
    start:yesterday,end:today,resourceId:'TEST-KL-R1',nightly:9900});
  post({type:'checkin',date:yesterday,orderId:occupied.id});
  const prior=read().orders.find(o=>o.id===occupied.id);
  assert.equal(prior.status,'checked_in');
  await page.reload();
  await click('[data-property="TEST-KL"]');
  await loc('#language').selectOption(lang);
  await click('#global-nav [data-view=resourcesSettings]');
  await click('[data-catalog=type][data-id="'+room+'"]');
  const catalog=loc('#catalog-form');
  assert.equal(await catalog.locator('[name=wk0]').inputValue(),'');
  await catalog.locator('[name=name_en]').fill('TEST Twin');
  await catalog.locator('[data-fill-week]').fill('86.50');
  await catalog.locator('[type=checkbox]').check();
  const week=catalog.locator('.weekday-fields');
  for(const testWidth of new Set([390,320,width])){
   await page.setViewportSize({width:testWidth,height:1000});
   assert(await week.evaluate(box=>{
    const fields=[...box.querySelectorAll('input')];
    const bounds=box.getBoundingClientRect();
    return fields.length===8&&box.scrollWidth<=box.clientWidth+1&&fields.every(input=>{
      const rect=input.getBoundingClientRect();
      return input.value==='86.50'&&rect.width>=102&&rect.left>=bounds.left&&rect.right<=bounds.right+1;
    });
   }),lang+' '+testWidth+' all weekday rates must have room for the full amount');
  }
  await shot('default',week);
  await catalog.locator('.primary').click();
  await loc('#utility-dialog').waitFor({state:'hidden'});
  const updated=read();
  const code=updated.roomTypes.find(t=>t.id===room).defaultRatePlanCode;
  assert(code);
  assert.deepEqual(updated.ratePlans.find(p=>p.code===code).weekdayAmounts,Array(7).fill(8650));
  assert.deepEqual(updated.rateCells,after.rateCells);
  await click('#global-nav [data-view=calendar]');
  await click('#new');
  const editor=loc('#reservation-form');
  const input=k=>editor.locator('[data-field="'+k+'"]');
  if(await input('roomTypeId').inputValue()!==room)await input('roomTypeId').selectOption(room);
  assert.equal(await input('resourceId').inputValue(),'');
  assert.equal(await input('start').inputValue(),today);
  assert.equal(await input('ratePlanCode').inputValue(),code);
  assert.equal(await input('nightly').inputValue(),'86.50');
  await input('guestFirst').fill('TEST New');
  await editor.locator('[data-person-field=name]').first().fill('TEST New');
  await input('autoAssign').check();
  await shot('walkin',editor.locator('.composer-footer'));
  // Direct check-in queues one separate departure-cleaning task. Wait for
  // that specific write before measuring the next operation's revision.
  const task=page.waitForResponse(res=>res.url()===base+'/api/commands'&&res.request().postDataJSON()?.command?.type==='housekeeping_task');
  await editor.locator('button[value=checkin]').click();
  await editor.waitFor({state:'hidden'});
  const cleaned=await task;
  assert(cleaned.ok());
  assert.equal(cleaned.request().postDataJSON().command.scheduleSource,'arrival');
  const result=read(),arrived=result.orders.find(o=>o.id!==occupied.id);
  assert.equal(result.orders.length,2);
  assert.deepEqual(result.orders.find(o=>o.id===occupied.id),prior);
  assert.equal(arrived.status,'checked_in');
  assert.equal(cleaned.request().postDataJSON().command.resourceId,arrived.resourceId);
  assert.equal(cleaned.request().postDataJSON().command.date,arrived.end);
  assert(arrived.resourceId&&arrived.resourceId!==prior.resourceId);
  assert.equal(arrived.nightly,8650);
  assert.equal(arrived.ratePlanCode,code);
  assert.deepEqual(result.rateChanges,after.rateChanges);
  // Select the synthetic bed group, then narrow it before committing the
  // weekday union. The existing walk-in and its original rate must survive.
  await click('#global-nav [data-view=calendar]');
  await click('details.calendar-bulk:has([data-bulk-mode=block]) summary');
  await click('[data-bulk-mode=block]');
  const closure=loc('#bulk-form'),group=closure.locator('[data-bulk-group]:has([value="TEST-KL-B1"])');
  await group.locator('[data-bulk-group-all]').check();
  assert.equal(await closure.locator('[name=resource]:checked').count(),await group.locator('[name=resource]').count());
  await group.locator('[data-bulk-group-all]').uncheck();
  await group.locator('[value="TEST-KL-B1"]').check();
  assert(await group.locator('[data-bulk-group-all]').evaluate(c=>c.indeterminate));
  assert(!(await group.locator('summary').innerText()).includes('legacy-bed'));
  await group.evaluate(n=>n.parentElement.scrollTop+=n.getBoundingClientRect().top-n.parentElement.getBoundingClientRect().top-1);
  await shot('room-types',closure.locator('[data-bulk-selection]'));
  await click('[data-bulk-next]');
  await closure.locator('[name=start]').fill('2028-02-28');
  await closure.locator('[name=end]').fill('2028-03-03');
  await click('[data-add-block-range]');
  await closure.locator('[name=start]').last().fill('2028-03-02');
  await closure.locator('[name=end]').last().fill('2028-03-07');
  for(const n of [3,5,6,7])await closure.locator('[name=weekday][value="'+n+'"]').uncheck();
  assert.equal(await closure.locator('[data-block-nights]').innerText(),'4');
  assert.equal(await closure.locator('[data-block-preview] li').count(),3);
  await closure.locator('[name=reason]').fill('TEST');
  await closure.locator('[name=confirmed]').check();
  await closure.locator('[name=blockType]').selectOption('maintenance');
  assert(!await closure.locator('[name=confirmed]').isChecked());
  for(const w of new Set([320,390,width])){
    await page.setViewportSize({width:w,height:1000});
    assert(await closure.evaluate(node=>node.scrollWidth<=node.clientWidth+1),lang+' '+w+' closure dialog overflow');
  }
  await page.setViewportSize({width,height:1850});
  await shot('periods',closure.locator('[data-bulk-review]'));
  await page.setViewportSize({width,height:1000});
  await closure.locator('[name=confirmed]').check();
  await click('[data-bulk-apply]');
  await loc('#utility-dialog').waitFor({state:'hidden'});
  const reviewed=read();
  assert.deepEqual(reviewed.orders,result.orders);
  assert.deepEqual(reviewed.rateChanges,result.rateChanges);
  assert.equal(reviewed.revisions[propertyId],result.revisions[propertyId]+1);
  assert.deepEqual(reviewed.blocks.slice(result.blocks.length).map(b=>[b.start,b.end]),[
    ['2028-02-28','2028-03-01'],['2028-03-02','2028-03-03'],['2028-03-06','2028-03-07']
  ]);
  console.log('PASS',lang,'room group and three periods, four nights, one revision, no changes to rates or existing stays');
  // Two visibly identical names must never allow a different plan to be archived.
  post({type:'rate_plan_save',code:'STD2',name:'Standard',roomTypeIds:[room]});
  post({type:'directory_entry_save',kind:'hourly',date:today,id:'TEST-HOUR',name:'Synthetic hour',
    baseAmount:2000,minHours:2,maxHours:8,unitHours:2,unitAmount:500,roomTypeId:room});
  const beforeRestored=read();
  await page.reload();await nav();await click('[data-rates-open]');
  const archive=loc('#rate-archive-form'),choice=archive.locator('[name=planCode]');
  for(const key of ['STD','STD2']){
    const option=choice.locator('option[value="'+key+'"]');
    assert.equal(await option.textContent(),'Standard · '+key);
  }
  await choice.selectOption('STD');await archive.locator('[name=confirmed]').check();
  await choice.evaluate(el=>{el.value='STD2';});
  await archive.locator('button').click();
  await loc('#utility-error').filter({hasText:/重新核对|review|semak/i}).waitFor();
  assert(!await archive.locator('[name=confirmed]').isChecked());
  await click('#utility-close');
  // Silent browser restoration must reveal the revised subtotal first. Do
  // not create a booking; leave both stores' business data untouched.
  await click('#new');
  await editor.locator('[data-command=toggle-bulk]').click();
  await editor.locator('[data-command=bulk-multiple]').click();
  const row=editor.locator('[data-bulk-matrix] [data-bulk-type="'+room+'"]');
  const quantity=row.locator('[data-bulk-field=quantity]');
  await quantity.fill('1');
  await row.locator('[data-bulk-field=ratePlanCode]').selectOption('');
  const manual=row.locator('[data-bulk-field=nightly]');
  await manual.evaluate(el=>{
    window.syntheticPriceEvents=[];
    for(const type of ['input','change','blur'])el.addEventListener(type,()=>window.syntheticPriceEvents.push([type,el.value]));
  });
  await manual.fill('47');
  const stage=editor.locator('[data-command=bulk-stage]');
  assert(!await stage.isDisabled());
  const entries=editor.locator('[data-row]'),startRows=await entries.count();
  await manual.evaluate(el=>{el.value='0';});await stage.click();
  assert.equal(await entries.count(),startRows,JSON.stringify(await page.evaluate(()=>window.syntheticPriceEvents)));
  await loc('#reservation-error').filter({hasText:/尚未加入|No rooms were added|Tiada bilik ditambah/}).waitFor();
  await shot('restored-input',loc('#reservation-error'));
  await stage.click();
  assert.equal(await entries.count(),startRows+1);
  assert.equal(Number(await editor.locator('[data-field=nightly]').last().inputValue()),0);
  const reviewedMessage=loc('#reservation-error').filter({hasText:/本次未保存|Nothing saved|Tiada tempahan disimpan/});
  await input('guestFirst').fill('TEST Draft');
  const lastPrice=input('nightly').last();
  await lastPrice.fill('47');
  await lastPrice.evaluate(el=>{el.value='0';});
  await editor.locator('button[value=reserve]').click();
  await reviewedMessage.waitFor();
  assert.equal(await entries.count(),startRows+1);
  assert.equal(Number(await lastPrice.inputValue()),0);
  assert.deepEqual(read(),beforeRestored);
  await editor.locator('[data-command=booking-kind][data-kind=hourly]').click();
  const hourly=loc('#hourly-reservation-form'),hours=hourly.locator('[name=hours]');
  await hourly.locator('[name=guest]').fill('TEST Hour');
  await hourly.locator('[name=startTime]').fill('10:00');
  await hours.fill('3');
  assert.match(await hourly.locator('[data-hourly-quote]').innerText(),/25\.00/);
  await hours.evaluate(el=>{el.value='8';});
  await hourly.locator('button:not([type=button])').click();
  await reviewedMessage.waitFor();
  assert.match(await hourly.locator('[data-hourly-quote]').innerText(),/35\.00/);
  await shot('hourly-review',hourly.locator('.composer-scroll'));
  assert.deepEqual(read(),beforeRestored);
  console.log('PASS',lang,'two same-name plans distinguished, restored archive rejected, zero draft reviewed twice, overnight and hourly changes reviewed before save');
  // Keep a reviewed draft open while another manager posts new rates on
  // the same dates. Check the dialog, underlying calendar and durable history.
  // The delta mode requires an explicitly priced night on March 1 as well.
  post({type:'rates_bulk_update',planCode:'WK',roomTypeIds:[room],amount:11111,
    weekdays:[1,2,3,4,5,6,7],ranges:[{from:'2028-03-01',to:'2028-03-01'}]});
  const competing=store.createUser({username:'synthetic-manager',password:randomUUID(),role:'admin',propertyIds:[propertyId]});
  await page.reload();await nav();await click('[data-rates-open]');
  await form.locator('[data-plan-choice]').filter({hasText:/WK/}).locator('[data-rate-target]').check();
  await field('from').fill('2028-02-28');await field('to').fill('2028-02-29');
  await click('[data-add-rate-range]');await field('extraFrom').fill('2028-02-29');await field('extraTo').fill('2028-03-01');
  await field('priceMode').selectOption('delta');await field('amount').fill('4.25');
  assert.match(await preview.innerText(),/115\.36/);
  await confirm.check();
  const manager=loc('#utility-body');
  await manager.locator('[data-rate-plan-search]').fill('WK');
  await manager.locator('[data-rate-view]').selectOption('restrictions');
  const beforeCompeting=read();
  store.command(competing,{key:randomUUID(),expectedRevision:beforeCompeting.revisions[propertyId],
    command:{propertyId,type:'rates_bulk_update',planCode:'WK',roomTypeIds:[room],amount:18035,
      weekdays:[1,2,3,4,5,6,7],ranges:[{from:'2028-02-28',to:'2028-03-01'}]}});
  const winning=read();
  const conflict=page.waitForResponse(res=>res.url()===base+'/api/commands'&&res.request().postDataJSON()?.command?.type==='rates_bulk_update');
  await submit.click();
  assert.equal((await conflict).status(),409);
  await preview.locator('[role=alert]').waitFor();
  assert(await confirm.isDisabled()&&await submit.isDisabled()&&!await confirm.isChecked());
  assert.equal(await field('amount').inputValue(),'4.25');
  assert.equal(await manager.locator('[data-rate-plan-search]').inputValue(),'WK');
  assert.equal(await manager.locator('[data-rate-view]').inputValue(),'restrictions');
  for(const root of ['#utility-body','#content'])for(const date of ['2028-02-28','2028-02-29','2028-03-01']){
    assert.match(await loc(root+' [data-rate-plan=WK] [data-rate-cell="'+date+'"] strong').textContent(),/180\.35/);
  }
  const changes=manager.locator('table').last();
  for(let i=0;i<3;i++)assert.match(await changes.locator('tbody tr').nth(i).locator('td').nth(3).textContent(),/180\.35/);
  await shot('conflict-review',preview);
  await shot('fresh-change',changes.locator('tbody tr').nth(1));
  assert.deepEqual(read(),winning);
  assert.deepEqual(winning.orders,beforeCompeting.orders);
  assert.equal(winning.rateChanges.length,beforeCompeting.rateChanges.length+3);
  console.log('PASS',lang,'conflict 409, stale write rejected, both calendars and 3 history records show 180.35, original draft retained');
  {
   // The accepted sparse price days can be years apart. Both history views
   // and a real CSV export must agree without expanding all intervening days.
   await page.reload();await nav();await click('[data-rate-batch-open]');
   const days=['2031-01-01','2034-02-02'];
   await form.locator('[data-plan-choice]').filter({hasText:/WK/}).locator('[data-rate-target]').check();
   await field('from').fill(days[0]);await field('to').fill(days[0]);
   await click('[data-add-rate-range]');await field('extraFrom').fill(days[1]);await field('extraTo').fill(days[1]);
   await field('amount').fill('263.71');await field('amount').blur();
   assert.equal(await preview.getAttribute('data-days'),'2');
   await apply();
   const updated=read();
   const saved=updated.rateChanges.slice(winning.rateChanges.length);
   assert.equal(saved.length,2);
   assert.equal(new Set(saved.map(r=>r.batchId)).size,1);
   assert(saved.every(r=>r.after.planCode==='WK'&&r.after.amount===26371));
   assert.deepEqual(updated.orders,winning.orders);
   await page.reload();await nav();await click('#nav [data-view=rateHistory]');
   for(const [name,value] of [['from',days[0]],['to',days[1]]]){
     const d=loc('#rate-history-filter [name='+name+']');
     await d.fill(value);await d.dispatchEvent('change');
   }
   assert.equal(await loc('[data-rate-history-row]').count(),1);
   const dates=await loc('[data-history-dates]').innerText();
   assert(days.every(day=>dates.includes(day)));
   // Test the real shortcut at normal height before capturing a taller
   // evidence image. A screenshot with the navigation hidden is not a hit test.
   for(const w of [412,320,390,760]){
     await page.setViewportSize({width:w,height:1000});
     await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));
     assert(await loc('#rate-history-filter [name=from]').evaluate(el=>{
       const b=el.getBoundingClientRect();
       return document.elementFromPoint(b.left+b.width/2,b.top+b.height/2)===el;
     }),lang+' date not reachable at '+w);
     const visible=await loc('[data-history-time]').evaluate(cell=>{
       cell.scrollIntoView({block:'end',behavior:'instant'});
       const b=cell.getBoundingClientRect(),plus=document.querySelector('#new').getBoundingClientRect();
       return b.right<=innerWidth+1&&b.left>=0&&cell.scrollWidth<=cell.clientWidth+1&&
         (plus.right<=b.left||plus.left>=b.right||plus.top>=b.bottom||plus.bottom<=b.top);
     });
     assert(visible,lang+' order shortcut overlaps time or batch at '+w);
     assert(await loc('.rate-history .table-wrap').evaluate(el=>el.scrollWidth<=el.clientWidth+1),lang+' history overflow '+w);
     await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));
     assert(await loc('#new').evaluate(button=>{
       const b=button.getBoundingClientRect();
       return b.width>0&&b.height>0&&button.contains(document.elementFromPoint(b.left+b.width/2,b.top+b.height/2));
     }),lang+' order shortcut not reachable at '+w);
   }
   await page.setViewportSize({width,height:1250});
   const needed=await panel.evaluate(el=>Math.ceil(el.getBoundingClientRect().bottom)+24);
   if(needed>1250)await page.setViewportSize({width,height:needed});
   await panel.screenshot({path:join(output,lang+'-sparse-history.png'),animations:'disabled'});
   await click('#global-nav [data-view=dataCenter]');await click('#nav [data-view=parityWorkspace]');
   const reportInput=name=>loc('[data-parity-query] [name="'+name+'"]');
   await reportInput('kind').selectOption('rateHistory');
   assert.doesNotMatch(await loc('[data-report-to-label]').innerText(),/366|31/);
   await reportInput('planCode').selectOption('WK');
   const batchId=saved[0].batchId;
   for(const [name,value] of [['from',days[0]],['to',days[1]],['search',batchId.slice(0,8)]]){
     await reportInput(name).fill(value);await reportInput(name).dispatchEvent('change');
   }
   assert.equal(await loc('[data-parity-results] tbody tr').count(),2);
   const report=await loc('[data-parity-results]').innerText();
   assert(days.every(day=>report.includes(day))&&report.includes('263.71'));
   for(const w of new Set([width,360,760,1080,1440])){
     await page.setViewportSize({width:w,height:1300});
     const box=loc('[data-parity-results]');
     assert(await box.evaluate(node=>{
       const wrap=node.querySelector('.table-wrap');
       if(!wrap||wrap.scrollWidth>wrap.clientWidth+1)return false;
       return Array.from(node.querySelectorAll('tbody td')).every(cell=>{
         const rect=cell.getBoundingClientRect();
         return rect.left>=-1&&rect.right<=innerWidth+1&&cell.scrollWidth<=cell.clientWidth+1&&
           cell.dataset.label&&rect.height>0;
       });
     }),lang+' price history should fit at '+w);
     if(w<=760){
       assert(await loc('#new').evaluate(button=>getComputedStyle(button).position==='static'),lang+' report shortcut must clear price rows');
     }
     if(width===w){
       await box.evaluate(n=>n.scrollIntoView({block:'center',behavior:'instant'}));
       assert(await box.locator('p').first().evaluate(title=>{
         const b=title.getBoundingClientRect();
         return title.contains(document.elementFromPoint(b.left+8,b.top+b.height/2));
       }),lang+' title must clear the desk navigation');
       await shot('sparse-report',box);
     }
   }
   const download=page.waitForEvent('download');await click('[data-parity-csv]');
   const file=await download;
   const chunks=[];for await(const chunk of await file.createReadStream())chunks.push(chunk);
   const csv=Buffer.concat(chunks).toString('utf8');
   assert.equal(csv.trim().split(/\r?\n/).length,3);
   assert(days.every(day=>csv.includes(day))&&csv.includes('263.71'));
   assert(!csv.includes(batchId)&&csv.includes(batchId.slice(0,8)));
   assert.deepEqual(read(),updated);
   console.log('PASS',lang,'one 2031 + 2034 WK submission at 263.71, reload, two entries in report and CSV');

   // Corrupt only a synthetic linked plan. Explicit opening must fail as a
   // unit while closing the same two dates must remain possible.
   store.command(user,{key:randomUUID(),expectedRevision:updated.revisions[propertyId],command:{
     type:'rate_plan_save',propertyId,code:'LEGACY',name:'Legacy terms',roomTypeIds:[room],
     parentCode:'WK',adjustmentMode:'percent',adjustment:1000}});
   const fixture=JSON.parse(db.prepare('SELECT body FROM properties WHERE id=?').get(propertyId).body);
   fixture.ratePlans.find(p=>p.code==='LEGACY').cancellationPolicy={kind:'partial',percent:-1};
   db.prepare('UPDATE properties SET body=? WHERE id=?').run(JSON.stringify(fixture),propertyId);
   const invalid=read(),policy={zh:'取消政策',en:'cancellation policy',ms:'polisi pembatalan'}[lang];
   await page.setViewportSize({width,height:1100});
   await page.reload();await nav();
   await loc('#rate-page-date').fill(days[0]);
   const cell=loc('[data-rate-plan="LEGACY"] [data-rate-cell="'+days[0]+'"]');
   assert((await cell.innerText()).toLowerCase().includes(policy));
   await click('[data-rate-batch-open]');
   await form.locator('[data-plan-choice]').filter({hasText:/WK/}).locator('[data-rate-target]').check();
   await field('from').fill(days[0]);await field('to').fill(days[0]);
   await click('[data-add-rate-range]');await field('extraFrom').fill(days[1]);await field('extraTo').fill(days[1]);
   await field('amount').fill('263.71');await field('amount').blur();
   await field('sale').selectOption('open');
   assert(await confirm.isDisabled()&&await submit.isDisabled());
   assert((await preview.innerText()).toLowerCase().includes(policy));
   assert.deepEqual(read(),invalid);
   await shot('open-blocked',preview);
   await field('sale').selectOption('closed');
   assert.equal(await preview.locator('[data-rate-unbookable]').count(),2);
   await shot('close-review',preview);
   await apply();
   const stopped=read();
   const changes=stopped.rateChanges.slice(invalid.rateChanges.length);
   assert.equal(changes.length,4);
   for(const plan of ['WK','LEGACY'])for(const date of days){
     assert(changes.some(r=>r.after.planCode===plan&&r.after.date===date&&r.after.sale==='closed'));
   }
   assert.deepEqual(stopped.orders,updated.orders);
   assert.deepEqual(stopped.rateChanges.slice(0,invalid.rateChanges.length),invalid.rateChanges);
   await page.reload();await nav();await loc('#rate-page-date').fill(days[0]);
   assert.equal(await cell.locator('[data-rate-recorded-closed]').count(),1);
   const count=await cell.locator('[data-rate-type-inventory]').innerText();
   assert(count.startsWith({zh:'房型余量',en:'Room type remaining',ms:'Baki jenis bilik'}[lang]));
   assert.equal(count,await loc('[data-rate-plan="WK"] [data-rate-cell="'+days[0]+'"] [data-rate-type-inventory]').innerText());
   assert.equal(await cell.locator('[data-rate-sale],[data-rate-restrictions]').count(),0);
   await shot('closed-policy',cell);
   console.log('PASS',lang,'invalid linked policy blocks opening, 2 dates x 2 plans closed, history and orders intact');

   // An explicit null is not an omitted rule. Restore the policy in the
   // synthetic fixture only. At the same price, repair the first child's
   // corrupt sale flag and leave the second child's implicit open unchanged.
   const old=JSON.parse(db.prepare('SELECT body FROM properties WHERE id=?').get(propertyId).body);
   delete old.ratePlans.find(p=>p.code==='LEGACY').cancellationPolicy;
   for(const row of old.rateCells.filter(r=>r.planCode==='LEGACY'&&days.includes(r.date))){
     if(row.date===days[0])row.sale=null;
     else delete row.sale;
   }
   db.prepare('UPDATE properties SET body=? WHERE id=?').run(JSON.stringify(old),propertyId);
   const oldState=read();
   await page.reload();await nav();await loc('#rate-page-date').fill(days[0]);
   assert.equal(await cell.locator('[data-rate-cell-invalid]').count(),1);
   await click('[data-rate-batch-open]');
   await form.locator('[data-plan-choice]').filter({hasText:/WK/}).locator('[data-rate-target]').check();
   await field('from').fill(days[0]);await field('to').fill(days[0]);
   await click('[data-add-rate-range]');await field('extraFrom').fill(days[1]);await field('extraTo').fill(days[1]);
   await field('amount').fill('263.71');await field('amount').blur();
   await field('sale').selectOption('open');
   assert.equal(await preview.locator('[data-rate-rule="sale"]').count(),3,'two parent dates and one damaged child');
   assert.equal(await preview.locator('[data-rate-limit-count]').getAttribute('data-rate-limit-count'),'3');
   assert.match(await preview.locator('[data-rate-rule="sale"]').last().innerText(),/— →/);
   assert.deepEqual(read(),oldState);
   await shot('repair-preview',preview);
   // On a phone the last linked row is below the scroll fold. Check the
   // actual receipt line, not only the first two base prices in the image.
   if(width<=760){
     const repairedCell=preview.locator('[data-rate-rule="sale"]').last();
     await repairedCell.scrollIntoViewIfNeeded();
     assert(await repairedCell.evaluate(el=>{
       const area=el.closest('.table-wrap').getBoundingClientRect(),rect=el.getBoundingClientRect();
       return rect.left>=area.left&&rect.right<=area.right+1&&rect.top>=area.top&&rect.bottom<=area.bottom+1&&
         rect.top>=0&&rect.bottom<=innerHeight&&el.scrollWidth<=el.clientWidth+1;
     }),'last corrected rule must be readable on a phone');
     await shot('repair-child',repairedCell.locator('xpath=ancestor::tr'));
   }
   await apply();
   const repaired=read(),batch=repaired.rateChanges.slice(oldState.rateChanges.length);
   assert.equal(batch.length,3);
   assert.equal(new Set(batch.map(r=>r.batchId)).size,1);
   const linked=batch.filter(r=>r.after.planCode==='LEGACY');
   assert.deepEqual(linked.map(r=>[r.after.date,r.before.sale,r.after.sale,r.before.amount,r.after.amount]),
     [[days[0],null,'open',29008,29008]]);
   assert.deepEqual(repaired.rateChanges.slice(0,oldState.rateChanges.length),oldState.rateChanges);
   assert.deepEqual(repaired.orders,oldState.orders);
   await page.reload();await nav();await loc('#rate-page-date').fill(days[0]);
   assert.equal(await cell.locator('[data-rate-cell-invalid],[data-rate-sale]').count(),0);
   assert.match(await cell.innerText(),/290[.,]08/);
   await click('#nav [data-view=rateHistory]');
   await loc('#rate-history-filter [name=planCode]').selectOption('LEGACY');
   await loc('#rate-history-filter [name=item]').selectOption('sale');
   const opened={zh:'开售',en:'Open',ms:'Dibuka'}[lang];
   const repairedRow=loc('[data-rate-history-row]').filter({hasText:'— → '+opened});
   assert.equal(await repairedRow.count(),1);
   assert.equal(await repairedRow.locator('[data-history-dates]').innerText(),days[0]);
   await click('#global-nav [data-view=dataCenter]');await click('#nav [data-view=parityWorkspace]');
   await reportInput('kind').selectOption('rateHistory');
   await reportInput('planCode').selectOption('LEGACY');
   await reportInput('adjustmentItem').selectOption('sale');
   for(const [name,value] of [['from',days[0]],['to',days[1]],['search',batch[0].batchId.slice(0,8)]]){
     await reportInput(name).fill(value);await reportInput(name).dispatchEvent('change');
   }
   assert.equal(await loc('[data-parity-results] tbody tr').count(),1);
   const repairedFile=page.waitForEvent('download');await click('[data-parity-csv]');
   const parts=[];for await(const chunk of await (await repairedFile).createReadStream())parts.push(chunk);
   const exportText=Buffer.concat(parts).toString('utf8');
   assert.equal(exportText.trim().split(/\r?\n/).length,2);
   assert(exportText.includes(days[0])&&!exportText.includes(days[1])&&exportText.includes('290.08 · —')&&exportText.includes('290.08 · '+opened));
   assert.deepEqual(read(),repaired);
   console.log('PASS',lang,'reopened same-price linked date, 3 changes, one child repair in preview, history and CSV');

   // A real notification poll must invalidate a reviewed draft as soon as
   // refreshed prices arrive. Only the unread count and timer are simulated.
   await page.clock.install();
   const feed=base+'/api/notifications';
   let unread=0;
   const notifications=r=>r.fulfill({json:{unread}});
   await page.route(feed,notifications);
   await page.reload();await nav();
   const poll=async()=>{
     const response=page.waitForResponse(feed);
     await page.clock.fastForward(60500);
     assert.equal((await response).status(),200);
   };
   await poll();
   await click('[data-rate-batch-open]');
   await form.locator('[data-plan-choice]').filter({hasText:/WK/}).locator('[data-rate-target]').check();
   await field('from').fill('2028-02-28');await field('to').fill('2028-02-29');
   await click('[data-add-rate-range]');await field('extraFrom').fill('2028-02-29');await field('extraTo').fill('2028-03-01');
   await field('priceMode').selectOption('delta');await field('amount').fill('4.25');
   await confirm.check();assert(!await submit.isDisabled());
   assert.match(await preview.innerText(),/184\.60/);
   const beforeNotice=read();
   store.command(competing,{key:randomUUID(),expectedRevision:beforeNotice.revisions[propertyId],
     command:{propertyId,type:'rates_bulk_update',planCode:'WK',roomTypeIds:[room],amount:123456,
       weekdays:[1,2,3,4,5,6,7],ranges:[{from:'2028-02-28',to:'2028-03-01'}]}});
   const notified=read();
   assert.deepEqual(notified.orders,beforeNotice.orders);
   const changed=notified.rateChanges.slice(beforeNotice.rateChanges.length);
   assert.equal(changed.length,6);
   assert.equal(new Set(changed.map(r=>r.batchId)).size,1);
   for(const date of ['2028-02-28','2028-02-29','2028-03-01']){
     const onDate=changed.filter(r=>r.after.date===date);
     assert.equal(onDate.find(r=>r.after.planCode==='WK')?.after.amount,123456);
     assert.equal(onDate.find(r=>r.after.planCode==='LEGACY')?.after.amount,135802);
   }
   unread++;await poll();
   await form.locator('[name=confirmed]:disabled').waitFor({state:'attached'});
   assert(!await confirm.isChecked()&&await submit.isDisabled());
   assert.equal(await field('amount').inputValue(),'4.25');
   assert.equal(await field('extraFrom').inputValue(),'2028-02-29');
   assert.equal(await field('extraTo').inputValue(),'2028-03-01');
   assert.equal(await preview.locator('table').count(),0);
   assert.match(await preview.innerText(),/数据已更新|Data changed|Data berubah/);
   assert.equal((await form.locator('[data-rate-current]').first().innerText()).trim(),'—');
   await shot('notice-review',form.locator('[data-rate-preview]'));
   await form.locator('[data-cancel-rates]').click();
   await page.unroute(feed,notifications);
   await click('#nav [data-view=rateHistory]');
   const priceDetail=loc('[data-rate-history-row]').filter({hasText:'1,234.56'}).locator('[data-history-detail]');
   assert.equal(await priceDetail.count(),1);
   const copied=(await priceDetail.innerText()).match(/(?:MYR|RM)\s*1,234\.56/)?.[0];
   assert(copied);
   await click('#global-nav [data-view=dataCenter]');await click('#nav [data-view=parityWorkspace]');
   await reportInput('kind').selectOption('rateHistory');
   await reportInput('planCode').selectOption('WK');
   for(const [name,value] of [['from','2028-02-28'],['to','2028-03-01'],['search',copied]]){
     await reportInput(name).fill(value);await reportInput(name).dispatchEvent('change');
   }
   assert.equal(await loc('[data-parity-results] tbody tr').count(),3);
   // Verify every price is reachable on a real phone-size viewport before
   // making a taller evidence image. Do not hide navigation for this check.
   const visiblePrices=loc('[data-parity-results]');
   await page.setViewportSize({width:390,height:844});
   const expectReport=async()=>{
     for(const [key,value] of Object.entries({kind:'rateHistory',from:'2028-02-28',to:'2028-03-01',planCode:'WK',search:copied})){
       assert.equal(await reportInput(key).inputValue(),value);
     }
     assert.equal(await visiblePrices.locator('tbody tr').count(),3);
     assert(await loc('[data-parity-csv]').isEnabled());
   };
   const oldResults=await visiblePrices.elementHandle();
   await Promise.all([page.waitForResponse(r=>r.url()===base+'/api/state'&&r.ok()),click('#refresh')]);
   await oldResults.waitForElementState('hidden');
   await expectReport();
   for(const pressed of ['true','false']){
     await click('[data-parity-query] .fav-star');
     assert.equal(await loc('[data-parity-query] .fav-star').getAttribute('aria-pressed'),pressed);
     await expectReport();
   }
   for(const next of [lang==='ms'?'zh':'ms',lang]){
     await loc('#language').selectOption(next);
     await expectReport();
   }
   const amounts=visiblePrices.locator('tbody td').filter({hasText:'MYR 1234.56'});
   assert.equal(await amounts.count(),3);
   for(const amount of await amounts.all()){
     assert(await amount.evaluate(cell=>{
       cell.scrollIntoView({block:'center',behavior:'instant'});
       const rect=cell.getBoundingClientRect();
       return rect.left>=0&&rect.right<=innerWidth+1&&rect.top>=0&&rect.bottom<=innerHeight&&
         cell.scrollWidth<=cell.clientWidth+1&&cell.contains(document.elementFromPoint(rect.left+rect.width/2,rect.top+rect.height/2));
     }),lang+' price row must be reachable below the navigation');
   }
   await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));
   const evidenceHeight=await visiblePrices.evaluate(el=>Math.ceil(el.getBoundingClientRect().bottom)+64);
   await page.setViewportSize({width:390,height:evidenceHeight});
   await visiblePrices.screenshot({path:join(output,lang+'-copied-price.png'),animations:'disabled'});
   await page.setViewportSize({width,height:1100});
   const exported=page.waitForEvent('download');await click('[data-parity-csv]');
   const bytes=[];for await(const chunk of await (await exported).createReadStream())bytes.push(chunk);
   const lines=Buffer.concat(bytes).toString('utf8').trim().split(/\r?\n/).slice(1);
   assert.equal(lines.length,3);
   assert(lines.every(line=>line.includes('MYR 1234.56')&&line.includes('WK')));
   for(const date of ['2028-02-28','2028-02-29','2028-03-01'])assert.equal(lines.filter(line=>line.includes(date)).length,1);
   assert.deepEqual(read(),notified);
   console.log('PASS',lang,'changed rates cleared confirmation before submit; copied MYR 1,234.56 finds 3 matching rows and CSV');
  }
  // Switch to a restricted synthetic desk. A hidden archived twin cannot
  // make an otherwise unique plan look open. Keep its two dates in history.
  {
   const days=['2031-01-01','2034-02-02'];
   post({type:'rates_bulk_update',planCode:'STD2',roomTypeIds:[room],amount:22876,
     ranges:days.map(d=>({from:d,to:d})),weekdays:[1,2,3,4,5,6,7]});
   const deskPassword=randomUUID();
   const desk=store.createUser({username:'test-rate-viewer',password:deskPassword,role:'viewer',propertyIds:[propertyId]});
   const role=post({type:'role_save',name:'TEST rooms only',actions:['rate_plan_update','rates_bulk_update'],roomTypeIds:[room]});
   post({type:'member_save',username:desk.username,propertyRoles:{[propertyId]:role.id}});
   const saved=()=>db.prepare('SELECT body FROM properties WHERE id=?').get(propertyId).body;
   const fixture=JSON.parse(saved()),bed=fixture.roomTypes.find(t=>t.productId==='bed').id;
   const std=fixture.ratePlans.find(p=>p.code==='STD2');
   fixture.ratePlans.push({...std,name:'TEST hidden retired twin',archived:true,roomTypeIds:[bed]},
     {...std,code:'BADLIST',name:'TEST hidden invalid',roomTypeIds:bed});
   db.prepare('UPDATE properties SET body=? WHERE id=?').run(JSON.stringify(fixture),propertyId);
   const immutable=saved();
   const scoped=await browser.newPage({viewport:{width,height:1000},serviceWorkers:'block'});
   try{
    scoped.on('pageerror',e=>errors.push(e.message));
    await scoped.route('**/*',r=>{
      if(new URL(r.request().url()).origin===base)return r.continue();
      outside.push(true);return r.abort();
    });
    const s=selector=>scoped.locator(selector);
    await scoped.goto(base+'/web/');
    await s('#login-form [name=username]').fill(desk.username);
    await s('#login-form [name=password]').fill(deskPassword);
    await s('#login-form button').click();
    await s('[data-property="TEST-KL"]').click();
    await s('#language').selectOption(lang);
    await s('#global-nav [data-view=calendar]').click();
    await s('#nav [data-view=rates]').click();
    await s('#rate-page-date').fill(days[0]);
    const item=s('[data-rate-plan="STD2"] [data-rate-cell="'+days[0]+'"]');
    await item.locator('[data-rate-cell-conflict]').waitFor();
    assert.doesNotMatch(await item.textContent(),/228\.76/);
    assert.doesNotMatch(await s('#content').textContent(),/TEST hidden|BADLIST/);
    await shot('restricted-conflict',item);
    await s('#nav [data-view=rateHistory]').click();
    const history=s('[data-rate-history-row]').filter({hasText:'STD2'});
    assert.equal(await history.count(),1);
    assert.equal(await s('#rate-history-filter [name=planCode] option[value="STD2"]').textContent(),'STD2');
    assert.equal(await history.locator('td').nth(1).textContent(),'STD2');
    assert(days.every(d=>fixture.rateChanges.some(r=>r.after.planCode==='STD2'&&r.after.date===d)));
    const dates=await history.locator('[data-history-dates]').innerText();
    assert(days.every(d=>dates.includes(d)));
    assert.match(await history.innerText(),/228\.76/);
    assert.doesNotMatch(await s('#content').textContent(),/TEST hidden|BADLIST/);
    await s('#global-nav [data-view=resourcesSettings]').click();
    await s('#nav [data-view=ratePlans]').click();
    const edit=s('[data-plan-edit="STD2"]');
    assert(await edit.isDisabled());
    assert.equal(await s('[data-rate-plan-warning]').count(),1);
    assert.doesNotMatch(await s('#content').textContent(),/TEST hidden|BADLIST/);
    assert.equal(saved(),immutable);
    console.log('PASS',lang,'scoped duplicate blocked, both original price days retained, no hidden plan or write');
   }finally{await scoped.close();}
  }
  assert.deepEqual(errors,[]);assert.deepEqual(outside,[]);
  console.log('PASS',lang,width,'walk-in auto assigned',arrived.resourceId,'at 86.50, prior stay intact, invalid rate hidden, conflict, negative fixed and silent restore blocked, changed modes require fresh amounts, zero + 135.79 frozen, overlapping dates, +10% and -10%, two receipts and filtered history');
 }finally{
  await page.close();server.closeAllConnections();await new Promise(r=>server.close(r));store.close();
 }
}
try{for(const lang of ['zh','en','ms'])await exercise(lang);}finally{await browser.close()}
