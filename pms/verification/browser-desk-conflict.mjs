// Real browser checks with two isolated contexts, one disposable HTTP server
// and a synthetic group of stays. No remote host, existing login or payment provider.
import {randomUUID} from 'node:crypto';
import {mkdirSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {Store} from '../server/store.js';
import {makeServer} from '../server/http.js';
import {folio} from '../src/demo-store.js';

const {chromium}=await import(pathToFileURL(resolve(process.argv[2])).href);
const output=resolve(process.argv[3]);mkdirSync(output,{recursive:true});
const store=new Store(':memory:');store.seedTestProperties();
const propertyId='TEST-KL',date='2028-02-29',errors=[];
function actor(name){
  const username='TEST-'+name,password=randomUUID();
  const user=store.createUser({username,password,role:'admin',propertyIds:[propertyId]});
  return {user,username,password};
}
const one=actor('counter-1'),two=actor('counter-2');
const read=actor=>store.read(actor.user);
const post=command=>store.command(one.user,{key:randomUUID(),expectedRevision:read(one).revisions[propertyId],
  command:{date,propertyId,...command}});
const row={productId:'room',roomTypeId:'TEST-KL-legacy-room-any',gender:'any',start:date,end:'2028-03-01',
  occupants:[{name:'TEST',gender:'any'}],nightly:10000};
post({type:'business_date_init'});
const id=post({type:'create_reservation',guest:'TEST · Group',mode:'reserve',bookingKind:'individual',autoAssign:false,stays:[row,row]}).id;
const before=read(one).revisions[propertyId];
const server=makeServer(store);
await new Promise(done=>server.listen(0,'127.0.0.1',done));
const base='http://127.0.0.1:'+server.address().port;
let browser;
const parent='#content [data-open-reservation="'+id+'"]';
async function desk(actor){
  const page=await browser.newPage({viewport:{width:1440,height:940},serviceWorkers:'block'});
  page.setDefaultTimeout(12000);
  await page.route('**/*',route=>new URL(route.request().url()).origin===base?route.continue():route.abort());
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(base+'/web/');
  await page.fill('#login-form [name=username]',actor.username);
  await page.fill('#login-form [name=password]',actor.password);
  await page.click('#login-form button');
  await page.click('[data-property="'+propertyId+'"]');
  await page.click('#global-nav [data-view=orders]');
  await page.click(parent);
  await page.click('details:has(> #reservation-payment)>summary');
  const form=page.locator('#reservation-payment');
  await form.locator('[name=amount]').fill('40');
  await form.locator('[name=method]').selectOption('cash');
  const splits=form.locator('[data-payment-stay]');
  assert.equal(await splits.count(),2);
  for(const field of await splits.all())await field.fill('20');
  return page;
}
async function submit(page,status){
  const result=page.waitForResponse(r=>r.url()===base+'/api/commands'&&r.request().method()==='POST');
  await page.click('#reservation-payment button');
  const r=await result;assert.equal(r.status(),status);
  if(status===409)assert.equal((await r.json()).error,'stale_revision');
}
const snap=(page,name)=>page.screenshot({path:join(output,name+'.png'),animations:'disabled'});
try{
  browser=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined,headless:true});
  const [a,b]=await Promise.all([desk(one),desk(two)]);
  await snap(a,'group-draft');
  await submit(b,200);
  await b.locator('#reservation-payment-history').waitFor();
  await submit(a,409);
  await a.locator('#utility-dialog').waitFor({state:'hidden'});
  assert.equal(await a.locator('#reservation-payment').count(),0);
  const hint=(await a.locator('#message').textContent()).trim();
  assert(hint.length>0&&hint!=='stale_revision');
  const banner=await a.locator('#message').boundingBox(),dates=await a.locator('#staff-context').boundingBox();
  assert(banner.y>=dates.y+dates.height,'the stale-payment notice must be below all three desk dates');
  await snap(a,'group-conflict');
  await a.click(parent);
  const history=a.locator('#reservation-payment-history');
  await history.waitFor();
  assert.match(await history.textContent(),/40[.,]00/);
  await history.scrollIntoViewIfNeeded();
  await snap(a,'group-latest');
  for(const actor of [one,two]){
    const snapshot=read(actor);
    assert.equal(snapshot.revisions[propertyId],before+1);
    const stays=snapshot.orders.filter(s=>s.reservationId===id);
    assert.deepEqual(stays.map(s=>[folio(s).paid,folio(s).due,s.transactions.length]),[[2000,8000,1],[2000,8000,1]]);
  }
  assert.deepEqual(errors,[]);
  console.log('PASS two desks | 200 & 409 | one revision | MYR 40 once | each paid 20 due 80 | '+hint);
  // Hold a successful single-stay payment response. Replacing the form via
  // keyboard navigation or returning to the parent cannot revive stale totals.
  const stay=read(one).orders.find(s=>s.reservationId===id);
  const chooseStay='#utility-body [data-open-stay="'+stay.id+'"]:visible';
  const url=base+'/api/commands';
  for(const target of ['tabs','parent']){
    await a.click(chooseStay);
    await a.click('#detail-tab-bill');
    await a.selectOption('#payment-form [name=method]','cash');
    await a.fill('#payment-form [name=amount]','10.00');
    const hold=Promise.withResolvers(),posted=Promise.withResolvers();
    const delay=async route=>{
      try{
        const response=await route.fetch({maxRedirects:0,timeout:10000});
        posted.resolve(response.status());
        await hold.promise;
        await route.fulfill({response});
      }catch(err){posted.reject(err);throw err;}
    };
    await a.route(url,delay,{times:1});
    try{
      const request=a.waitForRequest(r=>r.url()===url&&r.method()==='POST');
      await a.click('#payment-form button.primary');
      await request;
      assert.equal(await posted.promise,200);
      if(target==='tabs'){
        await a.press('#detail-tab-bill','ArrowRight');
        await a.press('#detail-tab-audit','ArrowLeft');
        assert(await a.locator('#payment-form').isVisible());
      }else{
        await a.click('#detail-close');
        await a.click(parent);
        await a.locator('#utility-body [data-bill-parent]').waitFor();
      }
    }finally{hold.resolve();}
    await a.locator(target==='tabs'?'#detail-dialog':'#utility-dialog').waitFor({state:'hidden'});
    assert.equal(await a.locator('#payment-form,#reservation-payment').count(),0);
    await a.click(parent);
    const rows=read(two).orders.filter(s=>s.reservationId===id);
    const extra=target==='tabs'?1:2;
    assert.equal(read(two).revisions[propertyId],before+1+extra);
    assert.deepEqual(rows.map(s=>[folio(s).paid,folio(s).due,s.transactions.length]),
      [[2000+1000*extra,8000-1000*extra,1+extra],[2000,8000,1]]);
    console.log('PASS delayed payment | '+target+' | stale form removed | one more receipt');
  }
  assert.deepEqual(errors,[]);
}finally{
  try{await browser?.close();}
  finally{const done=new Promise(r=>server.close(r));server.closeAllConnections();await done;store.close();}
}
