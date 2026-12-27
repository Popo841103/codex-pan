// In-process DOM and real HTTP/SQLite. OTA responses are explicitly synthetic.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {randomBytes,randomUUID} from 'node:crypto';
import {Store} from '../server/store.js';
import {makeServer} from '../server/http.js';
import {NobedsMessages} from '../server/nobeds-messages.js';
const {JSDOM,VirtualConsole}=await import(pathToFileURL(resolve(process.argv[2])).href);
const upstream=[],adapter=new NobedsMessages({'TEST-KL':{hotelId:47,token:'TEST-ONLY-NOT-A-CREDENTIAL',channels:['booking','airbnb'],sendEnabled:true}},async(url,options)=>{upstream.push({method:options.method,path:url.pathname});return new Response(JSON.stringify(url.pathname.includes('bookings')?[{hotel_id:47,order_id:901}]:options.method==='POST'?{}:[{id:1,hotel_id:47,rid:901,message:'TEST guest <img src=x>',reply:'',created_at:'2027-01-10T07:00:00Z'}]));});
let now=Date.parse('2027-01-10T07:05:00Z');
const store=new Store(':memory:',{messagesAdapter:adapter,selfCheckin:{key:randomBytes(32),clock:()=>now}});store.seedTestProperties();
const username='test-admin-'+randomUUID().slice(0,8),password=randomUUID(),admin=store.createUser({username,password,role:'admin',propertyIds:['TEST-KL','TEST-PG']});
const order=store.command(admin,{key:randomUUID(),expectedRevision:0,command:{type:'create',propertyId:'TEST-KL',guest:'TEST OTA guest',productId:'room',gender:'any',roomTypeId:'TEST-KL-legacy-room-any',source:'booking',resourceId:'TEST-KL-R1',start:'2027-01-10',end:'2027-01-12',nightly:0}}).id;
const server=makeServer(store);await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));const base='http://127.0.0.1:'+server.address().port,realFetch=fetch,errors=[],windows=[];let cookie='',dropSend=false,confirm=true;
function activate(dom){global.window=dom.window;global.document=dom.window.document;global.FormData=dom.window.FormData;global.localStorage=dom.window.localStorage;global.location=dom.window.location;global.history=dom.window.history;}
function makeDom(file,url){const dom=new JSDOM(readFileSync(new URL(file,import.meta.url),'utf8'),{url,runScripts:'outside-only',virtualConsole:new VirtualConsole().on('jsdomError',error=>errors.push(error))});dom.window.HTMLDialogElement.prototype.showModal=function(){this.setAttribute('open','');};dom.window.HTMLDialogElement.prototype.close=function(){this.removeAttribute('open');};dom.window.confirm=()=>confirm;windows.push(dom);activate(dom);return dom;}
const $=selector=>{const node=document.querySelector(selector);assert(node,'Missing '+selector);return node;};
const set=(selector,value)=>{const node=$(selector);if(node.type==='checkbox')node.checked=value;else node.value=value;node.dispatchEvent(new window.Event('input',{bubbles:true}));node.dispatchEvent(new window.Event('change',{bubbles:true}));};
const until=async(check,label)=>{for(let n=0;n<220;n++){if(check())return;await new Promise(resolve=>setTimeout(resolve,10));}throw Error('Timed out '+label+'; '+document.querySelector('#utility-error,#guest-error')?.textContent);};
global.fetch=async(path,options={})=>{const response=await realFetch(new URL(path,base),{...options,headers:{Origin:base,...(options.credentials==='omit'?{}:{Cookie:cookie}),...options.headers}});if(response.headers.has('set-cookie'))cookie=response.headers.get('set-cookie').split(';')[0];if(dropSend&&String(path).includes('/guest-messages/commands')&&JSON.parse(options.body).command.type==='guest_send'){dropSend=false;throw new TypeError('TEST transport response lost');}return response;};
try{
 const login=await fetch('/api/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username,password})});assert.equal(login.status,200);
 const staff=makeDom('../web/index.html',base+'/web/');await import(new URL('../web/app.js?communications='+randomUUID(),import.meta.url).href);$('[data-property="TEST-KL"]').click();
 $('#technical-support').click();await until(()=>document.querySelector('#support-create-form'),'support entry');
 set('#support-create-form [name=title]','TEST <img src=x> problem');set('#support-create-form [name=body]','TEST detailed question');$('#support-create-form .primary').click();
 await until(()=>document.querySelector('#support-reply-form'),'support created');assert.equal(document.querySelector('#utility-body img'),null);assert($('#utility-body').textContent.includes('<img src=x>'));
 set('#support-reply-form [name=body]','TEST answer');$('#support-reply-form button').click();await until(()=>store.db.prepare('SELECT COUNT(*) n FROM support_messages').get().n===2&&!$('#support-reply-form button').disabled,'support reply');assert.equal($('#support-reply-form [name=body]').value,'');
 $('[data-desk-new]').click();await until(()=>document.querySelector('#support-create-form'),'new support draft');assert.equal($('#support-create-form [name=title]').value,'');$('#utility-close').click();
 $('#guest-messages').click();await until(()=>document.querySelector('#guest-bind-form'),'guest inbox');$('#guest-bind-form').closest('details').open=true;set('#guest-bind-form [name=orderId]',order);set('#guest-bind-form [name=rid]','901');set('#guest-bind-form [name=verified]',true);$('#guest-bind-form button').click();await until(()=>document.querySelector('#guest-send-form'),'bound thread');
 $('[data-sync]').click();await until(()=>store.db.prepare('SELECT COUNT(*) n FROM ota_messages').get().n===1&&!$('[data-sync]').disabled,'sync');assert.equal(document.querySelector('.desk-history img'),null);assert($('.desk-history').textContent.includes('<img src=x>'));
 $('#guest-note-form').closest('details').open=true;set('#guest-note-form [name=body]','TEST staff only');$('#guest-note-form button').click();await until(()=>store.db.prepare('SELECT COUNT(*) n FROM ota_notes').get().n===1&&!$('#guest-note-form button').disabled,'internal note');assert.equal(upstream.filter(c=>c.method==='POST').length,0);
 set('#guest-send-form [name=body]','TEST explicit OTA reply');set('#guest-send-form [name=confirmed]',true);dropSend=true;$('#guest-send-form button').click();await until(()=>$('#utility-error').textContent.length&&!$('#guest-send-form button').disabled,'uncertain HTTP response');assert.equal($('#guest-send-form [name=body]').value,'TEST explicit OTA reply');
 $('#guest-send-form button').click();await until(()=>document.querySelector('.guest-outgoing')&&$('#guest-send-form [name=body]').value==='','idempotent send retry');assert.equal(upstream.filter(c=>c.method==='POST').length,1);assert($('.guest-outgoing').textContent.includes('供应商已接受'));
 set('#guest-note-form [name=body]','TEST unsaved note');confirm=false;set('#property','TEST-PG');assert.equal($('#property').value,'TEST-KL');assert(document.querySelector('#guest-send-form'));
 confirm=true;set('#property','TEST-PG');assert.equal($('#utility-body').textContent,'');$('#guest-messages').click();await until(()=>$('#utility-body').textContent.includes('未连接NOBEDS'),'unconnected property');assert.equal(document.querySelector('#guest-send-form'),null);$('#utility-close').click();set('#property','TEST-KL');
 $('#help-center').click();set('#help-search','押金');assert($('#help-articles').textContent.includes('退款不得超过'));$('#utility-close').click();
 $('#self-checkin').click();await until(()=>document.querySelector('#checkin-policy-form'),'self check-in admin');$('#checkin-policy-form').closest('details').open=true;set('#checkin-policy-form [name=enabled]',true);set('#checkin-policy-form [name=instructions]','TEST arrival instructions');$('#checkin-policy-form button').click();await until(()=>store.checkin.policy('TEST-KL').enabled&&!$('#checkin-policy-form button').disabled,'policy save');
 set('#checkin-invite-form [name=orderId]',order);$('#checkin-invite-form button').click();await until(()=>document.querySelector('#checkin-private-link'),'private invitation');const link=$('#checkin-private-link').value;assert($('#utility-body svg'));assert(link.includes('#t='));
 const guest=makeDom('../web/self-checkin.html',link);await import(new URL('../web/self-checkin.js?guest='+randomUUID(),import.meta.url).href);await until(()=>document.querySelector('#guest-register'),'guest registration');assert.equal(location.hash,'');set('#guest-register [name=name]','TEST registered guest');set('#guest-register [name=documentNumber]','TESTP123456');set('#guest-register [name=consent]',true);set('#guest-language','en');assert.equal($('#guest-register [name=documentNumber]').value,'TESTP123456');assert.equal($('#guest-register [name=consent]').checked,true);set('#guest-language','zh');$('#guest-register button').click();await until(()=>$('#guest-content').textContent.includes('等待酒店核验身份')&&!$('#guest-register button').disabled,'guest form saved');assert.equal(document.querySelector('#guest-pin'),null);
 activate(staff);$('#checkin-return').click();await until(()=>document.querySelector('[data-sc-review]'),'review queue');$('[data-sc-review]').click();set('#checkin-review-form [name=reason]','TEST checked identity');set('#checkin-review-form [name=confirmed]',true);$('#checkin-review-form [value=approved]').click();await until(()=>store.checkin.read(admin,'TEST-KL').grants[0].review==='approved'&&document.querySelector('#checkin-policy-form'),'review approval');
 activate(guest);$('#guest-refresh').click();await until(()=>!document.querySelector('#guest-register'),'approved guest screen');assert($('#guest-content').textContent.includes('门锁尚未连接'));assert.equal(document.querySelector('#guest-pin'),null);assert.equal($('#guest-access').disabled,true);assert(!$('#guest-content').textContent.includes('TESTP123456'));
 activate(staff);$('[data-sc-review]').click();await until(()=>document.querySelector('#checkin-at-desk'),'desk check-in action');
 assert.equal($('#checkin-at-desk').disabled,false);assert.equal(store.read(admin).orders.find(o=>o.id===order).status,'confirmed');
 $('#checkin-at-desk').click();await until(()=>store.read(admin).orders.find(o=>o.id===order).status==='checked_in'&&document.querySelector('#checkin-policy-form'),'desk check-in from an approved registration');
 assert.equal(store.read(admin).orders.find(o=>o.id===order).occupants[0].name,'TEST registered guest','the approved name became the stay occupant');
 assert.equal(store.db.prepare('SELECT COUNT(*) n FROM sc_access').get().n,0,'no door code was ever minted');
 assert.equal(store.db.prepare("SELECT COUNT(*) n FROM sc_audit WHERE action='sc_checkin'").get().n,1);
 assert.equal(store.checkin.read(admin,'TEST-KL').grants[0].checkedIn,true);
 assert.equal(document.querySelector('#checkin-at-desk'),null);assert($('#utility-body').textContent.includes('已在前台办理入住'));
 assert.equal(store.read(admin).orders.find(o=>o.id===order).status,'checked_in');

 // P5: the desk chooses a retention period, sees the server-computed cut-off and
 // the number of registrations due, then deliberately purges them. Nothing is
 // deleted by a timer, a read or a startup, and the booking itself never moves.
 activate(staff);$('#self-checkin').click();await until(()=>document.querySelector('#checkin-policy-form'),'check-in admin for retention');
 $('#checkin-policy-form').closest('details').open=true;set('#checkin-policy-form [name=retentionDays]','30');$('#checkin-policy-form button').click();
 await until(()=>store.checkin.policy('TEST-KL').retentionDays===30&&!$('#checkin-policy-form button').disabled,'retention period saved');
 now=Date.parse('2027-06-10T07:05:00Z');$('#checkin-refresh').click();
 await until(()=>document.querySelector('#checkin-purge')&&$('#utility-body').textContent.includes('2027-05-11'),'the server cut-off is shown before purging');
 assert.equal($('#checkin-purge').disabled,false,'an administrator with due registrations is allowed to purge');
 assert($('#utility-body').textContent.includes('身份资料保留天数'));
 confirm=true;$('#checkin-purge').click();
 await until(()=>store.checkin.read(admin,'TEST-KL').grants[0].identityPurged,'identity documents purged through the real UI');
 assert.equal(store.db.prepare('SELECT submission FROM sc_grants').get().submission,null);
 assert.equal(store.db.prepare("SELECT COUNT(*) n FROM sc_audit WHERE action='sc_purge_identity'").get().n,1,'one append-only audit row');
 await until(()=>$('#utility-body').textContent.includes('身份资料已按保留策略清除'),'the desk is told the documents were purged, not merely missing');
 assert.equal(store.read(admin).orders.find(o=>o.id===order).status,'checked_in','purging identity never changes the stay');
 assert.equal(document.querySelector('#checkin-at-desk'),null,'a purged registration cannot be checked in again');
 assert.equal(errors.length,0,errors.map(e=>e.message).join('\n'));
 console.log('Communication DOM passed: support/help, OTA sync/notes, lost-response retry without duplicate send, draft/property isolation, private QR, public registration/staff review, one-click desk check-in, unconnected lock gating, and an explicit audited identity retention purge.');
}finally{global.fetch=realFetch;server.closeAllConnections();await new Promise(resolve=>server.close(resolve));store.close();for(const dom of windows)dom.window.close();}
