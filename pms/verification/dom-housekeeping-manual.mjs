// Exercise the real form and command store without HTTP or customer data.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {randomUUID} from 'node:crypto';
import {housekeepingTasks} from '../src/demo-store.js';
import {Store} from '../server/store.js';

if(!process.argv[2])throw Error('Supply the jsdom module path.');
const {JSDOM,VirtualConsole}=await import(pathToFileURL(resolve(process.argv[2])).href);
const store=new Store(':memory:');
store.seedTestProperties();
const kl='TEST-KL',pg='TEST-PG',day='2028-02-29',room=kl+'-R2';
const admin=store.createUser({username:'hk-manual',password:randomUUID(),role:'admin',propertyIds:[kl,pg]});
const desk=store.createUser({username:'hk-desk',password:randomUUID(),role:'operations',propertyIds:[kl,pg]});
const read=()=>store.read(admin);
const tasks=()=>housekeepingTasks(read(),kl);
const send=(propertyId,command)=>store.command(admin,{
  key:randomUUID(),expectedRevision:read().revisions[propertyId],command:{propertyId,...command}
});
function task(resourceId,status='open',taskType='other',property=kl){
  const base={type:'housekeeping_task',resourceId,date:day,assignee:admin.username,note:'TEST clean <room>'};
  const taskId=send(property,{...base,taskType,status:'open'}).id;
  if(status!=='open')send(property,{...base,taskId,status});
  return taskId;
}
const open=task(room,'open','checkout'),started=task(kl+'-R3','in_progress','stayover');
task(kl+'-R4','done');
task(kl+'-R5','cancelled');
task(pg+'-R1','open','other',pg);
function generated(resourceId,scheduleSource,move=false){
  const start='2028-02-28';
  const orderId=send(kl,{type:'create',date:start,resourceId,start,end:day,nightly:9500,
    productId:'room',gender:'any',guest:'TEST fixture',source:'direct'}).id;
  if(scheduleSource==='arrival')send(kl,{type:'checkin',date:start,orderId});
  const taskId=send(kl,{type:'housekeeping_task',resourceId,date:day,status:'open',
    scheduleSource,taskType:'checkout',note:'',assignee:''}).id;
  if(move)send(kl,{type:'assign',date:start,orderId,resourceId:kl+'-R1',fromDate:start,reason:'TEST transfer'});
  return taskId;
}
const reviewed=generated(kl+'-R6','arrival',true);
assert(tasks().find(x=>x.taskId===reviewed).scheduleReview);
const arrival=generated(kl+'-R7','arrival'),calendar=generated(kl+'-R8','calendar');
send(pg,{type:'member_save',username:desk.username,propertyRoles:{[pg]:'viewer'}});
const writes=[],errors=[],realFetch=global.fetch;
global.fetch=async(path,options={})=>{
  if(path==='/api/mode')return Response.json({mode:'shared-development'});
  if(path==='/api/session')return Response.json({user:desk});
  if(path==='/api/state')return Response.json(store.read(desk));
  if(path==='/api/commands'){
    const payload=JSON.parse(options.body);
    assert.equal(payload.command.type,'housekeeping_task');
    assert.equal(payload.command.propertyId,kl);
    writes.push(payload.command);
    try{return Response.json(store.command(desk,payload));}
    catch(e){return Response.json({error:e.message},{status:e.status||400});}
  }
  return Response.json({},{status:404});
};
const dom=new JSDOM(readFileSync(new URL('../web/index.html',import.meta.url),'utf8'),{
  url:'https://manual.invalid/web/',runScripts:'outside-only',
  virtualConsole:new VirtualConsole().on('jsdomError',e=>errors.push(e))});
const {window}=dom;
window.HTMLDialogElement.prototype.showModal=function(){this.setAttribute('open','');};
window.HTMLDialogElement.prototype.close=function(){this.removeAttribute('open');};
Object.assign(global,{window,document:window.document,FormData:window.FormData,localStorage:window.localStorage});
const $=selector=>{const el=document.querySelector(selector);assert(el,'Missing '+selector);return el;};
const form=()=>$('[data-operations-command=housekeeping_task]');
const control=name=>form().elements[name];
function change(el,value){
  el.value=value;
  assert.equal(el.value,value);
  for(const type of ['input','change'])el.dispatchEvent(new window.Event(type,{bubbles:true}));
}
const choose=id=>change(control('taskId'),id);
const ids=()=>[...control('taskId').options].map(o=>o.value);
async function submit(){
  const old=form(),count=writes.length;
  old.requestSubmit();
  for(let i=0;i<200&&old.isConnected;i++)await new Promise(done=>setTimeout(done,10));
  assert(!old.isConnected,'Expected refreshed form. '+old.querySelector('output').textContent);
  assert.equal(writes.length,count+1);
  return writes.at(-1);
}
try{
  await import(new URL('../web/app.js?manual='+randomUUID(),import.meta.url).href);
  $('[data-property="TEST-KL"]').click();
  $('#global-nav [data-view=customers]').click();
  const captions=new Set(),before=read();
  assert($('[data-operations-command=inspection_record]'));
  change($('#property'),pg);
  $('#global-nav [data-view=customers]').click();
  assert($('[data-operations-panel] details'));
  for(const type of ['housekeeping_task','inspection_record']){
    assert(!document.querySelector('[data-operations-command='+type+']'),type+' exposed for viewer');
  }
  change($('#property'),kl);
  $('#global-nav [data-view=customers]').click();
  for(const lang of ['zh','en','ms']){
    change($('#language'),lang);
    captions.add(form().querySelector('h3').textContent);
    choose(started);
    assert.equal(control('status').value,'in_progress');
    assert.equal(control('note').value,'TEST clean <room>');
    assert.equal(control('assignee').value,admin.username);
    assert(!control('status').disabled);
    choose('');
    for(const field of ['date','resourceId','assignee','note'])assert.equal(control(field).value,'',field+' leaked from update');
    assert.equal(control('status').value,'open');
    assert(control('status').disabled);
    assert(!form().checkValidity());
    form().requestSubmit();
    assert.deepEqual(ids().sort(),['',open,started,calendar,arrival].sort());
    for(const id of [calendar,arrival]){
      choose(id);
      assert(control('resourceId').disabled);
      assert(control('date').disabled||control('date').readOnly);
      choose('');
      assert(!control('resourceId').disabled&&!control('date').disabled&&!control('date').readOnly);
      assert(!control('resourceId').value&&!control('date').value);
      choose(open);
      assert(!control('resourceId').disabled&&!control('date').disabled&&!control('date').readOnly);
    }
  }
  assert.equal(captions.size,3);
  assert.deepEqual(writes,[]);
  assert.deepEqual(read(),before);
  choose(started);
  change(control('status'),'done');
  await submit();
  const done=tasks().find(x=>x.taskId===started);
  assert.equal(done.status,'done');
  assert.equal(done.taskType,'stayover');
  assert(!ids().includes(started));
  choose(arrival);
  change(control('status'),'in_progress');
  const command=await submit();
  assert.equal(command.resourceId,kl+'-R7');
  assert.equal(command.date,day);
  const updated=tasks().find(x=>x.taskId===arrival);
  assert.equal(updated.scheduleSource,'arrival');
  assert.equal(updated.status,'in_progress');
  assert.equal(updated.taskType,'checkout');
  // Same-room, same-day manual work may be intentional. Require a fresh selection each time.
  for(const note of ['TEST extra A','TEST extra B']){
    choose(open);
    choose('');
    change(control('resourceId'),room);
    change(control('date'),day);
    change(control('note'),note);
    const created=await submit();
    assert(!created.taskId);
    assert.equal(created.status,'open');
    assert.equal(created.assignee,'');
    const added=tasks().find(x=>x.note===note);
    assert.equal(added.taskType,'other');
  }
  const sameDay=tasks().filter(x=>x.resourceId===room&&x.date===day);
  assert.equal(sameDay.length,3);
  assert.equal(sameDay.find(x=>x.taskId===open).taskType,'checkout');
  // A concurrent room move causes a revision conflict and replaces the form.
  // A failure printed on the detached form would leave the operator unaware.
  choose(arrival);
  change(control('status'),'done');
  const stay=read().orders.find(o=>o.propertyId===kl&&o.resourceId===kl+'-R7');
  send(kl,{type:'assign',orderId:stay.id,resourceId:kl+'-R9',date:stay.start,fromDate:stay.start,reason:'TEST concurrent move'});
  const moved=read();
  await submit();
  assert.deepEqual(read(),moved);
  assert(!ids().includes(arrival));
  const stale=tasks().find(x=>x.taskId===arrival);
  assert.equal(stale.status,'in_progress');
  assert.equal(stale.scheduleReview,true);
  const warning=form().querySelector('output').textContent.trim();
  assert(warning,'The visible form must show the conflict after refreshing');
  assert.equal($('#message').textContent.trim(),'','Do not leave an old success message on screen');
  change($('#property'),pg);
  assert(!$('#content').textContent.includes(warning));
  assert.equal(read().revisions[pg],before.revisions[pg]);
  assert.deepEqual(errors,[]);
  console.log('PASS manual cleaning: reset, active-only updates, schedule fields, three languages, same-day tasks and concurrent room move');
}finally{
  global.fetch=realFetch;
  store.close();
  window.close();
}
