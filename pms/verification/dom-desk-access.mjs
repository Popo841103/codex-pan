// Synthetic shared UI, one login with the same grants at two properties. No live URLs.
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {Store} from '../server/store.js';
import {makeServer} from '../server/http.js';

if(!process.argv[2])throw Error('Supply the jsdom module path.');
const {JSDOM,VirtualConsole}=await import(pathToFileURL(resolve(process.argv[2])).href);
const store=new Store(':memory:');
store.seedTestProperties();
const kl='TEST-KL',pg='TEST-PG',propertyIds=[kl,pg],day='2027-02-01';
const admin=store.createUser({username:'desk-admin',password:randomUUID(),propertyIds,role:'admin'});
const login={username:'desk-clerk',password:randomUUID()};
const clerk=store.createUser({...login,propertyIds,role:'viewer'});
const actions=['night_audit','night_audit_handle_all','shift_handover','cash_variance_approve',
  'ar_report_view','ar_account_save','ar_close_month','commission_save','commission_close_month','payment','room_type_save'];

function seedDesk(propertyId){
  const send=command=>store.command(admin,{key:randomUUID(),expectedRevision:store.read(admin).revisions[propertyId],
    command:{propertyId,...command}});
  const unit=key=>store.read(admin).resources.find(r=>r.id===propertyId+'-'+key);
  const {id}=send({type:'role_save',name:'TEST desk',actions,
    roomTypeIds:propertyId===kl?[unit('R1').roomTypeId]:[]});
  send({type:'member_save',username:login.username,propertyRoles:{[propertyId]:id}});
  send({type:'business_date_init',date:day});
  send({type:'shift_save',name:'Morning',start:'07:00',end:'15:00'});
  send({type:'ar_account_save',name:'TEST account '+propertyId});
  for(const key of ['R1','B1']){
    const {productId,roomTypeId,gender,id:resourceId}=unit(key);
    const orderId=send({type:'create',source:'booking',guest:'TEST '+resourceId,resourceId,
      productId,roomTypeId,gender,start:day,end:'2027-02-02',nightly:9800}).id;
    send({type:'commission_save',orderId,amount:300,reference:'Invoice '+resourceId,settled:true});
    const corporateId=send({type:'directory_entry_save',kind:'corporate',name:'Company '+resourceId,corpType:'company'}).id;
    send({type:'corporate_link',orderId,companyId:corporateId,reason:'TEST link'});
    send({type:'corporate_topup',corporateId,method:'cash',amount:7135,note:'TEST stored amount'});
  }
}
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
global.fetch=async(path,options={})=>{
  const url=new URL(path,base);
  assert.equal(url.origin,base);
  const response=await realFetch(url,{...options,redirect:'error',signal:AbortSignal.timeout(8000),
    headers:{Origin:base,Cookie:cookie,...options.headers}});
  if(response.headers.has('set-cookie'))cookie=response.headers.get('set-cookie').split(';')[0];
  return response;
};
const find=selector=>document.querySelector(selector);
const $=selector=>{const node=find(selector);assert(node,'Missing control '+selector+' on '+document.body.dataset.view);return node;};
const set=(selector,value)=>{const node=$(selector);node.value=value;node.dispatchEvent(new window.Event('change',{bubbles:true}));};
const until=async(predicate,why)=>{
  for(let i=0;i<400;i++){
    if(predicate())return;
    await new Promise(done=>setTimeout(done,20));
  }
  assert.fail('Timeout waiting for '+why);
};
const notices=new Map();
function checkScope(name,limited){
  assert.equal(document.body.dataset.view,name);
  const notice=find('#content [data-desk-scope]');
  assert.equal(!!notice,limited,'room scope notice on '+name);
  if(limited){
    const message=notice.textContent.trim();
    assert.match(message,{zh:/房型/,en:/room types/i,ms:/jenis bilik/i}[$('#language').value],
      'translated room-type scope message on '+name);
    if(!notices.has(name))notices.set(name,new Set());
    notices.get(name).add(message);
  }
}

async function checkDesk(propertyId){
  const limited=propertyId===kl;
  assert.equal($('#property').value,propertyId);
  $('#global-nav [data-view="home"]').click();
  $('[data-home="nightAudit"]').click();
  checkScope('nightAudit',limited);
  assert($('#content').textContent.includes('TEST '+propertyId+'-R1'));
  assert.equal($('#content').textContent.includes('TEST '+propertyId+'-B1'),!limited);
  assert.equal($('#night-audit-run').disabled,limited);
  assert.equal(!!find('#night-audit-handle-all:enabled'),!limited);
  assert.equal(!!find('#night-audit-batch:enabled'),!limited);
  assert.equal(!!find('#handover-cash'),!limited);
  assert.equal(!!find('#handover-run:enabled'),!limited);

  $('#global-nav [data-view="dataCenter"]').click();
  $('#nav [data-view="arLedger"]').click();
  checkScope('arLedger',limited);
  assert.equal(!!find('[data-ar-command="ar_account_save"]'),!limited);
  if(limited)assert(!find('#ar-select, [data-ar-command]'));
  else assert($('#ar-select').textContent.includes('TEST account '+propertyId));
  $('#nav [data-view="arReports"]').click();
  checkScope('arReports',limited);
  assert.equal(!!find('[data-ar-command="ar_close_month"]'),!limited);

  $('#nav [data-view="commission"]').click();
  await until(()=>!find('[data-history-report]'),'commission history');
  checkScope('commission',limited);
  assert.equal(!!find('#commission-close-form'),!limited);
  assert($('#content').textContent.includes('Invoice '+propertyId+'-R1'));
  assert.equal($('#content').textContent.includes('Invoice '+propertyId+'-B1'),!limited);

  $('#global-nav [data-view="customers"]').click();
  $('#nav [data-view="enterprises"]').click();
  checkScope('enterprises',limited);
  const company='Company '+propertyId+'-R1';
  const row=[...document.querySelectorAll('#content tbody tr')].find(r=>r.textContent.includes(company));
  assert(row,'linked company remains visible');
  assert.equal($('#content').textContent.includes('Company '+propertyId+'-B1'),!limited);
  assert.equal($('#content').textContent.includes('71.35'),!limited);
  const headings=[...row.closest('table').querySelectorAll('thead th')];
  const balance=headings.findIndex(h=>/储值余额|Stored value|Baki simpanan/.test(h.textContent));
  assert(balance>=0);
  if(limited)assert.equal(row.cells[balance].textContent.trim(),'—','unavailable balance must not read zero');
  else assert.match(row.cells[balance].textContent,/71\.35/);
  row.querySelector('[data-enterprise-detail]').click();
  const detail=$('#utility-dialog[open] .enterprise-detail');
  assert(detail.textContent.includes(company));
  assert.equal(detail.textContent.includes('71.35'),!limited);
  assert.equal(!!detail.querySelector('[data-desk-scope]'),limited);
  assert.equal(!!detail.querySelector('#enterprise-topup'),!limited);
  if(limited)assert(!detail.querySelector('.note-kpis, [name=amount]'));
  else assert(!$('#enterprise-topup button').disabled);
  $('#utility-close').click();
}
try{
  propertyIds.forEach(seedDesk);
  const before=store.read(admin).revisions;
  assert.deepEqual(store.read(clerk).roomScopeLimited,[kl]);
  await import(new URL('../web/app.js?desk-access='+randomUUID(),import.meta.url).href);
  const form=$('#login-dialog[open] #login-form');
  form.elements.username.value=login.username;
  form.elements.password.value=login.password;
  form.querySelector('button').click();
  await until(()=>find('#property-dialog[open] [data-property]'),'shared login');
  $('[data-property="TEST-PG"]').click();
  set('#date',day);
  for(const lang of ['zh','en','ms']){
    set('#language',lang);
    await checkDesk(pg);
    set('#property',kl);
    await checkDesk(kl);
    set('#property',pg);
  }
  for(const [name,messages] of notices)assert.equal(messages.size,3,'three locales on '+name);
  assert.deepEqual(store.read(admin).revisions,before,'browsing must not change property data');
  // A shared desk may remain open while another administrator updates its role.
  // Refresh must drop the old menu grants without requiring a second login.
  const replaceRole=role=>store.command(admin,{key:randomUUID(),expectedRevision:store.read(admin).revisions[pg],
    command:{propertyId:pg,type:'member_save',username:login.username,propertyRoles:{[pg]:role}}});
  const previous=store.publicUser(clerk).propertyRoles[pg];
  assert($('#staff-context').textContent.includes('TEST desk'));
  $('#global-nav [data-view="dataCenter"]').click();
  $('#nav [data-view="arLedger"]').click();
  assert(find('[data-ar-command="ar_account_save"]'));
  replaceRole('viewer');
  await $('#refresh').onclick();
  assert(!find('[data-ar-command],#ar-select'));
  replaceRole(previous);
  await $('#refresh').onclick();
  assert(find('[data-ar-command="ar_account_save"]'));
  set('#property',kl);
  assert(find('#content [data-desk-scope]')||document.body.dataset.view==='home');
  assert.deepEqual(errors,[]);
  console.log('PASS shared desk access: night audit, handover, AR, commission, enterprise balances, two properties and three locales');
}finally{
  global.fetch=realFetch;server.closeAllConnections();await new Promise(done=>server.close(done));store.close();window.close();
}
