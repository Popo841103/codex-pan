// In-memory shared PMS only. No persistent users, browser profile or remote URLs.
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
const propertyId='TEST-KL';
const adminLogin={username:'test-room-admin',password:randomUUID()};
const deskLogin={username:'test-room-desk',password:randomUUID()};
const admin=store.createUser({...adminLogin,role:'admin',propertyIds:[propertyId]});
const server=makeServer(store);
await new Promise(done=>server.listen(0,'127.0.0.1',done));
const base=`http://127.0.0.1:${server.address().port}`,originalFetch=global.fetch;
const html=readFileSync(new URL('../web/index.html',import.meta.url),'utf8');
const revision=()=>store.read(admin).revisions[propertyId];
const send=command=>store.command(admin,{key:randomUUID(),expectedRevision:revision(),command:{propertyId,...command}});
const day=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kuala_Lumpur',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const tomorrow=new Date(Date.parse(day+'T00:00:00Z')+86400000).toISOString().slice(0,10);
const later=new Date(Date.parse(day+'T00:00:00Z')+2*86400000).toISOString().slice(0,10);
const resource=id=>store.read(admin).resources.find(r=>r.id===`${propertyId}-${id}`);
const room=resource('R1');
const hiddenBed=resource('B1');
const stay=(r,nightly)=>({
  productId:r.productId,roomTypeId:r.roomTypeId,gender:r.gender,resourceId:r.id,
  start:day,end:tomorrow,nightly,occupants:[{name:'TEST '+r.label,gender:r.gender}]
});
const reserve=(guest,stays)=>send({type:'create_reservation',guest,stays,bookingKind:'individual',
  source:'direct',mode:'reserve',autoAssign:false,reminders:[],date:day});

// Capture only the synthetic download content; no file is written.
async function exportCSV(window){
  const create=URL.createObjectURL;
  let csv;
  try{
    URL.createObjectURL=blob=>{csv=blob;return create(blob);};
    window.HTMLAnchorElement.prototype.click=function(){assert(this.download.endsWith('.csv'));};
    window.document.querySelector('[data-order-export]').click();
    assert(csv);
    return await csv.text();
  }finally{
    URL.createObjectURL=create;
  }
}

// Each sign-in uses a fresh DOM, local storage and synthetic session.
async function runAs(login,restricted,{parent,other,visible,roomId,bedId,roomId2}){
  const errors=[];
  const dom=new JSDOM(html,{url:base+'/web/',runScripts:'outside-only',
    virtualConsole:new VirtualConsole().on('jsdomError',error=>errors.push(error))});
  const {window}=dom;
  window.HTMLDialogElement.prototype.showModal=function(){this.setAttribute('open','');};
  window.HTMLDialogElement.prototype.close=function(){this.removeAttribute('open');};
  Object.assign(global,{window,document:window.document,FormData:window.FormData,localStorage:window.localStorage});
  let cookie='';
  global.fetch=async(path,options={})=>{
    const url=new URL(path,base);
    assert.equal(url.origin,base,'only the in-memory application is in scope');
    const response=await originalFetch(url,{...options,redirect:'error',signal:AbortSignal.timeout(8000),
      headers:{Origin:base,Cookie:cookie,...options.headers}});
    if(response.headers.has('set-cookie'))cookie=response.headers.get('set-cookie').split(';')[0];
    return response;
  };
  const $=selector=>{
    const node=document.querySelector(selector);
    assert(node,`Missing control ${selector}`);
    return node;
  };
  const count=selector=>document.querySelectorAll(selector).length;
  const filter=(key,value)=>{
    const node=$(`[data-finance-filter="${key}"]`);
    node.value=value;
    node.dispatchEvent(new window.Event('change',{bubbles:true}));
  };
  const report=name=>{
    $(`#nav [data-view="${name}"]`).click();
    filter('from',day);filter('to',day);
  };
  try{
    const signedIn=await fetch('/api/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(login)});
    assert.equal(signedIn.status,200);
    const session=await (await fetch('/api/session')).json();
    assert(session.user.allowedActionsByProperty[propertyId].includes('settle_reservation'));
    // Check the actual response too: UI filters alone cannot provide access control.
    const response=await fetch('/api/state');
    assert.equal(response.status,200);
    const data=await response.json();
    const full=data.reservations.find(r=>r.id===visible);
    assert.equal(full.stayIds.length,2);
    assert.equal(!!full.partialScope,false);
    const mixed=data.reservations.find(r=>r.id===parent);
    assert.deepEqual(mixed.stayIds,restricted?[roomId,roomId2]:[roomId,bedId,roomId2]);
    assert.equal(!!mixed.partialScope,restricted);
    assert.equal(data.reservations.some(r=>r.id===other),!restricted);
    assert.equal(data.orders.some(o=>o.id===bedId),!restricted);
    assert(data.audit.some(e=>e.type==='assign'&&e.orderId===roomId));
    assert.equal(data.audit.some(e=>e.type==='assign'&&e.orderId===bedId),!restricted);
    const audit=JSON.stringify(data.audit);
    for(const key of [bedId,other,'TEST hidden move'])assert.equal(audit.includes(key),!restricted);

    await import(new URL('../web/app.js?room-scope='+randomUUID(),import.meta.url).href);
    $(`[data-property="${propertyId}"]`).click();
    $('#global-nav [data-view="orders"]').click();
    assert.equal(count('#content [data-open-reservation]'),restricted?2:3);
    assert.equal($('#content').textContent.includes('TEST hidden parent'),!restricted);
    const csv=await exportCSV(window);
    assert.equal(csv.trim().split(/\r?\n/).length,restricted?5:7,'one header, one row per visible stay');
    assert(csv.includes(roomId)&&csv.includes(roomId2));
    for(const value of [bedId,'TEST hidden parent','73.25','42.50'])assert.equal(csv.includes(value),!restricted);
    // The exact same settlement grant remains available for a fully visible order.
    $(`#content [data-open-reservation="${visible}"]`).click();
    assert.equal(count('#utility-dialog[open] .stay-card'),2);
    assert.equal(count('#utility-dialog [data-limited-reservation]'),0);
    assert.equal(count('#utility-dialog #settle-reservation'),1);
    $('#utility-dialog').close();
    if(restricted){
      const notices=new Set();
      for(const language of ['en','ms','zh']){
        $('#language').value=language;
        $('#language').dispatchEvent(new window.Event('change',{bubbles:true}));
        $(`#content [data-open-reservation="${parent}"]`).click();
        const message=$('#utility-dialog[open] [data-limited-reservation]').textContent.trim();
        assert(message);
        notices.add(message);
        $('#utility-dialog').close();
      }
      assert.equal(notices.size,3,'scope notice is translated in all three languages');
    }
    $(`#content [data-open-reservation="${parent}"]`).click();
    assert.equal(count('#utility-dialog[open] .stay-card'),restricted?2:3);
    assert.equal(count('#utility-dialog [data-limited-reservation]'),restricted?1:0);
    assert.equal(count('#utility-dialog #settle-reservation'),restricted?0:1,'only a fully visible group can be settled together');
    assert.equal(count(`#utility-body [data-open-stay="${bedId}"]`),restricted?0:1);
    assert.match($('#utility-body .folio-grid').textContent,restricted?/175\.50/:/248\.75/);
    $(`#utility-body [data-open-stay="${roomId}"]`).click();
    assert.match($('#detail-dialog[open] #detail-panel').textContent,/TEST mixed parent/);
    $('#detail-tab-audit').click();
    assert.match($('#detail-panel').textContent,/test-room-admin/);
    $('#detail-close').click();

    $('#global-nav [data-view="dataCenter"]').click();
    report('roomCharge');
    assert.equal(count('#content [data-open-stay]'),restricted?2:4);
    assert.match($('[data-room-charge-totals]').textContent,restricted?/175\.50/:/291\.25/);
    assert.equal(count(`[data-finance-filter="roomTypeId"] option[value="${hiddenBed.roomTypeId}"]`),restricted?0:1);
    assert.equal($('#content').textContent.includes('TEST hidden parent'),!restricted);
    report('roomMovement');
    filter('movement','room_change');
    assert.equal(count('[data-movement-kind="room_change"]'),restricted?1:2);
    assert.equal($('#content').textContent.includes('TEST hidden move'),!restricted);
    assert.match($('#content').textContent,/TEST visible move/);
    $(`#content [data-open-stay="${roomId}"]`).click();
    $('#detail-tab-details').click();
    assert.match($('#detail-dialog[open] #detail-panel').textContent,/TEST mixed parent/);
    $('#detail-close').click();

    assert.deepEqual(errors,[]);
  }finally{
    global.fetch=originalFetch;
    dom.window.close();
  }
}

try{
  send({type:'business_date_init',date:day});
  const role=send({type:'role_save',name:'Rooms only',actions:['create','assign','settle_reservation'],roomTypeIds:[room.roomTypeId]});
  send({type:'member_save',...deskLogin,role:'viewer',propertyIds:[propertyId]});
  send({type:'member_save',username:deskLogin.username,propertyRoles:{[propertyId]:role.id}});
  const parent=reserve('TEST mixed parent',[stay(room,12500),stay(hiddenBed,7325),stay(resource('R3'),5050)]).id;
  const other=reserve('TEST hidden parent',[stay(resource('B3'),4250)]).id;
  const visible=reserve('TEST fully visible parent',[room,resource('R2')].map(r=>({
    ...stay(r,7000),start:tomorrow,end:later
  }))).id;
  const [roomId,bedId,roomId2]=store.read(admin).reservations.find(r=>r.id===parent).stayIds;
  send({type:'assign',orderId:roomId,resourceId:resource('R2').id,reason:'TEST visible move'});
  send({type:'assign',orderId:bedId,resourceId:resource('B2').id,reason:'TEST hidden move'});
  const before=revision();
  await runAs(adminLogin,false,{parent,other,visible,roomId,bedId,roomId2});
  await runAs(deskLogin,true,{parent,other,visible,roomId,bedId,roomId2});
  assert.equal(revision(),before,'viewing both sessions must not change the property');
  console.log('PASS shared room scope: mixed reservation, order CSV, stay details, charges, movements, audit and unrestricted admin');
}finally{
  server.closeAllConnections();
  await new Promise(done=>server.close(done));
  store.close();
}
