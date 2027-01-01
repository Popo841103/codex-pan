// Exercise the real, local HTTP read path, without supplier connections.
// Import fixtures enter an isolated in-memory store by the report-only path.
import assert from 'node:assert/strict';
import {randomBytes,randomUUID} from 'node:crypto';
import {mkdirSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {Store} from '../server/store.js';
import {makeServer} from '../server/http.js';
import {ensureNobedsTable,saveNobedsConfig} from '../server/nobeds-sync.js';
import {ensureNobedsOrderTables,saveNobedsRoomMap,runNobedsOrders} from '../server/nobeds-orders-sync.js';
import {ensureNobedsPushTables} from '../server/nobeds-push.js';
import {SMARTORDER_BASE,runConfiguredSync,saveSmartOrderConfig} from '../server/smartorder-sync.js';

const {chromium}=await import(pathToFileURL(resolve(process.argv[2])).href);
const output=resolve(process.argv[3]);
mkdirSync(output,{recursive:true});
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH});
const propertyId='TEST-KL',roomTypeId='TEST-KL-legacy-room-any',now=Date.parse('2028-02-20T00:00:00Z');
const start='2028-02-28',end='2028-03-01',changedEnd='2028-03-02';
const reviewPath='/api/nobeds/order-reviews';
const originalFetch=globalThis.fetch;
let outside=0;
async function noNetwork(){outside++;throw Error('External requests disabled');}
globalThis.fetch=noNetwork;

async function scenario(lang){
  const store=new Store(':memory:'),errors=[];
  let server,ctx;
  try{
    store.seedTestProperties();
    ensureNobedsTable(store.db);ensureNobedsOrderTables(store.db);ensureNobedsPushTables(store.db);
    store.integrationKey=randomBytes(32);
    const auth={username:'TEST-'+randomUUID().slice(0,8),password:randomUUID(),propertyIds:[propertyId]};
    const user=store.createUser({...auth,role:'admin'});
    const token='TEST_'+randomUUID();
    saveNobedsConfig(store,user,{propertyId,token});
    saveNobedsRoomMap(store,user,{propertyId,map:[{nobedsRoomId:901,roomTypeId}]});
    const snapshot=()=>store.db.prepare('SELECT body,revision FROM properties WHERE id=?').get(propertyId);
    const body=JSON.parse(snapshot().body);
    const local={propertyId,roomTypeId,guest:'PRIVATE-GUEST',phone:'PRIVATE-PHONE',email:'PRIVATE-EMAIL',
      status:'confirmed',source:'booking',start,end,nightly:15025,productId:'room',gender:'any',
      transactions:[],notes:'PRIVATE-NOTE'};
    body.orders.push(
      {...local,id:'stay-a',resourceId:'TEST-KL-R1',channelOrderId:' BOOKING-A ',external:{provider:'smartorder',id:'A:1',released:true}},
      {...local,id:'stay-b',resourceId:'TEST-KL-R2',channelOrderId:'BOOKING-B'},
      {...local,id:'stay-c',resourceId:'TEST-KL-R3',channelOrderId:'BOOKING-C',nightly:13725},
      {...local,id:'stay-d',resourceId:'TEST-KL-R4',channelOrderId:'BOOKING-C',nightly:16875}
    );
    store.db.prepare('UPDATE properties SET body=? WHERE id=?').run(JSON.stringify(body),propertyId);
    const before=snapshot();
    const booking={name:'PRIVATE-INCOMING',email:'PRIVATE-MAIL',phone:'PRIVATE-CALL',hotel_id:9,
      room_id:901,checkin:start,checkout:end,total:300.50,prepay:0,referral:'Booking.com',
      referral_order_id:'BOOKING-A',status:'Canceled'};
    // The 53rd reference is a prefix of every other ID. A substring or a
    // lookup limited to the legacy top 50 cannot return this one exact row.
    const records=Array.from({length:52},(_,i)=>({...booking,order_id:710500+i}));
    records.push({...booking,order_id:7105,referral_order_id:'BOOKING-B',checkout:changedEnd,total:425.75,status:'confirmed'});
    const prepare=(rows,time)=>runNobedsOrders(store,propertyId,{dryRun:true,user,now:time,
      fetchImpl:async()=>Response.json(rows)});
    const trial=await prepare(records,now);
    assert.equal(trial.reviewCount,53);
    assert.equal(trial.duplicateCount,53);
    assert.equal(trial.wouldWrite,0);
    assert.deepEqual(snapshot(),before);
    function clean(content){
      for(const marker of ['PRIVATE-','BOOKING-A','BOOKING-B','BOOKING-C',auth.username,auth.password,token])
        assert(!content.includes(marker),'Guest, channel reference or login data in the comparison');
    }
    server=makeServer(store,{nobedsFetch:noNetwork});
    await new Promise(r=>server.listen(0,'127.0.0.1',r));
    const base='http://127.0.0.1:'+server.address().port;
    ctx=await browser.newContext({viewport:{width:lang==='ms'?412:1380,height:960},serviceWorkers:'block'});
    const posts=[];
    await ctx.route('**/*',async route=>{
      const req=route.request(),url=new URL(req.url());
      if(url.origin===base){
        if(req.method()==='GET')return route.continue();
        if(req.method()==='POST'&&url.pathname==='/api/login'){
          posts.push(url.pathname);
          return route.continue();
        }
      }
      errors.push('Blocked an unexpected request');return route.abort();
    });
    const page=await ctx.newPage();
    page.setDefaultTimeout(15000);
    page.on('pageerror',e=>errors.push(e.message));
    page.on('dialog',async d=>{errors.push('Unexpected dialog');await d.dismiss();});
    const panel=page.locator('[data-ota-comparison]');
    const rows=panel.locator('[data-review-row]');
    const next=panel.locator('[data-review-next]'),prev=panel.locator('[data-review-prev]');
    const search=panel.locator('[data-review-search]'),find=panel.locator('[data-review-find]');
    async function readOnClick(button,stale=false){
      const [result]=await Promise.all([
        page.waitForResponse(r=>new URL(r.url()).pathname===reviewPath&&r.request().method()==='GET'),
        button.click()
      ]);
      assert.equal(new URL(result.url()).searchParams.get('propertyId'),propertyId);
      assert(stale?[200,409].includes(result.status()):result.status()===200,'Unexpected review status '+result.status());
      clean(await result.text());
    }
    async function shot(name){
      clean(await panel.innerHTML());
      assert(await panel.evaluate(e=>e.scrollWidth<=e.clientWidth+1),'comparison panel overflows viewport');
      const old=page.viewportSize(),height=Math.ceil((await panel.boundingBox()).height)+500;
      await page.setViewportSize({...old,height});
      await panel.evaluate(e=>e.scrollIntoView({block:'center',behavior:'instant'}));
      try{
        await panel.screenshot({path:join(output,lang+'-'+name+'.png'),
          style:'main>header.workspace-header,#staff-context,#nav,.floating-new{visibility:hidden!important}'});
      }finally{await page.setViewportSize(old);}
    }
    const ids=async()=>{
      const lines=await rows.allInnerTexts();
      return lines.map(line=>{
        const number=line.match(/\b7105(?:[0-9]{2})?\b/);
        assert(number,'No Nobeds number on the comparison row');
        return Number(number[0]);
      });
    };
    async function pageOfTen(previous=[]){
      await page.waitForFunction(before=>{
        const elements=document.querySelectorAll('[data-ota-comparison] [data-review-row]');
        return elements.length===10&&[...elements].every(e=>before.every(n=>!new RegExp('\\b'+n+'\\b').test(e.innerText)));
      },previous);
      const current=await ids();
      assert.equal(new Set(current).size,10);
      assert(current.every(n=>records.some(r=>r.order_id===n)));
      return current;
    }

    await page.goto(base+'/web/');
    await page.fill('#login-form [name=username]',auth.username);
    await page.fill('#login-form [name=password]',auth.password);
    await page.click('#login-form button');
    await page.click('[data-property="'+propertyId+'"]');
    await page.selectOption('#language',lang);
    const summary=panel.locator('summary').first();
    async function openReview(){
      await page.click('#global-nav [data-view=resourcesSettings]');
      await page.click('#nav [data-view=nobedsSync]');
      await summary.waitFor();
      assert.equal(await rows.count(),0);
      await readOnClick(summary);
    }
    await openReview();
    const first=await pageOfTen();
    assert(await prev.isDisabled());
    const text=await panel.innerText();
    for(const needle of [start,end,'300.50'])
      assert(text.includes(needle),'Missing comparison field '+needle);
    assert.match(text,{zh:/取消/,en:/cancel/i,ms:/batal/i}[lang]);
    await shot('first');
    await readOnClick(next);
    const second=await pageOfTen(first);
    await readOnClick(prev);
    assert.deepEqual(await pageOfTen(second),first);
    await search.fill('7105');
    await readOnClick(find);
    await rows.filter({hasText:/\b7105\b/}).waitFor();
    await page.waitForFunction(()=>document.querySelectorAll('[data-ota-comparison] [data-review-row]').length===1);
    assert.deepEqual(await ids(),[7105]);
    const selected=await rows.innerText();
    for(const needle of [start,end,changedEnd,'300.50','425.75'])
      assert(selected.includes(needle),'Missing changed field '+needle);
    assert.match(selected,{zh:/改期|日期/,en:/date/i,ms:/tarikh/i}[lang]);
    await shot('exact');
    // A new report must invalidate an old result, even on the same property.
    const replacement=await prepare([{...booking,order_id:910001,referral_order_id:'BOOKING-C'}],now+60000);
    assert.equal(replacement.reviewCount,1);
    await search.fill('710500');
    await readOnClick(find,true);
    await panel.locator('[data-review-stale]').waitFor();
    assert.equal(await rows.count(),0);
    assert.doesNotMatch(await panel.innerText(),/425\.75|910001/);
    await shot('replaced');
    // Reopen the new report to verify both same-reference rooms, never just the first.
    await page.click('#global-nav [data-view=home]');
    await openReview();
    await rows.filter({hasText:'910001'}).waitFor();
    const multi=await rows.innerText();
    for(const needle of ['R03','R04','274.50','337.50'])
      assert(multi.includes(needle),'Missing same-reference room field '+needle);
    await shot('multiple');
    assert.deepEqual(snapshot(),before);
    assert.deepEqual(posts,['/api/login']);
    assert.deepEqual(errors,[]);
    assert.equal(outside,0);
    console.log('PASS',lang,'53 same-channel differences, 10 rows, next/back, exact ID beyond 50, replaced report and two matching rooms. No edits or vendor requests.');
  }finally{
    await ctx?.close();
    if(server?.listening){server.closeAllConnections();await new Promise(r=>server.close(r));}
    store.close();
  }
}
// Pass --smartorder after the output directory to exercise only the mirror
// trial. The browser talks to loopback. The supplier never receives a request.
async function mirrorScenario(lang){
  const store=new Store(':memory:'),errors=[],posts=[];
  let server,ctx;
  try{
    store.seedTestProperties();
    store.integrationKey=randomBytes(32);
    const auth={username:'TEST-'+randomUUID().slice(0,8),password:randomUUID(),propertyIds:[propertyId]};
    const user=store.createUser({...auth,role:'admin'});
    const clientId='TEST-'+randomUUID(),clientSecret=randomUUID();
    const day=n=>new Date(Date.now()+8*3600000+n*86400000).toISOString().slice(0,10);
    const since=day(-1),first=day(1),second=day(2),departure=day(3);
    saveSmartOrderConfig(store,user,{propertyId,clientId,clientSecret,hotelNum:'17',since,enabled:false});
    let variant='matched',details=0;
    const orderNum='TEST-MIRROR',ref='PRIVATE-REF';
    async function supplier(url,options){
      if(options?.method!=='POST'||!url.startsWith(SMARTORDER_BASE+'/'))return noNetwork();
      const path=new URL(url).pathname;
      if(path==='/auth/token')return Response.json({access_token:'TEST-ONLY',expires_in:600});
      const input=JSON.parse(options.body);
      if(input.hotelNum!==17)return noNetwork();
      let data;
      if(path==='/pms/api/v3/order/search'||path==='/pms/api/v3/order/search/history'){
        const included=path.endsWith('/search')&&input.beginDate<=departure&&departure<=input.endDate;
        data={boolLastPage:true,list:included?[orderNum]:[]};
      }else if(path==='/pms/api/v3/order/detail'&&input.orderNum===orderNum){
        details++;
        const changed=variant==='changed';
        // Same charge, different nightly split. Unknown and explicit zero
        // must also be distinguishable when the original receipt is zero.
        data={hotelNum:17,orderNum,channelName:'Booking.com',channelOrderNums:[ref],currency:'MYR',
          reserveName:'PRIVATE-GUEST',remark:'PRIVATE-NOTE',
          ...(variant==='unknown'?{}:{totalPaidAmount:changed?37.50:0}),
          accomOrderInfos:[{roomOrderNum:1,roomSerialNum:'R01',status:40,roomTotalAmount:221,
            checkInTime:first,checkOutTime:departure,roomRateDetails:[
              {date:first,rate:changed?120.75:100.25},{date:second,rate:changed?100.25:120.75}]}]};
      }else return noNetwork();
      return Response.json({code:'1',data});
    }
    // Create one synthetic baseline before recording the unchanged ledger.
    const baseline=await runConfiguredSync(store,propertyId,{dryRun:false,fetchImpl:supplier});
    assert.equal(baseline.created,1);
    const snapshot=()=>JSON.stringify(['properties','claims','receipts','audit'].map(table=>
      store.db.prepare('SELECT * FROM '+table+' ORDER BY rowid').all()));
    const before=snapshot();
    globalThis.fetch=supplier;
    server=makeServer(store,{nobedsFetch:noNetwork});
    await new Promise(r=>server.listen(0,'127.0.0.1',r));
    const base='http://127.0.0.1:'+server.address().port;
    ctx=await browser.newContext({viewport:{width:lang==='ms'?412:1380,height:960},serviceWorkers:'block'});
    await ctx.route('**/*',async route=>{
      const req=route.request(),url=new URL(req.url());
      if(url.origin===base){
        if(req.method()==='GET')return route.continue();
        if(req.method()==='POST'){
          if(url.pathname==='/api/login'){posts.push('login');return route.continue();}
          if(url.pathname==='/api/smartorder/run'){
            const data=req.postDataJSON();
            if(data.dryRun===true&&data.propertyId===propertyId){posts.push('trial');return route.continue();}
          }
        }
      }
      errors.push('Blocked unexpected traffic');await route.abort();
    });
    const page=await ctx.newPage();
    page.setDefaultTimeout(15000);
    page.on('pageerror',()=>errors.push('Unexpected page error'));
    page.on('dialog',async dialog=>{errors.push('Unexpected confirmation');await dialog.dismiss();});
    await page.goto(base+'/web/');
    await page.fill('#login-form [name=username]',auth.username);
    await page.fill('#login-form [name=password]',auth.password);
    await page.click('#login-form button');
    await page.click('[data-property="'+propertyId+'"]');
    await page.selectOption('#language',lang);
    await page.click('#global-nav [data-view=resourcesSettings]');
    await page.click('#nav [data-view=smartorderSync]');
    const panel=page.locator('[data-so-review]'),release=page.locator('#so-release'),trial=page.locator('#so-dry');
    await panel.waitFor();
    assert(await release.isDisabled());
    for(const kind of ['changed','unknown','matched']){
      variant=kind;
      const calls=details;
      const [response]=await Promise.all([
        page.waitForResponse(r=>r.request().method()==='POST'&&new URL(r.url()).pathname==='/api/smartorder/run'),
        trial.click()
      ]);
      assert.equal(response.status(),200);
      assert.equal(details,calls+1);
      const expected=kind==='matched'?'matched':'blocked';
      await page.locator('[data-so-review="'+expected+'"]').waitFor();
      if(kind==='unknown'){
        await panel.locator('[data-so-issue=paidUnknown][data-count="1"]').waitFor();
      }else{
        const amounts=panel.locator('[data-so-reconciliation]');
        await amounts.waitFor();
        for(const field of ['nightlyChanged','paidChanged']){
          const count=amounts.locator('[data-so-compare="'+field+'"]');
          assert.equal(await count.getAttribute('data-count'),kind==='changed'?'1':'0',field);
        }
        assert.equal(await panel.locator('[data-so-issue=paidUnknown]').count(),0);
      }
      assert.equal(await release.isDisabled(),kind!=='matched');
      const heading=kind==='matched'?{zh:'本次核对一致',en:'Matched in this trial',ms:'Sepadan dalam percubaan ini'}:
        {zh:'尚有差异',en:'Differences found',ms:'Perbezaan ditemui'};
      assert((await panel.innerText()).includes(heading[lang]),'Missing localized review heading');
      const html=await panel.innerHTML();
      for(const value of ['PRIVATE-',orderNum,auth.username,auth.password,clientId,clientSecret,'undefined']){
        assert(!html.includes(value),'Unexpected identifying data in the review panel');
      }
      assert.equal(await panel.locator('input,textarea,select,form').count(),0);
      assert(await panel.evaluate(el=>el.scrollWidth<=el.clientWidth+1),'Review panel overflow');
      assert(await page.locator('#new').evaluate(el=>getComputedStyle(el).position!=='fixed'),'Floating composer can hide stay counts');
      await panel.screenshot({path:join(output,lang+'-mirror-'+kind+'.png'),animations:'disabled',
        style:'body * { visibility: hidden !important } body [data-so-review],body [data-so-review] * { visibility: visible !important }'});
      assert(snapshot()===before,'Trial modified property, occupancy, receipts or audit');
    }
    await page.fill('#so-form [name=hotelNum]','18');
    assert(await trial.isDisabled()&&await release.isDisabled(),'Unsaved hotel change allowed a trial or conversion');
    assert.deepEqual(posts,['login','trial','trial','trial']);
    assert.deepEqual(errors,[]);
    assert.equal(outside,0);
    assert(snapshot()===before,'Unsaved configuration modified local records');
    console.log('PASS',lang,'SmartOrder fixture: swapped nights, paid delta, unknown vs explicit zero and unsaved-property guard.');
  }finally{
    await ctx?.close();
    if(server?.listening){server.closeAllConnections();await new Promise(r=>server.close(r));}
    globalThis.fetch=noNetwork;
    store.close();
  }
}
const verify=process.argv.includes('--smartorder')?mirrorScenario:scenario;
try{for(const lang of ['zh','en','ms'])await verify(lang);}
finally{globalThis.fetch=originalFetch;await browser.close();}
