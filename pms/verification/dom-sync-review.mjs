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
const propertyId='TEST-KL',read=()=>store.read(operator),revision=()=>read().revisions[propertyId];
import {saveSmartOrderConfig,runConfiguredSync} from '../server/smartorder-sync.js';
store.integrationKey=Buffer.alloc(32,1);
saveSmartOrderConfig(store,operator,{propertyId,clientId:'test-client',clientSecret:randomUUID(),hotelNum:'17',since:'2028-02-25',enabled:false});
const source=serial=>({hotelNum:17,orderNum:'SO-UI',channelOrderNums:['TEST-UI'],totalPaidAmount:0,
  accomOrderInfos:[{roomOrderNum:1,roomSerialNum:serial,status:40,roomTotalAmount:80,checkInTime:'2028-03-01',checkOutTime:'2028-03-02'}]});
const run=(serial,dryRun=true)=>runConfiguredSync(store,propertyId,{dryRun,now:Date.parse('2028-02-26'),fetchImpl:async url=>({
  ok:true,json:async()=>url.endsWith('/auth/token')?{access_token:'TEST',expires_in:600}:
  {code:'1',data:url.endsWith('/order/detail')?(serial==='MISSING-ROOM-KEY'?
    {...source('R01'),accomOrderInfos:[{...source('R01').accomOrderInfos[0],roomOrderNum:2}]}:serial==='CONFLICT-RATE'?
    {...source('R01'),accomOrderInfos:[{...source('R01').accomOrderInfos[0],roomRateDetails:[{date:'2028-03-01',rate:0}]}]}:
    serial==='PRICE-PAID'?{...source('R01'),totalPaidAmount:35,accomOrderInfos:[{...source('R01').accomOrderInfos[0],roomTotalAmount:95}]}:
    serial==='UNKNOWN-PAID'?{...source('R01'),totalPaidAmount:null}:source(serial)):
    {boolLastPage:true,list:url.endsWith('history')?[]:['SO-UI']}}
})});
await run('R01',false);
const before=read();
const server=makeServer(store);await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const base=`http://127.0.0.1:${server.address().port}`,realFetch=fetch,errors=[];
let cookie='';
function loadDocument(){
  const dom=new JSDOM(readFileSync(new URL('../web/index.html',import.meta.url),'utf8'),{url:base+'/web/',runScripts:'outside-only',virtualConsole:new VirtualConsole().on('jsdomError',error=>errors.push(error))});
  dom.window.HTMLDialogElement.prototype.showModal=function(){this.setAttribute('open','');};
  dom.window.HTMLDialogElement.prototype.close=function(){this.removeAttribute('open');};
  dom.window.confirm=()=>{throw Error('unexpected confirmation')};
  global.window=dom.window;global.document=dom.window.document;global.FormData=dom.window.FormData;global.localStorage=dom.window.localStorage;
  return dom;
}
let dom=loadDocument(),trialReport,rentals=[],mapped=[],enabled=false,pending=false,rateReport=null,reviewEpoch=null,reviewFault=false,reviewsRead=0;
global.fetch=async(path,options={})=>{
  assert.equal(new URL(path,base).origin,base);
  if(path!=='/api/login')assert.equal(options.method||'GET','GET');
  // Presentation-only responses. Never use a real provider or allow a write.
  if(path.startsWith('/api/nobeds')){
    const url=new URL(path,base);assert.equal(url.searchParams.get('propertyId'),propertyId);
    if(url.pathname==='/api/nobeds')return Response.json({configured:true,lastReport:{rentals,at:'2029-01-01T00:00:00Z',window:{fromdate:'2029-01-01',todate:'2029-02-01'},errors:[]}});
    if(url.pathname==='/api/nobeds/orders')return Response.json({enabled,map:mapped,report:trialReport,mappingPending:pending,reviewEpoch});
    if(url.pathname==='/api/nobeds/order-reviews'){
      reviewsRead++;
      assert.equal(Number(url.searchParams.get('epoch')),reviewEpoch);
      if(reviewFault)return Response.json({error:'nobeds_report_superseded'},{status:409});
      const type=read().roomTypes.find(x=>x.propertyId===propertyId).id;
      const current={start:'2028-03-01',end:'2028-03-02',roomTypeId:type,status:'confirmed',resourceId:'TEST-KL-R1',amount:12440,
        notes:'PRIVATE_NOTE',guest:'PRIVATE_GUEST',phone:'PRIVATE_PHONE',externalChannel:'PRIVATE_CHANNEL'};
      return Response.json({epoch:reviewEpoch,propertyId,total:1,offset:0,rows:[{orderId:701,source:'booking',fields:['dates','price','PRIVATE_TEXT'],
         current:[current],matchCount:1,incoming:{...current,end:'2028-03-03',amount:0,resourceId:null}}]});
    }
    if(url.pathname==='/api/nobeds/push')return Response.json({enabled:false,days:7,plans:[{code:'BAR',name:'Test'}],plan:'BAR',mappingPending:pending,mapped:mapped.length,ready:!!rateReport&&!rateReport.stale&&!rateReport.problemCount,report:rateReport});
    throw Error('Unexpected route');
  }
  const response=await realFetch(new URL(path,base),{...options,signal:AbortSignal.timeout(8000),headers:{Origin:base,Cookie:cookie,...options.headers}});
  if(response.headers.has('set-cookie'))cookie=response.headers.get('set-cookie').split(';')[0];return response;
};
const $=selector=>{const node=document.querySelector(selector);assert(node,`Missing DOM control: ${selector}`);return node;};
const set=(selector,value)=>{const node=$(selector);if(node.type==='checkbox')node.checked=value;else node.value=value;node.dispatchEvent(new dom.window.Event('input',{bubbles:true}));node.dispatchEvent(new dom.window.Event('change',{bubbles:true}));};
const until=async(check,title)=>{for(let n=0;n<1000;n++){if(check())return;await new Promise(resolve=>setTimeout(resolve,10));}throw Error('Timed out: '+title+'; UI error: '+(document.querySelector('#utility-error')?.textContent||document.querySelector('#reservation-error')?.textContent||'')+'; DOM errors: '+errors.map(e=>e.message).join('; '));};
try {
 const login=await fetch('/api/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username,password})});assert.equal(login.status,200);await import(new URL('../web/app.js?rates='+randomUUID(),import.meta.url).href);$('[data-property="TEST-KL"]').click();$('#global-nav [data-view="calendar"]').click();$('#nav [data-view="rates"]').click();

 const open=async()=>{
   $('#global-nav [data-view=resourcesSettings]').click();$('#nav [data-view=smartorderSync]').click();
   await until(()=>document.querySelector('#so-form'),'sync form');
 };
 for(const [lang,blocked,review] of [['zh','尚有差异','本次核对一致'],['en','Differences found','Matched in this trial'],['ms','Perbezaan ditemui','Sepadan dalam percubaan ini']]){
   set('#language',lang);
   await run('MISSING-ROOM-KEY');
   await open();
   assert($('#so-release').disabled);
   assert($('[data-so-report]').textContent.includes({zh:'来源少了房间',en:'Missing room in source',ms:'Bilik tiada dalam sumber'}[lang]));
   await run('CONFLICT-RATE');
   await open();
   assert($('#so-release').disabled);
   assert($('[data-so-report]').textContent.includes({zh:'逐夜价不完整',en:'Review missing nightly rates',ms:'Semak kadar malam'}[lang]));
   await run('PRICE-PAID');
   await open();
   assert($('#so-release').disabled);
   assert.equal($('[data-so-compare=nightlyChanged]').dataset.count,'1');
   assert.equal($('[data-so-compare=paidChanged]').dataset.count,'1');
   assert.equal($('[data-so-compare=unresolved]').dataset.count,'0');
   assert($('[data-so-reconciliation]').textContent.includes({zh:'逐夜价',en:'Nightly rates',ms:'Kadar malam'}[lang]));
   await run('UNKNOWN-PAID');
   await open();
   assert($('#so-release').disabled);
   assert.equal($('[data-so-issue=paidUnknown]').dataset.count,'1');
   assert.equal($('[data-so-compare=paidChanged]').dataset.count,'0');
   await run('R02');
   await open();
   assert($('#so-release').disabled);
   assert($('[data-so-review]').textContent.includes(blocked));
   assert.equal($('[data-so-issue=pendingChanges]').dataset.count,'1');
   assert($('#so-dry').textContent.trim().length>0);
   assert(!$('#so-live').disabled);
   await run('R01');
   await open();
   assert.equal($('#so-release').disabled,false);
   assert($('[data-so-review]').textContent.includes(review));
   assert($('[data-so-review]').textContent.includes('2028-02-25'));
   assert($('[data-so-review]').textContent.includes('OTA'));
   assert.equal($('[data-so-compare=existing]').dataset.count,'1');
   assert.equal($('[data-so-compare=nightlyChanged]').dataset.count,'0');
   set('#so-form [name=hotelNum]','18');
   assert($('#so-release').disabled&&$('#so-live').disabled&&$('#so-dry').disabled);
   assert($('#so-msg').textContent.includes({zh:'尚未保存',en:'unsaved',ms:'belum disimpan'}[lang]));
   assert.equal($('[data-so-review]').dataset.soReview,'stale');
 }
 store.command(operator,{key:randomUUID(),expectedRevision:revision(),command:{type:'memo_save',propertyId,text:'synthetic version change'}});
 await open();
 assert($('#so-release').disabled);
 assert.equal($('[data-so-review]').dataset.soReview,'stale');
 const openImports=async report=>{
   trialReport=report;
   $('#global-nav [data-view=resourcesSettings]').click();$('#nav [data-view=nobedsSync]').click();
   await until(()=>document.querySelector('[data-orders-dry]')&&document.querySelector('[data-push-dry]'),'read local channel trial report');
 };
 const template={at:'2028-03-01T12:00:00Z',dryRun:true,bookings:55,created:0,updated:0,unchanged:0,
   duplicates:[{orderId:701,existing:'local-one'}],boxed:[],problems:[],errors:[]};
 for(const [lang,changes,cancel] of [['zh','改期','取消'],['en','Dates','Cancellation'],['ms','Tarikh','Pembatalan']]){
   set('#language',lang);
   await openImports({...template,reviewCount:55,reviews:[
     {orderId:701,fields:['cancel','dates','roomType']},{orderId:702,fields:['status','multiple','price','PRIVATE_LABEL']} ]});
   const panel=$('[data-ota-review]');
   assert(panel.textContent.includes(changes)&&panel.textContent.includes(cancel));
   for(const text of ['55','701','702'])assert(panel.textContent.includes(text));
   assert.doesNotMatch(panel.textContent,/PRIVATE_LABEL|local-one|undefined/);
   assert.equal(panel.querySelectorAll('button,input,a').length,0);
   reviewEpoch=55;const previously=reviewsRead;
   await openImports({...template,reviewCount:1,reviews:[{orderId:701,fields:['dates','price']}]});
   assert.equal(reviewsRead,previously,'only fetch on explicit expansion');
   const compare=$('[data-ota-comparison]');
   compare.querySelector('summary').click();
   await until(()=>compare.querySelector('[data-review-row]'),'redacted booking comparison');
   for(const term of ['124.40','0.00','2028-03-02','2028-03-03','R01'])assert(compare.textContent.includes(term),term);
   assert.doesNotMatch(compare.innerHTML,/PRIVATE_|local-one|undefined/);
   assert.equal(reviewsRead,previously+1);
   set('[data-review-search]','7x');$('[data-review-find]').click();
   assert.equal(reviewsRead,previously+1);
   set('[data-review-search]','701');reviewFault=true;$('[data-review-find]').click();
   await until(()=>compare.querySelector('[data-review-stale]'),'newer run invalidates previous result');
   assert.equal(compare.querySelectorAll('[data-review-row]').length,0);
   assert.doesNotMatch(compare.textContent,/124\.40/);
   reviewFault=false;reviewEpoch=null;
   await openImports({...template,wouldCreate:8,wouldUpdate:3,unchanged:6,boxed:[100,200],duplicateCount:60,
     reviews:[],reviewCount:0,conflicts:[456],conflictCount:1,problemCount:64,
     problems:[{orderId:123,code:'amount_missing'},{orderId:321,code:'dates'},{orderId:'PRIVATE_LABEL',code:'PRIVATE_LABEL'}],
     errorCount:2,errors:['789: external_bill_state','PRIVATE_PHONE']});
   const stats=$('[data-ota-results]');
   for(const [key,n] of Object.entries({create:8,update:3,unchanged:6,boxed:2,duplicates:60,problems:64,errors:2,conflicts:1}))
     assert.equal($('[data-ota-count="'+key+'"]').textContent.trim(),String(n));
   for(const id of [100,200,456,123,321,789])assert(stats.textContent.includes(String(id)));
   assert.doesNotMatch(stats.textContent,/PRIVATE_LABEL|PRIVATE_PHONE|undefined|local-one/);
   assert(stats.textContent.includes({zh:'缺少金额',en:'Missing amount',ms:'Amaun tiada'}[lang]));
   assert(stats.textContent.includes({zh:'预计新增',en:'Would create',ms:'Akan dicipta'}[lang]));
   await openImports({...template,dryRun:false,created:4,updated:5});
   assert.equal($('[data-ota-count=create]').textContent.trim(),'4');
   assert.equal($('[data-ota-count=update]').textContent.trim(),'5');
   assert(!$('[data-ota-results]').textContent.includes({zh:'预计新增',en:'Would create',ms:'Akan dicipta'}[lang]));
   await openImports({...template,reviewCount:0,reviews:[]});
   assert(!document.querySelector('[data-ota-review]'));
   await openImports(template);
   assert(document.querySelector('[data-ota-old-trial]'));
   assert(!document.querySelector('[data-ota-count=create]'));
   assert(document.querySelector('[data-ota-legacy]'),'old reports cannot guarantee matching order details');
   const id=read().roomTypes.find(t=>t.propertyId===propertyId&&!t.archived).id;
   rentals=[{roomId:41,title:'Test unit A'}];
   mapped=[{nobedsRoomId:41,roomTypeId:id},{nobedsRoomId:42,roomTypeId:id}];
   await openImports({...template,mappingChanged:true});
   assert(document.querySelector('[data-ota-stale]'));
   assert.equal($('[data-map-room="42"]').value,id,'rental missing from latest discovery still visible');
   assert(document.querySelector('[data-map-retained]'));
   assert($('[data-orders-toggle]').disabled);
   assert(!$('[data-orders-dry]').disabled);
   set('[data-map-room="41"]','');
   assert($('[data-orders-dry]').disabled,'unsaved map cannot be confused with the stored one');
   set('[data-map-room="41"]',id);assert(!$('[data-orders-dry]').disabled);
   rateReport={dryRun:true,at:'2029-01-01T09:09:00Z',from:'2029-01-01',to:'2029-01-07',plan:'BAR',days:7,cells:14,changed:4,closed:1,skipped:0,
     sample:[{nobedsRoomId:41,date:'2029-01-01',available:0,price:180.5,minStay:3}],problems:['PRIVATE_TEXT'],errors:['PRIVATE_TEXT']};
   await openImports(template);
   assert.equal($('[data-push-count="changed"]').textContent.trim(),'4');
   assert.equal($('[data-push-count="closed"]').textContent.trim(),'1');
   assert.match($('[data-push-closure-note]').textContent,/渠道.*未确认|channel.*unconfirmed|saluran.*belum disahkan/i);
   assert.match($('[data-push-sample]').textContent,/180\.50/);
   assert.doesNotMatch($('[data-push-report]').textContent,/PRIVATE_TEXT|undefined/);
   assert(!$('[data-push-toggle]').disabled);
   set('[data-push-days]','8');assert($('[data-push-dirty]').textContent.trim());
   assert($('[data-push-dry]').disabled&&$('[data-push-toggle]').disabled);
   set('[data-push-days]','7');assert(!$('[data-push-dry]').disabled);
   set('[data-map-room="41"]','');assert($('[data-push-dry]').disabled&&$('[data-push-toggle]').disabled);
   set('[data-map-room="41"]',id);assert(!$('[data-push-toggle]').disabled);
   rateReport={...rateReport,stale:true,problemCount:2,issueCounts:{cta:1,PRIVATE_NAME:1},issues:[{code:'cta',date:'2029-01-02',nobedsRoomId:41},{code:'PRIVATE_NAME'}]};
   await openImports(template);
   assert($('[data-push-toggle]').disabled);assert($('[data-push-stale]').textContent.trim());
   assert.match($('[data-push-issues]').textContent,/2029-01-02/);
   assert.doesNotMatch($('[data-push-report]').textContent,/PRIVATE_|undefined/);
   pending=true;await openImports(template);
   assert($('[data-map-pending]').textContent.trim());
   assert($('[data-push-dry]').disabled&&$('[data-orders-dry]').disabled&&$('[data-map-save]').disabled);
   pending=false;rateReport=null;
   mapped.push({nobedsRoomId:43,roomTypeId:'NO-LONGER-ACTIVE'});
   await openImports(template);
   assert($('[data-map-save]').disabled);
   assert(document.querySelector('[data-map-invalid]'));
   set('[data-map-room="43"]',id);
   assert(!$('[data-map-save]').disabled);
   rentals.push({roomId:41,title:'Duplicate'});
   enabled=true;
   await openImports(template);
   assert($('[data-map-save]').disabled);assert(document.querySelector('[data-map-duplicate]'));
   assert(!$('[data-orders-toggle]').disabled,'can still disable a troubled mapping');
   rentals=[];mapped=[];enabled=false;
 }
 assert.deepEqual(before.orders,read().orders);
 assert.deepEqual(before.resources,read().resources);
 assert.deepEqual(errors,[]);
 console.log('SmartOrder settings: synthetic trial discrepancies, matched scope, stale review and three languages. Local price report, pending map, unsaved edits and stale protection. No browser writes.');
}finally {
  global.fetch=realFetch;server.closeAllConnections();await new Promise(resolve=>server.close(resolve));store.close();dom.window.close();
}
