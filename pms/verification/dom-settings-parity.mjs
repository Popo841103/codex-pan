// Optional in-process DOM verification. This does not operate a browser or the
// user's logged-in sessions. Supply an installed jsdom module path as argv[2].
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {randomUUID} from 'node:crypto';
import {Store} from '../server/store.js';
import {makeServer} from '../server/http.js';
if(!process.argv[2])throw Error('Supply the jsdom module path for this optional verification.');
const {JSDOM,VirtualConsole}=await import(pathToFileURL(resolve(process.argv[2])).href);
const store=new Store(':memory:');store.seedTestProperties();
const username='test-dom-'+randomUUID().slice(0,8),password=randomUUID();
const operator=store.createUser({username,password,role:'admin',propertyIds:['TEST-KL']});
const server=makeServer(store);await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const base=`http://127.0.0.1:${server.address().port}`,realFetch=fetch,errors=[];
let cookie='';
const dom=new JSDOM(readFileSync(new URL('../web/index.html',import.meta.url),'utf8'),{url:base+'/web/',runScripts:'outside-only',virtualConsole:new VirtualConsole().on('jsdomError',error=>errors.push(error))});
dom.window.HTMLDialogElement.prototype.showModal=function(){this.setAttribute('open','');};
dom.window.HTMLDialogElement.prototype.close=function(){this.removeAttribute('open');};
dom.window.confirm=()=>true;
global.window=dom.window;global.document=dom.window.document;global.FormData=dom.window.FormData;global.localStorage=dom.window.localStorage;
global.fetch=async(path,options={})=>{
  const response=await realFetch(new URL(path,base),{...options,signal:AbortSignal.timeout(8000),headers:{Origin:base,Cookie:cookie,...options.headers}});
  if(response.headers.has('set-cookie'))cookie=response.headers.get('set-cookie').split(';')[0];return response;
};
const $=selector=>{const node=document.querySelector(selector);assert(node,`Missing DOM control: ${selector}`);return node;};
const set=(selector,value)=>{const node=$(selector);if(node.type==='checkbox')node.checked=value;else node.value=value;node.dispatchEvent(new dom.window.Event('input',{bubbles:true}));node.dispatchEvent(new dom.window.Event('change',{bubbles:true}));};
const until=async(check,title)=>{for(let n=0;n<1000;n++){if(check())return;await new Promise(resolve=>setTimeout(resolve,10));}throw Error('Timed out: '+title+'; UI error: '+(document.querySelector('#reservation-error')?.textContent||'')+'; DOM errors: '+errors.map(e=>e.message).join('; '));};
try {
  const login=await fetch('/api/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username,password})});
  assert.equal(login.status,200);
  await import(new URL('../web/app.js?settings-parity='+randomUUID(),import.meta.url).href);
  $('[data-property="TEST-KL"]').click();
  const revision=()=>store.read(operator).revisions['TEST-KL'], initial=revision();
  const nav=view=>$('#nav [data-view="'+view+'"]').click();
  const tab=name=>$('[data-frontdesk-tab="'+name+'"]').click();
  const active=name=>assert.equal($('[data-frontdesk-tab="'+name+'"]').getAttribute('aria-selected'),'true');
  $('#global-nav [data-view="resourcesSettings"]').click();
  for(const [lang,title] of [['en','Front desk settings'],['ms','Tetapan kaunter'],['zh','前台设置']]){
    set('#language',lang);
    for(const [view,kind] of [['hourlySettings','hourly'],['mealSettings','meal'],['itemSettings','item']]){
      nav(view);
      assert($('details[open] [data-directory-save="'+kind+'"]'));
      assert.equal(document.querySelector('[data-customer-tag]'),null);
    }
    assert.equal($('#nav [data-view="operationsDisplay"]').textContent.trim(),title);
    nav('operationsDisplay');
    assert.equal(document.querySelectorAll('[data-frontdesk-tab]').length,5);
    tab('switches');
    active('switches');
    assert(!$('[data-rule="blockDirtyCheckin"]').closest('[hidden]'));
    assert($('#stay-default-times').closest('[hidden]'));
    $('[data-frontdesk-tab="switches"]').dispatchEvent(new window.KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true}));
    active('defaults');
    assert(!$('#stay-default-times').closest('[hidden]'));
    assert.equal($('[name=advanceMinutes]').disabled,true);
    assert(!$('[data-rule-number="lateCheckoutMinutes"]').closest('[hidden]'));
    for(const key of ['automation','direct']){
      tab(key);
      active(key);
      assert.equal($('[data-frontdesk-panel="'+key+'"]').querySelector('button,input,form,select'),null);
    }
    tab('shifts');
    assert(!$('#handover-mode').closest('[hidden]'));
    assert.equal(document.querySelector('#night-audit-run,#handover-run'),null);
    assert.equal($('#handover-mode').options.length,2);
    nav('roomGroupSettings');
    assert($('[data-add-room-group]'));
    assert.equal(document.querySelector('[data-layout-list="payments-enabled"],[name=advanceMinutes]'),null);
    nav('sortSettings');
    assert($('[data-layout-list="channels-enabled"]'));
    assert.equal(document.querySelector('[data-add-room-group],[name=advanceMinutes]'),null);
  }
  assert.equal(revision(),initial);
  const prefs=()=>store.read(operator).properties.find(p=>p.id==='TEST-KL').displayPreferences||{};
  const before=structuredClone(prefs());
  nav('roomGroupSettings');
  $('[data-add-room-group]').click();
  set('[data-group-name]','TEST group');
  const save=async(selector,offset,title)=>{
    const button=$(selector);
    button.click();
    await until(()=>!button.isConnected,title);
    assert.equal(revision(),initial+offset);
  };
  await save('#operations-display-form .primary',1,'Save property group');
  assert.equal($('[data-group-name]').value,'TEST group');
  assert.deepEqual({...prefs(),groups:undefined,groupOrder:undefined},{...before,groups:undefined,groupOrder:undefined});
  nav('sortSettings');
  $('[data-layout-list="payments-enabled"] [data-layout-toggle]').click();
  await save('#operations-display-form .primary',2,'Save ordering');
  assert($('[data-layout-list="payments-disabled"] [data-layout-toggle]'));
  assert.equal(prefs().groups[0].name,'TEST group');
  assert.deepEqual(prefs().advanceCard,before.advanceCard);
  nav('operationsDisplay');
  tab('defaults');
  set('[name=advanceEnabled]',true);
  set('[name=advanceMinutes]','45');
  await save('#operations-display-form .primary',3,'Save advance rule');
  assert.equal($('[name=advanceMinutes]').value,'45');
  active('defaults');
  assert.equal(prefs().groups[0].name,'TEST group');
  assert.equal(prefs().payments.filter(p=>!p.enabled).length,1);
  assert.equal(prefs().advanceCard.minutes,45);
  for(const key of ['channels','roomOrder','roomTypeOrder'])assert.deepEqual(prefs()[key],before[key]);
  tab('shifts');
  set('#handover-mode','shift_person');
  await save('#handover-mode-save',4,'Save shift mode');
  assert.equal(store.read(operator).properties.find(p=>p.id==='TEST-KL').handoverMode,'shift_person');
  active('shifts');
  assert.deepEqual(errors.map(e=>e.message),[]);
  console.log('Accommodation directory, front desk, shift and display setting navigation passed.');
}finally{
  global.fetch=realFetch;server.closeAllConnections();await new Promise(resolve=>server.close(resolve));store.close();dom.window.close();
}
