// Browser-only regression using two fresh contexts and an ephemeral loopback PMS.
// No saved profiles, external requests, real memberships or external payments.
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {mkdirSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {Store} from '../server/store.js';
import {makeServer} from '../server/http.js';
import {folio} from '../src/demo-store.js';

if(!process.argv[2]||!process.argv[3])throw Error('Supply the Playwright module and a new screenshot directory.');
const {chromium}=await import(pathToFileURL(resolve(process.argv[2])).href);
const output=resolve(process.argv[3]);
mkdirSync(output,{recursive:true});
const kl='TEST-KL',pg='TEST-PG',date='2028-02-29',end='2028-03-01';
const store=new Store(':memory:');
store.seedTestProperties();
function actor(role){
  const username='TEST-'+randomUUID().slice(0,8),password=randomUUID();
  const user=store.createUser({username,password,role,propertyIds:[kl,pg]});
  return {user,username,password};
}
const admin=actor('admin'),operator=actor('operations');
const read=actor=>store.read(actor.user);
const send=(propertyId,command)=>store.command(admin.user,{
  key:randomUUID(),expectedRevision:read(admin).revisions[propertyId],command:{propertyId,date,...command}
});
function stay(propertyId,guest,nightly,paid,deposit){
  // A future, assigned arrival creates no same-day "no show" notification.
  // A membership change must be detected even when the bell remains at zero.
  send(propertyId,{type:'business_date_init',date:'2028-02-28'});
  const orderId=send(propertyId,{type:'create',guest,productId:'room',gender:'any',
    resourceId:propertyId+'-R1',roomTypeId:propertyId+'-legacy-room-any',start:date,end,nightly,source:'direct'}).id;
  send(propertyId,{type:'payment',orderId,kind:'payment',method:'cash',amount:paid});
  send(propertyId,{type:'payment',orderId,kind:'deposit_in',method:'cash',amount:deposit});
  return {orderId,guest,nightly,paid,deposit};
}
const first=stay(kl,'TEST Stay A',12200,3525,1000),second=stay(pg,'TEST Stay B',9300,2000,750);
function ledger(){
  const state=read(admin);
  const keys=['revisions','businessDates','orders','reservations','blocks','audit','nightAudits','handovers',
    'arItems','arEvents','arPeriods','commissionPeriods','completionHistory','operationsHistory'];
  return Object.fromEntries(keys.map(k=>[k,state[k]]));
}
const memberships=()=>read(admin).members.find(m=>m.id===operator.user.id).propertyIds.slice().sort();
const writes=()=>['member_audit','receipts'].map(table=>store.db.prepare('SELECT COUNT(*) n FROM '+table).get().n);
const before=ledger(),beforeWrites=writes();
for(const entry of [first,second]){
  const order=before.orders.find(o=>o.id===entry.orderId);
  assert.equal(order.transactions.length,2);
  assert.equal(folio(order).due,entry.nightly-entry.paid);
  assert.equal(folio(order).deposit,entry.deposit);
}

const server=makeServer(store);
await new Promise(done=>server.listen(0,'127.0.0.1',done));
assert.equal(server.address().address,'127.0.0.1');
const base='http://127.0.0.1:'+server.address().port;
const errors=[],commands=[];
let browser;
async function login(actor){
  const context=await browser.newContext({viewport:{width:1440,height:960},serviceWorkers:'block'});
  await context.route('**/*',route=>new URL(route.request().url()).origin===base?route.continue():route.abort());
  const page=await context.newPage();
  if(actor===operator)await page.clock.install();
  page.setDefaultTimeout(12000);
  page.on('pageerror',e=>errors.push(e.message));
  page.on('request',req=>{
    if(req.method()==='POST'&&req.url()===base+'/api/commands')commands.push(actor===admin?'manager':'desk');
  });
  await page.goto(base+'/web/');
  await page.fill('#login-form [name=username]',actor.username);
  await page.fill('#login-form [name=password]',actor.password);
  await page.click('#login-form button');
  await page.click('[data-property="'+kl+'"]');
  return page;
}
// Crop to the control under review, never the login, member table or staff bar.
async function capture(target,name){
  // The membership legend identifies the employee. Mask it in the image and
  // reject any account text outside it, even in this disposable test fixture.
  const visible=await target.evaluate(element=>{
    const copy=element.cloneNode(true);
    copy.querySelectorAll('legend').forEach(legend=>legend.remove());
    return copy.textContent;
  });
  for(const account of [admin,operator]){
    assert(!visible.includes(account.username)&&!visible.includes(account.password),'capture contains an account identifier');
  }
  assert.equal(await target.locator('input[type=password],input[autocomplete=username]').count(),0);
  await target.screenshot({path:join(output,name+'.png'),animations:'disabled',
    mask:[target.locator('legend')],maskColor:'#e5e7eb'});
}
async function openBill(page,entry,name){
  await page.click('#global-nav [data-view=orders]');
  await page.click('#content [data-open-stay="'+entry.orderId+'"]');
  await page.click('#detail-tab-bill');
  const summary=page.locator('#detail-dialog[open] .folio-grid');
  await summary.waitFor();
  assert.deepEqual((await summary.locator('strong').allTextContents()).map(s=>Number(s.replace(/[^0-9]/g,''))),
    [entry.nightly,entry.paid,entry.nightly-entry.paid,entry.deposit]);
  await capture(summary,name);
}

async function changeScope(manager,approve){
  const form=manager.locator('[data-member-scope="'+operator.username+'"]');
  const klBox=form.locator('input[name=properties][value="'+kl+'"]');
  const pgBox=form.locator('input[name=properties][value="'+pg+'"]');
  if(!await klBox.isVisible())await form.locator('xpath=ancestor-or-self::details[1]/summary').click();
  assert.equal(await form.locator('input[type=checkbox][name=properties]').count(),2);
  assert(await pgBox.isChecked());
  if(!approve)assert(await klBox.isChecked());
  assert.equal((await form.locator('button[type=submit]').innerText()).trim(),'保存门店权限');
  const dialogs=[];
  const handle=dialog=>{
    dialogs.push(dialog.type());
    return approve?dialog.accept():dialog.dismiss();
  };
  manager.on('dialog',handle);
  try{
    if(await klBox.isChecked())await klBox.uncheck();
    if(!approve&&dialogs.length===0)await capture(form,'membership-review');
    if(!dialogs.length||approve)await form.locator('button[type=submit]').click();
  }finally{manager.off('dialog',handle);}
  assert.deepEqual(dialogs,['confirm']);
}

try{
  browser=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined,headless:true});
  const [manager,desk]=await Promise.all([login(admin),login(operator)]);
  assert.notEqual(manager.context(),desk.context());
  await openBill(desk,first,'kl-bill');
  await manager.click('#global-nav [data-view=resourcesSettings]');
  await manager.click('#nav [data-view=teamAccess]');
  await changeScope(manager,false);
  assert.deepEqual(commands,[]);
  assert.deepEqual(memberships(),[kl,pg]);
  assert.deepEqual(writes(),beforeWrites);
  assert.deepEqual(ledger(),before);
  assert(await desk.locator('#detail-dialog[open] .folio-grid').isVisible());

  // Establish the normal poll baseline while the KL bill is still open.
  const [baseline]=await Promise.all([
    desk.waitForResponse(r=>r.url()===base+'/api/notifications'),
    desk.clock.fastForward(60000)
  ]);
  assert.equal(baseline.status(),200);
  const previous=await baseline.json();
  assert(previous.deskAccessVersion);
  assert(await desk.locator('#detail-dialog[open] .folio-grid').isVisible());
  const [response]=await Promise.all([
    manager.waitForResponse(r=>r.url()===base+'/api/commands'&&r.request().method()==='POST'),
    changeScope(manager,true)
  ]);
  assert.equal(response.status(),200);
  assert.deepEqual(commands,['manager']);
  assert.deepEqual(memberships(),[pg]);
  assert.deepEqual(writes(),beforeWrites.map(n=>n+1));
  assert.deepEqual(ledger(),before);
  const visible=read(operator);
  assert.deepEqual(visible.deskAccess.propertyIds,[pg]);
  assert.deepEqual(visible.orders.map(o=>o.id),[second.orderId]);

  // Advance only the browser's clock. The ordinary notice poll must fetch
  // current grants and close the modal without navigation or a manual refresh.
  assert(await desk.locator('#detail-dialog[open] .folio-grid').isVisible());
  const [poll,refreshed]=await Promise.all([
    desk.waitForResponse(r=>r.url()===base+'/api/notifications'),
    desk.waitForResponse(r=>r.url()===base+'/api/state'),
    desk.clock.fastForward(60000)
  ]);
  assert.equal(poll.status(),200);
  const changed=await poll.json();
  assert.equal(changed.unread,previous.unread,'unchanged unread count should not mask access changes');
  assert(changed.deskAccessVersion&&changed.deskAccessVersion!==previous.deskAccessVersion);
  assert.equal(refreshed.status(),200);
  const updated=await refreshed.json();
  assert.deepEqual(updated.properties.map(p=>p.id),[pg]);
  assert.deepEqual(updated.orders.map(o=>o.id),[second.orderId]);
  await desk.locator('#detail-dialog').waitFor({state:'hidden'});
  assert.equal(await desk.locator('#detail-body > *,#payment-form,[data-property="'+kl+'"]').count(),0);
  assert.deepEqual(await desk.locator('#property option').evaluateAll(rows=>rows.map(o=>o.value)),[pg]);
  assert.equal(await desk.locator('#property').inputValue(),pg);
  assert(!(await desk.locator('body').textContent()).includes(first.guest));
  assert.deepEqual(commands,['manager']);
  if(await desk.locator('#property').isVisible())await capture(desk.locator('#property'),'pg-after-poll');

  // A real reload in the same context must still expose only the retained property.
  const [state]=await Promise.all([desk.waitForResponse(r=>r.url()===base+'/api/state'),desk.reload()]);
  assert.equal(state.status(),200);
  const fresh=await state.json();
  assert.deepEqual(fresh.properties.map(p=>p.id),[pg]);
  assert.deepEqual(fresh.orders.map(o=>o.id),[second.orderId]);
  await desk.locator('#property-dialog[open] [data-property="'+pg+'"]').waitFor();
  assert.equal(await desk.locator('[data-property="'+kl+'"],#detail-dialog[open],#payment-form').count(),0);
  await capture(desk.locator('#property-dialog'),'remaining-property');
  await desk.click('[data-property="'+pg+'"]');
  await openBill(desk,second,'pg-bill');
  assert.equal(await desk.locator('[data-open-stay="'+first.orderId+'"]').count(),0);
  assert(!(await desk.locator('body').textContent()).includes(first.guest));
  assert.deepEqual(commands,['manager']);
  assert.deepEqual(ledger(),before);
  assert.deepEqual(errors,[]);
  console.log('PASS membership: cancel 0 writes, confirm once, normal 60s poll closes KL bill with unchanged unread count, PG retained after reload, both ledgers unchanged');
}finally{
  try{await browser?.close();}
  finally{const done=new Promise(r=>server.close(r));server.closeAllConnections();await done;store.close();}
}
