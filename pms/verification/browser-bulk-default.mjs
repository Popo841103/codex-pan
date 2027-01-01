// node verification/browser-bulk-default.mjs <playwright/index.mjs> <new screenshot directory>
// A disposable browser context and a new loopback-only in-memory property per language.
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {mkdirSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {Store} from '../server/store.js';
import {makeServer} from '../server/http.js';
import {folio} from '../src/demo-store.js';
import {reservationWords} from '../web/reservation-ui.js';

if(!process.argv[2]||!process.argv[3])throw Error('Provide Playwright and a new screenshot directory.');
const {chromium}=await import(pathToFileURL(resolve(process.argv[2])).href);
const output=resolve(process.argv[3]);
mkdirSync(output);
const started=Date.now(),propertyId='TEST-KL',day='2027-03-06',sunday='2027-03-07',monday='2027-03-08',end='2027-03-09';
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||undefined,
 args:['--disable-background-networking','--disable-component-update','--disable-sync','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1']});
async function check(lang){
 const store=new Store(':memory:');
 let context,server;
 try{
  store.seedTestProperties();
  const identity=()=>({username:'test-'+randomUUID(),password:randomUUID(),propertyIds:[propertyId]});
  const manager=store.createUser({...identity(),role:'admin'}),staff=identity();
  store.createUser({...staff,role:'operations'});
  const read=()=>store.read(manager),revision=()=>read().revisions[propertyId];
  const save=command=>store.command(manager,{key:randomUUID(),expectedRevision:revision(),command:{propertyId,date:day,...command}});
  const room=read().roomTypes.find(t=>t.productId==='room'),bed=read().roomTypes.find(t=>t.productId==='bed');
  save({type:'business_date_init'});
  save({type:'room_type_save',roomTypeId:bed.id,gender:bed.gender,productId:'bed',maxGuests:1,
   names:{zh:'测试床位',en:'TEST bed',ms:'Katil ujian'},defaultRate:3100,weekdayRates:[1000,1100,1200,1300,1500,1600,1400]});
  const code=read().roomTypes.find(t=>t.id===bed.id).defaultRatePlanCode;
  assert(code);
  const rates=sale=>save({type:'rates_bulk_update',planCode:code,roomTypeIds:[bed.id],amount:1575,sale,
   weekdays:[6,1],ranges:[{from:day,to:sunday},{from:sunday,to:monday}]});
  rates('closed');
  const closedRevision=revision();
  server=makeServer(store);
  await new Promise(done=>server.listen(0,'127.0.0.1',done));
  const base='http://127.0.0.1:'+server.address().port;
  context=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});
  await context.route('**/*',route=>new URL(route.request().url()).origin===base?route.continue():route.abort());
  const page=await context.newPage(),errors=[],requests=[];
  page.setDefaultTimeout(12000);
  page.on('pageerror',error=>errors.push(error.message));
  page.on('request',request=>{
   if(request.url()===base+'/api/commands'&&request.method()==='POST')requests.push(request.postDataJSON().command.type);
  });
  const get=selector=>page.locator(selector);
  const action=name=>get('[data-command="'+name+'"]');
  const first=field=>get('[data-row="0"] [data-field="'+field+'"]');
  const line=get('[data-bulk-type="'+bed.id+'"]');
  const matrix=field=>line.locator('[data-bulk-field="'+field+'"]');
  async function screenshot(label,focus){
   await focus.evaluate(el=>el.scrollIntoView({block:'center'}));
   await page.screenshot({path:join(output,lang+'-'+label+'-390.png'),animations:'disabled'});
  }
  async function open(){
   await get('[data-property="'+propertyId+'"]').click();
   await get('#language').selectOption(lang);
   await get('#new').click();
   await get('[data-field=guestFirst]').fill('TEST');
   await first('roomTypeId').selectOption(room.id);
   await first('start').fill(day);await first('end').fill(end);
   assert.equal(await first('nightly').inputValue(),'');
   assert((await get('#reservation-total').innerText()).includes(reservationWords[lang].bulkPriceRequired));
   await get('#reservation-form button[value=reserve]').click();
   assert.equal(await first('nightly').evaluate(input=>input.validity.valueMissing),true);
   assert.deepEqual(requests,[]);
   await first('nightly').fill('70');
   assert.match(await get('#reservation-total').innerText(),/210\.00/);
   await action('toggle-bulk').click();
   await action('bulk-multiple').click();
   await matrix('quantity').fill('1');
   assert.equal(await matrix('ratePlanCode').inputValue(),code);
  }
  await page.goto(base+'/web/');
  await get('#login-form [name=username]').fill(staff.username);
  await get('#login-form [name=password]').fill(staff.password);
  await get('#login-form button').click();
  await open();
  const selection=get('[data-bulk-total]');
  assert((await selection.innerText()).includes(reservationWords[lang].rate_closed));
  assert(await action('bulk-stage').isDisabled()&&await action('bulk-assign').isDisabled());
  assert(await get('#reservation-form button[value=reserve]').isDisabled());
  await screenshot('closed',selection);
  assert.equal(revision(),closedRevision);assert.equal(read().orders.length,0);
  assert.deepEqual(requests,[]);
  rates('open');
  const openRevision=revision();
  await page.reload();
  await open();
  assert.match(await line.locator('[data-bulk-plan]').innerText(),/14\.00.*15\.75/s);
  assert.match(await line.locator('[data-bulk-subtotal]').innerText(),/45\.50/);
  assert.match(await selection.innerText(),/45\.50/);
  await screenshot('range',line);
  await action('bulk-stage').click();
  assert.equal(await get('[data-row]').count(),2);
  assert.equal(await first('nightly').inputValue(),'70');
  assert.equal(await get('[data-row="1"] [data-field=ratePlanCode]').inputValue(),code);
  const total=get('#reservation-total');
  assert.match(await total.innerText(),/255\.50/);
  await screenshot('total',get('[data-row="1"] [data-field=ratePlanCode]'));
  assert.equal(revision(),openRevision);
  const [reply]=await Promise.all([
   page.waitForResponse(r=>r.url()===base+'/api/commands'&&r.request().method()==='POST'),
   get('#reservation-form button[value=reserve]').click()
  ]);
  assert.equal(reply.status(),200);
  await get('#reservation-dialog').waitFor({state:'hidden'});
  assert.deepEqual(requests,['create_reservation']);
  assert.equal(revision(),openRevision+1);
  const {orders,reservations}=read();
  assert.equal(reservations.length,1);assert.equal(orders.length,2);
  const main=orders.find(o=>o.roomTypeId===room.id),added=orders.find(o=>o.roomTypeId===bed.id);
  assert.deepEqual(main.nightlyRates.map(n=>n.amount),[7000,7000,7000]);
  assert.equal(added.ratePlanCode,code);
  assert.deepEqual(added.nightlyRates.map(n=>[n.date,n.amount]),[[day,1575],[sunday,1400],[monday,1575]]);
  assert.equal(folio(main).charge+folio(added).charge,25550);
  assert(orders.every(o=>o.status==='confirmed'&&!o.transactions.length));
  assert.deepEqual(errors,[]);
  console.log('PASS',lang,'390px, closed blocked, 14.00–15.75, 210.00 + 45.50 = 255.50, one stored reservation');
 }finally{
  await context?.close();
  if(server?.listening){server.closeAllConnections();await new Promise(done=>server.close(done));}
  store.close();
 }
}
try{
 console.log('Browser',browser.version());
 for(const lang of ['zh','en','ms'])await check(lang);
 console.log('Elapsed ms',Date.now()-started);
}finally{await browser.close();}
