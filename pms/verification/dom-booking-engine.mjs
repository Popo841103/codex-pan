// Optional in-process DOM verification of the Booking Engine and iCal workspaces.
// This drives the same UI modules a browser loads; it does not operate a real browser,
// does not touch the user's logged-in sessions and does not execute SmartOrder.
// Supply an installed jsdom module path as argv[2].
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
const operator=store.createUser({username,password,role:'admin',propertyIds:['TEST-KL','TEST-PG']});
const server=makeServer(store);await new Promise(done=>server.listen(0,'127.0.0.1',done));
const base=`http://127.0.0.1:${server.address().port}`,realFetch=fetch,errors=[];
let cookie='';
const dom=new JSDOM(readFileSync(new URL('../web/index.html',import.meta.url),'utf8'),{url:base+'/web/',runScripts:'outside-only',virtualConsole:new VirtualConsole().on('jsdomError',error=>errors.push(error))});
dom.window.HTMLDialogElement.prototype.showModal=function(){this.setAttribute('open','');};
dom.window.HTMLDialogElement.prototype.close=function(){this.removeAttribute('open');};
dom.window.confirm=()=>true;
global.window=dom.window;global.document=dom.window.document;global.FormData=dom.window.FormData;global.localStorage=dom.window.localStorage;
const draftRequests=[];
let failNextDraft, holdDraftPost;
global.fetch=async(path,options={})=>{
  const url=new URL(path,base);
  assert.equal(url.origin,base);
  const method=options.method||'GET', draft=url.pathname==='/api/distribution-draft';
  if(draft){
    draftRequests.push(method);
    if(failNextDraft===method){
      failNextDraft=null;
      return Response.json({error:'unavailable'},{status:503});
    }
    if(method==='POST'&&holdDraftPost)await holdDraftPost.promise;
  }
  const response=await realFetch(url,{...options,signal:AbortSignal.timeout(8000),headers:{Origin:base,Cookie:cookie,...options.headers}});
  if(draft&&method==='POST')draftRequests.push('POST '+response.status);
  if(response.headers.has('set-cookie'))cookie=response.headers.get('set-cookie').split(';')[0];return response;
};
const $=selector=>{const node=document.querySelector(selector);assert(node,`Missing DOM control: ${selector}`);return node;};
const revision=()=>store.read(operator).revisions['TEST-KL'];

try {
  const send = command => store.command(operator,{key:randomUUID(),expectedRevision:revision(),command:{propertyId:'TEST-KL',...command}});
  const type = store.read(operator).roomTypes.find(row => row.propertyId === 'TEST-KL');
  for(const code of ['TEST','WK'])send({type:'rate_plan_save',code,name:'Synthetic Test Plan',roomTypeIds:[type.id]});
  const change = (selector, value) => {
    const control = $(selector);
    control.value = value;
    control.dispatchEvent(new dom.window.Event('change',{bubbles:true}));
  };
  const click = (command, key = '') => $(`[data-distribution="${command}"][data-key="${key}"]`).click();
  async function waitFor(condition) {
    for (let attempt = 0; attempt < 100; attempt++) {
      if (condition()) return;
      await new Promise(resolve=>setTimeout(resolve,20));
    }
    assert.fail('Timed out waiting for the distribution workspace');
  }
  const ready = selector => waitFor(() => document.querySelector(selector));
  async function submit(selector, invalid = false) {
    const form = $(selector);
    form.dispatchEvent(new dom.window.Event('submit',{bubbles:true,cancelable:true}));
    await waitFor(() => invalid ? $('#utility-error').textContent :
      selector === '[data-distribution-dialog]' ? !$('#utility-dialog').open : !form.isConnected);
  }

  const login=await fetch('/api/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username,password})});
  assert.equal(login.status,200);
  assert.equal((await fetch('/web/distribution-ui.js')).status,200);
  await import(new URL('../web/app.js?booking-engine='+randomUUID(),import.meta.url).href);
  $('[data-property="TEST-KL"]').click();
  $('#global-nav [data-view="channels"]').click();
  $('#nav [data-view="bookingEngineSetup"]').click();
  click('property','TEST-KL');
  await ready('[data-distribution=site]');
  assert.equal(document.querySelectorAll('[data-distribution="site"]').length,4);
  click('site','bookingEngineSetup');
  $('[data-distribution-site] [name=enabled]').checked = true;
  await submit('[data-distribution-site]');
  assert.equal($('[data-distribution-site] [name=enabled]').checked,true);
  assert.ok($('[data-booking-preparation]'));
  click('tab','seo');
  click('seo','bookingEngineSetup');
  $('[data-distribution-dialog] textarea').value = '<script>window.distributionFixture = true</script>';
  await submit('[data-distribution-dialog]');
  assert.match($('.distribution-code').textContent,/<script>/);
  assert.equal($('.distribution-code').querySelector('script'),null);
  click('tab','settings');
  click('compare');
  $('[data-distribution-dialog] [name=enabled]').checked = true;
  await submit('[data-distribution-dialog]');
  assert.match($('.distribution-panel').textContent,/1.3/);
  click('tab','fees');
  change('#language','en');
  await ready('[data-distribution=fee]');
  assert.match($('.distribution-panel').textContent,/No test taxes or fees yet/);
  click('fee');
  $('[data-distribution-dialog] [name=name]').value = 'Synthetic fee';
  $('[data-distribution-dialog] [name=value]').value = '10';
  await submit('[data-distribution-dialog]');
  assert.match($('.distribution-panel').textContent,/Synthetic fee/);
  click('tab','roomRates');
  click('price',type.id);
  $('[data-distribution-dialog] [name=price]').value = '129.00';
  await submit('[data-distribution-dialog]');
  assert.match($('.distribution-panel').textContent,/129.00/);
  const labels=[...document.querySelectorAll('[data-listing]')].map(n=>n.closest('label').textContent);
  assert.equal(labels.length,2);
  for(const code of ['TEST','WK'])assert(labels.some(l=>l.includes('Synthetic Test Plan')&&l.includes(code)));
  $('[data-listing]').click();
  click('batchSites');
  $('[data-distribution-dialog] [name=listed]').checked = true;
  await submit('[data-distribution-dialog]');
  assert.match($('.distribution-panel tbody').textContent,/Booking Engine/);
  click('tab','builder');
  $('[data-distribution-builder] [name=title]').value = 'Synthetic preview';
  click('device','mobile');
  assert.equal($('[data-distribution-title]').textContent,'Synthetic preview');
  await submit('[data-distribution-builder]');
  click('preview');
  assert.equal($('[data-distribution-builder]').hidden,true);
  $('#nav [data-view="bookingPayments"]').click();
  assert.equal(document.querySelectorAll('.distribution-panel tbody tr').length,4);
  assert.match($('.distribution-panel').textContent,/Not connected/);
  assert.equal($('.distribution-panel').querySelector('form,button'),null);
  $('#nav [data-view="icalWorkspace"]').click();
  await ready('[data-distribution=calendar]');
  assert.match($('.distribution-empty').textContent,/No import links yet/);
  assert.equal($('[data-distribution=addImport]').disabled,true);
  const before = revision();
  click('calendar','exportCal');
  assert.match($('.distribution-empty').textContent,/No export links yet/);
  click('generate');
  $('[data-distribution-dialog] [name=rooms]').checked = true;
  await submit('[data-distribution-dialog]');
  const link = $('.distribution-panel tbody code').textContent;
  assert.match(link,/\/web\/test-ical\/TEST-KL\//);
  assert.equal((await fetch(link)).status,404);
  click('generate');
  $('[data-distribution-dialog] [name=rooms]').checked = true;
  await submit('[data-distribution-dialog]');
  assert.equal(document.querySelectorAll('.distribution-panel tbody tr').length,1);
  change('#language','ms');
  await ready('[data-distribution=deleteCal]');
  assert.match($('.distribution-panel').textContent,/Padam Draf/);
  change('#language','zh');
  await ready('[data-distribution=deleteCal]');
  assert.match($('.distribution-panel').textContent,/删除草稿/);
  assert.equal(revision(),before,'distribution draft actions preserve the property state revision');
  send({type:'channel_source_save',sourceId:'traveloka',name:'Traveloka Test Source',active:true,reason:'Synthetic fixture'});
  click('calendar','importCal');
  $('#refresh').click();
  await ready('[data-distribution=addImport]:enabled');
  click('addImport');
  const importForm = $('[data-distribution-dialog]');
  importForm.elements.roomId.selectedIndex = 1;
  importForm.elements.sourceId.value = 'traveloka';
  importForm.elements.url.value = 'http://calendar.test/room.ics';
  await submit('[data-distribution-dialog]',true);
  assert.ok($('#utility-error').textContent);
  importForm.elements.url.value = 'https://calendar.test/room.ics';
  await submit('[data-distribution-dialog]');
  assert.match($('.distribution-panel tbody').textContent,/calendar.test/);
  $('#nav [data-view="bookingEngineSetup"]').click();
  click('property','TEST-PG');
  await ready('[data-distribution=site]');
  click('tab','fees');
  assert.doesNotMatch($('.distribution-panel').textContent,/Synthetic fee/);
  $('#nav [data-view="icalWorkspace"]').click();
  await ready('[data-distribution=calendar]');
  assert.doesNotMatch($('.distribution-panel').textContent,/calendar.test/);
  assert.equal(localStorage.getItem('jovian.distribution.v1:' + JSON.stringify([operator.id,'TEST-KL'])),null);
  $('#nav [data-view="bookingEngineSetup"]').click();
  click('property','TEST-KL');
  await ready('[data-distribution=site]');
  click('tab','fees');
  assert.match($('.distribution-panel').textContent,/Synthetic fee/);

  // Pause the actual write until after a remount. An early GET would read the old draft.
  click('tab','siteSetup');
  click('site','bookingEngineSetup');
  const site='[data-distribution-site]', form=$(site);
  assert.equal(form.elements.enabled.checked,true);
  form.elements.chat.click();
  draftRequests.length=0;
  holdDraftPost=Promise.withResolvers();
  form.requestSubmit();
  await waitFor(()=>draftRequests.includes('POST'));
  for(const field of [form.elements.enabled,form.elements.chat,form.querySelector('button')]){
    assert(field.matches(':disabled'),'Draft controls must be locked during save');
  }
  form.elements.chat.click();
  assert.equal(form.elements.chat.checked,true);
  $('#collapse-navigation').click();
  assert.equal($(site),form,'Collapsing navigation must preserve the active form');
  assert.equal(form.elements.chat.checked,true);
  change('#language','en');
  assert.equal(form.isConnected,false);
  assert.deepEqual(draftRequests,['POST']);
  holdDraftPost.resolve();
  holdDraftPost=null;
  await ready(site);
  assert.deepEqual(draftRequests,['POST','POST 200','GET']);
  assert.equal($(site).elements.chat.checked,true);

  draftRequests.length=0;
  failNextDraft='POST';
  const retryForm=$(site);
  retryForm.elements.enabled.click();
  retryForm.requestSubmit();
  await waitFor(()=>/Unable to save/.test($('[data-distribution-status]').textContent));
  assert.equal($(site),retryForm);
  assert.equal(retryForm.querySelector(':disabled'),null);
  assert.equal(retryForm.elements.enabled.checked,false);
  assert.equal(retryForm.elements.chat.checked,true);
  retryForm.elements.chat.click();
  assert.equal(retryForm.elements.chat.checked,false);
  assert.deepEqual(draftRequests,['POST']);
  retryForm.querySelector('button').click();
  await waitFor(()=>!retryForm.isConnected);
  assert.deepEqual(draftRequests,['POST','POST','POST 200']);

  draftRequests.length=0;
  failNextDraft='GET';
  change('#language','ms');
  await ready('[data-distribution=retry]');
  assert.equal(document.querySelector(site),null);
  assert.deepEqual(draftRequests,['GET']);
  $('[data-distribution=retry]').click();
  await ready(site);
  assert.deepEqual(draftRequests,['GET','GET']);
  assert.equal($(site).elements.enabled.checked,false);
  assert.equal($(site).elements.chat.checked,false);
  assert.equal(errors.length,0);
  console.log('Booking Engine and iCal DOM passed with synthetic fixtures');

}finally {
  global.fetch=realFetch;server.closeAllConnections();await new Promise(resolve=>server.close(resolve));store.close();dom.window.close();
}
