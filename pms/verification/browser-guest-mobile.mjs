// Run with Node 24+, Playwright's index.mjs and a screenshot directory.
// Two guest-facing flows on a disposable local server with its real CSP.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes,randomUUID} from 'node:crypto';
import {mkdirSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {Store} from '../server/store.js';
import {makeServer} from '../server/http.js';

const {chromium}=await import(pathToFileURL(resolve(process.argv[2])).href);
const out=resolve(process.argv[3]);
mkdirSync(out,{recursive:true});
const propertyId='TEST-KL',room=propertyId+'-legacy-room-any',bed=propertyId+'-legacy-bed-female';
const from='2029-01-03',to='2029-01-04';
const labels={zh:'人数超出',en:'Too many guests',ms:'Terlalu ramai tetamu'};

async function fixture(t){
  const store=new Store(':memory:',{selfCheckin:{key:randomBytes(32),clock:()=>Date.parse(from+'T07:05:00Z')}});
  t.after(()=>store.close());
  store.seedTestProperties();
  const admin=store.createUser({username:'TEST-'+randomUUID().slice(0,8),password:randomUUID(),role:'admin',propertyIds:[propertyId]});
  const request=(command,expectedRevision=0)=>({key:randomUUID(),expectedRevision,command:{propertyId,...command}});
  const send=cmd=>store.command(admin,request(cmd,store.read(admin).revisions[propertyId]));
  const server=makeServer(store);
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  t.after(()=>{server.closeAllConnections();return new Promise(r=>server.close(r));});
  const base='http://127.0.0.1:'+server.address().port;
  const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block'});
  await page.route('**/*',r=>new URL(r.request().url()).origin===base?r.continue():r.abort());
  const shot=name=>page.screenshot({path:join(out,name+'.png'),animations:'disabled'});
  return {store,admin,request,send,base,page,shot};
}

test('two guests see a capacity warning on a single bed, not markup',async t=>{
  const {store,send,base,page,shot}=await fixture(t);
  const data=JSON.parse(store.db.prepare('SELECT body FROM properties WHERE id=?').get(propertyId).body);
  Object.assign(data.roomTypes.find(x=>x.id===room),{maxGuests:2,names:{zh:'双人客房',en:'Double room',ms:'Bilik berdua'}});
  Object.assign(data.roomTypes.find(x=>x.id===bed),{maxGuests:1,names:{zh:'单人床位',en:'Single bed',ms:'Katil bujang'}});
  data.ratePlans=[{propertyId,code:'BAR',kind:'independent',name:'BAR',roomTypeIds:[room,bed]}];
  data.rateCells=[room,bed].map(roomTypeId=>({propertyId,roomTypeId,date:from,planCode:'BAR',amount:roomTypeId===room?12000:4000}));
  store.db.prepare('UPDATE properties SET body=? WHERE id=?').run(JSON.stringify(data),propertyId);
  send({type:'site_save',slug:'guest-demo',enabled:true,title:{en:'JOVIAN · TEST'},roomTypeIds:[room,bed],planCodes:['BAR']});
  const results={};
  for(const [lang,label] of Object.entries(labels)){
    await page.goto(base+'/sites/guest-demo?lang='+lang);
    for(const [key,val] of Object.entries({from,to,guests:'2'}))await page.fill('form.search [name='+key+']',val);
    await Promise.all([page.waitForURL(url=>url.searchParams.get('guests')==='2'),page.click('form.search button')]);
    const card=page.locator('li.room.off');
    await card.waitFor();
    await card.evaluate(el=>el.scrollIntoView({block:'center'}));
    await shot('booking-'+lang);
    const capacity=card.locator(':scope > p.muted').first();
    results[lang]=await capacity.innerText();
    console.log(lang,results[lang]);
    assert.equal(await page.locator('li.room:not(.off) form.request').count(),1);
    assert.equal(await card.locator('form.request').count(),0);
    if(results[lang]===label)assert(await capacity.locator('span.none').isVisible());
  }
  assert.deepEqual(results,labels);
});

test('invited guest can see both the brand and language menu without horizontal scrolling',async t=>{
  const {store,admin,request,send,base,page,shot}=await fixture(t);
  const parent=send({type:'create_reservation',date:from,guest:'TEST Guest',bookingKind:'individual',source:'direct',mode:'reserve',
    autoAssign:true,stays:[{productId:'room',roomTypeId:room,gender:'any',start:from,end:to,nightly:12000,adults:1,
      children:0,infants:0,occupants:[{name:'',gender:'any'}]}]});
  const orderId=store.read(admin).orders.find(o=>o.reservationId===parent.id).id;
  store.checkin.command(admin,request({type:'sc_policy_save',enabled:true,requirePayment:true,requiredDeposit:0,
    registrationMode:'all',instructions:'TEST'}));
  const invite=store.checkin.command(admin,request({type:'sc_invite',orderId}));
  // The public invitation route serves web/self-checkin.html under the application's CSP.
  const response=await page.goto(base+'/checkin/#t='+encodeURIComponent(invite.token));
  assert.equal(response.status(),200);
  assert.match(response.headers()['content-security-policy'],/style-src 'self';/);
  await page.waitForSelector('#guest-refresh');
  assert(!new URL(page.url()).hash);
  await page.locator('.guest-checkin-brand img').evaluate(img=>img.decode());
  const failures=[];
  for(const lang of Object.keys(labels)){
    await page.selectOption('#guest-language',lang);
    assert.equal(await page.locator('html').getAttribute('lang'),lang);
    await page.evaluate(()=>window.scrollTo(0,0));
    await shot('checkin-'+lang);
    const bounds=await page.evaluate(()=>{
      const img=document.querySelector('.guest-checkin-brand img'),menu=document.querySelector('#guest-language');
      const a=img.getBoundingClientRect(),b=menu.getBoundingClientRect();
      return {viewport:document.documentElement.clientWidth,content:document.documentElement.scrollWidth,
        logo:a.width,left:a.left,right:a.right,menuLeft:b.left,menuRight:b.right,menuHeight:b.height,
        scaled:Math.abs(a.width*img.naturalHeight/img.naturalWidth-a.height)<1};
    });
    console.log(lang,bounds);
    const {viewport,content,logo,left,right,menuLeft,menuRight,menuHeight,scaled}=bounds;
    if(viewport!==390||content>390||logo<=0||left<0||right>menuLeft||menuRight>390||
       menuRight<=menuLeft||menuHeight<=0||!scaled)failures.push(lang);
  }
  assert.deepEqual(failures,[]);
});
