// node verification/dom-order-bundle.mjs <path to jsdom/lib/api.js>
// Synthetic offline stores only. Intercept CSV blobs rather than downloading a file.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {apply,seed,directoryEntries} from '../src/demo-store.js';
import {columnLabel,defaultColumns,loadColumns} from '../web/order-columns.js';
const {JSDOM,VirtualConsole}=await import(pathToFileURL(resolve(process.argv[2])).href);
const propertyId='TEST-KL',other='TEST-PG',day='2028-02-29',end='2028-03-01';
const room=propertyId+'-legacy-room-any',suite='TEST-dorm-suite',key='cohub-pms-demo-v1';
let state=seed();
const send=(type,id,values)=>{
  state=apply(state,{propertyId,date:day,at:day+'T03:00:00Z',actor:'TEST desk',type,id,...values});
};
send('room_type_save',suite,{names:{zh:'合成包栋',en:'Synthetic suite',ms:'Suite ujian'},productId:'suite',gender:'female',maxGuests:6});
send('suite_save','TEST-D1',{roomTypeId:suite,roomIds:[propertyId+'-D1'],label:'TEST D1'});
const stay=(roomTypeId,productId,gender,nightly)=>({productId,roomTypeId,gender,start:day,end,nightly,
  adults:1,children:0,infants:0,occupants:[{name:'TEST occupant',gender}]});
send('create_reservation','TEST-parent',{guest:'TEST mixed',mode:'reserve',source:'direct',collection:'channel',
  bookingKind:'individual',autoAssign:false,stays:[stay(suite,'suite','female',12575),stay(room,'room','any',7000)]});
const [whole,regular]=state.reservations[0].stayIds;
send('payment','TEST-payment',{orderId:whole,kind:'payment',method:'cash',amount:12575});
send('payment','TEST-deposit',{orderId:regular,kind:'deposit_in',method:'cash',amount:7000});
send('directory_entry_save','TEST-clock',{kind:'hourly',name:'TEST hourly',roomTypeId:room,minHours:1,maxHours:8,
  unitHours:1,baseAmount:1000,unitAmount:500});
send('create_hourly','TEST-hour',{hourlyId:directoryEntries(state,propertyId,'hourly')[0].entryId,
  resourceId:propertyId+'-R1',usageDate:day,startTime:'10:00',hours:2,guest:'TEST short'});
send('create','TEST-box',{guest:'TEST held',...stay(room,'room','any',8000)});
send('payment','TEST-partial',{orderId:'TEST-box',kind:'payment',method:'cash',amount:1200});
send('box_stays','TEST-hold',{orderIds:['TEST-box'],reason:'TEST release'});
send('create','TEST-other',{propertyId:other,guest:'TEST second',productId:'room',gender:'any',start:day,end,nightly:8400});
const errors=[];
const dom=new JSDOM(readFileSync(new URL('../web/index.html',import.meta.url),'utf8'),{
  url:'https://test.invalid/web/',runScripts:'outside-only',
  virtualConsole:new VirtualConsole().on('jsdomError',e=>errors.push(e))
});
const w=dom.window;
w.HTMLDialogElement.prototype.showModal=function(){this.open=true;};
w.HTMLDialogElement.prototype.close=function(){this.open=false;};
Object.assign(globalThis,{window:w,document:w.document,localStorage:w.localStorage,FormData:w.FormData,innerWidth:1440,innerHeight:940});
localStorage.setItem(key,JSON.stringify(state));
const before=JSON.parse(localStorage.getItem(key));
const originalFetch=globalThis.fetch,originalURL=URL.createObjectURL;
globalThis.fetch=async path=>{assert.equal(path,'/api/mode');return new Response('',{status:404});};
let csv;
URL.createObjectURL=blob=>{csv=blob.text();return 'blob:synthetic';};
w.HTMLAnchorElement.prototype.click=()=>{};
const get=s=>{const el=document.querySelector(s);assert(el,s);return el;};
const click=s=>get(s).click();
const set=(s,x)=>{const el=get(s);el.value=x;assert.equal(el.value,x,s);el.dispatchEvent(new w.Event('change',{bubbles:true}));};
const count=()=>document.querySelectorAll('#content tbody tr').length;
const list=()=>click('#global-nav [data-view=orders]');
const column=k=>'#order-columns-form input[name=column][value="'+k+'"]';
const headers=()=>[...document.querySelectorAll('#content thead th')].slice(0,-1).map(n=>n.textContent);
const fields=['stayType','cash','collection'];
const checkTable=(ids,lang)=>assert.deepEqual(headers(),ids.map(k=>columnLabel(k,lang)));
const checkRow=(selector,values)=>{
  const row=get('#content '+selector).closest('tr');
  for(const value of values)assert(row.textContent.includes(value),value+' missing from '+row.textContent);
};
async function exported(ids){
  csv=undefined;click('[data-order-export]');assert(csv);
  const lines=(await csv).split('\r\n').slice(1).map(line=>line.split(','));
  assert.deepEqual(lines.map(row=>row[0]),ids);
  return lines;
}
try{
  await import('../web/app.js');
  for(let i=0;i<150&&!document.querySelector('[data-home-queue=created]');i++)await new Promise(r=>setTimeout(r,10));
  set('#date',day);list();
  const cases={
    zh:['是','否','正常入住','钟点房','账目已平','未收齐','超额支付','渠道收款','酒店收款','合成包栋'],
    en:['Yes','No','Regular','Hourly','Balanced','Outstanding','Overpaid','Channel collects','Hotel collects','Synthetic suite'],
    ms:['Ya','Tidak','Biasa','Mengikut jam','Seimbang','Belum dibayar penuh','Terlebih bayar','Saluran kutip','Hotel kutip','Suite ujian']
  };
  for(const [lang,[yes,no,normal,hourly,balanced,short,over,channel,hotel,suiteName]] of Object.entries(cases)){
    set('#language',lang);
    assert.equal(count(),3);
    checkTable(defaultColumns,lang);
    assert.deepEqual([...get('#list-bundle').options].slice(1).map(o=>o.textContent),[yes,no]);
    click('[data-order-columns]');
    for(const id of fields){assert(!get(column(id)).checked);click(column(id));}
    click('#order-columns-form .primary');
    const selected=loadColumns(localStorage,null,propertyId);
    assert.deepEqual(selected.slice(0,defaultColumns.length),defaultColumns);
    assert.equal(selected.length,defaultColumns.length+3);
    assert(fields.every(id=>selected.includes(id)));
    checkTable(selected,lang);
    checkRow('[data-open-reservation="TEST-parent"]',[normal,balanced+' / '+short,channel,'195.75']);
    checkRow('[data-open-stay="TEST-hour"]',[hourly,hotel]);
    checkRow('[data-open-stay="TEST-box"]',[over,hotel]);
    set('#list-bundle','yes');
    assert.equal(count(),1);
    checkRow('[data-open-reservation="TEST-parent"]',['195.75','70.00']);
    const [row]=await exported([whole]);
    assert.equal(row[7],suiteName);
    assert.deepEqual(row.slice(12,15),['125.75','125.75','0.00']);
    set('#list-cash','unpaid');assert.equal(count(),0);
    await exported([]);
    set('#list-cash','all');
    click('[data-order-tab=unassigned]');
    set('#list-room-type',room);assert.equal(count(),0);
    set('#list-room-type',suite);assert.equal(count(),1);
    set('#list-bundle','no');assert.equal(count(),0);
    set('#list-room-type',room);
    const [unit]=await exported([regular]);
    assert.deepEqual(unit.slice(12,15),['70.00','0.00','70.00']);
    click('[data-order-tab=boxed]');
    await exported(['TEST-box']);
    set('#list-bundle','yes');assert.equal(count(),0);
    click('[data-order-tab=all]');click('[data-list-reset]');
    assert.equal(get('#list-bundle').value,'all');
    set('#list-bundle','no');set('#list-type','hourly');
    await exported(['TEST-hour']);
    set('#property',other);list();
    assert.equal(get('#list-bundle').value,'all');assert.equal(get('#list-type').value,'all');
    checkTable(defaultColumns,lang);await exported(['TEST-other']);
    set('#property',propertyId);list();
    checkTable(selected,lang);assert.equal(count(),3);
    click('[data-order-columns]');click('[data-columns-reset]');click('#utility-close');
    checkTable(selected,lang);
    click('[data-order-columns]');click('[data-columns-reset]');click('#order-columns-form .primary');
    checkTable(defaultColumns,lang);
    assert.deepEqual(loadColumns(localStorage,null,propertyId),defaultColumns);
  }
  assert.deepEqual(JSON.parse(localStorage.getItem(key)),before);
  assert.deepEqual(errors.map(e=>e.message),[]);
  console.log('Order bundle filters, room types, scoped columns, mixed stay amounts and in-memory export passed in zh/en/ms.');
}finally{
  URL.createObjectURL=originalURL;globalThis.fetch=originalFetch;w.close();
}
