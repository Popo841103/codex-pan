// Run with Node 24+, then open the printed loopback URL in a browser.
// Nothing is installed. The database, test user and session expire with the process.
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFileSync,mkdirSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {makeServer} from '../server/http.js';
import {Store} from '../server/store.js';

const store=new Store(':memory:');
store.seedTestProperties();
const propertyId='TEST-KL',login={username:'review-'+randomUUID().slice(0,12),password:randomUUID()};
const user=store.createUser({...login,role:'admin',propertyIds:[propertyId]});
const read=()=>store.read(user);
const send=command=>store.command(user,{key:randomUUID(),expectedRevision:read().revisions[propertyId],command:{propertyId,...command}});
const type=product=>read().resources.find(r=>r.productId===product).roomTypeId;
const room=type('room'),bed=type('bed');
for(const [code,roomTypeIds,extra] of [['STD',[room,bed]],['WK',[room]],['DER',[room],{parentCode:'STD',adjustmentMode:'percent',adjustment:1000}]]){
  send({type:'rate_plan_save',code,name:'TEST '+code,roomTypeIds,...extra});
}
send({type:'create',guest:'TEST Board',source:'direct',resourceId:'TEST-KL-R1',productId:'room',roomTypeId:room,
  gender:'any',start:'2027-12-31',end:'2028-01-02',nightly:12000});
const before=read();
let writes=0;
function checkStore(saved){
  const state=read();
  assert.equal(writes,Number(saved));
  assert.equal(state.revisions[propertyId],before.revisions[propertyId]+Number(saved));
  for(const key of ['orders','blocks','resources','businessDates'])assert.deepEqual(state[key],before[key]);
  assert.equal(state.rateChanges.length,saved?12:0);
  if(!saved)return;
  assert.equal(new Set(state.rateChanges.map(r=>r.batchId)).size,1);
  assert.equal(state.rateCells.length,12);
  assert.deepEqual([...new Set(state.rateCells.map(r=>r.date))].sort(),['2027-12-31','2028-01-01','2028-01-03']);
  assert(state.rateCells.every(r=>r.sale==='closed'&&r.cta&&r.minStay===1&&r.maxStay===2&&r.amount===(r.planCode==='DER'?13580:12345)));
}

// This function runs as a same-origin module on /review/ only.
async function run(origin,login){
  if(location.origin!==origin||location.pathname!=='/review/'||window.top!==window)return;
  const engine=navigator.userAgent.includes('Edg/')?'Edge':'Chromium';
  const title=text=>{
    document.title='JOVIAN SHARED TEST '+text+' | '+engine;
    document.getElementById('review-result').textContent=document.title;
  };
  const find=s=>document.querySelector(s);
  const check=ok=>{if(!ok)throw Error('assert');};
  const wait=async predicate=>{
    const end=Date.now()+20000;
    while(!predicate()){
      if(Date.now()>=end)throw Error('timeout');
      await new Promise(r=>setTimeout(r,80));
    }
  };
  const click=s=>find(s).click();
  const input=(s,value)=>{
    const el=find(s);
    el.value=value;
    for(const event of ['input','change'])el.dispatchEvent(new Event(event,{bubbles:true}));
  };
  const field=(name,value)=>input('#rate-bulk-form [name='+name+']',value);
  let step='login';
  const report=async action=>{
    const result=await fetch('/review/'+action,{method:'POST',redirect:'error',cache:'no-store'});
    check(result.ok);
  };
  try{
    const reload=location.search==='?saved';
    if(!reload){
      await wait(()=>find('#login-dialog[open]'));
      const form=find('#login-form');
      form.elements.username.value=login.username;
      form.elements.password.value=login.password;
      form.requestSubmit();
    }
    step=reload?'reload':'property';
    await wait(()=>find('#property-dialog[open] [data-property="TEST-KL"]'));
    click('[data-property="TEST-KL"]');
    input('#date','2027-12-31');
    click('#global-nav [data-view=calendar]');
    click('#nav [data-view=rates]');
    input('#rate-page-date','2027-12-31');
    if(!reload){
      step='preview';
      title('PREVIEW');
      click('[data-rate-batch-open]');click('[data-rate-all]');
      check(document.querySelectorAll('[data-rate-target]:checked').length===3);
      field('from','2027-12-31');field('to','2028-01-02');
      click('[data-add-rate-range]');field('extraFrom','2028-01-01');field('extraTo','2028-01-03');
      click('[name=weekday][value="7"]');
      field('amount','123.45');field('sale','closed');field('cta','true');
      check(find('[data-rate-preview]').dataset.days==='3');
      const confirm='#rate-bulk-form [name=confirmed]',submit='[data-apply-rates]';
      click(confirm);field('minStay','4');field('maxStay','2');
      check(find(submit).disabled&&!find(confirm).checked);
      field('minStay','1');click(confirm);
      check(!find(submit).disabled);
      const box=find(confirm),label=box.closest('label');
      check(getComputedStyle(label).flexDirection==='row'&&box.getBoundingClientRect().left-label.getBoundingClientRect().left<8);
      await report('preview');
      step='save';
      click(submit);
      await wait(()=>!find('#utility-dialog').open);
      await report('saved');
      location.replace('/review/?saved');
      return;
    }
    check(find('#content').textContent.includes('123.45'));
    step='history';
    click('#nav [data-view=rateHistory]');
    const rows=()=>[...document.querySelectorAll('[data-rate-history-row]')];
    check(rows().length===4&&rows().some(r=>r.textContent.includes('135.80')));
    const datesMatch=()=>rows().every(r=>r.querySelector('[data-history-dates]').textContent==='2027-12-31 → 2028-01-01, 2028-01-03');
    check(datesMatch()&&rows().filter(r=>r.textContent.includes('123.45')).length===3);
    await report('amounts');
    input('#rate-history-filter [name=item]','cta');
    check(rows().length===4&&rows().every(r=>!r.querySelector('[data-history-dates]').textContent.includes('2028-01-02')));
    check(datesMatch());
    input('#rate-history-filter [name=from]','2028-01-02');
    input('#rate-history-filter [name=to]','2028-01-02');
    check(rows().length===0);
    input('#rate-history-filter [name=to]','2028-01-03');
    check(rows().length===4&&rows().every(r=>r.querySelector('[data-history-dates]').textContent==='2028-01-03'));
    input('#rate-history-filter [name=from]','');
    input('#rate-history-filter [name=to]','');
    check(rows().length===4&&datesMatch());
    await report('history');
    step='board';
    click('#global-nav [data-view=calendar]');click('#nav [data-view=roomBoard]');
    const records=()=>[...document.querySelectorAll('[data-board-results] tbody tr[data-unit]')];
    check(find('[data-room-board]')&&records().length===40);
    input('[data-board-query] [name=to]','2028-01-01');
    find('[data-board-query]').requestSubmit();
    check(records().length===50);
    click('[data-board-next]');
    check(records().length===30);
    click('[data-board-preview]');
    check(document.querySelectorAll('[data-board-print] tr[data-unit]').length===80);
    click('#utility-close');
    click('[data-board-reset]');
    input('[data-board-query] input[name=query]','R01');
    find('[data-board-query]').requestSubmit();
    const units=records();
    check(units.length===1&&units[0].dataset.unit==='TEST-KL-R1'&&units[0].textContent.includes('TEST Board'));
    click('[data-board-results] [data-open-stay]');
    check(find('#detail-dialog[open]').textContent.includes('TEST Board'));
    click('#detail-close');
    check(records().length===1);
    await report('pass');
    title('PASS | 1 batch | 12 changes | 4 CTA | R01');
  }catch{
    title('FAIL '+step);
    await report('fail-'+step).catch(()=>{});
  }
}

const offline=async()=>{throw Error('offline');};
const server=makeServer(store,{financeApiKey:'',listingReader:offline,nobedsFetch:offline});
const [pms]=server.listeners('request');
server.off('request',pms);
const html=readFileSync(new URL('../web/index.html',import.meta.url),'utf8')
  .replace('<head>','<head><base href="/web/">')
  .replace(/<script [^>]*src="pwa.js"><\/script>/,'')
  .replace(/<title>.*?<\/title>/,'<title>JOVIAN SHARED TEST LOADING</title>')
  .replace('autocomplete="username"','autocomplete="off"').replace('autocomplete="current-password"','autocomplete="off"')
  .replace('</body>','<output id="review-result">JOVIAN SHARED TEST LOADING</output><script type="module" src="/review/run.js"></script></body>');
assert(!html.includes('pwa.js')&&html.includes('src="app.js"'));
// Localhost cookies are shared across ports. Only route this run's temporary
// session to the in-memory server, never overwrite another local PMS login.
const cookieName='review_'+randomUUID(),sessionPattern=new RegExp('(?:^|; *)'+cookieName+'=([a-f0-9]{64})(?:;|$)');
const steps=['preview','saved','amounts','history','pass'];
let status=0;
function fail(stage){
  status=-1;
  process.exitCode=1;
  console.error('FAIL '+stage);
}
server.on('request',(req,res)=>{
  const end=(code,data='')=>{res.writeHead(code);res.end(data);};
  const path=req.url.split('?')[0];
  res.setHeader('Cache-Control','no-store');
  res.setHeader('X-Content-Type-Options','nosniff');
  if(req.headers.host!==host||req.headers['sec-fetch-site']==='cross-site'||path.includes('..'))return end(403);
  if(req.method==='GET'&&path==='/review/'){
    res.setHeader('Content-Type','text/html; charset=utf-8');
    res.setHeader('Content-Security-Policy',"default-src 'self'; img-src 'self' data:; worker-src 'none'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'");
    return end(200,html);
  }
  if(req.method==='GET'&&path==='/review/run.js'&&req.headers['sec-fetch-site']==='same-origin'&&req.headers['sec-fetch-dest']==='script'){
    res.setHeader('Content-Type','text/javascript; charset=utf-8');
    return end(200,'('+run.toString()+')('+JSON.stringify(origin)+','+JSON.stringify(status===0?login:null)+');');
  }
  if(req.method==='POST'&&path.startsWith('/review/')&&req.headers.origin===origin){
    const step=path.slice(8);
    if(/^fail-(login|property|preview|save|reload|history|board)$/.test(step)){fail(step.slice(5));return end(204);}
    if(step!==steps[status])return end(409);
    try{checkStore(step!=='preview');}catch{fail('store '+step);return end(409);}
    status++;
    console.log(step==='pass'?'PASS 1 batch, revision +1, 12 changes, reload, 4 CTA groups, R01':step+' OK');
    return end(204);
  }
  const asset=/^\/(src|web)\/[\w./-]+\.(js|css|png|webmanifest)$/.test(path)&&path!=='/web/sw.js';
  const api=['/api/mode','/api/session','/api/state','/api/notifications','/api/guest-messages/unread'];
  if(!(req.method==='GET'&&(asset||api.includes(path))||req.method==='POST'&&['/api/login','/api/commands'].includes(path)))return end(404);
  const session=sessionPattern.exec(req.headers.cookie||'');
  delete req.headers.cookie;
  if(session)req.headers.cookie='jovian_session='+session[1];
  if(path==='/api/login'){
    const set=res.setHeader.bind(res);
    res.setHeader=(k,v)=>set(k,k==='Set-Cookie'?v.replace('jovian_session=',cookieName+'=').replace('Path=/;','Path=/api/;').replace('Max-Age=28800','Max-Age=300'):v);
  }
  if(path==='/api/commands'&&(status!==1||++writes!==1))return end(409);
  return pms(req,res);
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const host='127.0.0.1:'+server.address().port,origin='http://'+host;
console.log(origin+'/review/');
const timer=setTimeout(stop,300000);
process.once('SIGINT',stop);
function stop(){
  clearTimeout(timer);
  if(status>=0&&status!==steps.length)fail('incomplete at '+steps[status]);
  server.close(()=>store.close());
  server.closeAllConnections();
}

// An isolated browser launched next to this process also works in a sandbox
// whose loopback interface cannot be reached by the desktop browser.
if(process.argv[2]){
  let browser;
  try{
    const {pathToFileURL}=await import('node:url');
    const {chromium}=await import(pathToFileURL(process.argv[2]).href);
    browser=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined,headless:true});
    const page=await browser.newPage({serviceWorkers:'block',viewport:{width:1440,height:940}});
    // Optional evidence for this isolated fixture only. Capture the open form
    // and filtered results while the test is waiting for its own checkpoint.
    const out=process.argv[3]&&resolve(process.argv[3]);
    if(out)mkdirSync(out,{recursive:true});
    if(out)await page.addInitScript(()=>document.addEventListener('DOMContentLoaded',()=>{const badge=document.querySelector('#review-result');if(badge)badge.hidden=true;}));
    const captured=[];
    await page.route('**/*',async route=>{
      const url=new URL(route.request().url());
      if(url.origin!==origin)return route.abort();
      const step=url.pathname.split('/').pop();
      if(out&&route.request().method()==='POST'&&url.pathname==='/review/'+step&&['preview','amounts','history'].includes(step)){
        try{
          assert.equal(await page.locator('#login-dialog[open]').count(),0);
          if(step==='preview')await page.locator('[data-rate-preview]').scrollIntoViewIfNeeded();
          await page.screenshot({path:join(out,'rates-'+step+'.png'),animations:'disabled'});
          captured.push(step);
        }catch(error){errors.push(error.name);}
      }
      await route.continue();
    });
    const errors=[];
    page.on('pageerror',e=>errors.push(e.name));
    await page.goto(origin+'/review/');
    await page.waitForFunction(()=>/^JOVIAN SHARED TEST (PASS|FAIL)/.test(document.title),null,{timeout:45000});
    const result=await page.title();
    assert.match(result,/^JOVIAN SHARED TEST PASS/);
    assert.equal(status,steps.length);
    if(out)assert.deepEqual(captured,['preview','amounts','history']);
    assert.deepEqual(errors,[]);
    console.log(result);
  }finally{
    await browser?.close();
    stop();
  }
}
