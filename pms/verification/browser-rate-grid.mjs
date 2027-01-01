// Browser check of the two scroll axes, using only a disposable local property.
// node verification/browser-rate-grid.mjs <playwright/index.mjs> <screenshot-directory>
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
const store=new Store(':memory:');
const propertyId='TEST-KL',from='2027-12-31',to='2028-01-13';
store.seedTestProperties();
const password=randomUUID();
const admin=store.createUser({username:'TEST-rate-grid',password,role:'admin',propertyIds:[propertyId]});
const read=()=>store.read(admin);
const send=command=>store.command(admin,{key:randomUUID(),expectedRevision:read().revisions[propertyId],
  command:{propertyId,...command}});
const roomTypeIds=['room','bed'].map(kind=>read().resources.find(r=>r.productId===kind).roomTypeId);
for(const code of ['STD','FLEX','WK','SAVE','FULL','LONG']){
  const name=code==='LONG'?'ExtendedWeekendAccommodationPlan':'Weekend '+code;
  send({type:'rate_plan_save',code,name,roomTypeIds});
  send({type:'rates_bulk_update',planCode:code,roomTypeIds,ranges:[{from,to}],weekdays:[1,2,3,4,5,6,7],
    amount:123456,minStay:2,maxStay:14,cta:true,ctd:false});
}
const before=read(),server=makeServer(store),errors=[];
let browser;
try{
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  const origin='http://127.0.0.1:'+server.address().port;
  browser=await chromium.launch({headless:true,executablePath:process.env.EDGE_PATH||process.env.CHROME_PATH});
  const page=await browser.newPage({serviceWorkers:'block'});
  page.setDefaultTimeout(12000);
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
  await page.goto(origin+'/web/');
  await page.locator('#login-form [name=username]').fill(admin.username);
  await page.locator('#login-form [name=password]').fill(password);
  await page.click('#login-form button');
  await page.click('[data-property="TEST-KL"]');
  await page.click('#global-nav [data-view=calendar]');
  await page.click('#nav [data-view=rates]');
  const grid=page.locator('#content .rate-calendar');
  for(const [lang,width,height] of [['ms',390,844],['en',320,640],['zh',1366,844]]){
    await page.setViewportSize({width,height});
    await page.locator('#language').selectOption(lang);
    await page.locator('#rate-page-date').fill(from);
    await grid.locator('[data-rate-view]').selectOption('restrictions');
    await grid.locator('[data-rate-multi]').check();
    const target=grid.locator('[data-rate-plan="LONG"][data-rate-type="'+roomTypeIds[1]+'"] [data-rate-cell="'+to+'"]');
    const visible=await target.evaluate(cell=>{
      const box=cell.closest('.table-wrap');
      box.scrollTo({left:box.scrollWidth,top:box.scrollHeight,behavior:'instant'});
      window.scrollTo({top:document.documentElement.scrollHeight,behavior:'instant'});
      const label=cell.parentElement.querySelector('th'),date=box.querySelector('thead th:last-child');
      const hit=el=>{
        const r=el.getBoundingClientRect();
        return el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
      };
      return {pageFits:document.documentElement.scrollWidth<=innerWidth,date:hit(date)&&date.textContent===cell.dataset.rateCell,
        // On a narrow screen a half-visible price from another date is ambiguous.
        completeDay:innerWidth>480||Math.abs(label.getBoundingClientRect().right-cell.getBoundingClientRect().left)<2,
        room:hit(label),plan:hit(label.querySelector('small'))&&label.scrollWidth<=label.clientWidth+1,
        price:hit(cell.querySelector('strong')),terms:hit(cell.querySelector('[data-rate-restrictions]')),
        checkbox:hit(cell.querySelector('[data-rate-select]'))};
    });
    assert.deepEqual(visible,{pageFits:true,completeDay:true,date:true,room:true,plan:true,price:true,terms:true,checkbox:true},lang+' '+width+'px');
    assert.match(await target.innerText(),/1,234\.56/);
    assert.match(await target.innerText(),/CTA × · CTD ✓/);
    const choice=target.locator('[data-rate-select]');
    await choice.check();
    assert.equal(await grid.locator('[data-selected]').count(),1);
    const offset=()=>grid.locator('.table-wrap').evaluate(box=>[box.scrollLeft,box.scrollTop]);
    const position=await offset();
    assert(position[0]>0&&position[1]>0);
    const old=await choice.elementHandle();
    await Promise.all([page.waitForResponse(r=>r.url()===origin+'/api/state'&&r.ok()),page.locator('#refresh').click()]);
    await old.waitForElementState('hidden');
    assert.equal(await grid.locator('[data-rate-view]').inputValue(),'restrictions');
    assert(await grid.locator('[data-rate-multi]').isChecked());
    assert(await choice.isChecked());
    assert.deepEqual(await offset(),position,'preserve both calendar scroll positions on refresh');
    await page.evaluate(()=>window.scrollTo({top:document.documentElement.scrollHeight,behavior:'instant'}));
    await page.screenshot({path:join(output,'rate-grid-'+lang+'-'+width+'.png'),animations:'disabled'});
    await choice.uncheck();
    assert.equal(await grid.locator('[data-selected]').count(),0);
    await choice.focus();
    await page.keyboard.press('Shift+Tab');
    assert.ok(await page.evaluate(()=>{
      const focus=document.activeElement,r=focus.getBoundingClientRect();
      return focus.matches('[data-rate-select]')&&document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)===focus;
    }),'The row label must not cover the previous day when navigating by keyboard');

    // Test both scroll axes on a large grid and the surviving selection on a
    // narrow result. A translation may change the maximum vertical offset.
    await choice.check();
    await page.locator('#content [data-rate-batch-open]').click();
    await page.locator('#rate-bulk-form [data-rate-search]').fill('WK');
    await page.locator('#rate-bulk-form [data-cancel-rates]').click();
    const scroller=grid.locator('.table-wrap');
    const scroll=async()=>{
      await scroller.evaluate(box=>box.scrollTo({left:220,top:36,behavior:'instant'}));
      return offset();
    };
    const switchLanguage=async locale=>{
      const prior=await scroll();
      assert.equal(prior[0],220);
      await page.locator('#language').selectOption(locale);
      assert.equal(await page.locator('html').getAttribute('lang'),locale);
      assert.equal(await page.locator('#utility-dialog[open]').count(),0);
      assert.equal(await page.locator('#rate-page-date').inputValue(),from);
      assert.equal(await grid.locator('[data-rate-view]').inputValue(),'restrictions');
      assert.equal(await grid.locator('[data-rate-view] option:checked').textContent(),
        {zh:'价格和限制',en:'Prices and restrictions',ms:'Harga dan sekatan'}[locale]);
      assert(await grid.locator('[data-rate-multi]').isChecked());
      assert.equal(await grid.locator('[data-selected]').count(),1);
      assert(await choice.isChecked());
      assert(await target.locator('[data-rate-restrictions]').isVisible());
      assert.deepEqual(await offset(),prior,'preserve scroll during language switch');
      return prior;
    };
    const translated={ms:'en',en:'zh',zh:'ms'}[lang];
    assert.equal((await switchLanguage(translated))[1],36);
    const search=' exTendedWeekenD ';
    await grid.locator('[data-rate-type-filter]').selectOption(roomTypeIds[1]);
    await grid.locator('[data-rate-plan-search]').fill(search);
    await switchLanguage(lang);
    assert.equal(await grid.locator('[data-rate-type-filter]').inputValue(),roomTypeIds[1]);
    assert.equal(await grid.locator('[data-rate-plan-search]').inputValue(),search);
    assert.equal(await grid.locator('[data-rate-match-count]').textContent(),'1 / 12');
    assert.equal(await grid.locator('tr[data-rate-plan]:visible').count(),1);
    assert(await target.isVisible());
    await page.evaluate(()=>window.scrollTo({top:document.documentElement.scrollHeight,behavior:'instant'}));
    await page.click('#nav [data-view=rateHistory]');
    const history=page.locator('.rate-history');
    const rowCount=await history.locator('[data-rate-history-row]').count();
    assert.equal(rowCount,12,'one history entry per plan and room type');
    assert.equal(await history.locator('.panel-head .muted').innerText(),String(rowCount));
    await page.screenshot({path:join(output,'rate-history-'+lang+'-'+width+'.png'),animations:'disabled'});
    const heading=()=>history.locator('.panel-head').evaluate(head=>{
      const title=head.querySelector('h2'),count=head.querySelector('.muted'),add=document.querySelector('#new');
      const [a,b,c]=[title,count,add].map(el=>el.getBoundingClientRect());
      const visible=el=>{
        const r=el.getBoundingClientRect();
        return r.width>0&&r.height>0&&r.left>=0&&r.top>=0&&r.right<=innerWidth&&r.bottom<=innerHeight&&
          el.scrollWidth<=el.clientWidth+1&&el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
      };
      const apart=(x,y)=>x.right<=y.left||y.right<=x.left||x.bottom<=y.top||y.bottom<=x.top;
      const clearOfRows=c.bottom<=head.parentElement.querySelector('.filter-bar').getBoundingClientRect().top;
      return {title:visible(title),count:visible(count),shortcut:visible(add),noOverlap:apart(a,b)&&apart(a,c)&&apart(b,c),
        grouped:Math.abs(b.left-a.right)<=16,clearOfRows,pageFits:document.documentElement.scrollWidth<=innerWidth};
    });
    const clearHeading={title:true,count:true,shortcut:true,noOverlap:true,grouped:true,clearOfRows:true,pageFits:true};
    assert.deepEqual(await heading(),clearHeading,lang+' history heading');
    await history.locator('[name=roomTypeId]').selectOption(roomTypeIds[0]);
    await history.locator('[name=planCode]').selectOption('WK');
    assert.equal(await history.locator('[data-rate-history-row]').count(),1);
    assert.equal(await history.locator('.panel-head .muted').innerText(),'1');
    assert.deepEqual(await heading(),clearHeading,lang+' single result heading');
    await page.screenshot({path:join(output,'rate-history-one-'+lang+'-'+width+'.png'),animations:'disabled'});
    await history.locator('[data-rate-history-reset]').click();
    await page.evaluate(()=>window.scrollTo({top:document.documentElement.scrollHeight,behavior:'instant'}));
    await page.click('#nav [data-view=rates]');
    assert.equal(await page.evaluate(()=>window.scrollY),0,'return to the top of the calendar');
    assert.equal(await page.locator('#rate-page-date').inputValue(),from);
    assert.match(await target.innerText(),/1,234\.56/);
    await page.screenshot({path:join(output,'rate-return-'+lang+'-'+width+'.png'),animations:'disabled'});
  }
  assert.deepEqual(errors,[]);
  assert.deepEqual(read(),before);
  console.log('PASS',browser.version(),'320 / 390 / 1366: grid, language switches, cancelled batch, filters, history heading, counts, shortcut and return without property changes');
}finally{
  if(browser)await browser.close();
  server.closeAllConnections();
  server.close();
  store.close();
}
