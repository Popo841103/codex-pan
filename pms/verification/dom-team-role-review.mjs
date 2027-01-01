// Real form handlers + an in-memory Store. All API calls are handled in process.
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {Store} from '../server/store.js';

const {JSDOM,VirtualConsole}=await import(pathToFileURL(resolve(process.argv[2])).href);
const store=new Store(':memory:');
store.seedTestProperties();
const kl='TEST-KL',pg='TEST-PG',both=[kl,pg];
const account=(username,role,propertyIds=both)=>store.createUser({username,password:randomUUID(),role,propertyIds});
const owner=account('test-owner','admin'),actor=account('test-team','admin'),staff=account('test-staff','viewer');
const remote=account('test-other','viewer',[pg]);
const snapshot=()=>store.read(owner),member=u=>snapshot().members.find(m=>m.id===u.id);
const role=id=>snapshot().roles.find(r=>r.id===id);
const save=(type,fields,propertyId=kl)=>store.command(owner,{key:randomUUID(),expectedRevision:snapshot().revisions[propertyId],command:{propertyId,type,...fields}});
const type=id=>snapshot().resources.find(r=>r.id===id).roomTypeId;
const room=type(kl+'-R1'),bed=type(kl+'-B25');
const limited=save('role_save',{name:'TEST room',actions:['checkin'],roomTypeIds:[room]}).id;
const alternate=save('role_save',{name:'TEST local',actions:['memo_save'],roomTypeIds:[room]}).id;
const elsewhere=save('role_save',{name:'TEST other property',actions:['clean']},pg).id;
save('member_save',{username:staff.username,propertyRoles:{[kl]:limited,[pg]:elsewhere}});
save('member_permission_save',{username:staff.username,actions:['memo_save']});
save('member_permission_save',{username:staff.username,actions:['clean']},pg);

const failures=[],errors=[],results=[],originalFetch=globalThis.fetch;
const {window}=new JSDOM(readFileSync(new URL('../web/index.html',import.meta.url),'utf8'),{
  url:'https://test.invalid/web/',runScripts:'outside-only',virtualConsole:new VirtualConsole().on('jsdomError',e=>errors.push(e))});
window.HTMLDialogElement.prototype.showModal=function(){this.open=true;};
window.HTMLDialogElement.prototype.close=function(){this.open=false;};
Object.assign(globalThis,{window,document:window.document,localStorage:window.localStorage,FormData:window.FormData,location:window.location,history:window.history});
globalThis.fetch=async(path,options={})=>{
  if(path==='/api/mode')return Response.json({mode:'shared-development'});
  if(path==='/api/session')return Response.json({user:store.publicUser(actor)});
  if(path==='/api/state')return Response.json(store.read(actor));
  if(path==='/api/commands'){
    const envelope=JSON.parse(options.body);
    assert.equal(envelope.command.propertyId,kl);
    try{
      const response=store.command(actor,envelope);results.push('saved');return Response.json(response);
    }catch(e){
      if(!e.status)throw e;
      results.push(e.message);return Response.json({error:e.message},{status:e.status});
    }
  }
  return Response.json({},{status:404});
};
const get=selector=>{const n=document.querySelector(selector);assert(n,selector);return n;};
const expect=(ok,message)=>{if(!ok)failures.push(message);};
const checkOther=()=>{
  assert.equal(member(staff).propertyRoles[pg],elsewhere);
  assert.deepEqual(member(staff).extraPermissions[pg],['clean']);
  assert.equal(member(staff).role,'viewer');
};
async function submit(button){
  const before=results.length;
  button.click();
  // Even failed commands finish the form handler before the next event turn.
  await new Promise(resolve=>setTimeout(resolve,0));
  return results[before]||'no request';
}
const refresh=async()=>{await get('#refresh').onclick();assert.equal(document.body.dataset.view,'teamAccess');};
const roleForm=id=>document.querySelector('[data-role-form="'+id+'"]');
const grantForm=()=>get('[data-perms-form="'+staff.username+'"]');
const propertyChoice=()=>get('[data-member-property-role="'+staff.username+'"]');
const apply=()=>get('[data-member-apply="'+staff.username+'"]');
const setLanguage=lang=>{
  const picker=get('#language');picker.value=lang;picker.dispatchEvent(new window.Event('change',{bubbles:true}));
};
try{
  await import('../web/app.js');
  for(let i=0;i<250&&!document.querySelector('[data-property="TEST-KL"]');i++)await new Promise(r=>setTimeout(r,10));
  get('[data-property="TEST-KL"]').click();
  get('#global-nav [data-view=resourcesSettings]').click();
  get('#nav [data-view=teamAccess]').click();

  for(const lang of ['zh','en','ms']){
    setLanguage(lang);
    const labels={
      zh:['保存门店权限','保存成员','保存角色','保存附加权限'],
      en:['Save property access','Save member','Save role','Save extra permissions'],
      ms:['Simpan akses premis','Simpan ahli','Simpan peranan','Simpan kebenaran tambahan']
    };
    assert.deepEqual([get('[data-member-scope="'+staff.username+'"] button'),apply(),
      roleForm(limited).querySelector('button.primary'),grantForm().querySelector('button.primary')].map(b=>b.textContent.trim()),labels[lang]);
    const accountRole=get('[data-member-role="'+staff.username+'"]');
    expect(![...accountRole.options].some(o=>o.value===limited),'custom role offered as account-wide role ('+lang+')');
    assert.equal(propertyChoice().value,limited);
    assert(![...propertyChoice().options].some(o=>o.value===elsewhere));
    const outside=document.querySelector('[data-member-property-role="'+remote.username+'"]');
    expect(!outside||outside.disabled,'property role editable without membership ('+lang+')');
    assert.deepEqual(new FormData(grantForm()).getAll('actions'),['memo_save']);
    assert.deepEqual(new FormData(roleForm(limited)).getAll('roomTypes'),[room]);
    assert.deepEqual(new FormData(roleForm(limited)).getAll('actions'),['checkin']);
  }
  roleForm(limited).elements.name.value='TEST rename';
  assert.equal(await submit(roleForm(limited).querySelector('button.primary')),'saved');
  assert.deepEqual(role(limited).roomTypeIds,[room]);
  assert.deepEqual(role(limited).actions,['checkin']);
  checkOther();

  // This manager can change property overrides and extras, not account-wide fields or role definitions.
  const grantManager=save('role_save',{name:'TEST grants',actions:['member_save','member_permission_save','memo_save','edit']}).id;
  save('member_save',{username:actor.username,role:'viewer',propertyRoles:{[kl]:grantManager}});
  await refresh();
  assert(!document.querySelector('#role-new'));
  const original=grantForm().querySelector('[value=memo_save]');
  expect(original.checked&&!original.disabled,'existing extra action is disabled without role_save');
  const same=await submit(grantForm().querySelector('button.primary'));
  expect(same==='saved'&&member(staff).extraPermissions[kl]?.includes('memo_save'),'unchanged grant save drops current grant ('+same+')');
  const edit=grantForm().querySelector('[value=edit]');
  if(!edit.checked)edit.click();
  const extra=await submit(grantForm().querySelector('button.primary'));
  expect(extra==='saved'&&JSON.stringify(member(staff).extraPermissions[kl])===JSON.stringify(['edit','memo_save']),'manager cannot add one grant without losing the original ('+extra+')');
  propertyChoice().value=alternate;
  const result=await submit(apply());
  expect(result==='saved'&&member(staff).propertyRoles[kl]===alternate,'property-only role assignment failed ('+result+')');
  checkOther();

  // A room-limited editor may not widen a hidden scope by merely changing a name.
  const scopedManager=save('role_save',{name:'TEST beds',actions:['member_save','role_save'],roomTypeIds:[bed]}).id;
  save('member_save',{username:actor.username,propertyRoles:{[kl]:scopedManager}});
  await refresh();
  assert(!store.read(actor).roomTypes.some(t=>t.id===room));
  const hidden=roleForm(limited);
  if(hidden&&!hidden.querySelector('button.primary').disabled){
    hidden.elements.name.value='TEST no scope change';
    await submit(hidden.querySelector('button.primary'));
  }
  expect(role(limited).roomTypeIds.length===1&&role(limited).roomTypeIds[0]===room,'rename with hidden room scope changes the role to all room types');
  checkOther();
  assert.deepEqual(errors,[]);
  assert.deepEqual(failures,[]);
  console.log('PASS team role DOM: scoped rename, account and property roles, delegated grants and independent property state');
}finally{globalThis.fetch=originalFetch;window.close();store.close();}
