// Only the isolated in-memory service is reachable from this DOM test.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {randomUUID} from 'node:crypto';
import {Store} from '../server/store.js';
import {makeServer} from '../server/http.js';

if(!process.argv[2])throw Error('Supply the jsdom module path.');
const {JSDOM,VirtualConsole}=await import(pathToFileURL(resolve(process.argv[2])).href);
const store=new Store(':memory:');
store.seedTestProperties();
const kl='TEST-KL',pg='TEST-PG',day='2028-02-29',next='2028-03-01';
const login={username:'board-user',password:randomUUID()};
const user=store.createUser({...login,role:'admin',propertyIds:[kl,pg]});
const send=(propertyId,command)=>store.command(user,{key:randomUUID(),
  expectedRevision:store.read(user).revisions[propertyId],command:{propertyId,...command}});
const stay=(propertyId,number,guest,options={})=>send(propertyId,{
  type:'create',guest,productId:'room',gender:'any',resourceId:propertyId+'-R'+number,
  start:day,end:'2028-03-02',source:'direct',nightly:11000,...options}).id;
for(const id of [kl,pg])send(id,{type:'business_date_init',date:day});
send(kl,{type:'display_preferences_save',preferences:{
  groups:[{id:'north',name:'TEST North',roomIds:[kl+'-R2']}]}});
const guest='=TEST <img src=x>',notes='@TEST Deck, "West"';
const reservation=stay(kl,2,guest,{notes,source:'booking'});
const occupied=stay(kl,1,'TEST depart',{start:'2028-02-28',end:day});
send(kl,{type:'checkin',orderId:occupied,date:'2028-02-28'});
send(kl,{type:'block',resourceId:kl+'-R3',start:day,end:next,blockType:'maintenance',reason:'TEST repair'});
send(kl,{type:'bulk_clean',resourceIds:[kl+'-R4'],cleaning:'dirty'});
stay(pg,2,'TEST other store');

const server=makeServer(store);
await new Promise(done=>server.listen(0,'127.0.0.1',done));
const base='http://127.0.0.1:'+server.address().port,realFetch=global.fetch,errors=[];
const dom=new JSDOM(readFileSync(new URL('../web/index.html',import.meta.url),'utf8'),{
  url:base+'/web/',runScripts:'outside-only',virtualConsole:new VirtualConsole().on('jsdomError',e=>errors.push(e))});
const {window}=dom;
window.HTMLDialogElement.prototype.showModal=function(){this.setAttribute('open','');};
window.HTMLDialogElement.prototype.close=function(){this.removeAttribute('open');};
Object.assign(global,{window,document:window.document,FormData:window.FormData,localStorage:window.localStorage});
let cookie='';
const writes=[];
global.fetch=async(path,options={})=>{
  const url=new URL(path,base);
  assert.equal(url.origin,base);
  if((options.method||'GET')!=='GET'&&url.pathname!=='/api/login'){
    writes.push(url.pathname);
    throw Error('Unexpected write in room board');
  }
  const response=await realFetch(url,{...options,redirect:'error',signal:AbortSignal.timeout(8000),
    headers:{Origin:base,Cookie:cookie,...options.headers}});
  if(response.headers.has('set-cookie'))cookie=response.headers.get('set-cookie').split(';')[0];
  return response;
};
// Capture the download in memory only. Blob.text() would drop the UTF-8 BOM.
const downloads=[],realURL=URL.createObjectURL;
URL.createObjectURL=blob=>{downloads.push(blob);return 'blob:synthetic';};
window.HTMLAnchorElement.prototype.click=()=>{};
window.print=()=>assert.fail('Preview cannot print');
const find=selector=>document.querySelector(selector);
const $=selector=>{const el=find(selector);assert(el,'Missing '+selector);return el;};
const click=selector=>$(selector).click();
const set=(selector,value)=>{
  const el=$(selector);
  el.value=value;
  assert.equal(el.value,value,'Invalid option on '+selector);
  for(const type of ['input','change'])el.dispatchEvent(new window.Event(type,{bubbles:true}));
};
const control=key=>'[data-board-query] [name="'+key+'"]';
const query=values=>{
  for(const [key,value] of Object.entries(values))set(control(key),value);
  click('[data-board-query] button[type=submit]');
};
const reset=()=>click('[data-board-reset]');
const rows=()=>[...document.querySelectorAll('[data-board-results] tbody tr[data-unit]')];
const only=id=>assert.deepEqual(rows().map(r=>r.dataset.unit),[id]);
const open=()=>{
  click('#global-nav [data-view=calendar]');
  click('#nav [data-view=roomBoard]');
  assert(find('[data-room-board]'));
};
const exportCsv=async()=>{
  const before=downloads.length;
  click('[data-board-csv]');
  assert.equal(downloads.length,before+1);
  const bytes=Buffer.from(await downloads.at(-1).arrayBuffer());
  assert.deepEqual([...bytes.slice(0,3)],[239,187,191]);
  return bytes.slice(3).toString('utf8').trimEnd().split(/\r?\n/);
};
try{
  const response=await fetch('/api/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(login)});
  assert.equal(response.status,200);
  await import(new URL('../web/app.js?board='+randomUUID(),import.meta.url).href);
  click('[data-property="TEST-KL"]');
  set('#date',day);
  const original=store.read(user);
  open();
  const headings=new Set(),menus=new Set();
  for(const language of ['zh','en','ms']){
    set('#language',language);
    reset();
    menus.add($('#nav [data-view=roomBoard]').textContent.trim());
    headings.add($('[data-board-results] thead').textContent.trim());
    const fields=[...document.querySelectorAll('[data-board-results] thead [data-field]')].map(cell=>cell.dataset.field);
    assert.deepEqual(fields,['date','room','roomType','group','roomState','cleaning','occupancy','status',
      'guest','start','end','source','stayType','roomNote','notes']);
    assert.equal(rows().length,40);
    assert(rows().every(r=>r.dataset.date===day&&r.dataset.unit.startsWith(kl)));
    assert(!find('[data-board-results] img[src=x]'));
    assert.doesNotMatch($('[data-room-board]').textContent,/TEST other store|undefined/);
    query({query:'deck',groupId:'north',roomTypeId:'TEST-KL-legacy-room-any',status:'confirmed',
      source:'booking',cleaning:'clean',stayType:'normal',occupancy:'vacant',sort:'group'});
    only(kl+'-R2');
    assert.equal($('[data-board-results] tbody [data-field=occupancy] [data-state]').dataset.state,'vacant');
    assert(rows()[0].textContent.includes(guest)&&rows()[0].textContent.includes(notes));
    assert(rows()[0].textContent.includes('TEST North'));
    assert.equal($('[data-board-results] [data-open-stay]').dataset.openStay,reservation);
    click('[data-board-results] [data-open-stay]');
    assert($('#detail-dialog[open]').textContent.includes(guest));
    click('#detail-close');
    only(kl+'-R2');
    const lines=await exportCsv();
    assert.equal(lines.length,2);
    assert(lines[1].includes("'=TEST <img src=x>"));
    assert(lines[1].includes("'@TEST Deck, \"\"West\"\""));
  }
  assert.equal(menus.size,3);
  assert.equal(headings.size,3);
  reset();
  set(control('query'),'DECK');
  assert.equal(rows().length,40,'Search waits for the form to be submitted');
  assert(!$('[data-board-pending]').hidden);
  assert($('[data-board-csv]').disabled&&$('[data-board-preview]').disabled);
  query({});
  assert($('[data-board-pending]').hidden);
  only(kl+'-R2');
  reset();
  query({groupId:'north'});
  only(kl+'-R2');
  reset();
  query({status:'confirmed',source:'direct'});
  assert.equal(rows().length,0);
  assert($('[data-board-csv]').disabled&&$('[data-board-preview]').disabled);
  query({source:'booking',stayType:'hourly'});
  assert.equal(rows().length,0);
  query({stayType:'normal'});
  only(kl+'-R2');
  reset();
  query({occupancy:'occupied'});
  only(kl+'-R1');
  assert.equal($('[data-board-results] [data-open-stay]').dataset.openStay,occupied);
  query({from:next,to:next});
  only(kl+'-R1');
  assert.equal(rows()[0].dataset.date,next,'An overdue departure remains in house');
  assert.equal($('#date').value,day,'Board must not change the global date');
  reset();
  query({roomState:'maintenance'});
  only(kl+'-R3');
  reset();
  query({cleaning:'dirty'});
  only(kl+'-R4');
  reset();
  query({query:'r02',dateType:'start',sort:'type'});
  only(kl+'-R2');
  reset();
  query({dateType:'end'});
  only(kl+'-R1');
  reset();
  query({dateType:'day',from:day,to:next,sort:'room'});
  assert.match($('[data-board-total]').textContent,/\b80\b/);
  assert.equal(rows().length,50);
  const keys=()=>rows().map(r=>r.dataset.date+'/'+r.dataset.unit);
  const first=keys();
  assert(!$('[data-board-next]').disabled);
  set(control('query'),'DECK');
  for(const selector of ['[data-board-next]','[data-board-preview]','[data-board-csv]']){
    assert($(selector).disabled,'Pending filter must disable '+selector);
    click(selector);
  }
  assert.deepEqual(keys(),first);
  assert(!find('#utility-dialog[open]'));
  assert.equal(downloads.length,3);
  query({query:''});
  click('[data-board-next]');
  assert.equal(rows().length,30);
  const allKeys=new Set([...first,...keys()]);
  assert.equal(allKeys.size,80);
  for(const date of [day,next])assert(allKeys.has(date+'/'+kl+'-R2'));
  const csv=await exportCsv();
  assert.equal(csv.length,81,'CSV includes every page');
  assert(csv.some(l=>l.includes(next))&&csv.some(l=>l.includes(day)));
  assert(!csv.some(l=>l.includes('TEST other store')));
  click('[data-board-preview]');
  const preview=$('#utility-dialog[open] [data-board-print]');
  assert.equal(preview.querySelectorAll('tr[data-unit]').length,80);
  assert(!preview.querySelector('[data-open-stay]'));
  assert(!preview.querySelector('img[src=x]'));
  assert(preview.textContent.includes(guest));
  click('#utility-close');
  assert.equal(rows().length,30);
  assert(!$('[data-board-prev]').disabled);
  set(control('to'),day);
  assert($('[data-board-prev]').disabled);
  click('[data-board-prev]');
  assert.equal(rows().length,30);
  query({from:'2028-02-01',to:'2028-03-02'});
  assert.equal(rows().length,50,'31 inclusive calendar days are valid even in a leap year');
  for(const [from,to] of [[next,day],[day,'2028-03-31']]){
    query({from,to});
    assert($('[data-board-error]').textContent.trim());
    const count=downloads.length;
    find('[data-board-csv]')?.click();
    assert.equal(downloads.length,count,'no stale download for invalid dates');
    find('[data-board-preview]')?.click();
    assert(!find('#utility-dialog[open] [data-board-print]'));
    assert.equal($('#date').value,day);
  }
  reset();
  query({query:'DECK',groupId:'north',to:next});
  assert.equal(rows().length,2);
  set('#property',pg);
  open();
  assert.equal($(control('query')).value,'');
  assert.equal($(control('to')).value,day);
  assert.equal(rows().length,8);
  assert(rows().every(r=>r.dataset.unit.startsWith(pg)));
  assert($('[data-board-results]').textContent.includes('TEST other store'));
  assert(!document.querySelector('[data-board-query] [value="north"]'));
  set('#property',kl);
  open();
  assert.equal(rows().length,40);
  assert.equal($('#date').value,day);
  assert.deepEqual(writes,[]);
  assert.deepEqual(errors,[]);
  assert.deepEqual(store.read(user),original);
  console.log('PASS room board, three locales, filters, detail, pagination, CSV, preview, invalid ranges and property isolation');
}finally{
  URL.createObjectURL=realURL;
  global.fetch=realFetch;
  server.closeAllConnections();await new Promise(done=>server.close(done));
  store.close();window.close();
}
