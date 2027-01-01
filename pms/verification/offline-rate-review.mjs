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
moduleUrl('src/nobeds-orders.js');
moduleUrl('src/smartorder-sync.js');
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
state.ratePlans.find(p=>p.propertyId===propertyId&&p.code==='WK').weekdayAmounts=[0,14000,14000,14000,13579,12000,11000];
state=apply(state,{...manual,id:'hk-offline',type:'housekeeping_task',date:'2027-12-31',resourceId:'TEST-KL-R3',
  taskType:'checkout',status:'open',assignee:'',note:''});
state=apply(state,{...manual,type:'directory_entry_save',kind:'meal',id:'offline-breakfast',name:'TEST Breakfast',pricingMethod:'person',unitAmount:1275});
const mealId=directoryEntries(state,propertyId,'meal')[0].entryId;
state=apply(state,{...manual,type:'meal_grant',id:'offline-grant',orderId:'overview-synthetic',mealId,usageDate:'2027-12-31',quantity:3});
state=apply(state,{...manual,type:'meal_redeem',id:'offline-redemption',entitlementId:'offline-grant',at:'2027-12-31T03:20:00Z',quantity:1});
// A separate future date keeps the daily overview and first rate batch unchanged.
const lateBase={propertyId,date:'2028-02-29',at:'2028-02-29T05:15:00Z',actor:'offline-test'};
state=apply(state,{...lateBase,id:'late-rate',type:'directory_entry_save',kind:'hourly',name:'TEST midnight',
  roomTypeId:room,minHours:1,maxHours:4,unitHours:1,baseAmount:4000,unitAmount:1500});
const hourlyId=directoryEntries(state,propertyId,'hourly').find(d=>d.name==='TEST midnight').entryId;
state=apply(state,{...lateBase,id:'late-slot',type:'create_hourly',guest:'TEST Late',hourlyId,
  usageDate:lateBase.date,startTime:'22:00',hours:2,resourceId:'TEST-KL-R7'});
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
    const planSearch=get('#content [data-rate-plan-search]');
    planSearch.value='wk';planSearch.dispatchEvent(new Event('input',{bubbles:true}));
    assert(document.querySelectorAll('#content [data-rate-plan]:not([hidden])').length===1);
    planSearch.value='';planSearch.dispatchEvent(new Event('input',{bubbles:true}));
    assert(document.querySelectorAll('#content [data-rate-plan]:not([hidden])').length===4);
    click('[data-rate-multi]');click('[data-rate-select]');
    assert(document.querySelectorAll('[data-rate-cell][data-selected]').length===1);
    click('[data-rate-multi]');
    assert(document.querySelectorAll('[data-rate-cell][data-selected]').length===0);
    step='scope';
    const open=()=>{
      click('[data-rate-batch-open]');
      assert(get('#rate-bulk-form .rate-quick').hidden&&get('#rate-bulk-form [name=amount]').disabled);
      click('[data-rate-all]');
      assert(!get('#rate-bulk-form .rate-quick').hidden&&!get('#rate-bulk-form [name=amount]').disabled);
      assert(document.querySelectorAll('[data-rate-linked]').length===1);
      assert(get('[data-rate-linked]').textContent.includes('DER')&&!get('[data-rate-linked]').querySelector('input,button'));
      assert(document.querySelectorAll('[data-rate-target]:checked').length===3);
      set('from','2027-12-31');set('to','2028-01-02');
    };
    const submit=async()=>{
      click('#rate-bulk-form [name=confirmed]');
      assert(!get('[data-apply-rates]').disabled);
      click('[data-apply-rates]');await tick();assert(!get('#utility-dialog').open);
    };
    open();set('amount','187');click('[data-cancel-rates]');
    assert(!get('#utility-dialog').open&&JSON.stringify(data())===snapshot);
    open();assert(get('#rate-bulk-form [name=amount]').value==='');
    click('[data-add-rate-range]');set('extraFrom','2028-01-01');set('extraTo','2028-01-03');
    click('[name=weekday][value="7"]');
    const current=get('[data-rate-current][data-defaults="3"]');
    assert(current.dataset.days==='3'&&current.textContent.includes('135.79')&&current.textContent.includes('0.00'));
    assert(get('[data-rate-current][data-missing="3"]'));
    set('amount','123.45');set('sale','closed');set('cta','true');
    step='preview';
    assert(get('[data-rate-preview]').dataset.days==='3');
    assert(get('[data-rate-limit-count]').dataset.rateLimitCount==='12');
    assert(document.querySelectorAll('[data-rate-rule="sale"]').length===12);
    assert(document.querySelectorAll('[data-rate-rule="cta"]').length===12);
    assert(document.querySelectorAll('[data-rate-preview-label]').length===60);
    step='hidden plan review';
    click('#rate-bulk-form [name=confirmed]');
    const scopeSearch=get('[data-rate-search]');
    scopeSearch.value='WK';scopeSearch.dispatchEvent(new Event('input',{bubbles:true}));
    assert(get('[data-rate-hidden]').dataset.rateHidden==='2'&&get('[data-rate-preview-hidden]'));
    assert(get('[data-apply-rates]').disabled&&!get('#rate-bulk-form [name=confirmed]').checked);
    scopeSearch.value='';scopeSearch.dispatchEvent(new Event('input',{bubbles:true}));
    assert(get('[data-rate-hidden]').hidden);
    assert(getComputedStyle(get('#rate-bulk-form [name=confirmed]').closest('label')).flexDirection==='row');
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
    open();set('priceMode','percent');set('quickSign','minus');set('amount','10');
    assert(get('[data-rate-sign]').value==='minus');
    assert(get('#rate-bulk-form [name=confirmed]').disabled);
    set('to','2028-01-01');
    step='silent price mode';
    click('#rate-bulk-form [name=confirmed]');
    get('#rate-bulk-form [name=priceMode]').value='fixed';
    click('[data-apply-rates]');await tick();
    assert(data().rateChanges.length===12&&get('#utility-dialog').open);
    assert(get('[data-apply-rates]').disabled&&get('#rate-bulk-form [name=confirmed]').disabled);
    assert(get('[data-quick-label]').textContent.includes('MYR'));
    assert(get('#rate-bulk-form [name=amount]').value===''&&
      Array.from(document.querySelectorAll('[data-rate-amount]')).every(el=>!el.value));
    set('priceMode','percent');set('quickSign','minus');set('amount','10');
    step='save corrected units';
    const direction=get('[data-rate-sign]');
    click('#rate-bulk-form [name=confirmed]');
    direction.value='plus';direction.dispatchEvent(new Event('change',{bubbles:true}));
    assert(get('[data-apply-rates]').disabled&&get('[data-rate-preview]').textContent.includes('135.80'));
    direction.value='minus';direction.dispatchEvent(new Event('change',{bubbles:true}));
    assert(get('[data-rate-preview]').textContent.includes('111.11'));
    await submit();
    assert(data().rateChanges.length===20);
    assert(data().rateCells.filter(c=>c.amount===11111).length===6);
    step='history';
    click('#nav [data-view=rateHistory]');
    const count=()=>document.querySelectorAll('[data-rate-history-row]').length;
    assert(count()===8);
    assert(get('#content').textContent.includes('135.79')&&get('#content').textContent.includes('0.00'));
    assert(data().rateChanges.some(r=>r.defaultBefore===13579)&&data().rateChanges.some(r=>r.defaultBefore===0));
    const item=get('#rate-history-filter [name=item]');
    item.value='cta';item.dispatchEvent(new Event('change',{bubbles:true}));
    assert(count()===4);
    step='overview';
    const input=(s,value)=>{
      const el=get(s);
      el.value=value;
      for(const name of ['input','change'])el.dispatchEvent(new Event(name,{bubbles:true}));
    };
    step='rate changes in reports';
    {
      const unchanged=JSON.stringify(data());
      click('#global-nav [data-view=dataCenter]');
      click('#nav [data-view=parityWorkspace]');
      const setReport=(name,value)=>input('[data-parity-query] [name="'+name+'"]',value);
      const table=()=>get('[data-parity-results]');
      const rows=()=>table().querySelectorAll('tbody tr');
      setReport('kind','failedReservations');setReport('status','confirmed');setReport('lineKind','room');
      setReport('kind','rateHistory');
      assert(get('[data-parity-query] [name=status]').disabled);
      setReport('from','2027-12-31');setReport('to','2028-01-03');setReport('adjustmentItem','cta');
      assert(rows().length===12);
      const first=data().rateChanges[0],stamp=new Date(Date.parse(first.at)+8*3600000).toISOString().slice(0,10);
      setReport('operationFrom',stamp);setReport('operationTo',stamp);
      setReport('planCode','DER');setReport('search',first.batchId.slice(0,8));
      assert(rows().length===3);
      const content=table().textContent;
      assert(content.includes('MYR 135.80')&&content.includes(stamp)&&content.includes('MYT'));
      assert(!content.includes('2028-01-02')&&!content.includes(first.batchId)&&!content.includes('roomTypeId'));
      setReport('search','MYR 135.80');assert(rows().length===3);
      setReport('search','roomTypeId');assert(!table().textContent.includes('MYR 135.80'));
      setReport('search',first.batchId);assert(rows().length===3);
      setReport('from','2028-01-02');setReport('to','2028-01-02');
      assert(!table().textContent.includes('MYR 135.80'));
      setReport('to','2028-01-03');
      assert(rows().length===1&&table().textContent.includes('2028-01-03'));
      assert(JSON.stringify(data())===unchanged);
    }
    step='overview';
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
    assert(get('#detail-panel [data-stay-period]').textContent.includes('2027-12-31'));
    assert(get('#detail-panel [data-stay-guests]').textContent.includes('1'));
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
    step='hourly departure';
    click('[data-open-stay="late-slot"]');
    const period='2028-02-29 22:00 → 24:00';
    assert(get('#detail-panel [data-stay-period]').textContent===period);
    assert(get('#allocation-state').textContent.includes(period));
    click('#detail-panel [data-reservation-history],#detail-dialog [data-reservation-history]');
    assert(get('[data-reservation-history-query] p').textContent.includes(period));
    click('#utility-close');
    click('#detail-dialog [data-stay-preview="print"]');
    click('[data-print-tab="registration"]');
    assert(get('[data-stay-print-card]').querySelectorAll('dd')[3].textContent==='2028-02-29 24:00');
    click('#utility-close');
    step='split tender draft';
    click('#detail-dialog [data-detail-tab="bill"]');
    const payBtn=get('#payment-form button.primary');
    assert(payBtn.disabled);
    const line='.pay-lines .pay-line';
    input(line+' [name=amount]','35.25');
    assert(payBtn.disabled);
    input(line+' [name=method]','cash');
    click('#payment-form [data-pay-add]');
    assert(payBtn.disabled);
    input(line+':last-child [name=method]','card');
    input(line+':last-child [name=amount]','19.75');
    assert(!payBtn.disabled&&get('[data-pay-total]').textContent.includes('55.00'));
    step='invalid refund must leave both lines unposted';
    const draftState=values.get('cohub-pms-demo-v1');
    input(line+':last-child [name=kind]','deposit_out');
    payBtn.click();
    await tick();
    assert(get('#detail-error').textContent.trim()&&values.get('cohub-pms-demo-v1')===draftState);
    assert(get(line+' [name=amount]').value==='35.25'&&get(line+':last-child [name=amount]').value==='19.75');
    input(line+':last-child [name=kind]','payment');
    assert(!payBtn.disabled&&get('[data-pay-total]').textContent.includes('55.00'));
    click('#detail-close');
    assert(JSON.stringify(data().orders)===JSON.stringify(initial.orders));
    assert(data().orders.find(o=>o.id==='late-slot').end==='2028-03-01');
    step='limited reservation';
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
    assert(get('[data-row="0"] [data-field=nightly]').value==='');
    assert(get('[data-row="0"] [data-field=nightly]').required);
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
    input('#composer-bulk [data-bulk=quantity]','31');
    assert(get('#reservation-error').textContent.includes('30')&&get('[data-command=bulk-stage]').disabled);
    assert(get('[data-command=bulk-assign]').disabled&&document.querySelectorAll('[data-row]').length===1);
    input('#composer-bulk [data-bulk=quantity]','0');
    assert(!get('#reservation-error').textContent);
    click('[data-command=bulk-multiple]');
    const rows=[...document.querySelectorAll('[data-bulk-type]')];
    assert(rows.length>=2);
    for(const [i,r] of rows.slice(0,2).entries()){
      const root='[data-bulk-type="'+r.dataset.bulkType+'"] ';
      input(root+'[data-bulk-field=quantity]',String(i+1));
      if(get(root+'[data-bulk-field=ratePlanCode]').value)input(root+'[data-bulk-field=ratePlanCode]','');
      assert(get(root+'[data-bulk-field=nightly]').value==='');
      assert(get('[data-command=bulk-stage]').disabled&&get('[data-command=bulk-assign]').disabled);
      input(root+'[data-bulk-field=nightly]',i?'32.50':'70');
    }
    assert(get('[data-bulk-total]').textContent.includes('270.00'));
    click('[data-command=bulk-stage]');
    assert(document.querySelectorAll('[data-row]').length===4);
    assert(get('#reservation-total').textContent.includes('427.75'));
    for(const k of ['orders','resources','blocks'])assert(JSON.stringify(data()[k])===JSON.stringify(initial[k]));
    // The draft isolation assertions above have finished. Work only on the two
    // synthetic visible stays in this page's in-memory fixture, with fetch disabled.
    step='cancel selected stays';
    get('#reservation-form').closest('dialog').close();
    click('#global-nav [data-view=orders]');
    click('[data-order-tab=all]');click('[data-list-reset]');
    const [chargedId,restoreId]=partial.stayIds;
    click(`[data-open-reservation="${partial.id}"]`);
    click(`#utility-body [data-open-stay="${restoreId}"]`);
    const cancelForm=get('#cancel-form');
    cancelForm.closest('details').open=true;
    click('#cancel-form [data-cancel-all]');
    assert(get('#cancel-form [data-cancel-count]').textContent==='2');
    input('#cancel-form [name=reason]','TEST two selected');
    input('#cancel-form [name=finalCharge]','12.75');
    const feeTarget=get('#cancel-form [data-cancel-fee-room]');
    const firstSelected=get('#cancel-form [name=cancelRoom]:checked');
    assert(!feeTarget.hidden&&firstSelected.value===chargedId);
    assert(feeTarget.textContent.endsWith(' · '+firstSelected.closest('.cancel-room').querySelector('b').textContent));
    assert(get('#cancel-form [data-cancel-total]').textContent.includes('175.50'));
    const previous=data();
    click('#cancel-form button');await tick();
    const cancelled=data(),events=cancelled.audit.slice(0,2);
    assert(events.every(e=>e.type==='cancel'&&e.cancelBatchId===events[0].id));
    assert(events[0].orderId===chargedId&&events[1].orderId===restoreId);
    assert(events[0].stayChange.after.charge===1275&&events[1].stayChange.after.charge===0);
    step='restore nightly charge';
    const confirmBefore=window.confirm;
    try{
      window.confirm=()=>true;
      click('[data-stay-reversal="restore_cancel"]');
      await tick();
    }finally{window.confirm=confirmBefore;}
    const restored=data(),original=previous.orders.find(o=>o.id===restoreId);
    const active=restored.orders.find(o=>o.id===restoreId);
    assert(active.status==='confirmed'&&active.finalCharge==null&&original.nightly===9550);
    assert(restored.audit[0].stayChange.before.charge===0&&restored.audit[0].stayChange.after.charge===9550);
    assert(JSON.stringify(active.transactions)===JSON.stringify(original.transactions));
    assert(restored.orders.find(o=>o.id===chargedId).status==='cancelled');
    click('#detail-dialog [data-detail-tab="bill"]');
    assert(get('#detail-dialog .folio-grid').textContent.includes('95.50'));
    click('#detail-close');
    step='amendment preview';
    click(`[data-open-reservation="${partial.id}"]`);
    click(`#utility-body [data-open-stay="${restoreId}"]`);
    click('#detail-dialog [data-detail-tab="details"]');
    get('#edit-form').closest('details').open=true;
    const balance=()=>get('#edit-form [data-amend-due]').textContent;
    assert(balance().includes('95.50'));
    input('#edit-form [name=end]','2029-02-12');
    assert(balance().includes('191.00'));
    input('#edit-form [name=nightly]','110.50');
    assert(balance().includes('221.00'));
    input('#edit-form [name=end]','2029-02-10');
    assert(!document.querySelector('[data-amend-due]')&&get('#edit-form button.primary').disabled);
    input('#edit-form [name=end]','2029-02-12');
    assert(balance().includes('221.00')&&!get('#edit-form button.primary').disabled);
    click('#detail-close');
    assert(JSON.stringify(restored)===JSON.stringify(data()));
    step='segmented arrival at audit';
    {
      const {apply,seed,folio}=await import('review/src/demo-store.js');
      const date='2028-02-28',move='2028-02-29',at=date+'T01:00:00Z';
      const send=(s,type,fields={})=>apply(s,{type,propertyId,date,at,id:'TEST-'+type,...fields});
      const room={guest:'TEST audit segment',gender:'any',productId:'room',nightly:10000};
      let sample=send(seed(),'create',{...room,id:'other',resourceId:'TEST-KL-R2',start:'2028-02-27',end:move});
      sample=send(sample,'checkin',{orderId:'other',date:'2028-02-27'});
      sample=send(sample,'create',{...room,id:'arrival',resourceId:'TEST-KL-R1',start:date,end:'2028-03-01'});
      sample=send(sample,'assign',{orderId:'arrival',resourceId:'TEST-KL-R2',fromDate:move,reason:'TEST tomorrow'});
      sample=send(sample,'business_date_init');
      const next=send(sample,'night_audit_handle_all');
      const arrived=next.orders.find(o=>o.id==='arrival');
      assert(arrived.status==='checked_in'&&arrived.resourceId==='TEST-KL-R2');
      assert(next.audit[0].handledAuditOrders[0].resourceId==='TEST-KL-R1');
      assert(folio(arrived).charge===20000&&arrived.transactions.length===0&&next.businessDate===date);
      const midnight=send(sample,'night_audit_handle_all',{at:date+'T16:00:00Z'});
      assert(midnight.audit[0].handledAuditOrders[0].skipped==='inventory');
    }
    step='handoff boundary';
    {
      const {apply,seed,preview}=await import('review/src/demo-store.js');
      const {rateAvailability}=await import('review/src/rate-availability.js');
      const propertyId='TEST-PG',one='TEST-PG-R1',two='TEST-PG-R2',date='2028-02-25';
      const s=seed(),type=s.resources.find(r=>r.id===one).roomTypeId;
      const request=(state,id,resourceId,start,end,arrivalTime,departureTime='12:00')=>apply(state,{
        type:'create_reservation',propertyId,id,actor:'TEST',date,at:date+'T01:00:00Z',
        guest:'TEST handoff',mode:'reserve',bookingKind:'individual',autoAssign:false,
        stays:[{roomTypeId:type,resourceId,productId:'room',gender:'any',start,end,arrivalTime,
          departureTime,adults:1,occupants:[{name:'TEST',gender:'any'}]}]});
      const a='2028-02-29',b='2028-03-01',c='2028-03-02';
      const first=request(s,'TEST-prior',one,a,b,'15:00','12:01');
      const untouched=JSON.stringify(first);
      const {bulkTypePreview}=await import('review/web/reservation-ui.js');
      const check=arrivalTime=>bulkTypePreview(first,propertyId,[],b,c,{arrivalTime,departureTime:'12:00'}).get(type);
      assert(check('12:00')===1&&check('12:01')===2);
      let rejected=false;
      try{request(first,'TEST-overlap',one,b,c,'12:00');}
      catch(e){rejected=e.message==='No continuous allocation satisfies inventory constraints';}
      assert(rejected&&JSON.stringify(first)===untouched);
      const exact=request(first,'TEST-same',one,b,c,'12:01');
      assert(preview(exact,propertyId).filter(r=>r.resourceId===one).length===2);
      step='continuous availability';
      const split=request(first,'TEST-next',two,b,c,'15:00');
      const free=(start,end)=>rateAvailability(split,propertyId,type,start,date,end);
      assert(free(a,b)===1&&free(b,c)===1&&free(a,c)===0);
    }
    step='stale quote';
    {
      const {createComposer,reservationWords}=await import('review/web/reservation-ui.js');
      const {seed,apply,folio}=await import('review/src/demo-store.js');
      const day='2028-02-28',second='2028-02-29',end='2028-03-01',propertyId='TEST-KL';
      let db=seed(),writes=0;
      const room=db.resources.find(r=>r.id===propertyId+'-R1');
      const type=db.roomTypes.find(t=>t.id===room.roomTypeId);
      type.defaultRatePlanCode='ALT';
      db.ratePlans=[{propertyId,roomTypeIds:[type.id],name:'TEST',code:'ALT',defaultAmount:6000}];
      const reprice=amount=>{db={...db,rateCells:[{propertyId,roomTypeId:type.id,planCode:'ALT',date:second,amount,sale:'open'}]};};
      reprice(7025);
      const fixture=createComposer({getState:()=>db,getProperty:()=>propertyId,getLanguage:()=>'en',
        businessDate:()=>day,t:k=>reservationWords.en[k]||k,can:()=>true,currency:n=>(n/100).toFixed(2),
        sources:['direct'],commit:async command=>{
          writes++;db=apply(db,{...command,propertyId,id:'TEST-draft',at:day+'T02:00:00Z',date:day});
        },onSaved:()=>{}});
      fixture.open({day,end,resourceId:room.id});
      const d=document.querySelectorAll('#reservation-dialog[open]');
      assert(d.length===1);
      const guest=d[0].querySelector('[data-field=guestFirst]');
      guest.value='TEST';guest.dispatchEvent(new Event('input',{bubbles:true}));
      const submit=()=>d[0].querySelector('[value=reserve]').click();
      assert(d[0].querySelector('#reservation-total').textContent.includes('130.25'));
      reprice(9200);
      d[0].querySelector('[data-command=booking-kind][data-kind=individual]').click();
      d[0].querySelector('[data-daily-prices]').click();
      assert(Number(document.querySelector('[data-daily-price="'+second+'"]').value)===70.25);
      assert(document.querySelectorAll('[data-daily-reference]')[1].textContent==='92.00');
      document.querySelector('[data-daily-close]').click();
      submit();await tick();
      assert(!writes&&d[0].querySelector('#reservation-total').textContent.includes('152.00'));
      assert(d[0].querySelector('#reservation-error').textContent.includes('Rates changed'));
      submit();await tick();
      assert(writes===1&&folio(db.orders[0]).charge===15200&&!fixture.isOpen());
      step='stale form values and arrival times';
      db=seed();
      fixture.open({day,end,resourceId:room.id});
      const field=name=>d[0].querySelector('[data-row="0"] [data-field="'+name+'"]');
      const setField=(node,value)=>{node.value=value;node.dispatchEvent(new Event('input',{bubbles:true}));};
      setField(d[0].querySelector('[data-field=guestFirst]'),'TEST');
      setField(field('arrivalTime'),'18:21');
      setField(field('departureTime'),'09:45');
      d[0].querySelector('[data-command=add]').click();
      assert(d[0].querySelector('[data-row="1"] [data-field=arrivalTime]').value==='18:21');
      assert(d[0].querySelector('[data-row="1"] [data-field=departureTime]').value==='09:45');
      d[0].querySelector('[data-row="1"] [data-command=remove]').click();
      setField(field('nightly'),'90');
      field('nightly').value='112';
      submit();await tick();
      assert(writes===1&&fixture.isOpen()&&!db.orders.length);
      assert(d[0].querySelector('#reservation-total').textContent.includes('224.00'));
      assert(d[0].querySelector('#reservation-error').textContent.includes('Nothing saved'));
      d[0].close();
      step='direct check-in total';
      const send=(type,fields={})=>db=apply(db,{type,propertyId,id:'TEST-'+type,date:day,at:day+'T03:00:00Z',...fields});
      db=seed();
      send('business_date_init');
      send('display_preferences_save',{preferences:{taxes:{tourism:{
        enabled:true,amount:1025,exemptCountries:['MY'],platformCollected:['agoda']
      }}}});
      fixture.open({day,end,resourceId:room.id});
      const f=d[0];
      const enter=(selector,value)=>{
        const field=f.querySelector(selector);
        field.value=value;
        for(const e of ['input','change'])field.dispatchEvent(new Event(e,{bubbles:true}));
      };
      enter('[data-field=guestFirst]','TEST');
      enter('[data-person-field=name]','TEST');
      enter('[data-field=ratePlanCode]','');
      enter('[data-field=nightly]','60');
      const direct=()=>f.querySelector('button[value=checkin]');
      const quote=()=>f.querySelector('[data-direct-quote]').textContent;
      assert(direct().disabled&&quote().includes('nationality'));
      enter('[data-field=country]','my');
      assert(quote().includes('Exempt')&&quote().includes('120.00'));
      enter('[data-field=country]','SG');
      assert(!direct().disabled&&quote().includes('140.50'));
      const property=db.properties.find(p=>p.id===propertyId);
      property.displayPreferences.taxes.tourism.amount=1250;
      direct().click();await tick();
      assert(writes===1&&db.orders.length===0&&quote().includes('145.00'));
      direct().click();await tick();
      assert(writes===2&&db.orders.length===1&&db.orders[0].status==='checked_in');
      assert(folio(db.orders[0]).charge===14500&&db.orders[0].extraCharges.length===1);
      step='dated room labels';
      const {filterOrders}=await import('review/src/order-filters.js');
      const {renderColumn}=await import('review/web/order-columns.js');
      const stay=db.orders[0].id;
      const planned={orderId:stay,resourceId:'TEST-KL-R2',fromDate:second,reason:'TEST future move'};
      let blocked=false;
      try{send('assign',planned);}catch(error){blocked=error.message==='future_room_move';}
      assert(blocked&&db.orders[0].resourceId===room.id);
      send('undo_checkin',{orderId:stay});
      send('assign',planned);
      send('checkin',{orderId:stay});
      assert(db.orders[0].extraCharges.length===1);
      for(const [workDay,roomLabel,other] of [[day,'R01','R02'],[second,'R02','R01']]){
        const hits=filterOrders(db,propertyId,workDay,{query:roomLabel});
        assert(hits.length===1&&hits[0].id===stay);
        assert(!filterOrders(db,propertyId,workDay,{query:other}).length);
        assert(renderColumn('allocation',{stays:hits},{day:workDay,propertyId,resources:db.resources})===roomLabel);
      }
      step='cleaning schedule';
      const {housekeepingTasks,housekeepingSchedule}=await import('review/src/demo-store.js');
      const task={resourceId:'TEST-KL-R2',taskType:'checkout',date:db.orders[0].end,status:'open',assignee:'',note:''};
      send('housekeeping_task',{...task,id:'TEST-clean',scheduleSource:'arrival'});
      send('assign',{id:'TEST-move-now',orderId:stay,resourceId:'TEST-KL-R3',fromDate:day,reason:'TEST move now'});
      const roomState=id=>db.resources.find(r=>r.id===propertyId+'-'+id).cleaning;
      assert(roomState('R1')==='dirty'&&roomState('R2')==='clean');
      assert(housekeepingTasks(db,propertyId)[0].scheduleReview);
      const beforeClose=JSON.stringify(db);
      let stop=false;
      try{send('housekeeping_task',{...task,taskId:'TEST-clean',status:'done'});}catch(e){stop=e.message==='state';}
      assert(stop&&JSON.stringify(db)===beforeClose);
      send('housekeeping_task',{...task,taskId:'TEST-clean',status:'cancelled'});
      const correct=housekeepingSchedule(db,propertyId,task.date);
      assert(correct.length===1&&correct[0].resourceId==='TEST-KL-R3');
      assert(folio(db.orders[0]).charge===14500);
      assert(JSON.stringify(restored)===JSON.stringify(data()));
      step='daily room totals';
      const {dashboard}=await import('review/src/dashboard.js');
      db=seed();
      const sample={guest:'TEST',start:day,end,source:'direct',gender:'any',productId:'room',nightly:10000};
      send('create',{...sample,id:'TEST-one',resourceId:room.id});
      send('create',{...sample,id:'TEST-two',resourceId:'TEST-KL-R2',end:second});
      send('assign',{...planned,orderId:'TEST-one'});
      const totals=dashboard(db,propertyId,day).today.room;
      assert(totals.sold===2&&totals.adr===10000&&totals.occ===0.2);
      step='meal and cancellation terms';
      db=seed();
      send('directory_entry_save',{kind:'meal',name:'TEST breakfast',unitAmount:900});
      const mealId=db.directoryHistory.at(-1).entryId;
      db.roomTypes.find(t=>t.id===room.roomTypeId).defaultRatePlanCode='ALT';
      db.ratePlans=[{propertyId,roomTypeIds:[room.roomTypeId],name:'TEST',code:'ALT',defaultAmount:6000,
        inclusions:[{mealId,per:'room',quantity:1}],cancellationPolicy:{kind:'partial',percent:1000}}];
      reprice(7025);
      fixture.open({day,end,resourceId:room.id});
      enter('[data-field=guestFirst]','TEST');
      const currentTerms=()=>f.querySelector('[data-plan-terms]').textContent;
      assert(currentTerms().includes('TEST breakfast × 1')&&currentTerms().includes('10%'));
      db.ratePlans[0].inclusions[0].quantity=3;
      db.ratePlans[0].cancellationPolicy.percent=3000;
      f.querySelector('[data-command=booking-kind][data-kind=individual]').click();
      const count=writes;
      submit();await tick();
      assert(writes===count&&!db.orders.length&&currentTerms().includes('TEST breakfast × 3')&&currentTerms().includes('30%'));
      assert(f.querySelector('#reservation-error').textContent===reservationWords.en.planReview);
      submit();await tick();
      const booked=db.orders[0];
      assert(writes===count+1&&booked.planMealNames[mealId]==='TEST breakfast'&&booked.planInclusions[0].quantity===3);
      assert(booked.cancellationPolicy.percent===3000&&folio(booked).charge===13025);
    }
    step='Malay room import preview';
    {
      const before=JSON.stringify(data());
      click('#global-nav [data-view=resourcesSettings]');
      click('#nav [data-view=importCenter]');
      const input=get('#import-file');
      async function choose(csv){
        const files=new DataTransfer();
        files.items.add(new File([csv],'TEST.csv',{type:'text/csv'}));
        input.files=files.files;
        await input.onchange();
      }
      await choose('Jenis bilik,Sabtu\nSynthetic,220');
      assert(get('#import-run').disabled);
      await choose('Jenis bilik,Kadar lalai,Sabtu\nSynthetic,180.50,220.00');
      assert(!get('#import-run').disabled);
      const price=get('[data-import-price]').textContent;
      assert(price.includes('180.50')&&price.includes('220.00'));
      step='booking channel and method';
      const category=get('#import-kind');category.value='bookings';
      category.dispatchEvent(new Event('change',{bubbles:true}));
      const row='Nama tetamu,Nombor bilik,Tarikh daftar masuk,Tarikh daftar keluar,Jumlah harga bilik,Saluran,Nombor tempahan saluran,Telah dibayar,Kaedah bayaran,Status\nTEST,R01,2029-06-01,2029-06-02,180,,TEST-079,50,Dikutip OTA,Ditempah';
      await choose(row);
      assert(get('#import-run').disabled&&/请填写渠道|provide the channel|nyatakan saluran/i.test(get('#import-preview').textContent));
      await choose(row.replace('180,,','180,Agoda,').replace('Telah dibayar','Telah dibayar (US$)'));
      assert(get('#import-run').disabled&&get('[data-import-issue]').dataset.importIssue==='currency');
      await choose(row.replace('180,,','180,Agoda,'));
      assert(!get('#import-run').disabled&&get('[data-import-source]').textContent.includes('Agoda'));
      assert(get('[data-import-method]').textContent.includes('OTA')&&get('[data-import-paid]').textContent.includes('50.00'));
      assert(JSON.stringify(data())===before);
    }
    step='Scoped rate calendar to channel trial';
    {
      const {seed,apply}=await import('review/src/demo-store.js');
      const {createChannelDayReader}=await import('review/src/rates.js');
      const {createChannelAvailabilityReader,channelInventoryConflicts}=await import('review/src/rate-availability.js');
      const propertyId='TEST-KL';
      let s=seed();
      const type=s.resources.find(r=>r.propertyId===propertyId&&r.productId==='room').roomTypeId;
      const common={propertyId,actor:'TEST',at:'2029-01-02T02:00:00Z',roomTypeIds:[type]};
      s=apply(s,{...common,id:'plan',type:'rate_plan_save',code:'DRILL',name:'Trial'});
      const rate={...common,type:'rates_bulk_update',planCode:'DRILL',weekdays:[1,2,3,4,5,6,7]};
      const d='2029-01-02',n='2029-01-03',z='2029-01-04';
      s=apply(s,{...rate,id:'closed',ranges:[{from:d,to:d}],amount:0,sale:'closed'});
      s=apply(s,{...rate,id:'open',ranges:[{from:n,to:n},{from:z,to:z}],amount:25021,minStay:2});
      const before=JSON.stringify(s);
      const terms=createChannelDayReader(s,propertyId,'DRILL');
      assert(terms(type,d).amount===0&&terms(type,d).sale==='closed');
      assert(terms(type,n).amount===25021&&terms(type,n).minStay===2&&terms(type,z).amount===25021);
      const available=createChannelAvailabilityReader(s,propertyId,d,{41:type});
      assert(available(type,n,2)>0);
      assert(channelInventoryConflicts(s,propertyId,{41:type,42:type}).size===2);
      assert(JSON.stringify(s)===before);
    }
    step='Bulk cleaning on a scheduled move day';
    {
      const {apply,seed}=await import('review/src/demo-store.js');
      const date='2028-02-28',move='2028-02-29';
      const send=(s,type,fields)=>apply(s,{type,propertyId,date,at:date+'T01:00:00Z',id:'TEST-'+type,...fields});
      let s=send(seed(),'create',{guest:'TEST move',gender:'any',productId:'room',nightly:10000,
        resourceId:'TEST-KL-R1',start:date,end:'2028-03-01'});
      s=send(s,'assign',{orderId:'TEST-create',resourceId:'TEST-KL-R2',fromDate:move,reason:'TEST move'});
      s=send(s,'checkin',{orderId:'TEST-create'});
      const before=JSON.stringify(s);
      const mark=resourceIds=>send(s,'bulk_clean',{resourceIds,date:move,at:move+'T04:00:00Z',cleaning:'dirty'});
      let blocked=false;
      try{mark(['TEST-KL-R3','TEST-KL-R2']);}catch(error){blocked=error.message==='occupied';}
      assert(blocked&&JSON.stringify(s)===before);
      const after=mark(['TEST-KL-R1']);
      assert(after.resources.find(r=>r.id==='TEST-KL-R1').cleaning==='dirty'&&JSON.stringify(s.orders)===JSON.stringify(after.orders));
    }
    step='First default after setup, invalid rate and walk-in reassignment';
    {
      const {seed,apply}=await import('review/src/demo-store.js');
      const {rateCalendar}=await import('review/web/rate-calendar.js');
      const propertyId='TEST-KL',start='2029-01-02',end='2029-01-03';
      const common={propertyId,date:start,at:start+'T07:00:00Z',actor:'TEST'};
      let s=seed();
      const setup={...common,type:'room_type_save',productId:'room',gender:'any',names:{en:'TEST Add rates later'},maxGuests:2};
      const roomTypeId='TEST-unpriced';
      s=apply(s,{...setup,id:roomTypeId});
      s=apply(s,{...setup,id:'set-price',roomTypeId,defaultRate:0,weekdayRates:[0,8650,8800,9000,9700,9700,9700]});
      const planCode=s.roomTypes.find(t=>t.id===roomTypeId).defaultRatePlanCode;
      assert(planCode&&s.ratePlans.find(p=>p.code===planCode).roomTypeIds[0]===roomTypeId);
      s.rateCells.push({propertyId,planCode,roomTypeId,date:end,amount:99999,minStay:6,maxStay:2});
      const probe=document.createElement('div');
      probe.innerHTML=rateCalendar(s,{propertyId,start,days:2});
      assert(probe.querySelector('[data-rate-default]')&&probe.textContent.includes('8650'));
      assert(probe.querySelector('[data-rate-cell-invalid]')&&!probe.textContent.includes('99999'));
      const walkIn={...common,type:'create_reservation',guest:'TEST',bookingKind:'individual',source:'direct',mode:'checkin',autoAssign:true};
      const stay={productId:'room',roomTypeId:'TEST-KL-legacy-room-any',gender:'any',start,end,adults:1,
        children:0,infants:0,occupants:[{name:'TEST',gender:'any'}],nightly:10000};
      for(const r of s.resources)if(r.propertyId===propertyId&&r.productId==='room'&&!['TEST-KL-R1','TEST-KL-R2'].includes(r.id))r.archived=true;
      s=apply(s,{...walkIn,id:'prior-arrival',date:'2029-01-01',at:'2029-01-01T07:00:00Z',
        stays:[{...stay,resourceId:'TEST-KL-R1',start:'2029-01-01',end:start}]});
      const first=JSON.stringify(s.orders[0]);
      s=apply(s,{...walkIn,id:'new-arrival',stays:[stay]});
      assert(JSON.stringify(s.orders[0])===first&&s.orders[1].resourceId==='TEST-KL-R2'&&s.orders[1].status==='checked_in');
    }
    step='Room groups and filtered closure periods';
    {
      const {apply,seed}=await import('review/src/demo-store.js');
      const {createDailyAvailabilityReader}=await import('review/src/rate-availability.js');
      const propertyId='TEST-KL',start='2028-02-28',end='2028-03-03';
      const unit=seed().resources.find(r=>r.id==='TEST-KL-R1');
      const initial=seed(),read=createDailyAvailabilityReader(initial,propertyId,start);
      const common={propertyId,date:start,at:start+'T01:00:00Z',actor:'TEST'};
      const request={...common,id:'filtered',type:'bulk_block',
        resourceIds:[unit.id],reason:'TEST closed',ranges:[{start,end},{start:'2028-03-02',end:'2028-03-07'}],
        weekdays:[1,2,4]};
      const updated=apply(initial,request),after=createDailyAvailabilityReader(updated,propertyId,start);
      assert(updated.audit[0].roomStatusRows.length===3);
      for(const date of [start,'2028-02-29','2028-03-01','2028-03-02','2028-03-03','2028-03-06','2028-03-07']){
        const sold=['2028-02-28','2028-02-29','2028-03-02','2028-03-06'].includes(date);
        assert(read(unit.roomTypeId,date)-after(unit.roomTypeId,date)===Number(sold));
      }
      const prior=apply(initial,{...common,type:'create',id:'existing-test',productId:'room',guest:'TEST',nightly:11000,
        gender:'any',resourceId:unit.id,start:'2028-03-06',end:'2028-03-07'});
      let rejected=false;
      try{apply(prior,request);}catch(e){rejected=e.message==='No continuous allocation satisfies inventory constraints';}
      assert(rejected&&prior.blocks.length===0&&prior.orders.length===1);
    }
    step='Same OTA reference across sources';
    {
      const {seed,apply}=await import('review/src/demo-store.js');
      const {nobedsSyncCommand}=await import('review/src/nobeds-orders.js');
      const {syncCommand}=await import('review/src/smartorder-sync.js');
      const propertyId='TEST-KL';
      let s=seed();
      const type=s.resources.find(r=>r.propertyId===propertyId&&r.productId==='room').roomTypeId;
      const booking={order_id:123,room_id:41,checkin:'2029-01-03',checkout:'2029-01-05',total:300.50,prepay:50,
        status:'New',referral:'Booking.com',referral_order_id:'TEST-CROSS'};
      const run=changes=>nobedsSyncCommand(s,propertyId,{...booking,...changes},{41:type},'offline-1');
      const c=run({}).command;
      assert(c&&c.stays.length===1);
      s=apply(s,{...c,id:'cross-demo',actor:'TEST',at:'2029-01-01T01:00:00Z'});
      const before=JSON.stringify(s);
      const duplicate=run({order_id:124,status:'Cancelled'});
      assert(duplicate.command===null&&duplicate.comparison.current[0].amount===30050&&duplicate.comparison.fields.includes('reference'));
      assert(!run({status:'Cancellation requested',prepay:0}).command);
      const detail={orderNum:'TESTSO',reserveName:'TEST',currency:'MYR',channelName:'Booking.com',
        channelOrderNums:['TEST-CROSS'],payType:1,channelCode:3,reserveStatus:2,totalPaidAmount:50,
        accomOrderInfos:[{roomOrderNum:1,status:40,roomSerialNum:'R01',checkInTime:'2029-01-03 15:00:00',
        checkOutTime:'2029-01-05 12:00:00',roomTotalAmount:300.50,roomRateDetails:[]}]};
      const reverse=syncCommand(s,propertyId,detail,'offline-2');
      assert(!reverse.command&&reverse.problems[0].code==='channel_reference_conflict');
      const original=seed(),incoming=syncCommand(original,propertyId,
        {...detail,channelOrderNums:['TEST-CROSS','TEST-ALT']},'offline-3').command;
      const prior=apply(original,{...incoming,id:'prior-stay',actor:'TEST',at:'2029-01-01T01:00:00Z'});
      const saved=JSON.stringify(prior);
      for(const conflict of [{...detail,orderNum:'TESTSO2'},
        {...detail,channelName:'',totalPaidAmount:0,accomOrderInfos:[{...detail.accomOrderInfos[0],status:50}]},
        {...detail,channelName:'Agoda',totalPaidAmount:0,accomOrderInfos:[{...detail.accomOrderInfos[0],status:50}]}]){
        const r=syncCommand(prior,propertyId,conflict,'offline-4');
        assert(!r.command&&r.problems[0].code==='channel_reference_conflict');
      }
      const alt=nobedsSyncCommand(prior,propertyId,{...booking,referral_order_id:'TEST-ALT'},{41:type},'offline-alt');
      assert(!alt.command&&alt.comparison.fields.includes('reference'));
      const again=syncCommand(prior,propertyId,{...detail,orderNum:'OTHER',channelOrderNums:['TEST-ALT']},'offline-alt');
      assert(!again.command&&again.problems[0].code==='channel_reference_conflict');
      let stopped=false;
      try{
        apply(prior,{type:'create',id:'TEST-SECOND',guest:'TEST',propertyId,roomTypeId:type,
          productId:'room',gender:'any',start:'2029-01-07',end:'2029-01-08',nightly:10000,
          source:'booking',channelOrderId:' TEST-ALT ',at:'2029-01-01T01:05:00Z'});
      }catch(e){stopped=e.message==='duplicate_channel';}
      assert(stopped);
      const fromChannel=nobedsSyncCommand(prior,propertyId,booking,{41:type},'offline-5');
      assert(!fromChannel.command&&fromChannel.duplicates.length===1&&fromChannel.reviews.length===0);
      const revised=nobedsSyncCommand(prior,propertyId,{...booking,total:425.75,checkout:'2029-01-06'},{41:type},'offline-6');
      assert(!revised.command&&revised.comparison.current[0].amount===30050&&revised.comparison.incoming.amount===42575);
      assert(revised.comparison.fields.includes('dates')&&revised.comparison.fields.includes('price'));
      assert(JSON.stringify(prior)===saved&&prior.orders.find(o=>o.external?.orderNum==='TESTSO').transactions[0].amount===5000);
      assert(JSON.stringify(s)===before);
    }
    step='multi-year batch';
    {
      const before=data(),dates=['2031-01-01','2034-02-02'];
      click('#global-nav [data-view=calendar]');click('#nav [data-view=rates]');
      click('[data-rate-batch-open]');
      const targets=Array.from(document.querySelectorAll('[data-plan-choice]')).filter(n=>n.textContent.includes('WK'));
      assert(targets.length===1);
      const target=targets[0].querySelector('[data-rate-target]');
      if(!target.checked)target.click();
      set('from',dates[0]);set('to',dates[0]);click('[data-add-rate-range]');
      set('extraFrom',dates[1]);set('extraTo',dates[1]);set('amount','263.71');
      assert(get('[data-rate-preview]').dataset.days==='2');
      await submit();
      const saved=data(),newRows=saved.rateChanges.slice(before.rateChanges.length);
      assert(newRows.length===2&&new Set(newRows.map(r=>r.batchId)).size===1);
      assert(newRows.every(r=>r.after.amount===26371&&r.after.planCode==='WK'));
      assert(JSON.stringify(saved.orders)===JSON.stringify(before.orders));
      step='multi-year history';
      click('#nav [data-view=rateHistory]');
      input('#rate-history-filter [name=item]','amount');
      input('#rate-history-filter [name=planCode]','WK');
      input('#rate-history-filter [name=from]',dates[0]);input('#rate-history-filter [name=to]',dates[1]);
      assert(count()===1&&dates.every(day=>get('[data-history-dates]').textContent.includes(day)));
      const historyRow=get('[data-rate-history-row]');
      const label=historyRow.cells[0].textContent,operator=historyRow.cells[6].textContent;
      step='multi-year report';
      click('#global-nav [data-view=dataCenter]');click('#nav [data-view=parityWorkspace]');
      const select=(key,value)=>input('[data-parity-query] [name="'+key+'"]',value);
      select('kind','rateHistory');select('from',dates[0]);select('to',dates[1]);select('planCode','WK');
      select('search',newRows[0].batchId.slice(0,8));
      const result=get('[data-parity-results]');
      assert(result.querySelectorAll('tbody tr').length===2&&dates.every(day=>result.textContent.includes(day)));
      select('search',label);
      assert(result.querySelectorAll('tbody tr').length===2);
      if(operator&&operator!=='—')select('actor',' '+operator+' ');
      assert(result.querySelectorAll('tbody tr').length===2);
      assert(!get('[data-parity-csv]').disabled&&result.textContent.includes('263.71'));
      step='rate search after adding and removing a favourite';
      for(const pressed of ['true','false']){
        click('[data-parity-query] .fav-star');
        assert(get('[data-parity-query] .fav-star').getAttribute('aria-pressed')===pressed);
        assert(get('[data-parity-query] [name=planCode]').value==='WK');
        assert(get('[data-parity-query] [name=search]').value===label);
        assert(get('[data-parity-results]').querySelectorAll('tbody tr').length===2);
      }
      assert(JSON.stringify(data())===JSON.stringify(saved));
    }
    step='same price reopening';
    {
      const {apply,seed}=await import('review/src/demo-store.js');
      const {previewRateBatch,quoteRateStay}=await import('review/src/rates.js');
      const {parityReport}=await import('review/src/financial-reports.js');
      const {rateHistoryPage,rateHistoryMatcher}=await import('review/web/workspace-ui.js');
      const propertyId='TEST-KL',roomTypeId=propertyId+'-legacy-room-any',dates=['2031-01-01','2034-02-02'];
      let history=seed();
      const send=(id,body)=>{history=apply(history,{id,propertyId,roomTypeIds:[roomTypeId],
        at:'2028-02-28T16:01:00Z',date:'2028-02-29',actor:'TEST',...body});};
      send('base',{type:'rate_plan_save',code:'BASE',name:'TEST base'});
      send('child',{type:'rate_plan_save',code:'CHILD',name:'TEST linked',parentCode:'BASE',adjustmentMode:'delta',adjustment:1000});
      const cmd={type:'rates_bulk_update',planCode:'BASE',amount:10000,weekdays:[1,2,3,4,5,6,7],
        ranges:dates.map(date=>({from:date,to:date}))};
      send('initial',cmd);
      const row=date=>history.rateCells.find(r=>r.planCode==='CHILD'&&r.date===date);
      row(dates[0]).sale=null;
      delete row(dates[1]).sale;
      const repair={...cmd,sale:'open'},snapshot=JSON.stringify(history);
      assert(previewRateBatch(history,{propertyId,roomTypeIds:[roomTypeId],...repair}).length===3);
      assert(JSON.stringify(history)===snapshot);
      send('repair',repair);
      assert(row(dates[0]).sale==='open'&&row(dates[1]).sale===undefined);
      const stay={roomTypeId,ratePlanCode:'CHILD',start:dates[0],end:'2031-01-02'};
      assert(quoteRateStay(history,propertyId,stay).nightly===11000);
      const filters={planCode:'CHILD',from:dates[0],to:dates[1]};
      const report=parityReport(history,{propertyId,kind:'rateHistory',...filters,adjustmentItem:'sale'});
      assert(report.rows.length===1&&report.rows[0].date===dates[0]&&report.rows[0].batchId==='repair');
      const table=document.createElement('div');
      for(const lang of ['zh','en','ms']){
        table.innerHTML=rateHistoryPage({state:history,propertyId,lang,t:x=>x,escape:String,currency:String,filter:{...filters,item:'sale'}});
        assert(table.querySelectorAll('[data-rate-history-row]').length===1);
        assert(table.querySelector('[data-history-dates]').textContent===dates[0]);
      }
      step='copy localized price from history';
      send('copied', {...cmd,amount:123456});
      const search=parityReport(history,{propertyId,kind:'rateHistory',from:dates[0],to:dates[1],adjustmentItem:'amount'});
      for(const lang of ['zh','en','ms']){
        const format=new Intl.NumberFormat(lang+'-MY',{style:'currency',currency:'MYR'});
        const currency=value=>format.format(value/100);
        table.innerHTML=rateHistoryPage({state:history,propertyId,lang,t:x=>x,escape:String,currency,
          filter:{...filters,planCode:'BASE',item:'amount'}});
        const detail=Array.from(table.querySelectorAll('[data-history-detail]')).find(cell=>cell.textContent.endsWith(currency(123456)));
        const copied=detail.textContent.split('→ ').at(-1);
        assert(copied===currency(123456));
        const rows=search.rows.filter(rateHistoryMatcher(search,{},lang,copied));
        assert(rows.length===2&&rows.every(r=>r.batchId==='copied'&&r.planCode==='BASE'));
        assert(search.rows.filter(rateHistoryMatcher(search,{},lang,'234.56')).length===0);
      }
      step='separate amounts from percentage and operator text';
      send('percent', {...cmd,actor:'TEST 7.89',priceMode:'percent',amount:1234});
      const edited=parityReport(history,{propertyId,kind:'rateHistory',from:dates[0],to:dates[1],adjustmentItem:'amount'});
      for(const lang of ['zh','en','ms']){
        const matches=term=>edited.rows.filter(rateHistoryMatcher(edited,{},lang,term));
        for(const term of ['2.34','2.34%','7.89','12.34'])assert(matches(term).length===0);
        assert(matches('12.34%').length===2);
        // The copied amount now occurs both before and after the two changes.
        assert(matches('1,234.56').length===4);
      }
    }
    status('PASS | '+(navigator.userAgent.includes('Edg/')?'Edge':'Chromium')+' | rate 135.79 + zero to 123.45 to 111.11 | first default + rate guard + walk-in R2 + clean R1 | filtered closures 4 nights + 3 periods + rollback | mode reset + source check + OTA 50 | duplicate guard + 300.50 + paid 50 | alternate blocked + 18:21 + 224 reviewed | channel 0 + 250.21 | import 180.50 + 220 | terms 1 to 3 + 30% at 130.25 | cleaning R02 to R03 | sold 2 ADR 100 | R01 to R02 | arrival 145 reviewed | limit 30 | bulk 12:01 | search 135.80 | price 130.25 to 152 review | amend 221 | handoff 12:01 | rooms 1+1=0 continuous | rate history 12-3-0-1 MYT | cancel 2 + restore 95.50 | audit R01 + midnight | hourly 24:00 | cashier 55 + rollback | assign + bundle | batch 427.75 | meals 2 | HK 14 | board 80 | desk 3 langs | sources 41.25 | movement | scope 175.50 | shortcuts | 20 changes | 6 tabs | 152.50 + 5.25 | room 120.00 | receipt 35.25 | two dates 2031 + 2034 at 263.71 | foreign currency blocked | linked reopen 3 to 1 | draft cancel + linked read-only + room lookup | MYR 1,234.56 x 3 langs');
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
