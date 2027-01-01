// Synthetic, in-memory desk session. Only the loopback server below receives requests.
// Hold completed responses (not requests) to make delivery order deterministic.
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
const pg='TEST-PG',kl='TEST-KL',propertyIds=[pg,kl];
const admin=store.createUser({username:'refresh-admin',password:randomUUID(),role:'admin',propertyIds});
const login={username:'refresh-clerk',password:randomUUID()};
const clerk=store.createUser({...login,role:'viewer',propertyIds});
const send=command=>store.command(admin,{key:randomUUID(),expectedRevision:store.read(admin).revisions[pg],
  command:{propertyId:pg,...command}});
const role=send({type:'role_save',name:'TEST desk finance',actions:['ar_report_view','ar_account_save']}).id;
send({type:'ar_account_save',name:'TEST PG account'});
const changeRole=value=>{
  send({type:'member_save',username:login.username,propertyRoles:{[pg]:value}});
  const access=store.read(clerk).deskAccess;
  assert.equal(access.propertyRoles[pg],value);
  assert.equal(access.allowedActionsByProperty[pg].includes('ar_account_save'),value===role);
};
changeRole(role);
const revisions=store.read(admin).revisions;
const server=makeServer(store);
await new Promise(done=>server.listen(0,'127.0.0.1',done));
const base='http://127.0.0.1:'+server.address().port,realFetch=global.fetch,errors=[];
const {window}=new JSDOM(readFileSync(new URL('../web/index.html',import.meta.url),'utf8'),{
  url:base+'/web/',runScripts:'outside-only',virtualConsole:new VirtualConsole().on('jsdomError',e=>errors.push(e))
});
window.HTMLDialogElement.prototype.showModal=function(){this.setAttribute('open','');};
window.HTMLDialogElement.prototype.close=function(){this.removeAttribute('open');};
Object.assign(global,{window,document:window.document,FormData:window.FormData,localStorage:window.localStorage});
let cookie='',nextGate=null,simulateTimeout=false;
const realInterval=global.setInterval;
let tick,reads=0;
global.setInterval=(callback,duration,...args)=>{
  if(duration===60000&&!tick){tick=callback;return null;}
  return realInterval(callback,duration,...args);
};
global.fetch=async(path,options={})=>{
  const url=new URL(path,base);
  assert.equal(url.origin,base);
  const isState=url.pathname==='/api/state';
  if(isState)reads++;
  if(isState&&simulateTimeout)throw new DOMException('Synthetic timeout','TimeoutError');
  const gate=isState?nextGate:null;
  if(gate)nextGate=null;
  const response=await realFetch(url,{...options,redirect:'error',signal:AbortSignal.timeout(15000),
    headers:{Origin:base,Cookie:cookie,...options.headers}});
  if(response.headers.has('set-cookie'))cookie=response.headers.get('set-cookie').split(';')[0];
  if(!gate)return response;
  const snapshot=await response.json();
  gate.received.resolve({status:response.status,canSave:snapshot.deskAccess?.allowedActionsByProperty[pg]?.includes('ar_account_save')});
  await gate.release.promise;
  return gate.unauthorized?Response.json({error:'login_required'},{status:401}):Response.json(snapshot,{status:response.status});
};
const find=selector=>document.querySelector(selector);
const $=selector=>{const el=find(selector);assert(el,'Missing control '+selector);return el;};
const refresh=()=>$('#refresh').onclick();
const errorVisible=()=>find('[data-desk-refresh-error]:not([hidden])');
const noAR=()=>assert(!find('[data-ar-command],#ar-select'),'stale AR commands or selector remained visible');
const hasAR=()=>{
  assert(find('[data-ar-command="ar_account_save"]'));
  assert($('#ar-select').textContent.includes('TEST PG account'));
};
const openAR=()=>{
  $('#global-nav [data-view="dataCenter"]').click();
  $('#nav [data-view="arLedger"]').click();
  assert.equal(document.body.dataset.view,'arLedger');
};
function switchTo(id){
  const el=$('#property');el.value=id;
  el.dispatchEvent(new window.Event('change',{bubbles:true}));
  assert.equal($('#property').value,id);
}
async function holdRefresh({unauthorized=false,canSave=true}={},during){
  const gate={received:Promise.withResolvers(),release:Promise.withResolvers(),unauthorized};
  nextGate=gate;
  const first=refresh();
  try{
    // The first request has already read the role. A later change cannot alter this snapshot.
    const observed=await Promise.race([gate.received.promise,first.then(()=>null)]);
    assert(observed,'Refresh finished before the held state response');
    assert.deepEqual(observed,{status:200,canSave});
    await during();
  }finally{
    gate.release.resolve();
    await first;
  }
}

async function signIn(account){
  const form=$('#login-dialog[open] #login-form');
  form.elements.username.value=account.username;
  form.elements.password.value=account.password;
  form.querySelector('button').click();
  for(let i=0;i<500&&!find('#property-dialog[open] [data-property]');i++)
    await new Promise(done=>setTimeout(done,20));
  $('[data-property="TEST-PG"]').click();
}

try{
  await import(new URL('../web/app.js?desk-refresh='+randomUUID(),import.meta.url).href);
  await signIn(login);
  $('#global-nav [data-view="calendar"]').click();
  $('[data-cal-tool="display"]').click();
  $('#display-form [name=defaultView]').value='dailyStays';
  $('#display-form .primary').click();
  $('#global-nav [data-view="dailyStays"]').click();
  assert(find('[data-daily-stays]'));
  openAR();hasAR();

  await holdRefresh({},async()=>{
    changeRole('viewer');
    await refresh();
    assert(!errorVisible());
    assert($('#staff-context').textContent.includes('viewer'));
    noAR();
  });
  noAR();
  assert.equal($('#property').value,pg);
  assert($('#staff-context').textContent.includes('viewer'));

  await holdRefresh({unauthorized:true,canSave:false},async()=>{
    changeRole(role);
    await refresh();
    hasAR();
  });
  assert(!find('#login-dialog[open]'),'a superseded 401 must not reopen sign-in');
  assert(!document.body.classList.contains('auth-pending'));
  assert(!errorVisible());
  hasAR();

  await holdRefresh({},async()=>{switchTo(kl);openAR();noAR();});
  assert.equal($('#property').value,kl,'refresh must keep the still-authorized property selected while loading');
  assert.equal(document.body.dataset.view,'arLedger');
  noAR();
  switchTo(pg);openAR();hasAR();

  // A delayed success must not clear a more recent failure or resurrect privileged UI.
  await holdRefresh({},async()=>{
    simulateTimeout=true;
    try{await refresh();}finally{simulateTimeout=false;}
    assert(errorVisible()?.textContent.trim(),'refresh failure should be explained');
    noAR();
  });
  assert(errorVisible()?.textContent.trim(),'refresh failure should be explained');
  assert(!$('#refresh').disabled&&!$('#refresh').hidden,'manual retry remains available');
  noAR();
  $('#language').value='en';
  $('#language').dispatchEvent(new window.Event('change',{bubbles:true}));
  assert(errorVisible(),'a local redraw cannot restore access after a failed refresh');
  noAR();
  await refresh();
  assert(!errorVisible(),'successful retry clears the refresh error');
  assert.equal($('#property').value,pg);
  hasAR();

  // Unlike the superseded 401 above, a current 401 must require authentication.
  await holdRefresh({unauthorized:true},async()=>{});
  assert(find('#login-dialog[open]'),'current 401 must reopen sign-in');
  assert(document.body.classList.contains('auth-pending'));
  noAR();

  // Account-level authority can change even when this property's role stays identical.
  const supervisor={username:'refresh-supervisor',password:randomUUID()};
  store.createUser({...supervisor,role:'admin',propertyIds});
  send({type:'member_save',username:supervisor.username,propertyRoles:{[pg]:role}});
  await signIn(supervisor);
  assert(find('#global-nav [data-view="calendar"]'),'the previous account must not set the new operator’s default');
  openAR();hasAR();
  $('#global-nav [data-view="customers"]').click();
  assert(find('[data-directory-save]'),'an administrator starts with directory controls');
  send({type:'member_save',username:supervisor.username,role:'viewer'});
  await holdRefresh({},async()=>{
    $('#choose-property').click();
    assert(find('#property-dialog[open]'));
  });
  assert(!find('[data-directory-save]'),'administrator forms must disappear after an account-level demotion');
  assert($('#session-label').textContent.includes('viewer'),'the account label must follow the refreshed role');
  assert(!find('#property-dialog[open]'),'a dialog opened under old grants must close');
  openAR();hasAR(); // The retained property-specific grant is still valid.
  send({type:'member_save',username:supervisor.username,propertyRoles:{[pg]:'viewer'}});
  await refresh();
  noAR();
  // No new notifications are required to retire access at an already open desk.
  assert.equal(typeof tick,'function');
  const count=reads;
  await tick();await tick();
  assert.equal(reads,count,'unchanged access and unread count do not reload an active desk');
  $('#global-nav [data-view="customers"]').click();
  $('#customer-query').value='PG-only synthetic query';
  $('#customer-query').dispatchEvent(new window.Event('change',{bubbles:true}));
  assert.equal($('#customer-query').value,'PG-only synthetic query');
  $('#choose-property').click();
  assert(find('#property-dialog[open]'));
  const member=()=>store.read(admin).members.find(m=>m.username===supervisor.username);
  send({type:'member_save',username:supervisor.username,expectedMemberVersion:member().memberVersion,removePropertyIds:[pg]});
  await tick();
  assert.equal(reads,count+1,'access alone triggers one fresh snapshot');
  assert(!find('#property-dialog[open]'));
  assert.equal($('#property').value,kl);
  assert(!find('#property option[value="TEST-PG"]'));
  assert.equal(document.body.dataset.view,'home');
  $('#global-nav [data-view="customers"]').click();
  assert.equal($('#customer-query').value,'','revoking a hotel must clear its current search');
  await tick();
  assert.equal(reads,count+1);
  // A role-definition edit can change the visible types with no new member event.
  const type=store.read(admin).resources.find(r=>r.id===kl+'-R1').roomTypeId;
  const r=send({type:'role_save',propertyId:kl,name:'Limited',actions:['checkin'],roomTypeIds:[type]});
  send({type:'member_save',propertyId:kl,username:supervisor.username,propertyRoles:{[kl]:r.id}});
  await tick();
  assert.equal(reads,count+2);
  const version=member().memberVersion;
  send({type:'role_save',propertyId:kl,roleId:r.id,name:'Limited',actions:['checkin'],roomTypeIds:[]});
  assert.equal(member().memberVersion,version);
  simulateTimeout=true;
  try{await tick();}finally{simulateTimeout=false;}
  assert(errorVisible(),'a known role change without a fresh snapshot must block stale actions');
  await refresh();
  assert(!errorVisible());
  assert.equal($('#property').value,kl);
  assert.deepEqual(store.read(admin).revisions,revisions,'desk reads must not change property data');
  assert.deepEqual(errors,[]);
  console.log('PASS desk refresh: reversed snapshots, stale/current 401, property switch, timeout, retry and account demotion');
}finally{
  global.setInterval=realInterval;global.fetch=realFetch;
  server.closeAllConnections();
  await new Promise(done=>server.close(done));
  store.close();window.close();
}
