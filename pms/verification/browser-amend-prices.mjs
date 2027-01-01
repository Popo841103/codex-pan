// Headless browser, fresh profile, disposable SQLite and loopback-only HTTP.
// Pass Playwright's index.mjs and a screenshot directory outside this repo.
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {mkdirSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {Store} from '../server/store.js';
import {makeServer} from '../server/http.js';
import {folio} from '../src/demo-store.js';

if(!process.argv[2]||!process.argv[3])throw Error('Supply Playwright and an output directory.');
const {chromium}=await import(pathToFileURL(resolve(process.argv[2])).href);
const output=resolve(process.argv[3]);
mkdirSync(output,{recursive:true});
const propertyId='TEST-KL',date='2028-02-28',start='2028-02-29',second='2028-03-01',end='2028-03-02',extended='2028-03-03';
const store=new Store(':memory:');
store.seedTestProperties();
const username='TEST-'+randomUUID().slice(0,8),password=randomUUID();
const user=store.createUser({username,password,role:'admin',propertyIds:[propertyId]});
const read=()=>store.read(user);
const send=command=>store.command(user,{
  key:randomUUID(),expectedRevision:read().revisions[propertyId],command:{propertyId,date,...command}
});
send({type:'business_date_init'});
send({type:'create_reservation',guest:'TEST Stay',bookingKind:'individual',mode:'reserve',autoAssign:false,source:'direct',
  stays:[{resourceId:propertyId+'-R1',roomTypeId:propertyId+'-legacy-room-any',productId:'room',gender:'any',
    start,end,nightly:10000,nightlyRates:[{date:start,amount:10000},{date:second,amount:12500}],
    occupants:[{name:'TEST Stay',gender:'any'}]}]});
const orderId=read().orders[0].id;
// Post independently on the business day before arrival. Changing the end
// date with occupants must not re-date or recreate this line.
send({type:'directory_entry_save',kind:'item',name:'TEST Extra',unitAmount:1500,active:true});
send({type:'item_charge',orderId,itemId:read().directoryHistory.at(-1).entryId,quantity:1,note:'TEST Extra'});
send({type:'payment',orderId,kind:'payment',method:'cash',amount:7000});
send({type:'payment',orderId,kind:'deposit_in',method:'cash',amount:3000});
const before=read(),original=before.orders[0];
assert.equal(original.extraCharges[0].businessDate,date);
assert(original.extraCharges[0].itemId&&original.extraCharges[0].id);
assert.deepEqual(folio(original),{nights:2,charge:24000,paid:7000,due:17000,deposit:3000});

const server=makeServer(store);
await new Promise(done=>server.listen(0,'127.0.0.1',done));
assert.equal(server.address().address,'127.0.0.1');
const base='http://127.0.0.1:'+server.address().port;
const errors=[],commands=[],labels=new Set();
let browser;
async function capture(target,name){
  const shown=await target.innerText();
  for(const value of [username,password,original.guest,orderId])assert(!shown.includes(value),'Unexpected identifying text');
  assert.equal(await target.locator('input,textarea,select').count(),0);
  await target.screenshot({path:join(output,name+'.png'),animations:'disabled'});
}
async function review(page,language){
  await page.selectOption('#language',language);
  await page.click('#global-nav [data-view=orders]');
  await page.click('#content [data-open-reservation="'+original.reservationId+'"]');
  await page.click('#utility-dialog [data-open-stay="'+orderId+'"]');
  const form=page.locator('#edit-form');
  if(!await form.isVisible())await page.click('#detail-dialog[open] .edit-section > summary');
  assert.equal(await form.locator('[name=occupant_0]').inputValue(),'TEST Stay');
  const arrival=form.locator('[name=start]'),departure=form.locator('[name=end]'),nightly=form.locator('[name=nightly]');
  const save=form.locator('button.primary');
  const summary=form.locator('[data-amend-totals]'),due=form.locator('[data-amend-due]');
  assert(await summary.isVisible(),language+': edit form lacks a visible totals preview');
  assert(await due.isVisible(),language+': edit form lacks a visible due preview');
  async function amounts(charge,remaining){
    const totalText=await summary.innerText(),dueText=await due.innerText();
    for(const value of [charge,70,30,remaining]){
      const tokens=totalText.match(/\d+\.\d\d/g)||[];
      assert(tokens.includes(Math.abs(value).toFixed(2)),language+' missing '+value+' in '+totalText);
    }
    assert.deepEqual(dueText.match(/\d+\.\d\d/g),[Math.abs(remaining).toFixed(2)],language+' due');
    assert.equal(/[-−]/.test(dueText),remaining<0,language+' balance sign');
    assert(await save.isEnabled());
  }
  await amounts(240,170);
  labels.add((await summary.innerText()).replace(/[\d.,\s]/g,''));
  await departure.fill(start);
  assert(await save.isDisabled(),language+' invalid dates must block save');
  assert.equal(await due.count(),0,language+' invalid dates must clear the old balance');
  assert((await summary.innerText()).trim());
  await departure.fill(second);
  await amounts(115,45);
  await nightly.fill('20');
  await amounts(35,-35);
  await nightly.fill('100');
  await departure.fill(extended);
  await amounts(340,270);
  await arrival.fill(second);
  await amounts(240,170); // Preserved 125 + new 100, plus the original 15.
  await arrival.fill(start);
  await nightly.fill('110.50');
  await amounts(346.50,276.50);
  await nightly.fill('100');
  await amounts(340,270);
  await capture(summary,language+'-extend');
  for(const width of [390,320]){
    await page.setViewportSize({width,height:844});
    await summary.scrollIntoViewIfNeeded();
    const layout=await summary.evaluate(panel=>{
      const rect=panel.getBoundingClientRect(),cards=[...panel.querySelectorAll('.folio-grid>div')];
      return {left:rect.left,right:rect.right,
        contained:cards.every(el=>el.scrollWidth<=el.clientWidth+1&&el.getBoundingClientRect().right<=rect.right+1),
        count:cards.length};
    });
    assert(layout.left>=-1&&layout.right<=width+1&&layout.contained&&layout.count===4,
      language+' at '+width+'px: '+JSON.stringify(layout));
    await amounts(340,270);
    await capture(summary,language+'-extend-'+width);
  }
  await page.setViewportSize({width:1440,height:960});
  assert.deepEqual(commands,[]);
  assert.deepEqual(read().orders,before.orders);
  if(language!=='ms'){
    await page.keyboard.press('Escape');
    await page.locator('#detail-dialog').waitFor({state:'hidden'});
    return;
  }
  const [response]=await Promise.all([
    page.waitForResponse(r=>r.url()===base+'/api/commands'&&r.request().method()==='POST'),
    save.click()
  ]);
  assert(response.ok(),'Edit request failed: '+response.status());
  await page.locator('#edit-form [name=end]').waitFor({state:'hidden'});
  await page.click('#detail-tab-bill');
  const bill=page.locator('#detail-dialog[open] .folio-grid');
  await bill.waitFor();
  assert.deepEqual((await bill.locator('strong').allTextContents()).map(s=>Number(s.replace(/[^0-9]/g,''))),
    [34000,7000,27000,3000]);
  await capture(bill,'saved-bill');
}
try{
  browser=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined,headless:true});
  const context=await browser.newContext({viewport:{width:1440,height:960},serviceWorkers:'block'});
  await context.route('**/*',route=>new URL(route.request().url()).origin===base?route.continue():route.abort());
  const page=await context.newPage();
  page.setDefaultTimeout(10000);
  page.on('pageerror',error=>errors.push(error.message));
  page.on('request',req=>{
    if(req.method()==='POST'&&req.url()===base+'/api/commands'){
      const {command}=req.postDataJSON();
      commands.push({type:command.type,occupants:command.occupants});
    }
  });
  await page.goto(base+'/web/');
  await page.fill('#login-form [name=username]',username);
  await page.fill('#login-form [name=password]',password);
  await page.click('#login-form button');
  await page.click('[data-property="'+propertyId+'"]');
  for(const language of ['zh','en','ms'])await review(page,language);
  assert.equal(labels.size,3,'Totals preview should be localized');
  assert.deepEqual(commands,[{type:'edit',occupants:original.occupants}]);
  const after=read(),saved=after.orders[0];
  assert.equal(after.revisions[propertyId],before.revisions[propertyId]+1);
  assert.equal(after.orders.length,1);
  assert.equal(saved.id,orderId);
  assert.equal(saved.start,start);
  assert.equal(saved.end,extended);
  assert.equal(saved.nightly,10000);
  assert.deepEqual(saved.nightlyRates,[...original.nightlyRates,{date:end,amount:10000}]);
  assert.deepEqual(saved.extraCharges,original.extraCharges);
  assert.deepEqual(saved.transactions,original.transactions);
  assert.deepEqual(saved.occupants,original.occupants);
  assert.deepEqual(after.completionHistory,before.completionHistory);
  assert.deepEqual(folio(saved),{nights:3,charge:34000,paid:7000,due:27000,deposit:3000});
  // The confirmed stay already exists. Both outgoing guests subsequently
  // miss checkout. Only one of the three rooms remains available for a move.
  for(const n of [1,2]){
    const prior='2028-02-27';
    const {id}=send({type:'create',start:prior,end:date,date:prior,resourceId:propertyId+'-R'+n,
      productId:'room',roomTypeId:propertyId+'-legacy-room-any',gender:'any',guest:'TEST outgoing',nightly:5000});
    send({type:'checkin',date:prior,orderId:id});
  }
  const pending=read();
  await page.goto(base+'/web/');
  await page.click('[data-property="'+propertyId+'"]');
  for(const language of ['zh','en','ms']){
    await page.selectOption('#language',language);

    await page.click('#global-nav [data-view=calendar]');
    await page.fill('#calendar-date','2028-02-27');
    await page.locator('.calendar-booking[data-id="'+orderId+'"]').first().click();
    const option=n=>page.locator('#detail-resource option[value="'+propertyId+'-R'+n+'"]');
    assert.equal(await option(2).getAttribute('data-room-option'),'occupied');
    assert(await option(2).evaluate(node=>node.disabled&&node.matches(':disabled')));
    assert(await option(3).evaluate(node=>!node.disabled&&node.matches(':enabled')));
    const form=page.locator('#edit-form');
    if(!await form.isVisible())await page.click('#detail-dialog[open] .edit-section > summary');
    const save=form.locator('button.primary');
    assert(await save.isEnabled());
    await form.locator('[name=end]').fill('2028-03-04');
    assert(await save.isDisabled());
    assert.equal(await form.locator('[data-amend-due]').count(),0);
    const summary=form.locator('[data-amend-totals]');
    assert.match(await summary.innerText(),({zh:/未退房、关房和其他预订/,en:/late departures, closures and other bookings/,ms:/tetamu yang belum keluar, bilik ditutup dan tempahan lain/})[language]);
    await capture(summary,language+'-unavailable');
    await form.locator('[name=end]').fill(end);
    assert(await save.isEnabled());
    assert.equal(await form.locator('[data-amend-due]').count(),1);
    await page.click('#detail-close');
    assert.equal(await page.locator('[data-cell="TEST-KL-R2"][data-day="'+start+'"]').count(),0);
    assert.equal(await page.locator('[data-cell="TEST-KL-R3"][data-day="'+start+'"]').count(),1);
    console.log('PASS',language,'earlier view date, occupied move disabled, extension blocked, shorter stay still editable');
  }
  assert.deepEqual(read().orders,pending.orders);
  assert.deepEqual(read().revisions,pending.revisions);
  assert.equal(commands.length,1);
  assert.deepEqual(errors,[]);
  console.log('PASS zh/en/ms edit previews: invalid dates, shorten, refund, shift, extend, reprice. One saved extension, 100+125+100, extras 15, receipts 70, due 270, deposit 30. Original ledger entries retained.');
}finally{
  try{await browser?.close();}
  finally{const done=new Promise(r=>server.close(r));server.closeAllConnections();await done;store.close();}
}
