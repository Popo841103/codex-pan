// Creates a disposable offline browser test, not an installable build.
// A fresh in-memory storage adapter and explicit static-mode signal isolate the demo.
// No browser profile, customer record, network request or real service is needed.
import {readFileSync,writeFileSync} from 'node:fs';
import {dirname,posix,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {seed,apply,directoryEntries} from '../src/demo-store.js';
import {offlineRoomFixture} from './room-scope-fixture.mjs';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const read=path=>readFileSync(resolve(root,path),'utf8');
const imports={};
function moduleUrl(file){
  const name='review/'+file;
  if(Object.hasOwn(imports,name))return name;
  if(!/^(?:src|web)\/[\w./-]+\.js$/.test(file)||file.includes('..'))throw Error(file);
  imports[name]='';
  const script=read(file).replace(/(\bfrom\s*|\bimport\s*)(['"])(\.{1,2}\/[^'"]+\.js)\2/g,(_,prefix,q,rel)=>{
    const mapped=moduleUrl(posix.normalize(posix.join(posix.dirname(file),rel)));
    return prefix+q+mapped+q;
  });
  imports[name]='data:text/javascript;base64,'+Buffer.from(script).toString('base64');
  return name;
}
const entry=moduleUrl('web/app.js');
const propertyId='TEST-KL';
let state=seed();
state=apply(state,{type:'create',propertyId,id:'overview-synthetic',date:'2027-12-31',at:'2027-12-31T03:00:00Z',
  guest:'TEST Overview',productId:'room',gender:'any',resourceId:'TEST-KL-R1',start:'2027-12-31',end:'2028-01-02',nightly:12000});
state=apply(state,{type:'payment',propertyId,id:'receipt-synthetic',orderId:'overview-synthetic',at:'2027-12-31T03:10:00Z',
  kind:'payment',method:'cash',amount:3525,actor:'offline-test'});
const manual={propertyId,actor:'offline-test',at:'2028-01-01T01:25:00Z'};
state=apply(state,{...manual,type:'directory_entry_save',id:'synthetic-income',kind:'noteItem',name:'TEST receipt',direction:'income',active:true});
const itemId=directoryEntries(state,propertyId,'noteItem')[0].entryId;
state=apply(state,{...manual,type:'cash_note',id:'synthetic-manual',itemId,direction:'income',date:'2027-12-31',method:'cash',amount:600});
const room=state.resources.find(r=>r.productId==='room').roomTypeId,bed=state.resources.find(r=>r.productId==='bed').roomTypeId;
for(const [code,name,roomTypeIds,extra] of [['STD','Standard',[room,bed]],['WK','Week',[room]],['DER','Linked',[room],{parentCode:'STD',adjustmentMode:'percent',adjustment:1000}]]){
  state=apply(state,{type:'rate_plan_save',propertyId,id:'fixture-'+code,at:'2027-01-01T00:00:00Z',actor:'offline-test',code,name,roomTypeIds,...extra});
}
state=apply(state,{...manual,id:'hk-offline',type:'housekeeping_task',date:'2027-12-31',resourceId:'TEST-KL-R3',
  taskType:'checkout',status:'open',assignee:'',note:''});
state=apply(state,{...manual,type:'directory_entry_save',kind:'meal',id:'offline-breakfast',name:'TEST Breakfast',pricingMethod:'person',unitAmount:1275});
const mealId=directoryEntries(state,propertyId,'meal')[0].entryId;
state=apply(state,{...manual,type:'meal_grant',id:'offline-grant',orderId:'overview-synthetic',mealId,usageDate:'2027-12-31',quantity:3});
state=apply(state,{...manual,type:'meal_redeem',id:'offline-redemption',entitlementId:'offline-grant',at:'2027-12-31T03:20:00Z',quantity:1});
const visible=offlineRoomFixture();
state.orders.push(...visible.orders);state.reservations.push(visible.reservation);
function offlineTest(initial,entry){
  if(location.protocol!=='file:')throw Error('Offline files only');
  let step='start';
  const status=text=>{
    document.title='JOVIAN RATE TEST '+text;
    const el=document.querySelector('#test-output');
    el.textContent=document.title;
  };
  const values=new Map([['cohub-pms-demo-v1',JSON.stringify(initial)]]);
  const data=()=>JSON.parse(values.get('cohub-pms-demo-v1'));
  Object.defineProperty(window,'localStorage',{value:{getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,String(v)),removeItem:k=>values.delete(k)}});
  window.fetch=async url=>{if(url!=='/api/mode')throw Error('offline');return new Response('',{status:404});};
  const get=selector=>{const n=document.querySelector(selector);if(!n)throw Error('Missing control '+selector);return n;};
  const click=selector=>get(selector).click();
  const set=(name,value)=>{
    const input=get('#rate-bulk-form [name="'+name+'"]');
    input.value=value;
    for(const ev of ['input','change'])input.dispatchEvent(new Event(ev,{bubbles:true}));
  };
  const assert=ok=>{if(!ok)throw Error('Check failed');};
  const tick=()=>new Promise(r=>setTimeout(r,100));
  async function run(){
    step='module';
    await import(entry);
    step='property';
    click('[data-property="TEST-KL"]');
    click('#global-nav [data-view=calendar]');
    step='room board';
    click('#nav [data-view=roomBoard]');
    const snapshot=JSON.stringify(data());
    get('[data-board-query] [name=from]').value='2027-12-31';
    get('[data-board-query] [name=to]').value='2028-01-01';
    click('[data-board-query] [type=submit]');
    assert(document.querySelectorAll('[data-board-results] tr[data-unit]').length===50);
    click('[data-board-next]');
    assert(document.querySelectorAll('[data-board-results] tr[data-unit]').length===30);
    click('[data-board-preview]');
    assert(document.querySelectorAll('[data-board-print] tr[data-unit]').length===80);
    click('#utility-close');
    assert(JSON.stringify(data())===snapshot);
    step='housekeeping overview';
    click('#nav [data-view=hkCalendar]');
    get('#hk-start').value='2027-12-31';
    get('#hk-start').dispatchEvent(new Event('change',{bubbles:true}));
    assert(document.querySelectorAll('[data-hk-day]').length===14);
    assert(get('[data-hk-day]').dataset.pending==='1');
    assert(get('[data-hk-unit="TEST-KL-R1"] [data-hk-span="stayover"]'));
    click('[data-hk-open="hk-offline"]');
    assert(document.querySelectorAll('[data-hk-row]').length===1);
    assert(get('[data-hk-approver]').textContent==='—');
    click('[data-hk-reset]');
    click('[data-hk-generate]');
    get('#hk-gen [name=date]').value='2028-01-02';
    get('#hk-gen [name=date]').dispatchEvent(new Event('change',{bubbles:true}));
    assert(get('#hk-preview').textContent.includes('R01')&&!get('#hk-preview').textContent.includes('TEST Overview'));
    click('#utility-close');
    assert(JSON.stringify(data())===snapshot);
    step='meal desk';
    click('#nav [data-view=mealDesk]');
    for(const name of ['from','to'])get('#meal-filter [name='+name+']').value='2027-12-31';
    get('#meal-filter [name=redemption]').value='partial';
    get('#meal-filter').requestSubmit();
    assert(get('[data-meal-remaining]').textContent==='2');
    click('[data-meal-tab=summary]');
    assert(get('[data-meal-group]').textContent.includes('12.75'));
    assert(JSON.stringify(data())===snapshot);
    click('#nav [data-view=rates]');
    step='calendar';
    get('#rate-page-date').value='2027-12-31';
    get('#rate-page-date').dispatchEvent(new Event('change',{bubbles:true}));
    click('[data-rate-multi]');click('[data-rate-select]');
    assert(document.querySelectorAll('[data-rate-cell][data-selected]').length===1);
    click('[data-rate-multi]');
    assert(document.querySelectorAll('[data-rate-cell][data-selected]').length===0);
    step='scope';
    const open=()=>{
      click('[data-rate-batch-open]');click('[data-rate-all]');
      assert(document.querySelectorAll('[data-rate-target]:checked').length===3);
      set('from','2027-12-31');set('to','2028-01-02');
    };
    const submit=async()=>{
      click('#rate-bulk-form [name=confirmed]');
      assert(!get('[data-apply-rates]').disabled);
      click('[data-apply-rates]');await tick();assert(!get('#utility-dialog').open);
    };
    open();click('[data-add-rate-range]');set('extraFrom','2028-01-01');set('extraTo','2028-01-03');
    click('[name=weekday][value="7"]');set('amount','123.45');set('sale','closed');set('cta','true');
    step='preview';
    assert(get('[data-rate-preview]').dataset.days==='3');
    click('#rate-bulk-form [name=confirmed]');set('minStay','4');set('maxStay','2');
    assert(get('[data-apply-rates]').disabled&&data().rateChanges.length===0);
    set('minStay','1');
    step='save1';
    await submit();
    assert(data().rateChanges.length===12&&new Set(data().rateChanges.map(r=>r.batchId)).size===1);
    assert(!data().rateCells.some(c=>c.date==='2028-01-02'));
    assert(data().rateCells.some(c=>c.planCode==='DER'&&c.amount===13580));
    get('[data-rate-view]').value='restrictions';
    get('[data-rate-view]').dispatchEvent(new Event('change',{bubbles:true}));
    assert(!get('[data-rate-restrictions]').hidden);
    step='save2';
    open();set('priceMode','percent');set('amount','-10');
    assert(get('#rate-bulk-form [name=confirmed]').disabled);
    set('to','2028-01-01');await submit();
    assert(data().rateChanges.length===20);
    assert(data().rateCells.filter(c=>c.amount===11111).length===6);
    step='history';
    click('#nav [data-view=rateHistory]');
    const count=()=>document.querySelectorAll('[data-rate-history-row]').length;
    assert(count()===8);
    const item=get('#rate-history-filter [name=item]');
    item.value='cta';item.dispatchEvent(new Event('change',{bubbles:true}));
    assert(count()===4);
    step='overview';
    const input=(s,value)=>{
      const el=get(s);
      el.value=value;
      for(const name of ['input','change'])el.dispatchEvent(new Event(name,{bubbles:true}));
    };
    input('#date','2027-12-31');
    click('#global-nav [data-view=home]');
    step='shortcuts';
    click('[data-home=configure]');
    assert(get('[data-shortcut-count]').textContent==='6');
    click('[data-shortcut-id=orders] [data-direction="-1"]');
    click('#shortcut-form .primary');
    assert(document.querySelectorAll('.shortcut-grid [data-home]')[2].dataset.home==='orders');
    click('[data-home=calendar]');
    step='display';
    click('[data-cal-tool=display]');
    input('#display-form [name=dailyGroup]','room');
    input('#display-form [name=tone]','dark');
    input('#display-form [name=color-confirmed]','violet');
    click('#display-form .primary');
    assert(get('.calendar.tone-dark .calendar-booking.status-violet'));
    click('[data-cal-view=dailyStays]');click('[data-cal-tool=display]');
    assert(get('#display-form [name=dailyGroup]').value==='room');
    click('[data-display-cancel]');
    click('#global-nav [data-view=home]');
    step='overview';
    click('[data-home-queue=arrivals]');
    assert(document.querySelectorAll('[data-today-tab]').length===6);
    assert(get('[data-today-count=orders]').textContent==='1');
    click('[data-today-tab=departures]');
    assert(get('[data-today-count=orders]').textContent==='0');
    click('#utility-close');
    step='room charges';
    click('#global-nav [data-view=dataCenter]');
    click('#nav [data-view=roomCharge]');
    input('[data-finance-filter=query]','absent synthetic stay');
    assert(!get('[data-room-charge-totals]').textContent.includes('120.00'));
    input('[data-finance-filter=query]','Overview');
    assert(get('[data-room-charge-totals]').textContent.includes('120.00'));
    assert(document.querySelectorAll('#content [data-open-stay]').length===1);
    step='movement and sources';
    click('#nav [data-view=roomMovement]');
    assert(get('[data-movement-grid]').textContent.includes('TEST Overview'));
    click('#global-nav [data-view=home]');
    click('[data-home=cashflow]');
    const amountFor=key=>get('[data-source-total] [data-amount='+key+']').textContent;
    assert(amountFor('regular').includes('35.25')&&amountFor('note').includes('6.00')&&amountFor('total').includes('41.25'));
    input('[data-finance-filter=to]','2028-01-01');
    input('[data-finance-filter=from]','2028-01-01');
    assert(!amountFor('total').includes('6.00')&&!amountFor('total').includes('41.25'));
    click('#global-nav [data-view=dataCenter]');
    step='cashier receipts';
    click('#nav [data-view=parityWorkspace]');
    click('[data-transaction-view=transactionDetail]');
    const basis='#content [name=dateType]';
    const receiptShown=()=>get('[data-receipt-totals]').textContent.includes('35.25');
    assert(get(basis).value==='start'&&receiptShown());
    input(basis,'end');
    assert(!receiptShown());
    input(basis,'transaction');
    assert(receiptShown());
    click('#global-nav [data-view=home]');
    click('[data-home-queue=created]');
    assert(get('[data-order-tab=created]').getAttribute('aria-selected')==='true');
    step='list filters';
    input('#list-type','hourly');
    assert(!document.querySelector('#content tbody tr'));
    click('[data-list-reset]');
    input('#list-room','TEST-KL-R1');
    assert(document.querySelectorAll('#content tbody tr').length===1);
    step='bundle filter and move';
    input('#list-bundle','yes');
    assert(!document.querySelector('#content tbody tr'));
    input('#list-bundle','no');
    click('[data-open-stay="overview-synthetic"]');
    assert(get('[data-stay-allocation]'));
    assert(get('#detail-move-from').max==='2028-01-01');
    input('#detail-move-from','2028-01-01');
    input('#detail-resource','TEST-KL-R4');
    assert(get('#detail-resource').value==='TEST-KL-R4');
    click('#detail-assign');
    assert(get('#detail-error').textContent.trim());
    click('#detail-close');
    assert(JSON.stringify(data().orders)===JSON.stringify(initial.orders));
    input('#list-bundle','all');
    step='limited reservation';
    click('[data-order-tab=all]');
    click('[data-list-reset]');
    const partial=data().reservations.find(r=>r.partialScope);
    assert(partial&&partial.stayIds.length===2);
    click(`[data-open-reservation="${partial.id}"]`);
    assert(get('#utility-body [data-limited-reservation]').textContent.trim());
    assert(document.querySelectorAll('#utility-body .stay-card').length===2);
    assert(!document.querySelector('#settle-reservation'));
    assert(get('#utility-body').textContent.includes('175.50')&&!get('#utility-body').textContent.includes('248.75'));
    get('#utility-dialog').close();
    step='limited desk';
    const {nightAuditPage}=await import('review/web/workspace-ui.js');
    const {arLedgerPage,arReportsPage,commissionPeriodPanel,financialWords}=await import('review/web/financial-ui.js');
    const propertyId='TEST-KL',scoped={...data(),roomScopeLimited:[propertyId],businessDate:'2027-12-31',
      handovers:[{propertyId,at:'2027-12-31T03:10:00Z',partialScope:true}]};
    const panel=document.createElement('div');
    for(const lang of ['zh','en','ms']){
      const options={propertyId,t:k=>financialWords[lang][k]||k,can:()=>true,lang,currency:String,escape:String};
      panel.innerHTML=nightAuditPage(scoped,propertyId,options);
      assert(panel.querySelector('[data-desk-scope]').textContent===financialWords[lang].deskScopeShift);
      assert(panel.querySelector('#night-audit-run').disabled&&!panel.querySelector('#handover-run'));
      for(const render of [arLedgerPage,arReportsPage,commissionPeriodPanel]){
        panel.innerHTML=render(scoped,options);
        assert(panel.querySelector('[data-desk-scope]').textContent===financialWords[lang].deskScopeFinance);
        assert(!panel.querySelector('form'));
      }
    }
    step='draft';
    click('#new');
    input('[data-row="0"] [data-field=end]','2028-01-02');
    input('[data-row="0"] [data-field=nightly]','70');
    const advanced=get('[data-daily-prices]');
    advanced.closest('details').open=true;
    advanced.click();
    const price='[data-daily-price="2028-01-01"]';
    input(price,'82.50');
    click('[data-daily-cancel]');
    click('[data-daily-prices]');
    assert(Number(get(price).value)===70);
    input(price,'82.50');
    click('[data-daily-apply]');
    assert(get('#reservation-total').textContent.includes('152.50'));
    step='items';
    click('#reservation-form [data-command=extra]');
    input('[data-extra-line] [name=name]','TEST');
    input('[data-extra-line] [name=unitAmount]','5.25');
    click('[data-item-cancel]');
    assert(get('#reservation-total').textContent.includes('152.50'));
    click('#reservation-form [data-command=extra]');
    input('[data-extra-line] [name=name]','TEST');
    input('[data-extra-line] [name=unitAmount]','5.25');
    click('[data-item-apply]');
    assert(get('#reservation-total').textContent.includes('157.75'));
    step='multiple room types';
    click('[data-command=toggle-bulk]');
    click('[data-command=bulk-multiple]');
    const rows=[...document.querySelectorAll('[data-bulk-type]')];
    assert(rows.length>=2);
    for(const [i,r] of rows.slice(0,2).entries()){
      const root='[data-bulk-type="'+r.dataset.bulkType+'"] ';
      input(root+'[data-bulk-field=quantity]',String(i+1));
      input(root+'[data-bulk-field=nightly]',i?'32.50':'70');
    }
    assert(get('[data-bulk-total]').textContent.includes('270.00'));
    click('[data-command=bulk-stage]');
    assert(document.querySelectorAll('[data-row]').length===4);
    assert(get('#reservation-total').textContent.includes('427.75'));
    for(const k of ['orders','resources','blocks'])assert(JSON.stringify(data()[k])===JSON.stringify(initial[k]));
    status('PASS | '+(navigator.userAgent.includes('Edg/')?'Edge':'Chromium')+' | assign + bundle | batch 427.75 | meals 2 | HK 14 | board 80 | desk 3 langs | sources 41.25 | movement | scope 175.50 | shortcuts | 20 changes | 6 tabs | 152.50 + 5.25 | room 120.00 | receipt 35.25');
  }
  run().catch(e=>status('FAIL '+step+' '+e.name+' '+String(e.message).slice(0,90)));
}
const html=read('web/index.html').replace(/<script [^>]*src="[^"]+"><\/script>/g,'')
 .replace(/<link rel="stylesheet" href="([\w-]+\.css)">/g,(_,name)=>'<style>'+read('web/'+name)+'</style>')
 .replace('<head>','<head><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; img-src data:; connect-src \'none\'; style-src \'unsafe-inline\'; script-src \'unsafe-inline\' data:; base-uri \'none\'; form-action \'none\'">')
 .replace(/<title>[^<]+<\/title>/,'<title>JOVIAN RATE TEST LOADING</title>')
 .replace('</head>','<script type="importmap">'+JSON.stringify({imports})+'</script></head>')
 .replace('</body>','<div id="test-output" style="background:#153e34;color:white;position:fixed;bottom:0;left:0;right:0;padding:12px;z-index:9999;font:15px system-ui">Offline synthetic test</div><script type="module">('+offlineTest.toString()+')('+JSON.stringify(state).replaceAll('<','\\u003c')+','+JSON.stringify(entry)+')</script></body>');
if(!html.includes('Content-Security-Policy')||html.includes('src="app.js"'))throw Error('Template changed');
writeFileSync(resolve(process.argv[2]),html);
console.log(Object.keys(imports).length,'modules for synthetic offline browser check');
