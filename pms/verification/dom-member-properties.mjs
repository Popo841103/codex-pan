// node pms/verification/dom-member-properties.mjs <jsdom/lib/api.js>
// Real team form handlers and an in-memory Store. No browser sessions or network.
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {Store} from '../server/store.js';

if(!process.argv[2])throw Error('Supply the jsdom module path.');
const {JSDOM,VirtualConsole}=await import(pathToFileURL(process.argv[2]).href);
const store=new Store(':memory:');
store.seedTestProperties();
const kl='TEST-KL',pg='TEST-PG',both=[kl,pg];
const account=(username,role,propertyIds=both)=>store.createUser({username,role,propertyIds,password:randomUUID()});
const owner=account('TEST-owner','admin'),manager=account('TEST-manager','admin');
const staff=account('TEST-employee','viewer'),remote=account('TEST-remote','viewer',[pg]);
const read=()=>store.read(owner);
const member=(user=staff)=>read().members.find(m=>m.id===user.id);
const save=(fields,propertyId=kl)=>store.command(owner,{key:randomUUID(),expectedRevision:read().revisions[propertyId],
  command:{type:'member_save',propertyId,username:staff.username,...fields}});
save({propertyRoles:{[kl]:'operations',[pg]:'finance'}});
save({type:'member_permission_save',actions:['clean']});
save({type:'member_permission_save',actions:['memo_save']},pg);
const initial=read();

const errors=[],prompts=[],requests=[],realFetch=globalThis.fetch;
let accept=false,stateReads=0;
const {window}=new JSDOM(readFileSync(new URL('../web/index.html',import.meta.url),'utf8'),{
  url:'https://test.invalid/web/',runScripts:'outside-only',virtualConsole:new VirtualConsole().on('jsdomError',e=>errors.push(e))
});
window.HTMLDialogElement.prototype.showModal=function(){this.open=true;};
window.HTMLDialogElement.prototype.close=function(){this.open=false;};
window.confirm=text=>{prompts.push(text);return accept;};
Object.assign(globalThis,{window,document:window.document,FormData:window.FormData,localStorage:window.localStorage,
  location:window.location,history:window.history,confirm:window.confirm});
globalThis.fetch=async(path,options={})=>{
  if(path==='/api/mode')return Response.json({mode:'shared-development'});
  if(path==='/api/session')return Response.json({user:store.publicUser(manager)});
  if(path==='/api/state'){stateReads++;return Response.json(store.read(manager));}
  if(path==='/api/commands'){
    const envelope=JSON.parse(options.body);
    const event={command:envelope.command};
    requests.push(event);
    try{
      event.saved=store.command(manager,envelope);
      return Response.json(event.saved);
    }catch(e){
      if(!e.status)throw e;
      event.error=e.message;
      event.status=e.status;
      return Response.json({error:e.message},{status:e.status});
    }
  }
  return Response.json({},{status:404});
};

const get=selector=>{const element=document.querySelector(selector);assert(element,selector);return element;};
const selector=user=>'form[data-member-scope="'+user.username+'"]';
const form=()=>get(selector(staff));
const boxes=()=>[...form().querySelectorAll('input[name=properties]')];
const selected=()=>boxes().filter(b=>b.checked).map(b=>b.value).sort();
const choose=(propertyId,checked)=>{
  const panel=form().closest('details');
  if(panel&&!panel.open)panel.querySelector('summary').click();
  const input=boxes().find(b=>b.value===propertyId);
  assert(input&&!input.disabled,'expected editable property '+propertyId);
  if(input.checked!==checked)input.click();
  assert.equal(input.checked,checked);
};
async function submit(confirmed){
  accept=confirmed;
  const before=requests.length;
  const button=form().querySelector('button[type=submit]');
  assert(button&&!button.disabled,'expected enabled property submission');
  button.click();
  // The stub resolves both the write and any resulting state refresh in process.
  await new Promise(resolve=>setTimeout(resolve,0));
  assert.equal(requests.length,before+Number(confirmed));
  if(!confirmed)return;
  const event=requests[before];
  assert.equal(event.command.type,'member_save');
  assert.equal(event.command.propertyId,kl);
  assert.equal(event.command.username,staff.username);
  return event;
}
try{
  await import('../web/app.js');
  get('[data-property="TEST-KL"]').click();
  get('#global-nav [data-view=resourcesSettings]').click();
  get('#nav [data-view=teamAccess]').click();
  assert.deepEqual(selected(),both);
  assert(!document.querySelector(selector(manager)),'the manager cannot change their own membership here');

  // Removing every property is refused before prompting or writing.
  choose(kl,false);
  choose(pg,false);
  await submit(false);
  assert.equal(prompts.length,0);
  assert.match(get('#message').textContent,/至少保留一家门店|Keep at least one property|Kekalkan sekurang-kurangnya satu premis/);
  assert.deepEqual(read(),initial);
  choose(kl,true);

  // Cancelling must not post even an otherwise valid revocation.
  choose(pg,false);
  const promptCount=prompts.length;
  await submit(false);
  assert.equal(prompts.length,promptCount+1);
  assert(prompts.at(-1).includes(staff.username)&&prompts.at(-1).includes(pg)&&!prompts.at(-1).includes(kl));
  assert.deepEqual(read(),initial);

  // The second manager edits a different field while the first form stays open.
  choose(pg,false);
  const oldForm=form(),oldVersion=member().memberVersion;
  save({propertyRoles:{[kl]:'viewer'}});
  const updated=read(),seen=stateReads;
  const stale=await submit(true);
  assert.equal(stale.command.expectedMemberVersion,oldVersion);
  assert.deepEqual(stale.command.removePropertyIds,[pg]);
  assert.equal(stale.status,409);
  assert.equal(stale.error,'member_stale');
  assert.match(get('#message').textContent,/成员权限已变更|Member access changed|Akses ahli berubah/);
  assert.deepEqual(read(),updated);
  assert(stateReads>seen&&!oldForm.isConnected,'the conflict must reload current membership');
  assert.deepEqual(selected(),both);
  assert.equal(get('[data-member-property-role="'+staff.username+'"]').value,'viewer');

  // Review again against the new version. Keep KL's role and individual grant intact.
  const current=member();
  choose(pg,false);
  const removed=await submit(true);
  assert.equal(removed.command.expectedMemberVersion,current.memberVersion);
  assert.deepEqual(removed.command.removePropertyIds,[pg]);
  assert(removed.saved);
  assert.deepEqual(selected(),[kl]);
  assert.deepEqual(member().propertyRoles,{[kl]:'viewer'});
  assert.deepEqual(member().extraPermissions,{[kl]:['clean']});
  assert.deepEqual(store.read(staff).deskAccess.propertyIds,[kl]);
  assert.deepEqual(store.permissionsFor(staff,pg),[]);
  const audit=read().memberAudit.filter(r=>r.id===removed.saved.id);
  assert.equal(audit.length,1);
  assert.deepEqual(audit[0].removedPropertyIds,[pg]);
  assert.deepEqual(audit[0].previous.extraPermissions[pg],['memo_save']);

  // Re-adding PG must not restore either its former role or its extra actions.
  const readdVersion=member().memberVersion;
  choose(pg,true);
  const added=await submit(true);
  assert.equal(added.command.expectedMemberVersion,readdVersion);
  assert(added.saved);
  assert.deepEqual(added.command.propertyIds,[pg]);
  assert.equal(added.command.removePropertyIds,undefined);
  assert.deepEqual(selected(),both);
  assert.deepEqual(member().propertyRoles,{[kl]:'viewer'});
  assert.deepEqual(member().extraPermissions,{[kl]:['clean']});
  assert.deepEqual(store.permissionsFor(staff,pg),store.actionsFor('viewer'));

  // A manager whose scope is narrowed to KL cannot edit a two-property account's scope.
  save({username:manager.username,removePropertyIds:[pg],expectedMemberVersion:member(manager).memberVersion});
  await get('#refresh').onclick();
  const limited=store.read(manager);
  assert.deepEqual(limited.deskAccess.propertyIds,[kl]);
  assert.equal(limited.members.find(m=>m.id===staff.id).accountEditable,false);
  assert(!document.querySelector(selector(staff)+' button[type=submit]:enabled'));
  assert(!get('#content').textContent.includes(remote.username));
  assert(!get('#content').textContent.includes(pg));
  const after=read();
  for(const field of ['revisions','orders','audit','rateChanges','arEvents','handovers'])
    assert.deepEqual(after[field],initial[field],field);
  assert.deepEqual(errors,[]);
  console.log('Member properties passed: cancelled removal, stale manager refresh, explicit revoke, clean regrant, scoped manager.');
}finally{
  globalThis.fetch=realFetch;
  window.close();
  store.close();
}
