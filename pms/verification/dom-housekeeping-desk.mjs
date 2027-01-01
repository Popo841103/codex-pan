// Only the isolated in-memory service is reachable from this DOM test.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {randomUUID} from 'node:crypto';
import {housekeepingTasks,directoryEntries} from '../src/demo-store.js';
import {Store} from '../server/store.js';
import {makeServer} from '../server/http.js';

if(!process.argv[2])throw Error('Supply the jsdom module path.');
const {JSDOM,VirtualConsole}=await import(pathToFileURL(resolve(process.argv[2])).href);
const store=new Store(':memory:');
store.seedTestProperties();
const kl='TEST-KL',pg='TEST-PG',day='2028-02-29',next='2028-03-01';
const login={username:'hk-desk',password:randomUUID()};
const admin=store.createUser({username:'hk-admin',password:randomUUID(),role:'admin',propertyIds:[kl,pg]});
store.createUser({...login,role:'operations',propertyIds:[kl,pg]});
const cleaner='hk-cleaner';
store.createUser({username:cleaner,password:randomUUID(),role:'operations',propertyIds:[kl]});
const read=()=>store.read(admin);
function send(propertyId,command){
  return store.command(admin,{key:randomUUID(),expectedRevision:read().revisions[propertyId],command:{propertyId,...command}});
}
const r1=kl+'-R1',r2=kl+'-R2',r3=kl+'-R3',other=pg+'-R1',roomType=kl+'-legacy-room-any';
for(const id of [kl,pg])send(id,{type:'business_date_init',date:day});
send(pg,{type:'member_save',username:login.username,propertyRoles:{[pg]:'viewer'}});
send(kl,{type:'directory_entry_save',kind:'consumable',name:'TEST towel'});
const item=directoryEntries(read(),kl,'consumable')[0];
function stay(resourceId,start,end){
  send(kl,{type:'create',guest:'TEST guest hidden',notes:'TEST private',productId:'room',gender:'any',
    resourceId,start,end,source:'direct',nightly:11000});
}
// An unrelated older stay must not prevent turnover for the new stay on R01.
stay(r1,'2028-02-20','2028-02-21');
stay(r1,'2028-02-28',day);
stay(r3,'2028-02-28',next);
const tasks=(property=kl)=>housekeepingTasks(read(),property);
function task(property,resourceId,date,taskType,note,assignee=''){
  send(property,{type:'housekeeping_task',resourceId,date,status:'open',taskType,note,assignee});
  return tasks(property).find(t=>t.resourceId===resourceId&&t.date===date).taskId;
}
const marker='=TEST <img src=x>, "clean"';
const selected=task(kl,r2,day,'checkout',marker,cleaner);
const done=task(kl,r3,day,'stayover','TEST complete');
send(kl,{type:'housekeeping_task',taskId:done,resourceId:r3,date:day,status:'done',note:'TEST complete',assignee:''});
const future=task(kl,r2,next,'other','TEST next');
const foreign=task(pg,other,day,'other','TEST other store');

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
let afterCommand;
global.fetch=async(path,options={})=>{
  const url=new URL(path,base);
  assert.equal(url.origin,base);
  if((options.method||'GET')!=='GET'&&url.pathname!=='/api/login'){
    assert.equal(url.pathname,'/api/commands');
    const {command}=JSON.parse(options.body);
    assert.equal(command.type,'housekeeping_task');
    assert.equal(command.propertyId,kl);
    writes.push(command);
  }
  // Count commands independently of stale keep-alive retries during the long DOM walk.
  const response=await realFetch(url,{...options,redirect:'error',signal:AbortSignal.timeout(8000),
    headers:{Origin:base,Cookie:cookie,Connection:'close',...options.headers}});
  if(response.headers.has('set-cookie'))cookie=response.headers.get('set-cookie').split(';')[0];
  if(afterCommand&&url.pathname==='/api/commands'&&response.ok){
    const inject=afterCommand;
    afterCommand=null;
    inject(writes.at(-1));
  }
  return response;
};
// Capture the download in memory only. Blob.text() would drop the UTF-8 BOM.
const downloads=[],realURL=URL.createObjectURL;
URL.createObjectURL=blob=>{downloads.push(blob);return 'blob:synthetic';};
window.HTMLAnchorElement.prototype.click=()=>{};
window.print=()=>assert.fail('No printing during task review');
const find=selector=>document.querySelector(selector);
const $=selector=>{const el=find(selector);assert(el,'Missing '+selector);return el;};
const click=selector=>$(selector).click();
const set=(selector,value)=>{
  const el=$(selector);
  el.value=value;
  assert.equal(el.value,value,'Invalid option on '+selector);
  for(const type of ['input','change'])el.dispatchEvent(new window.Event(type,{bubbles:true}));
};
const row=id=>'[data-hk-row="'+id+'"]';
const open=id=>'[data-hk-open="'+id+'"]';
const unit=id=>'[data-hk-unit="'+id+'"]';
const field=key=>'#hk-filter [name="'+key+'"]';
const rows=()=>[...document.querySelectorAll('[data-hk-row]')].map(el=>el.dataset.hkRow);
const reset=()=>click('[data-hk-reset]');
const query=filters=>{
  for(const [name,value] of Object.entries(filters))set(field(name),value);
  $('#hk-filter').requestSubmit();
};
const pending=()=>Number($('[data-hk-day="'+day+'"]').dataset.pending);
const go=view=>{
  click('#global-nav [data-view=calendar]');
  click('#nav [data-view='+view+']');
};
async function waitFor(check,label){
  const end=Date.now()+10000;
  while(!check()){
    if(errors.length)throw errors[0];
    if(Date.now()>end)throw Error(label+' timed out. '+(find('#hk-error')?.textContent||find('#utility-error')?.textContent||''));
    await new Promise(done=>setTimeout(done,40));
  }
}
async function preview(){
  click('[data-hk-generate]');
  assert.equal($('#hk-gen [name=date]').value,day);
  assert.doesNotMatch($('#hk-gen').textContent,/TEST guest hidden|TEST private|TEST other store/);
  return [...document.querySelectorAll('#hk-gen [data-hk-candidate]')];
}
try{
  const response=await fetch('/api/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(login)});
  assert.equal(response.status,200);
  await import(new URL('../web/app.js?hk='+randomUUID(),import.meta.url).href);
  click('[data-property="TEST-KL"]');
  set('#date',day);
  const initial=read(),calendars=new Set(),headings=new Set();
  for(const lang of ['zh','en','ms']){
    set('#language',lang);
    go('hkCalendar');
    reset();
    calendars.add($('#nav [data-view=hkCalendar]').textContent.trim());
    assert.equal($('#hk-start').value,day);
    assert.equal(document.querySelectorAll('[data-hk-day]').length,14);
    assert.equal(pending(),1);
    assert(find(unit(r1)+' [data-hk-span=checkout]'));
    assert(find(unit(r3)+' [data-hk-span=stayover]'));
    assert.doesNotMatch($('#content').textContent,/TEST guest hidden|TEST private|TEST other store/);
    query({assignee:'CLEAN',type:'checkout',status:'open',roomTypeId:roomType,resourceId:r2});
    assert(find(open(selected)));
    assert(!find(open(done))&&!find(open(future)));
    click(open(selected));
    assert.deepEqual(rows(),[selected]);
    assert.equal($(field('from')).value,day);
    assert.equal($(field('to')).value,day);
    assert.equal($(field('resourceId')).value,r2);
    reset();
    headings.add($('[data-hk-list] thead').textContent.trim());
    assert.deepEqual(rows().sort(),[selected,done].sort());
    assert(!find(row(done)+' [data-hk-done]'));
    assert(!find('[data-hk-list] img[src=x]'));
    assert($(row(selected)).textContent.includes(marker));
    assert.equal($(row(selected)+' [data-hk-approver]').textContent.trim(),'—');
    assert.match($(row(selected)+' [data-hk-updated]').textContent.trim(),/^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d$/);
    query({from:day,to:next,resourceId:r2,assignee:'HK-CLEAN',status:'open',type:'checkout',roomTypeId:roomType});
    assert.deepEqual(rows(),[selected]);
    const count=downloads.length;
    click('[data-hk-csv]');
    assert.equal(downloads.length,count+1);
    const bytes=Buffer.from(await downloads.at(-1).arrayBuffer());
    assert.deepEqual([...bytes.subarray(0,3)],[239,187,191]);
    const csv=bytes.subarray(3).toString('utf8').trimEnd().split(/\r?\n/);
    assert.equal(csv.length,2);
    assert(csv[1].includes("'=TEST <img src=x>, \"\"clean\"\""));
    assert.doesNotMatch(csv[1],/TEST other store|TEST next|TEST complete/);
  }
  assert.equal(calendars.size,3);assert.equal(headings.size,3);
  reset();
  query({from:next,to:next});
  assert.deepEqual(rows(),[future]);
  query({to:day});
  assert($('[data-hk-invalid]').textContent.trim());
  assert($('[data-hk-csv]').disabled);
  reset();
  query({assignee:'CLEANER'});
  assert.deepEqual(rows(),[selected]);
  set('#property',pg);
  go('hkList');
  assert.equal($(field('assignee')).value,'');
  assert.deepEqual(rows(),[foreign]);
  assert(!find('[data-hk-generate]:enabled,[data-hk-set]:enabled,[data-hk-done]:enabled,[data-hk-assign]:enabled'));
  go('hkCalendar');
  assert(!find('[data-hk-generate]:enabled'));
  assert(!find(unit(r1)));
  assert(find(unit(other)));
  set('#property',kl);
  go('hkCalendar');
  click('[data-hk-shift="7"]');
  assert.equal($('#hk-start').value,'2028-03-07');
  assert(!find(open(selected)));
  reset();
  assert.equal($('#hk-start').value,day);
  assert.equal($('#date').value,day);
  const candidates=await preview();
  assert.equal(candidates.length,1);
  assert.match(candidates[0].textContent,/R01/);
  assert.deepEqual(writes,[]);
  assert.deepEqual(read(),initial);
  click('#hk-gen button[type=submit]');
  await waitFor(()=>!find('#utility-dialog[open]')&&pending()===2,'generation');
  const generated=tasks().find(t=>t.resourceId===r1&&t.date===day);
  assert.equal(generated.taskType,'checkout');
  assert.doesNotMatch(generated.note,/TEST guest hidden|TEST private/);
  assert.equal((await preview()).length,0);
  assert($('#hk-gen button[type=submit]').disabled);
  click('#utility-close');
  click(open(generated.taskId));
  assert.deepEqual(rows(),[generated.taskId]);
  const id=generated.taskId,current=()=>tasks().find(t=>t.taskId===id);
  click('[data-hk-assign="'+id+'"]');
  set('#hk-assign [name=assignee]',cleaner);
  $('#hk-assign').requestSubmit();
  await waitFor(()=>!find('#utility-dialog[open]')&&find(row(id))?.textContent.includes(cleaner),'assignment');
  assert.equal(current().assignee,cleaner);
  const start=row(id)+' [data-hk-set=in_progress][data-task="'+id+'"]';
  click(start);
  await waitFor(()=>!find(start)&&find('[data-hk-done="'+id+'"]')&&current().status==='in_progress','start');
  click('[data-hk-done="'+id+'"]');
  set('#hk-done [name="use_'+item.entryId+'"]','2');
  $('#hk-done').requestSubmit();
  await waitFor(()=>!find('[data-hk-done="'+id+'"]')&&current().status==='done','completion');
  assert.equal(current().assignee,cleaner);
  assert.deepEqual(current().consumables,[{itemId:item.entryId,name:item.name,quantity:2}]);
  assert.deepEqual(writes.map(c=>c.status),['open','open','in_progress','done']);
  go('hkCalendar');
  reset();
  assert.equal(pending(),1);
  const final=read();
  assert.equal(final.revisions[kl],initial.revisions[kl]+4);
  assert.equal(final.revisions[pg],initial.revisions[pg]);
  for(const key of ['orders','resources','blocks','businessDates'])assert.deepEqual(final[key],initial[key],key);
  assert.deepEqual(errors,[]);

  // A second operator handles the remaining room between the first command
  // and its shared state refresh. A new departure also becomes visible.
  const arrival='2028-03-04',departure='2028-03-05',pair=[kl+'-R5',kl+'-R6'],extra=kl+'-R7';
  for(const room of pair)stay(room,arrival,departure);
  click('#refresh');
  await waitFor(()=>pair.every(id=>find(unit(id)+' [data-hk-span=checkout]')),'new departures');
  click('[data-hk-generate]');
  set('#hk-gen [name=date]',departure);
  const previewRows=()=>[...document.querySelectorAll('#hk-gen [data-hk-candidate]')].map(p=>p.textContent);
  assert.equal(previewRows().length,2);
  for(const label of ['R05','R06'])assert(previewRows().some(text=>text.includes(label)));
  const beforeBatch=read(),offset=writes.length;
  let taken,concurrentTask;
  afterCommand=first=>{
    assert.equal(first.date,departure);
    assert(pair.includes(first.resourceId));
    taken=pair.find(id=>id!==first.resourceId);
    concurrentTask=task(kl,taken,departure,'checkout','TEST second operator');
    stay(extra,arrival,departure);
  };
  click('#hk-gen button[type=submit]');
  await waitFor(()=>!find('#utility-dialog[open]')||$('#utility-error').textContent.trim(),'concurrent change');
  assert(concurrentTask);
  assert.equal(writes.length-offset,1,'stop before writing the changed second room or any unreviewed room');
  const saved=tasks().filter(t=>t.date===departure);
  assert.deepEqual(saved.map(t=>t.resourceId).sort(),pair);
  assert(saved.some(t=>t.taskId===concurrentTask&&t.resourceId===taken&&t.note==='TEST second operator'));
  assert.equal(read().revisions[kl],beforeBatch.revisions[kl]+3);
  assert(find('#utility-dialog[open] #hk-gen'));
  assert.match($('#utility-error').textContent,/1\s*\/\s*2/);
  assert.equal(previewRows().length,1);
  assert.match(previewRows()[0],/R07/);
  assert(!$('#hk-gen [name=date]').disabled);
  assert(!$('#hk-gen button[type=submit]').disabled);
  click('#utility-close');
  // A manager moves an assigned departure while a cleaner has the list open.
  const generatedPair=saved.find(t=>t.taskId!==concurrentTask);
  assert.equal(generatedPair.scheduleSource,'calendar');
  const moved=read().orders.find(o=>o.resourceId===generatedPair.resourceId&&o.start===arrival);
  const destination=kl+'-R8';
  send(kl,{type:'assign',orderId:moved.id,resourceId:destination});
  click('#refresh');
  await waitFor(()=>find('[data-hk-review-jump]'),'schedule review');
  const reviews=new Set();
  for(const lang of ['zh','en','ms']){
    set('#language',lang);
    go('hkCalendar');
    reset();
    assert(find(open(generatedPair.taskId)+' [data-hk-review]'));
    assert(!find(open(concurrentTask)+' [data-hk-review]'));
    click('[data-hk-review-jump]');
    const id=generatedPair.taskId;
    assert.deepEqual(rows(),[id]);
    const label=$(row(id)+' [data-hk-status]').textContent;
    reviews.add(label);
    assert(!find(row(id)+' [data-hk-done],'+row(id)+' [data-hk-assign],'+row(id)+' [data-hk-set=in_progress]'));
    click('[data-hk-csv]');
    assert((await downloads.at(-1).text()).includes(label));
  }
  assert.equal(reviews.size,3);
  const beforeCancel=read();
  click(row(generatedPair.taskId)+' [data-hk-set=cancelled]');
  await waitFor(()=>!find('[data-hk-review-jump]')&&tasks().find(t=>t.taskId===generatedPair.taskId).status==='cancelled','retire mismatch');
  for(const k of ['orders','resources','blocks'])assert.deepEqual(read()[k],beforeCancel[k]);
  reset();
  click('[data-hk-generate]');
  set('#hk-gen [name=date]',departure);
  assert.equal(previewRows().length,2);
  assert(previewRows().some(s=>s.includes('R08')));
  click('#utility-close');
  // Revoke the assignee's access but retain the task. Guidance must include a way out.
  send(kl,{type:'member_save',username:cleaner,active:false});
  click('#refresh');
  await waitFor(()=>!find('#refresh:disabled')&&find(row(selected)),'revoked account refresh');
  set('#language','en');
  go('hkList');
  reset();
  click(row(selected)+' [data-hk-set=in_progress]');
  await waitFor(()=>find('#hk-error')?.textContent.trim(),'assignee rejected');
  assert.match($('#hk-error').textContent,/account.*unassign/i);
  assert.equal(tasks().find(t=>t.taskId===selected).status,'open');
  assert.deepEqual(errors,[]);
  console.log('PASS housekeeping calendar, scoped task list, three locales, CSV, private preview, assignment, completion and concurrent recheck');
}finally{
  URL.createObjectURL=realURL;
  global.fetch=realFetch;
  server.closeAllConnections();await new Promise(done=>server.close(done));
  store.close();window.close();
}
