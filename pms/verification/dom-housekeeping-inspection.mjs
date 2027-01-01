// Only the transport is substituted. Every write goes through an isolated in-memory store.
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {Store} from '../server/store.js';

if(!process.argv[2])throw Error('Supply the jsdom module path.');
const {JSDOM,VirtualConsole}=await import(pathToFileURL(resolve(process.argv[2])).href);
const store=new Store(':memory:');
store.seedTestProperties();
const kl='TEST-KL',pg='TEST-PG',r1=kl+'-R1',r2=kl+'-R2',bed=kl+'-B1';
const user=role=>store.createUser({username:'inspect-'+role,password:randomUUID(),role,propertyIds:[kl,pg]});
const admin=user('admin'),staff=user('operations'),read=()=>store.read(admin);
function add(propertyId,name,roomTypeId=''){
  return store.command(admin,{key:randomUUID(),expectedRevision:read().revisions[propertyId],
    command:{type:'directory_entry_save',kind:'inspectionItem',propertyId,name,roomTypeId,active:true}}).id;
}
const common=add(kl,'TEST floor'),linen=add(kl,'TEST linen',kl+'-legacy-room-any');
const bunk=add(kl,'TEST bunk',kl+'-legacy-bed-female'),other=add(pg,'TEST linen',pg+'-legacy-room-any');
const before=read(),errors=[],realFetch=global.fetch;
const dom=new JSDOM(readFileSync(new URL('../web/index.html',import.meta.url),'utf8'),{
  url:'https://synthetic.invalid/web/',runScripts:'outside-only',virtualConsole:new VirtualConsole().on('jsdomError',e=>errors.push(e))});
const {window}=dom;
window.HTMLDialogElement.prototype.showModal=function(){this.setAttribute('open','');};
window.HTMLDialogElement.prototype.close=function(){this.removeAttribute('open');};
Object.assign(global,{window,document:window.document,FormData:window.FormData,localStorage:window.localStorage});
global.fetch=async(path,options={})=>{
  if(path==='/api/mode')return Response.json({mode:'shared-development'});
  if(path==='/api/session')return Response.json({user:store.publicUser(staff)});
  if(path==='/api/state'){
    const state=store.read(staff);
    // Include another property's R01 first with an overlapping local id. The
    // current property's checklist must be used for display and submission.
    state.resources.unshift({...state.resources.find(r=>r.id===pg+'-R1'),id:r1});
    return Response.json(state);
  }
  assert.equal(path,'/api/commands');
  const request=JSON.parse(options.body);
  assert.equal(request.command.type,'inspection_record');
  try{return Response.json(store.command(staff,request));}
  catch(e){return Response.json({error:e.message},{status:e.status});}
};
const $=selector=>{const el=document.querySelector(selector);assert(el,selector);return el;};
const form=()=>$('[data-operations-command=inspection_record]');
const item=id=>$('[data-inspection-item="'+id+'"]');
const choose=(el,value)=>{
  el.value=value;assert.equal(el.value,value);
  el.dispatchEvent(new window.Event('change',{bubbles:true}));
};
const room=id=>choose(form().elements.resourceId,id);
const blank=()=>{
  assert.equal(form().elements.note.value,'','new room inherited inspection note');
  assert.equal(form().querySelectorAll('[data-inspection-item]:checked').length,0,'new room inherited checks');
};
try{
  await import('../web/app.js');
  $('[data-property="TEST-KL"]').click();
  $('#global-nav [data-view=customers]').click();
  for(const lang of ['zh','en','ms']){
    choose($('#language'),lang);
    room(r1);
    assert(!item(linen).disabled&&item(bunk).disabled);
    item(common).click();item(linen).click();form().elements.note.value='TEST R01 only';
    room(r2);blank();
    item(common).click();item(linen).click();form().elements.note.value='TEST R02 only';
    room(bed);blank();
    assert(item(linen).disabled&&!item(bunk).disabled);
    item(bunk).click();room(r1);blank();
  }
  item(linen).click();form().elements.note.value='TEST KL only';
  choose($('#property'),pg);
  $('#global-nav [data-view=customers]').click();
  blank();
  assert(!item(other).disabled&&!document.querySelector('[data-inspection-item="'+linen+'"]'));
  item(other).click();form().elements.note.value='TEST PG only';
  choose($('#property'),kl);
  $('#global-nav [data-view=customers]').click();
  room(r1);blank();
  assert.deepEqual(read(),before);
  item(linen).click();form().elements.note.value='TEST rechecked R01';
  const submitted=form();
  submitted.requestSubmit();
  for(let i=0;i<100&&submitted.isConnected&&!submitted.querySelector('output').textContent;i++)
    await new Promise(done=>setTimeout(done,10));
  assert(!submitted.isConnected,submitted.querySelector('output').textContent||'Inspection did not refresh');
  const after=read(),checks=after.operationsHistory.filter(r=>r.type==='inspection_record');
  assert.equal(checks.length,1);
  assert.equal(checks[0].propertyId,kl);assert.equal(checks[0].resourceId,r1);
  assert.equal(checks[0].note,'TEST rechecked R01');
  assert.deepEqual(checks[0].results.map(x=>[x.itemId,x.passed]),[[common,false],[linen,true]]);
  assert.equal(after.revisions[pg],before.revisions[pg]);
  assert.deepEqual(after.resources,before.resources);
  assert.deepEqual(errors,[]);
  console.log('PASS inspection room change, three locales, shared staff, property-specific checklist and saved results');
}finally{
  global.fetch=realFetch;window.close();store.close();
}
