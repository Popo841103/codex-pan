// Real form submission, public lookup, notification, decision and order in
// two isolated browser contexts. Only disposable TEST data and loopback HTTP.
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {mkdirSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {Store} from '../server/store.js';
import {makeServer} from '../server/http.js';
import {folio} from '../src/demo-store.js';

const {chromium}=await import(pathToFileURL(resolve(process.argv[2])).href);
const output=resolve(process.argv[3]);
mkdirSync(output,{recursive:true});
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH});
const propertyId='TEST-KL',room=propertyId+'-legacy-room-any',bed=propertyId+'-legacy-bed-female';
const from='2029-01-03',middle='2029-01-04',to='2029-01-05',slug='test-mixed';
async function scenario(lang){
  const db=new Store(':memory:'),errors=[],contexts=[];
  let server;
  try{
    db.seedTestProperties();
    const auth={username:'TEST-'+randomUUID().slice(0,8),password:randomUUID(),propertyIds:[propertyId]};
    const admin=db.createUser({...auth,role:'admin'});
    const read=()=>db.read(admin);
    const send=cmd=>db.command(admin,{key:randomUUID(),expectedRevision:read().revisions[propertyId],command:{propertyId,...cmd}});
    const value=JSON.parse(db.db.prepare('SELECT body FROM properties WHERE id=?').get(propertyId).body);
    value.roomTypes.find(t=>t.id===room).names={zh:'测试客房',en:'TEST Room',ms:'Bilik ujian'};
    value.roomTypes.find(t=>t.id===bed).names={zh:'测试床位',en:'TEST Bed',ms:'Katil ujian'};
    value.ratePlans=[{propertyId,code:'BAR',kind:'independent',name:'BAR',roomTypeIds:[room,bed]}];
    value.rateCells=[[room,10000,12000],[bed,4000,5000]].flatMap(([roomTypeId,a,b])=>
      [from,middle].map((date,i)=>({propertyId,planCode:'BAR',roomTypeId,date,amount:i?b:a})));
    db.db.prepare('UPDATE properties SET body=? WHERE id=?').run(JSON.stringify(value),propertyId);
    send({type:'site_save',slug,enabled:true,title:{en:'TEST'},roomTypeIds:[room,bed],planCodes:['BAR']});
    send({type:'directory_entry_save',kind:'promoCode',name:'EARLY10',discountType:'percent',value:10,maxUses:1,roomTypeIds:[],active:true});
    server=makeServer(db);
    await new Promise(r=>server.listen(0,'127.0.0.1',r));
    const base='http://127.0.0.1:'+server.address().port;
    async function open(width){
      const ctx=await browser.newContext({locale:'en-US',viewport:{width,height:940},serviceWorkers:'block'});
      contexts.push(ctx);
      await ctx.route('**/*',r=>new URL(r.request().url()).origin===base?r.continue():r.abort());
      const page=await ctx.newPage();
      page.on('pageerror',e=>errors.push(e.message));
      page.setDefaultTimeout(18000);
      return page;
    }
    const guest=await open(390),contact='test@example.invalid';
    await guest.goto(base+'/sites/'+slug+'?lang='+lang+'&from='+from+'&to='+to+'&guests=1');
    const form=guest.locator('form.request:has([name=roomType][value="'+room+'"])');
    // A desk price edit while the guest is filling out the form must not silently change the request.
    const changeFirstNight=amount=>send({type:'rates_bulk_update',roomTypeIds:[room],planCode:'BAR',amount,
      weekdays:[1,2,3,4,5,6,7],ranges:[{from,to:from}]});
    const stale=async amount=>{
      await form.locator('summary').click();
      assert.ok(await form.locator('[data-shared-inventory]').isVisible());
      await form.locator('[name=multi]').check();
      await form.locator('[name=select_'+bed+']').fill('1');
      await form.locator('[name=name]').fill('TEST');
      await form.locator('[name=contact]').fill(contact);
      await form.locator('[name=promo]').fill('EARLY10');
      changeFirstNight(amount);
      await Promise.all([guest.waitForNavigation(),form.locator('[type=submit]').click()]);
      assert.equal(new URL(guest.url()).searchParams.get('requestError'),'quote_changed');
      assert.match(await guest.locator('.notice.bad').innerText(),({zh:/报价已更新/,en:/quote has changed/,ms:/Sebut harga telah berubah/})[lang]);
      assert.equal(await guest.locator('html').getAttribute('lang'),lang);
      assert.equal(await form.locator('[name=contact]').inputValue(),'');
      assert.equal(await guest.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
      assert.equal(read().bookingRequests.length,0);
      assert.equal(db.promoUses(propertyId,'EARLY10'),0);
      assert.equal(read().orders.length,0);
    };
    await stale(19000);
    await guest.locator('.notice.bad').screenshot({path:join(output,lang+'-recheck.png')});
    await stale(10000);
    await form.locator('summary').click();
    await form.locator('[name=multi]').check();
    await form.locator('[name=select_'+room+']').fill('2');
    await form.locator('[name=select_'+bed+']').fill('1');
    await form.locator('[name=name]').fill('TEST');
    await form.locator('[name=contact]').fill(contact);
    await form.locator('[name=promo]').fill('EARLY10');
    await Promise.all([guest.waitForURL(/sent=/),form.locator('[type=submit]').click()]);
    assert.equal(await guest.locator('html').getAttribute('lang'),lang,'keep the selected site language on redirect');
    const reference=await guest.locator('.notice.ok strong').innerText();
    await guest.reload();
    assert.equal(read().orders.length,0);
    assert.equal(read().bookingRequests.length,1);
    const item=read().bookingRequests[0];
    assert.equal(item.quotedTotal,47700);
    changeFirstNight(19000); // A submitted quote survives subsequent rate edits.
    const lookup=async()=>{
      await guest.fill('.manage-form [name=reference]',reference);
      await guest.fill('.manage-form [name=contact]',contact);
      await Promise.all([guest.waitForNavigation(),guest.locator('.manage-form button[value=lookup]').click()]);
      const managed=guest.locator('.managed');
      assert.equal(await managed.locator('[data-request-line]').count(),2);
      const text=await managed.innerText();
      assert.match(text,/396\.00/);assert.match(text,/81\.00/);assert.match(text,/477\.00/);
      assert.ok(!text.includes(contact));
      return managed;
    };
    const preview=await lookup();
    // Capture only synthetic room lines and prices, never a contact or reference.
    await preview.locator('[data-request-line]').first().screenshot({path:join(output,lang+'-rooms.png')});
    await preview.locator('[data-request-line]').last().screenshot({path:join(output,lang+'-bed.png')});
    const desk=await open(1440);
    await desk.goto(base+'/web/');
    await desk.fill('#login-form [name=username]',auth.username);
    await desk.fill('#login-form [name=password]',auth.password);
    await desk.click('#login-form button');
    await desk.click('[data-property="'+propertyId+'"]');
    await desk.selectOption('#language',lang);
    await desk.click('#notifications');
    const notice=desk.locator('tr:has([data-notice-open="'+item.id+'"])').filter({hasText:'477.00'});
    assert.equal(await notice.count(),1);
    await notice.locator('[data-notice-open]').click();
    const button=desk.locator('[data-request-accept="'+item.id+'"]');
    const messages=[];
    desk.on('dialog',async d=>{messages.push(d.message());if(messages.length===1)await d.dismiss();else await d.accept();});
    await button.click();
    assert.equal(messages.length,1);
    for(const amount of ['396.00','81.00','477.00'])assert.ok(messages[0].includes(amount));
    assert.equal(read().orders.length,0);
    const [response]=await Promise.all([desk.waitForResponse(r=>r.url()===base+'/api/commands'&&r.request().postDataJSON().command.type==='booking_request_decision'),button.click()]);
    assert.equal(response.status(),200);
    await button.waitFor({state:'detached'});
    const accepted=read();
    assert.equal(accepted.reservations.length,1);
    assert.deepEqual(accepted.orders.map(o=>folio(o).charge).sort((a,b)=>a-b),[8100,19800,19800]);
    assert(accepted.orders.every(o=>folio(o).paid===0&&folio(o).deposit===0&&o.status==='confirmed'));
    assert.equal(accepted.bookingRequests[0].status,'accepted');
    const final=await lookup();
    assert.equal(await final.locator('[data-request-line]').count(),2);
    // A per-room quote above the folio limit must never become a pending
    // inquiry. A valid discount may bring the same dates within the limit.
    send({type:'rates_bulk_update',roomTypeIds:[room],planCode:'BAR',amount:50000001,
      weekdays:[1,2,3,4,5,6,7],ranges:[{from,to:middle}]});
    send({type:'directory_entry_save',kind:'promoCode',name:'LIMIT10',discountType:'percent',value:10,maxUses:1,roomTypeIds:[],active:true});
    await guest.goto(base+'/sites/'+slug+'?lang='+lang+'&from='+from+'&to='+to+'&guests=1');
    const warning=guest.locator('[data-stay-limit]');
    const text=await warning.innerText();
    assert.match(text,({zh:/单间住宿总额/,en:/total per room/,ms:/setiap bilik/})[lang]);
    const sendRequest=async(promo,redirect)=>{
      await form.locator('[name=name]').fill('TEST');
      await form.locator('[name=contact]').fill(contact);
      await form.locator('[name=promo]').fill(promo);
      await Promise.all([guest.waitForURL(redirect),form.locator('[type=submit]').click()]);
    };
    await sendRequest('',/requestError=amount/);
    assert.ok((await guest.locator('.notice.bad').innerText()).includes(text));
    assert.equal(read().bookingRequests.length,1);
    await warning.screenshot({path:join(output,lang+'-limit.png')});
    await sendRequest('LIMIT10',/sent=/);
    const rows=read().bookingRequests;
    assert.equal(rows.length,2);
    assert.equal(rows.find(r=>r.status==='pending').quotedTotal,90000002);
    assert.deepEqual(errors,[]);
    console.log('PASS',lang,'stale quotes rejected twice, current public form and lookup, original three lines at 477.00 after rate edit, decline prompt then accept once, reject over-limit inquiry then allow discount, no funds');
  }finally{
    await Promise.all(contexts.map(c=>c.close()));
    if(server?.listening){server.closeAllConnections();await new Promise(r=>server.close(r));}
    db.close();
  }
}
try{for(const lang of ['zh','en','ms'])await scenario(lang);}finally{await browser.close();}
