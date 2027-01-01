// Shared HTTP route in three languages. No vendor requests, actual push,
// scheduler, customer data, saved browser profile or persistent database.
import assert from 'node:assert/strict';
import {randomUUID,randomBytes} from 'node:crypto';
import {mkdirSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {Store} from '../server/store.js';
import {makeServer} from '../server/http.js';
import {ensureNobedsTable,saveNobedsConfig} from '../server/nobeds-sync.js';
import {ensureNobedsOrderTables,saveNobedsRoomMap} from '../server/nobeds-orders-sync.js';
import {ensureNobedsPushTables,nobedsPushStatus} from '../server/nobeds-push.js';

const {chromium}=await import(pathToFileURL(resolve(process.argv[2])).href);
const output=resolve(process.argv[3]);
mkdirSync(output,{recursive:true});
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH});
const propertyId='TEST-KL';
const originalFetch=globalThis.fetch;
let networkAttempts=0;
async function noNetwork(){networkAttempts++;throw Error('External requests are disabled in this drill');}
globalThis.fetch=noNetwork;

async function scenario(lang){
  const store=new Store(':memory:'),errors=[],posts=[];
  let server,ctx;
  try{
    store.seedTestProperties();
    ensureNobedsTable(store.db);ensureNobedsOrderTables(store.db);ensureNobedsPushTables(store.db);
    store.integrationKey=randomBytes(32);
    const auth={username:'TEST-'+randomUUID().slice(0,8),password:randomUUID(),propertyIds:[propertyId]};
    const admin=store.createUser({...auth,role:'admin'});
    const read=()=>store.read(admin),status=()=>nobedsPushStatus(store,admin,propertyId);
    const command=payload=>store.command(admin,{key:randomUUID(),expectedRevision:read().revisions[propertyId],command:{propertyId,...payload}});
    const local=Date.now()+8*3600000;
    const day=n=>new Date(local+86400000*n).toISOString().slice(0,10);
    command({type:'business_date_init',date:day(0)});
    command({type:'room_type_save',names:{zh:'合成测试房',en:'Test room',ms:'Bilik ujian'},gender:'any',
      productId:'room',maxGuests:2,defaultRate:16010,weekdayRates:[16010,16010,16010,16010,16010,22125,22125]});
    const type=read().roomTypes.find(t=>t.propertyId===propertyId&&t.names.en==='Test room');
    const roomTypeId=type.id,planCode=type.defaultRatePlanCode;
    command({type:'physical_room_save',roomTypeId,label:'TEST-901',kind:'room',floor:'9'});
    command({type:'rate_plan_save',code:'REVIEW',name:'Test restrictions',roomTypeIds:[roomTypeId]});
    const prices=(code,n,amount,extra={})=>command({type:'rates_bulk_update',planCode:code,roomTypeIds:[roomTypeId],
      ranges:[{from:day(n),to:day(n)}],weekdays:[1,2,3,4,5,6,7],amount,...extra});
    prices(planCode,0,18050,{minStay:3});
    prices(planCode,1,21075,{sale:'closed'});
    prices('REVIEW',0,13110,{cta:true});
    saveNobedsConfig(store,admin,{propertyId,token:'TEST_'+randomUUID()});
    saveNobedsRoomMap(store,admin,{propertyId,map:[{nobedsRoomId:901,roomTypeId}]});
    const unchanged=()=>store.db.prepare('SELECT body,revision FROM properties WHERE id=?').get(propertyId);
    let original=unchanged();
    server=makeServer(store,{nobedsFetch:noNetwork});
    await new Promise(r=>server.listen(0,'127.0.0.1',r));
    const base='http://127.0.0.1:'+server.address().port;
    ctx=await browser.newContext({viewport:{width:lang==='ms'?412:1380,height:960},serviceWorkers:'block'});
    await ctx.route('**/*',async route=>{
      const req=route.request(),url=new URL(req.url());
      if(url.origin===base){
        if(req.method()==='GET'||url.pathname==='/api/login'&&req.method()==='POST')return route.continue();
        if(req.method()==='POST'&&['/api/nobeds/push','/api/nobeds/push-run'].includes(url.pathname)){
          const body=req.postDataJSON();
          const trial=url.pathname.endsWith('push-run');
          if(body.propertyId===propertyId&&Number.isSafeInteger(body.expectedEpoch)&&!Object.hasOwn(body,'enabled')&&(trial?body.dryRun===true:body.days===7&&[planCode,'REVIEW'].includes(body.plan))){
            posts.push(trial?'trial':body.plan);
            return route.continue();
          }
        }
      }
      errors.push('Blocked unexpected browser request');return route.abort();
    });
    const page=await ctx.newPage();
    page.setDefaultTimeout(15000);
    page.on('pageerror',e=>errors.push(e.message));
    page.on('dialog',async d=>{errors.push('Unexpected dialog');await d.dismiss();});
    const el=selector=>page.locator(selector);
    const toggle=el('[data-push-toggle]'),dry=el('[data-push-dry]'),days=el('[data-push-days]'),plan=el('[data-push-plan]');
    const report=el('[data-push-report]');
    async function open(){
      await page.click('#global-nav [data-view=resourcesSettings]');
      await page.click('#nav [data-view=nobedsSync]');
      await plan.waitFor();
    }
    async function submit(trial){
      const path='/api/nobeds/'+(trial?'push-run':'push');
      const control=trial?dry:el('[data-push-save]');
      const prev=await control.elementHandle();
      const [response]=await Promise.all([
        page.waitForResponse(r=>r.url()===base+path&&r.request().method()==='POST'),control.click()
      ]);
      assert.equal(response.status(),200);
      await prev.waitForElementState('hidden');
      await dry.waitFor();
      assert.equal(status().enabled,false);
      assert.equal(store.db.prepare('SELECT COUNT(*) AS n FROM nobeds_push').get().n,0);
      assert.deepEqual(unchanged(),original);
      assert.equal(networkAttempts,0);
    }
    async function fresh(price){
      await report.waitFor();
      for(const [key,n] of [['closed',1],['changed',7]])
        assert.equal((await report.locator('[data-push-count="'+key+'"]').innerText()).trim(),String(n));
      const sample=(await report.locator('[data-push-sample]').allInnerTexts()).join(' ');
      for(const part of [day(0),day(1),price,'210.75','160.10'])assert(sample.includes(part),'Missing sample '+part);
      assert.match(sample,/\b3\b/);
      assert.equal(await toggle.isDisabled(),false);
      assert.equal(await report.locator('[data-push-stale]').count(),0);
      const check=status();
      assert.equal(check.ready,true);
      const rows=check.report.sample;
      assert.equal(rows.length,7);
      // Arrival on day zero needs three nights and the second one is closed.
      assert.equal(rows[0].available,0);assert.equal(rows[2].available,1);
      for(let i=0;i<7;i++){
        const weekend=[0,6].includes(new Date(day(i)+'T00:00:00Z').getUTCDay());
        const expected=i===0?Number(price):i===1?210.75:weekend?221.25:160.10;
        assert.deepEqual(rows[i],{nobedsRoomId:901,date:day(i),available:i<=1?0:1,price:expected,minStay:i===0?3:0});
        assert(sample.includes(expected.toFixed(2)),'Expected displayed price '+expected);
      }
    }
    const shot=async name=>{
      const panel=el('[data-nobeds-push]');
      assert(await panel.evaluate(el=>el.scrollWidth<=el.clientWidth+1),'trial panel overflow');
      if(name==='trial')assert(await el('[data-push-sample]').evaluate(el=>el.scrollWidth<=el.clientWidth+1),'hidden price');
      // Capture the whole panel, keeping the sticky desktop toolbars outside the crop.
      const previous=page.viewportSize(),h=(await panel.boundingBox()).height;
      await page.setViewportSize({...previous,height:Math.ceil(h)+500});
      await panel.evaluate(e=>e.scrollIntoView({block:'center',behavior:'instant'}));
      try{await panel.screenshot({path:join(output,lang+'-'+name+'.png'),style:'main>header.workspace-header,#staff-context,#nav,.floating-new{visibility:hidden!important}'});}
      finally{await page.setViewportSize(previous);}
    };
    await page.goto(base+'/web/');
    await page.fill('#login-form [name=username]',auth.username);
    await page.fill('#login-form [name=password]',auth.password);
    await page.click('#login-form button');
    await page.click('[data-property="'+propertyId+'"]');
    await page.selectOption('#language',lang);await open();
    await plan.selectOption(planCode);await days.fill('7');
    assert(await dry.isDisabled(),'unsaved days must block trial');
    assert(await toggle.isDisabled(),'unsaved days must block activation');
    await submit(false);
    assert.equal(status().days,7);assert.equal(status().plan,planCode);
    assert(await toggle.isDisabled(),'saving alone cannot enable a channel');
    await submit(true);await fresh('180.50');await shot('trial');
    await days.fill('8');
    assert(await dry.isDisabled()&&await toggle.isDisabled());
    await days.fill('7');
    await plan.selectOption('REVIEW');
    assert(await dry.isDisabled()&&await toggle.isDisabled());
    await plan.selectOption(planCode);
    prices(planCode,0,19125,{minStay:3});original=unchanged();
    await page.click('#global-nav [data-view=home]');await open();
    await el('[data-push-stale]').waitFor();
    assert.equal(status().ready,false);
    assert.equal(status().report.stale,true);
    assert(await toggle.isDisabled(),'a stale trial must not enable a channel');
    await shot('stale');
    await submit(true);await fresh('191.25');
    await plan.selectOption('REVIEW');await submit(false);
    assert(await toggle.isDisabled());
    await submit(true);
    await el('[data-push-issues]').waitFor();
    assert((await el('[data-push-issues]').innerText()).trim());
    assert.equal(status().ready,false);
    assert.deepEqual(status().report.issueCounts,{cta:1,price_missing:6});
    assert.equal(status().report.cells,0);
    assert(await toggle.isDisabled(),'missing prices and CTA require review');
    await shot('review');
    assert.deepEqual(posts,[planCode,'trial','trial','REVIEW','trial']);
    // Replace the synthetic account while a previous page is still visible.
    // Even with the previous room ID the obsolete page cannot certify a new run.
    saveNobedsConfig(store,admin,{propertyId,token:'TEST_'+randomUUID()});
    const oldPage=await Promise.all([
      page.waitForResponse(r=>r.url()===base+'/api/nobeds/push-run'&&r.request().method()==='POST'),dry.click()
    ]);
    assert.equal(oldPage[0].status(),409);
    await page.click('#global-nav [data-view=home]');await open();
    await el('[data-map-pending]').waitFor();
    for(const control of [dry,toggle,el('[data-orders-dry]'),el('[data-orders-toggle]'),el('[data-map-save]')])
      assert(await control.isDisabled(),'account change requires a new rental review');
    assert.deepEqual(unchanged(),original);assert.equal(status().enabled,false);
    assert.equal(store.db.prepare('SELECT COUNT(*) AS n FROM nobeds_push').get().n,0);
    assert.deepEqual(posts,[planCode,'trial','trial','REVIEW','trial','trial']);
    assert.deepEqual(errors,[]);
    assert.equal(networkAttempts,0);
    console.log('PASS',lang,'7-day trial, closed night, minimum 3, rate update, stale protection, missing prices, restrictions and old-page 409 on account change. Activation never clicked. No outbound requests.');
  }finally{
    await ctx?.close();
    if(server?.listening){server.closeAllConnections();await new Promise(r=>server.close(r));}
    store.close();
  }
}
try{for(const lang of ['zh','en','ms'])await scenario(lang);}
finally{globalThis.fetch=originalFetch;await browser.close();}
