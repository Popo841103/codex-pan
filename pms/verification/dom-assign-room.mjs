// Shared-mode order details. The service, account and orders are private to this process.
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {addDays,localDay} from '../src/dashboard.js';
import {folio} from '../src/demo-store.js';
import {Store} from '../server/store.js';
import {makeServer} from '../server/http.js';

if(!process.argv[2])throw Error('Supply the jsdom module path.');
const {JSDOM,VirtualConsole}=await import(pathToFileURL(resolve(process.argv[2])).href);
const store=new Store(':memory:');
store.seedTestProperties();
const propertyId='TEST-KL',room=n=>propertyId+'-R'+n;
const login={username:'test-assignment',password:randomUUID()};
const admin=store.createUser({...login,role:'admin',propertyIds:[propertyId]});
const read=()=>store.read(admin);
const order=id=>read().orders.find(o=>o.id===id);
const send=command=>store.command(admin,{key:randomUUID(),expectedRevision:read().revisions[propertyId],
  command:{propertyId,...command}}).id;
const start=localDay(new Date()),move=addDays(start,2),end=addDays(start,4);
send({type:'business_date_init',date:start});
const stay=(guest,options={})=>send({type:'create',guest,productId:'room',gender:'any',
  source:'direct',nightly:11500,start,end,...options});
// R4 and R7 free up on the move date. R5 and R6 conflict only from that date on.
stay('TEST Early',{resourceId:room(4),end:move});
stay('TEST Late',{resourceId:room(5),start:move});
for(const [n,from,to] of [[6,move,end],[7,start,move]]){
  send({type:'block',resourceId:room(n),start:from,end:to,blockType:'maintenance',reason:'TEST repair'});
}
const cases=[
  ['zh',1,4,'换房起始夜','换房原因'],
  ['en',2,7,'Move from','Reason for move'],
  ['ms',3,8,'Mula pindah','Sebab pindah']
].map(([lang,first,target,dateLabel,reasonLabel])=>{
  const id=stay('TEST Unassigned '+lang);
  for(const [kind,amount] of [['payment',16700],['deposit_in',3900]]){
    send({type:'payment',kind,amount,orderId:id,date:start,method:'cash'});
  }
  return {id,lang,first,target,dateLabel,reasonLabel,original:order(id)};
});
const before=read();
const server=makeServer(store);
await new Promise(done=>server.listen(0,'127.0.0.1',done));
const base='http://127.0.0.1:'+server.address().port,realFetch=global.fetch,errors=[],writes=[];
const dom=new JSDOM(readFileSync(new URL('../web/index.html',import.meta.url),'utf8'),{
  url:base+'/web/',runScripts:'outside-only',virtualConsole:new VirtualConsole().on('jsdomError',e=>errors.push(e))});
const {window}=dom;
window.HTMLDialogElement.prototype.showModal=function(){this.setAttribute('open','');};
window.HTMLDialogElement.prototype.close=function(){this.removeAttribute('open');};
Object.assign(global,{window,document:window.document,FormData:window.FormData,localStorage:window.localStorage});
let cookie='';
global.fetch=async(path,options={})=>{
  const url=new URL(path,base);
  assert.equal(url.origin,base);
  if((options.method||'GET')!=='GET'&&url.pathname!=='/api/login'){
    assert.equal(url.pathname,'/api/commands');
    const {command}=JSON.parse(options.body);
    assert(['assign','lock'].includes(command.type));
    assert.equal(command.propertyId,propertyId);
    assert(cases.some(c=>c.id===command.orderId));
    writes.push(command);
  }
  const response=await realFetch(url,{...options,redirect:'error',signal:AbortSignal.timeout(10000),
    headers:{Origin:base,Cookie:cookie,Connection:'close',...options.headers}});
  if(response.headers.has('set-cookie'))cookie=response.headers.get('set-cookie').split(';')[0];
  return response;
};
const find=selector=>document.querySelector(selector);
const $=selector=>{const el=find(selector);assert(el,'Missing '+selector);return el;};
const click=selector=>$(selector).click();
const set=(selector,value)=>{
  const input=$(selector);input.value=value;
  assert.equal(input.value,value,'Invalid option on '+selector);
  for(const type of ['input','change'])input.dispatchEvent(new window.Event(type,{bubbles:true}));
};
const option=n=>$('#detail-resource option[value="'+room(n)+'"]');
const busy=n=>{
  assert(option(n).textContent.includes('R0'+n));
  assert(option(n).disabled,'Room '+n+' should be listed but unavailable');
  if(n===5||n===6)assert.equal(option(n).dataset.roomOption,n===5?'occupied':'blocked');
};
async function until(check,label){
  const deadline=Date.now()+10000;
  while(!check()){
    if(errors.length)throw errors[0].cause||errors[0];
    const error=find('#detail-error')?.textContent;
    if(Date.now()>deadline)throw Error(label+' failed: '+(error||'timeout'));
    await new Promise(done=>setTimeout(done,30));
  }
}
try{
  const response=await fetch('/api/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(login)});
  assert.equal(response.status,200);
  await import(new URL('../web/app.js?assign='+randomUUID(),import.meta.url).href);
  click('[data-property="'+propertyId+'"]');
  set('#date',start);
  for(const {id,lang,first,target,dateLabel,reasonLabel,original} of cases){
    set('#language',lang);
    click('#global-nav [data-view=calendar]');
    click('[data-cal-view=dailyStays]');
    set('[data-daily-query] [name=date]',start);
    click('[data-daily-query] button');
    click('[data-daily-stays] [data-open-stay="'+id+'"]');
    assert($('#detail-dialog').open);
    assert.equal(original.resourceId,null);
    assert.equal(folio(original).paid,16700);
    assert.equal(folio(original).deposit,3900);
    for(const n of [4,5,6,7])busy(n);
    assert.doesNotMatch($('[data-stay-allocation]').textContent,/TEST Early|TEST Late|TEST repair|undefined/);
    assert.equal($('#detail-assign').textContent,{zh:'确认排房',en:'Assign',ms:'Tetapkan'}[lang]);
    assert(!find('#detail-move-from')&&!find('#detail-move-reason'));
    assert($('#toggle-lock').disabled);
    assert(!option(first).disabled);
    set('#detail-resource',room(first));
    click('#detail-assign');
    await until(()=>order(id).resourceId===room(first)&&find('#detail-move-from'),'initial assignment');
    assert.equal(writes.at(-1).fromDate,undefined);
    assert.equal(writes.at(-1).reason,undefined);
    assert.equal(order(id).roomSegments,undefined);
    assert.deepEqual(folio(order(id)),folio(original));
    assert($('#detail-move-from').closest('label').textContent.includes(dateLabel));
    assert($('#detail-move-reason').closest('label').textContent.includes(reasonLabel));
    assert.equal($('#detail-move-from').min,start);
    assert.equal($('#detail-move-from').max,addDays(end,-1));
    assert.equal($('#detail-assign').textContent,{zh:'确认换房',en:'Confirm move',ms:'Sahkan pindahan'}[lang]);
    click('#toggle-lock');
    await until(()=>order(id).locked&&$('#detail-assign').disabled,'lock room');
    for(const selector of ['#detail-resource','#detail-move-from','#detail-move-reason'])assert($(selector).disabled);
    const count=writes.length;
    click('#detail-assign');
    assert.equal(writes.length,count);
    click('#toggle-lock');
    await until(()=>!order(id).locked&&!$('#toggle-lock').disabled,'unlock room');
    set('#detail-move-from',end);
    assert($('#detail-assign').disabled&&$('#allocation-state').textContent.trim());
    set('#detail-move-from',move);
    for(const n of [5,6])busy(n);
    assert(!option(target).disabled,'Earlier stays and blocks must not prevent a later move');
    set('#detail-resource',room(target));
    if(target===4||target===7){
      // A different date can invalidate the room the operator has just chosen.
      set('#detail-move-from',start);
      busy(target);
      assert.notEqual($('#detail-resource').value,room(target));
      set('#detail-move-from',move);
      set('#detail-resource',room(target));
    }
    const preMove=writes.length;
    set('#detail-move-reason','    ');
    click('#detail-assign');
    assert($('#detail-error').textContent.trim());
    assert.equal(writes.length,preMove);
    const reason='TEST transfer '+lang;
    set('#detail-move-reason',reason);
    click('#detail-assign');
    await until(()=>order(id).resourceId===room(target)&&find('[data-room-segments]'),'dated transfer');
    const updated=order(id);
    assert.equal(updated.status,'confirmed');
    assert.equal(updated.history.at(-1).reason,reason);
    assert.equal(updated.history.at(-1).fromDate,move);
    assert.deepEqual(updated.roomSegments,[
      {resourceId:room(first),start,end:move},
      {resourceId:room(target),start:move,end}
    ]);
    const segments=[...document.querySelectorAll('[data-room-segments] li')];
    assert.equal(segments.length,2);
    for(const [index,n] of [first,target].entries()){
      const segment=updated.roomSegments[index];
      for(const value of [segment.start,segment.end,'R0'+n])assert(segments[index].textContent.includes(value));
    }
    assert.deepEqual(updated.transactions,original.transactions);
    assert.deepEqual(folio(updated),folio(original));
    assert.deepEqual(writes.filter(c=>c.orderId===id).map(c=>c.type),['assign','lock','lock','assign']);
    click('#detail-close');
  }
  const after=read();
  assert.deepEqual(after.blocks,before.blocks);
  for(const other of before.orders.filter(o=>!cases.some(c=>c.id===o.id)))assert.deepEqual(order(other.id),other);
  assert.equal(after.revisions[propertyId],before.revisions[propertyId]+writes.length);
  assert.deepEqual(errors,[]);
  console.log('PASS unassigned stays, date-aware room conflicts, room locks, segments and unchanged folios in three languages');
}finally{
  global.fetch=realFetch;
  server.closeAllConnections();await new Promise(done=>server.close(done));
  store.close();window.close();
}
