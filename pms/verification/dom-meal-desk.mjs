// Shared-mode DOM walkthrough. Every identity, room and transaction lives in
// this process's private in-memory store. Reject all outside browser requests.
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {addDays,localDay} from '../src/dashboard.js';
import {directoryEntries,folio,mealEntitlements} from '../src/demo-store.js';
import {Store} from '../server/store.js';
import {makeServer} from '../server/http.js';

if(!process.argv[2])throw Error('Supply the jsdom module path.');
const {JSDOM,VirtualConsole}=await import(pathToFileURL(resolve(process.argv[2])).href);
const store=new Store(':memory:');
store.seedTestProperties();
const kl='TEST-KL',pg='TEST-PG';
const today=localDay(new Date()),yesterday=addDays(today,-1),tomorrow=addDays(today,1);
const login={username:'meal-review',password:randomUUID()};
const admin=store.createUser({...login,role:'admin',propertyIds:[kl,pg]});
const read=()=>store.read(admin);
const send=(propertyId,command)=>store.command(admin,{key:randomUUID(),
  expectedRevision:read().revisions[propertyId],command:{propertyId,...command}}).id;
for(const id of [kl,pg])send(id,{type:'business_date_init',date:yesterday});
function addItem(propertyId,kind,name,fields={}){
  send(propertyId,{type:'directory_entry_save',kind,name,...fields});
  return directoryEntries(read(),propertyId,kind).find(entry=>entry.name===name).entryId;
}
function stay(propertyId,room,guest,source='direct'){
  return send(propertyId,{type:'create',date:yesterday,start:yesterday,end:addDays(today,2),guest,
    resourceId:propertyId+'-R'+room,productId:'room',gender:'any',source,nightly:10400});
}
function grant(orderId,mealId,usageDate=today,quantity=1,propertyId=kl){
  return send(propertyId,{type:'meal_grant',orderId,mealId,usageDate,quantity});
}
const mealName='TEST <img src=x> Breakfast',category='TEST Morning';
const categoryId=addItem(kl,'mealCategory',category);
const meal=addItem(kl,'meal',mealName,{unitAmount:1275,pricingMethod:'person',categoryId});
const lunch=addItem(kl,'meal','TEST Lunch',{unitAmount:2310});
const otherMeal=addItem(pg,'meal','TEST Other Property',{unitAmount:3210});
const orderId=stay(kl,1,'TEST Umbrella','booking');
send(kl,{type:'checkin',date:yesterday,orderId});
for(const kind of ['payment','deposit_in'])send(kl,{type:'payment',date:yesterday,orderId,kind,amount:1750,method:'cash'});
const active=grant(orderId,meal,today,3);
const prior=grant(orderId,meal,yesterday),later=grant(orderId,meal,tomorrow);
const other=grant(stay(pg,1,'TEST other store'),otherMeal,today,1,pg);
const reserved=stay(kl,2,'TEST Anchor');
const unused=grant(reserved,lunch);
const full=grant(reserved,meal);
send(kl,{type:'meal_redeem',entitlementId:full,quantity:1});
const cancelled=stay(kl,3,'TEST cancelled'),boxed=stay(kl,4,'TEST boxed');
const cancelledGrant=grant(cancelled,lunch),boxedGrant=grant(boxed,lunch);
send(kl,{type:'cancel',orderId:cancelled,reason:'TEST cancellation',finalCharge:0});
send(kl,{type:'box_stays',orderIds:[boxed],reason:'TEST temporary'});
// A shortening retains the issuance ledger but excludes that night from redemption.
const planType=read().resources.find(r=>r.id===kl+'-R5').roomTypeId;
send(kl,{type:'rate_plan_save',code:'BB',name:'TEST BB',roomTypeIds:[planType],defaultAmount:10000});
send(kl,{type:'rate_plan_update',planCode:'BB',name:'TEST BB',roomTypeIds:[planType],defaultAmount:10000,
  inclusions:[{mealId:lunch,quantity:1,per:'room'}]});
send(kl,{type:'rates_bulk_update',planCode:'BB',roomTypeIds:[planType],amount:10000,ranges:[{from:yesterday,to:today}],weekdays:[1,2,3,4,5,6,7]});
send(kl,{type:'create_reservation',date:yesterday,guest:'TEST Short',source:'direct',bookingKind:'individual',mode:'checkin',autoAssign:false,
  stays:[{productId:'room',roomTypeId:planType,resourceId:kl+'-R5',gender:'any',start:yesterday,end:tomorrow,adults:1,
    occupants:[{name:'TEST Short',gender:'any'}],ratePlanCode:'BB'}]});
const short=read().orders.find(o=>o.guest==='TEST Short');
const clipped=mealEntitlements(read(),kl).find(r=>r.orderId===short.id&&r.usageDate===today).id;
send(kl,{type:'edit',date:yesterday,orderId:short.id,guest:short.guest,source:'direct',start:yesterday,end:today,nightly:10000});
// Historical entitlements must use their own catalogue and price snapshots.
send(kl,{type:'directory_entry_save',kind:'meal',entryId:meal,name:'TEST Changed',
  pricingMethod:'room',unitAmount:8800,categoryId});

const server=makeServer(store);
await new Promise(done=>server.listen(0,'127.0.0.1',done));
const base='http://127.0.0.1:'+server.address().port,realFetch=global.fetch,errors=[],writes=[];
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
  if((options.method||'GET')!=='GET'&&url.pathname!=='/api/login'){
    assert.equal(url.pathname,'/api/commands');
    const {command}=JSON.parse(options.body);
    assert(['meal_redeem','meal_reverse'].includes(command.type));
    assert.equal(command.propertyId,kl);
    writes.push(command);
  }
  const response=await realFetch(url,{...options,redirect:'error',signal:AbortSignal.timeout(10000),
    headers:{Origin:base,Cookie:cookie,Connection:'close',...options.headers}});
  if(response.headers.has('set-cookie'))cookie=response.headers.get('set-cookie').split(';')[0];
  return response;
};
const find=selector=>document.querySelector(selector);
const $=selector=>{const el=find(selector);assert(el,'Missing '+selector);return el;};
const click=selector=>$(selector).click();
const set=(selector,value)=>{
  const input=$(selector);input.value=value;
  assert.equal(input.value,value,'Invalid option on '+selector);
  for(const type of ['input','change'])input.dispatchEvent(new window.Event(type,{bubbles:true}));
};
const field=name=>'#meal-filter [name="'+name+'"]';
const query=filters=>{
  for(const [key,value] of Object.entries(filters))set(field(key),value);
  $('#meal-filter').requestSubmit();
};
const menu='#nav [data-view=mealDesk]';
const go=()=>{
  click('#global-nav [data-view=calendar]');click(menu);
  if(errors.length)throw errors[0].cause||errors[0];
};
const row=id=>'[data-meal-row="'+id+'"]';
const redeem=id=>'[data-meal-redeem="'+id+'"]';
const reverse=id=>'[data-meal-reverse="'+id+'"]';
const remaining=id=>Number($(row(id)+' [data-meal-remaining]').textContent);
const reset=()=>click('[data-meal-reset]');
const tab=name=>click('[data-meal-tab='+name+']');
const rows=()=>[...document.querySelectorAll('[data-meal-row]')].map(node=>node.dataset.mealRow);
const groups=()=>[...document.querySelectorAll('[data-meal-group]')];
const counts=()=>[...document.querySelectorAll('[data-meal-desk] .meal-counts b')].map(el=>Number(el.textContent));
const balance=()=>mealEntitlements(read(),kl).find(e=>e.id===active);
// Shared snapshots may group events by property, so check each ledger in order.
const history=(snapshot,id=kl)=>snapshot.operationsHistory.filter(row=>row.propertyId===id);
async function waitFor(check,label){
  const end=Date.now()+15000;
  while(!check()){
    if(errors.length)throw errors[0];
    if(Date.now()>end)throw Error(label+' timed out. '+(find('#utility-error')?.textContent||find('[data-meal-error]')?.textContent||''));
    await new Promise(done=>setTimeout(done,40));
  }
}
try{
  const response=await fetch('/api/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(login)});
  assert.equal(response.status,200);
  await import(new URL('../web/app.js?meal='+randomUUID(),import.meta.url).href);
  click('[data-property="'+kl+'"]');
  // The calendar and store's business date both differ from the current usage day.
  set('#date',tomorrow);
  const original=read(),navLabels=new Set(),tabLabels=new Set();
  const initialFolio=folio(original.orders.find(o=>o.id===orderId));
  for(const lang of ['zh','en','ms']){
    set('#language',lang);go();reset();
    navLabels.add($(menu).textContent.trim());
    tabLabels.add($('[data-meal-tab=summary]').textContent.trim());
    assert.equal($(field('from')).value,today);
    assert.equal($(field('to')).value,today);
    assert(rows().includes(active)&&rows().includes(full)&&rows().includes(unused));
    assert(!rows().some(id=>[prior,later,other].includes(id)));
    assert.doesNotMatch($('#content').textContent,/TEST Other Property|TEST other store|undefined/);
    const detail=$(row(active));
    assert(!find('#content img[src=x]'));
    assert(detail.textContent.includes(mealName)&&detail.textContent.includes(category));
    assert.match(detail.textContent,/12\.75/);
    assert.doesNotMatch(detail.textContent,/88\.00|TEST Changed/);
    assert.equal(remaining(active),3);
    assert.equal(remaining(full),0);
    assert(find(redeem(active)+':enabled'));
    assert.equal(remaining(clipped),1);
    assert(!find(redeem(clipped)),'unused plan meals outside the stay cannot be redeemed');
    assert($(row(clipped)+' [data-meal-outside]').textContent.trim());
    for(const id of [full,cancelledGrant,boxedGrant])assert(!find(redeem(id)+':enabled'));
    set(field('mealId'),meal);
    assert(!$('[data-meal-pending]').hidden);
    assert(!find('[data-meal-table] button:enabled'));
    query({});
    assert.deepEqual(counts(),[4,1,3]);
    tab('summary');
    assert.equal(groups().length,1);
    assert.deepEqual(counts(),[4,1,3]);
    tab('detail');
    query({from:yesterday,to:tomorrow,search:'umbrella',mealId:meal,source:'booking',status:'checked_in',redemption:'none'});
    assert.deepEqual(rows().sort(),[prior,active,later].sort());
    for(const id of [prior,later])assert(!find(redeem(id)+':enabled'));
    query({from:today,to:today});
    assert.deepEqual(rows(),[active]);
    tab('summary');
    assert.equal(groups().length,1);
    assert(groups()[0].textContent.includes(mealName));
    assert(!find('#content img[src=x]'));
    assert(!find('[data-meal-redeem]:enabled,[data-meal-reverse]:enabled'));
    tab('detail');
    reset();query({redemption:'full'});
    assert.deepEqual(rows(),[full]);
    query({redemption:'partial'});assert.equal(rows().length,0);
    query({redemption:'',source:'direct',search:'anchor',mealId:lunch});
    assert.deepEqual(rows(),[unused]);
  }
  assert.equal(navLabels.size,3);assert.equal(tabLabels.size,3);
  query({from:tomorrow,to:today});
  assert($('[data-meal-error]').textContent.trim());
  assert(!find('[data-meal-redeem]:enabled,[data-meal-reverse]:enabled'));
  reset();query({search:'anchor',mealId:lunch,source:'direct'});
  set('#property',pg);go();
  assert.equal($(field('search')).value,'');
  assert.equal($(field('mealId')).value,'');
  assert.equal($(field('source')).value,'all');
  assert.deepEqual(rows(),[other]);
  assert(!find(field('mealId')+' [value="'+meal+'"]'));
  assert(!$('#content').textContent.includes(mealName));
  set('#property',kl);go();reset();
  assert.deepEqual(read(),original);
  assert.deepEqual(writes,[]);
  click(redeem(active));
  assert(!find('#meal-redeem-form img[src=x]'));
  set('#meal-redeem-form [name=quantity]','4');
  assert(!$('#meal-redeem-form').checkValidity());
  $('#meal-redeem-form').requestSubmit();
  assert.deepEqual(writes,[]);
  set('#meal-redeem-form [name=quantity]','2');
  $('#meal-redeem-form').requestSubmit();
  await waitFor(()=>!find('#utility-dialog[open]')&&find(row(active))&&remaining(active)===1,'partial redemption');
  const redeemed=read(),event=history(redeemed).at(-1);
  assert.equal(event.type,'meal_redeem');
  assert.equal(event.entitlementId,active);
  assert.equal(event.quantity,2);
  assert.equal(event.usageDate,today);
  assert.equal(balance().redeemed,2);
  query({redemption:'partial'});
  assert.deepEqual(rows(),[active]);
  tab('summary');assert.equal(groups().length,1);
  assert.deepEqual(counts(),[3,2,1]);
  tab('detail');reset();
  assert.deepEqual(redeemed.orders,original.orders);
  assert.deepEqual(folio(redeemed.orders.find(o=>o.id===orderId)),initialFolio);
  click(reverse(event.id));
  const reason='TEST mistake';
  assert($('#meal-reverse-form [name=reason]').required);
  set('#meal-reverse-form [name=reason]','   ');
  $('#meal-reverse-form').requestSubmit();
  assert($('#utility-error').textContent.trim());
  assert.deepEqual(writes.map(w=>w.type),['meal_redeem']);
  set('#meal-reverse-form [name=reason]',reason);
  $('#meal-reverse-form').requestSubmit();
  await waitFor(()=>!find('#utility-dialog[open]')&&find(row(active))&&remaining(active)===3,'reversal');
  const final=read(),correction=history(final).at(-1);
  assert.equal(correction.type,'meal_reverse');
  assert.equal(correction.redemptionId,event.id);assert.equal(correction.reason,reason);
  assert.equal(balance().redeemed,0);
  assert.deepEqual(history(final).slice(0,-1),history(redeemed));
  assert.deepEqual(history(final).slice(0,-2),history(original));
  assert.deepEqual(history(final,pg),history(original,pg));
  assert(!find(reverse(event.id)+':enabled'));
  assert.deepEqual(writes.map(w=>w.type),['meal_redeem','meal_reverse']);
  assert.equal(final.revisions[kl],original.revisions[kl]+2);
  assert.equal(final.revisions[pg],original.revisions[pg]);
  for(const key of ['orders','reservations','blocks','resources','businessDates','directoryHistory'])
    assert.deepEqual(final[key],original[key],key);
  assert.deepEqual(folio(final.orders.find(o=>o.id===orderId)),initialFolio);
  assert.deepEqual(errors,[]);
  console.log('PASS meal desk in three languages, usage-day filters, snapshots, scope, partial redemption, reversal and unchanged folios');
}finally{
  global.fetch=realFetch;
  server.closeAllConnections();await new Promise(done=>server.close(done));
  store.close();window.close();
}
