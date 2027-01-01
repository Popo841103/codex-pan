// Read-only browser exercise. Damage only a copy of the loopback API response.
// node verification/browser-rate-audit-dates.mjs <playwright/index.mjs> <screenshot-directory>
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {mkdirSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {Store} from '../server/store.js';
import {makeServer} from '../server/http.js';

const {chromium}=await import(pathToFileURL(resolve(process.argv[2])).href);
const output=resolve(process.argv[3]);
mkdirSync(output,{recursive:true});
const store=new Store(':memory:'),propertyId='TEST-KL',from='2028-02-28',to='2028-03-02';
store.seedTestProperties();
const password=randomUUID();
const admin=store.createUser({username:'TEST-date',password,role:'admin',propertyIds:[propertyId]});
const read=()=>store.read(admin);
const send=command=>store.command(admin,{key:randomUUID(),expectedRevision:read().revisions[propertyId],
  command:{propertyId,...command}});
const roomTypeIds=[read().resources.find(r=>r.propertyId===propertyId&&r.productId==='room').roomTypeId];
send({type:'rate_plan_save',code:'LEAP',name:'TEST Leap',roomTypeIds});
send({type:'rates_bulk_update',planCode:'LEAP',roomTypeIds,ranges:[{from,to}],weekdays:[1,2,3,4,5,6,7],amount:15200});
const before=read(),server=makeServer(store),errors=[],writes=[];
const dates=[
  ['2028-02-28','2028-02-28T15:59:59Z'],
  ['2028-02-29','2028-02-28T16:00:00Z'],
  ['2028-03-01','2028-02-30T16:00:00Z'],
  ['2028-02-30','2028-03-01T11:00:00']
];
const start='2028-02-29 00:00:00',end='2028-02-28 23:59:59';
let browser;
try{
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  const origin='http://127.0.0.1:'+server.address().port;
  browser=await chromium.launch({headless:true,executablePath:process.env.EDGE_PATH||process.env.CHROME_PATH});
  for(const [lang,timezoneId,width] of [['zh','Asia/Kuala_Lumpur',1366],['en','America/Los_Angeles',390],['ms','UTC',390]]){
    const page=await browser.newPage({serviceWorkers:'block',timezoneId,viewport:{width,height:960}});
    const loc=selector=>page.locator(selector);
    page.setDefaultTimeout(12000);
    page.on('pageerror',e=>errors.push(e.message));
    await page.route('**/*',async route=>{
      const url=new URL(route.request().url());
      if(url.origin!==origin)return route.abort();
      if(url.pathname==='/api/commands'){writes.push(lang);return route.abort();}
      if(url.pathname!=='/api/state')return route.continue();
      const response=await route.fetch(),state=await response.json();
      if(!response.ok())return route.fulfill({response});
      const rows=state.rateChanges;
      assert.equal(rows.length,4);
      for(const [i,row] of rows.entries()){
        row.after.date=dates[i][0];
        if(row.before)row.before.date=dates[i][0];
        row.at=dates[i][1];
        row.batchId='0000000'+i+'-abcd-4000-8000-000000000000';
      }
      return route.fulfill({response,json:state});
    });
    await page.goto(origin+'/web/');
    await loc('#login-form [name=username]').fill(admin.username);
    await loc('#login-form [name=password]').fill(password);
    await page.click('#login-form button');
    await page.click('[data-property="TEST-KL"]');
    await loc('#language').selectOption(lang);
    await page.click('#global-nav [data-view=calendar]');
    await page.click('#nav [data-view=rates]');
    await page.click('#content [data-rates-open]');
    const recent=loc('#utility-body table').last().locator('tbody tr');
    assert.equal(await recent.count(),4);
    const missing=recent.filter({hasText:'2028-03-01'});
    assert.equal(await missing.count(),1);
    assert.deepEqual(await missing.locator('td').nth(4).locator('small').allTextContents(),['—','00000002']);
    assert.doesNotMatch(await loc('#utility-body').innerText(),/2028-02-30|2028-03-02 00:00:00/);
    await page.click('#utility-close');
    await page.click('#nav [data-view=rateHistory]');
    const rows=loc('[data-rate-history-row]');
    assert.equal(await rows.count(),4);
    assert.equal(await loc('[data-history-dates]').filter({hasText:/^—$/}).count(),1);
    assert.equal(await loc('[data-history-time]').filter({hasText:/^—/}).count(),2);
    for(const text of [start,end])assert.equal(await loc('[data-history-time]').filter({hasText:text}).count(),1);
    await page.screenshot({path:join(output,lang+'-history.png'),fullPage:true});
    const fill=async (form,name,value)=>{
      const input=loc(form+' [name='+name+']');
      await input.fill(value);
      await input.dispatchEvent('change');
    };
    for(const k of ['atFrom','atTo'])await fill('#rate-history-filter',k,'2028-02-29');
    assert.equal(await rows.count(),1);
    assert((await rows.innerText()).includes(start));
    await page.click('#global-nav [data-view=dataCenter]');
    await page.click('#nav [data-view=parityWorkspace]');
    await loc('[data-parity-query] [name=kind]').selectOption('rateHistory');
    await fill('[data-parity-query]','from',from);
    await fill('[data-parity-query]','to',to);
    const table=loc('[data-parity-results]');
    assert.equal(await table.locator('tbody tr').count(),3);
    const download=page.waitForEvent('download');
    await page.click('[data-parity-csv]');
    const file=await download,chunks=[];
    for await(const chunk of await file.createReadStream())chunks.push(chunk);
    const csv=Buffer.concat(chunks).toString('utf8');
    assert.equal(csv.trim().split(/\r?\n/).length,4);
    for(const text of [await table.innerText(),csv]){
      assert(text.includes(start+' MYT')&&text.includes(end+' MYT'));
      assert(text.includes('2028-03-01')&&text.includes('—'));
      assert.doesNotMatch(text,/2028-02-30|2028-03-02 00:00:00|\d{2}T\d{2}:/);
    }
    await file.delete();
    await page.close();
    console.log('PASS',lang,timezoneId,'recent, history, MYT leap-day filter, report, downloaded CSV');
  }
  assert.deepEqual(errors,[]);
  assert.deepEqual(writes,[]);
  assert.deepEqual(read(),before);
  console.log('PASS',browser.version(),'no commands or property changes');
}finally{
  if(browser)await browser.close();
  server.closeAllConnections();
  server.close();
  store.close();
}
