// Headless, synthetic, loopback-only. No session or saved profile is used.
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {join,resolve} from 'node:path';
import {randomUUID} from 'node:crypto';
import {Store} from '../server/store.js';
import {makeServer} from '../server/http.js';
import {distributionWords} from '../web/distribution-ui.js';
if(!process.argv[2]||!process.argv[3])throw Error('Supply the Playwright module and a separate output directory.');
const {chromium}=await import(pathToFileURL(resolve(process.argv[2])).href);
const out=resolve(process.argv[3]);
mkdirSync(out,{recursive:true});
const result=[],record=(lang,name)=>{result.push({lang,name});console.log('PASS',lang,name);};
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH,args:['--disable-background-networking','--disable-sync','--no-first-run','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1']});
const site='[data-distribution-site]',submit=site+' button',status='[data-distribution-status]',enabled=site+' [name=enabled]',chat=site+' [name=chat]';
const choice=(name,id)=>'[data-distribution="'+name+'"][data-key="'+id+'"]';
const shot=async(page,name,selector='.distribution-workspace')=>{
 const node=page.locator(selector);
 await node.scrollIntoViewIfNeeded();
 await node.screenshot({path:join(out,name+'.png'),animations:'disabled',style:'main>header.workspace-header,#staff-context,#nav,.floating-new{visibility:hidden!important}'});
};
async function test(lang,local=false){
 const db=new Store(':memory:');db.seedTestProperties();
 const password=randomUUID(),user=db.createUser({username:'test-'+randomUUID().slice(0,8),password,role:'admin',propertyIds:['TEST-KL','TEST-PG']});
 const original=db.read(user);
 const server=makeServer(db);
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const base='http://127.0.0.1:'+server.address().port;
 const ctx=await browser.newContext({viewport:{width:1420,height:1020},serviceWorkers:'block'});
 ctx.setDefaultTimeout(18000);
 const errors=[],external=[],logs=[];
 let pause=null,fail=null;
 ctx.on('page',p=>p.on('pageerror',e=>errors.push(e.message)));
 await ctx.route('**/*',async route=>{
  const req=route.request(),url=new URL(req.url());
  if(url.origin!==base){external.push(true);return route.abort();}
  if(local&&url.pathname==='/api/mode')return route.fulfill({status:404,json:{error:'legacy'}});
  if(url.pathname!=='/api/distribution-draft')return route.continue();
  const method=req.method(),prop=url.searchParams.get('propertyId'),label=prop+' '+method;
  logs.push(label);
  if(fail===method){fail=null;return route.fulfill({status:503,json:{error:'unavailable'}});}
  if(method==='POST'&&pause&&prop==='TEST-KL'){
    pause.reached.resolve();
    await pause.release.promise;
  }
  const response=await route.fetch({maxRedirects:0});
  logs.push(label+' '+response.status());
  await route.fulfill({response});
 });
 const gate=()=>{pause={reached:Promise.withResolvers(),release:Promise.withResolvers()};};
 const waitPost=async()=>{let tid;try{await Promise.race([pause.reached.promise,new Promise((_,reject)=>{tid=setTimeout(()=>reject(Error('POST did not start')),18000)})]);}finally{clearTimeout(tid);}};
 const release=()=>{pause?.release.resolve();pause=null;};
 async function enter(p,storeId,channel='bookingEngineSetup'){
   await p.locator('#nav [data-view=bookingEngineSetup]').click();
   await p.locator(choice('property',storeId)).click();
   await p.locator(choice('site',channel)).click();
   await p.locator(site).waitFor();
 }
 async function boot(channel){
   const p=await ctx.newPage();
   await p.goto(base+'/web/');
   if(!local){
    await p.locator('#login-form [name=username]').fill(user.username);
    await p.locator('#login-form [name=password]').fill(password);
    await p.locator('#login-form button').click();
   }
   const button=p.locator(local?'#property-cards [data-property]':'[data-property="TEST-KL"]').first();
   const prop=await button.getAttribute('data-property');
   await button.click();await p.locator('#language').selectOption(lang);
   await p.locator('#global-nav [data-view=resourcesSettings]').click();
   await enter(p,prop,channel);
   return p;
 }
 const hasText=async(p,text)=>p.locator(status).filter({hasText:text}).waitFor();
 try{
  const words=distributionWords[lang];
  if(local){
    const a=await boot('bookingEngineSetup'),b=await boot('chinese');
    await a.locator(enabled).check();await a.locator(submit).click();await hasText(a,words.saved);
    await b.locator(enabled).check();await b.locator(submit).click();await hasText(b,words.conflict);
    assert.equal(await b.locator(enabled).isChecked(),true);
    const stored=await b.evaluate(()=>Object.entries(localStorage).filter(([k])=>k.startsWith('jovian.distribution.v1:')).map(([,v])=>JSON.parse(v).sites));
    assert.equal(stored.length,1);assert.equal(stored[0].bookingEngineSetup.enabled,true);assert.equal(stored[0].chinese,undefined);
    assert.deepEqual(logs,[]);
    if(lang==='ms')await shot(b,'ms-offline-conflict',status);
    record(lang,'two legacy tabs preserve first save and reject stale second draft');
    // Damage only this disposable context. Loading a broken draft must never
    // expose a blank editor that could overwrite the stored value.
    const damaged=await b.evaluate(()=>{
      const key=Object.keys(localStorage).find(k=>k.startsWith('jovian.distribution.v1:'));
      const raw=localStorage.getItem(key);
      localStorage.setItem(key,'{');
      return {key,raw};
    });
    await b.locator('#language').selectOption({zh:'en',en:'ms',ms:'zh'}[lang]);
    await b.locator('[data-distribution=retry]').waitFor();
    assert.equal(await b.locator(site).count(),0);
    assert.equal(await b.evaluate(k=>localStorage.getItem(k),damaged.key),'{');
    await b.evaluate(({key,raw})=>localStorage.setItem(key,raw),damaged);
    await b.locator('[data-distribution=retry]').click();
    await b.locator(site).waitFor();
    assert(!await b.locator(enabled).isChecked());
    assert.equal(await b.evaluate(k=>localStorage.getItem(k),damaged.key),damaged.raw);
    assert.deepEqual(logs,[]);
    record(lang,'damaged local draft stays intact and retry reads the recovered version');
  }else{
    const p=await boot();
    const next={zh:'en',en:'ms',ms:'zh'}[lang];
    await p.locator(enabled).check();await p.locator(chat).check();
    logs.length=0;
    const formHandle=await p.locator(site).elementHandle();
    gate();await p.locator(submit).click();await waitPost();
    for(const field of [enabled,chat,submit])assert(await p.locator(field).isDisabled());
    await hasText(p,words.saving);
    await p.locator('#collapse-navigation').click();
    assert(await formHandle.evaluate(node=>node.isConnected));assert(await p.locator(chat).isChecked());
    assert(await p.locator('body.navigation-collapsed').count());
    await p.locator('#collapse-navigation').click();
    assert(await formHandle.evaluate(node=>node.isConnected));
    record(lang,'collapse and reopen sidebar preserves locked draft');
    await p.locator('#language').selectOption(next);
    await p.locator('.distribution-workspace [role=status]').filter({hasText:distributionWords[next].loading}).waitFor();
    assert.deepEqual(logs,['TEST-KL POST']);
    release();await p.locator(site).waitFor();
    assert.deepEqual(logs,['TEST-KL POST','TEST-KL POST 200','TEST-KL GET','TEST-KL GET 200']);
    assert(await p.locator(enabled).isChecked());assert(await p.locator(chat).isChecked());
    record(lang,'same hotel remount waits for successful POST before reading draft');
    logs.length=0;fail='GET';await p.locator('#language').selectOption(lang);
    const retry=p.locator('[data-distribution=retry]');await retry.waitFor();
    assert.equal(await retry.innerText(),words.retry);
    assert.equal(await p.locator(site).count(),0);
    assert.equal(await p.locator('.distribution-workspace [role=alert]').innerText(),words.loadFailed);
    if(lang==='zh')await shot(p,'zh-reload');
    await retry.click();await p.locator(site).waitFor();
    assert.deepEqual(logs,['TEST-KL GET','TEST-KL GET','TEST-KL GET 200']);
    assert(await p.locator(enabled).isChecked());record(lang,'503 reload action repeats GET only');
    logs.length=0;fail='POST';await p.locator(chat).uncheck();
    await p.locator(submit).click();await hasText(p,words.saveFailed);
    assert(await p.locator(submit).isEnabled());assert(!(await p.locator(chat).isChecked()));
    if(lang==='en')await shot(p,'en-failed-save',status);
    await p.locator(enabled).uncheck();gate();await p.locator(submit).click();await waitPost();
    await enter(p,'TEST-PG');
    assert(!(await p.locator(enabled).isChecked()));assert(!(await p.locator(chat).isChecked()));
    await p.locator(chat).check();await p.locator(submit).click();await hasText(p,words.saved);
    assert.deepEqual(logs,['TEST-KL POST','TEST-KL POST','TEST-PG GET','TEST-PG GET 200','TEST-PG POST','TEST-PG POST 200']);
    release();await enter(p,'TEST-KL');
    assert.deepEqual(logs.slice(-3),['TEST-KL POST 200','TEST-KL GET','TEST-KL GET 200']);
    assert(!(await p.locator(enabled).isChecked()));assert(!(await p.locator(chat).isChecked()));
    record(lang,'503 save stays editable and subsequent manual save persists');
    await enter(p,'TEST-PG');assert(await p.locator(chat).isChecked());assert(!(await p.locator(enabled).isChecked()));
    record(lang,'other hotel loads and saves independently during delayed POST');
  }
  assert.deepEqual(db.read(user),original);
  assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
  console.log('CHECK',lang,local?'local':'shared','no business changes, uncaught JS errors or external requests');
 }catch(e){console.error('Draft requests:',logs,'JS errors',errors.length,'external',external.length);throw e;}
 finally{release();await ctx.close();server.closeAllConnections();await new Promise(r=>server.close(r));db.close();}
}
try{
 for(const lang of ['zh','en','ms']){await test(lang);await test(lang,true);}
 assert.equal(result.length,21);
 writeFileSync(join(out,'summary.json'),JSON.stringify({checkCount:result.length,results:result,externalRequests:0,pageErrors:0,scope:'synthetic loopback only'},null,2));
 console.log('PASS all',result.length);
}finally{await browser.close()}
