import test from 'node:test';
import assert from 'node:assert/strict';
import {seed} from '../src/demo-store.js';
import {turnoverOverview} from '../src/financial-reports.js';
import {dashboardPage,dashboardWords} from '../web/dashboard-ui.js';

const propertyId='TEST-KL', day='2028-02-29';
const render=(s,lang='zh',opts={},can=()=>true)=>dashboardPage(s,propertyId,day,lang,k=>dashboardWords[lang][k]||k,String,can,opts);
const turnover=(s,from,to)=>turnoverOverview(s,{propertyId,from,to}).stayTurnover;
test('memo warns about two-second autosave only when staff can edit',()=>{
  const state=seed();
  for(const [lang,phrase] of [['zh','2 秒'],['en','2 seconds'],['ms','2 saat']]){
    const editable=render(state,lang);
    assert.ok(editable.includes(phrase));
    const readOnly=render(state,lang,{},()=>false);
    assert.ok(!readOnly.includes(phrase));
    assert.ok(readOnly.includes(dashboardWords[lang].homeReadOnly));
    assert.match(readOnly,/id="home-memo"[^>]*readonly/);
    assert.match(readOnly,/data-home="save-memo" disabled/);
  }
});
const stay=(id,start,nightly)=>({
  id,propertyId,status:'checked_out',productId:'room',start,
  end:new Date(Date.parse(start)+86400000).toISOString().slice(0,10),
  resourceId:'TEST-KL-R1',nightly,nightlyRates:[{date:start,amount:nightly}],transactions:[]
});
test('home turnover reconciles to the existing overview by business day and comparable prior periods',()=>{
  const state=seed();
  state.orders=[
    {...stay('current',day,20000),extraCharges:[
      {businessDate:day,kind:'charge',quantity:2,unitAmount:1600},
      {businessDate:day,kind:'discount',quantity:1,unitAmount:500},
      {kind:'charge',quantity:1,unitAmount:90000}
    ],transactions:[{kind:'deposit_in',amount:55500,at:'2028-02-28T16:01:00Z'}]},
    {...stay('cancel',day,70000),status:'cancelled',cancelBusinessDate:day,finalCharge:3500},
    {...stay('box',day,35000),status:'confirmed',inventoryStatus:'boxed',resourceId:null},
    {...stay('other',day,99999),propertyId:'TEST-PG'},
    stay('month','2028-02-02',4400),stay('jan','2028-01-29',8600),
    stay('prior','2027-02-28',13000),stay('prior-jan','2027-01-31',1200),
    stay('after-prior','2027-03-01',30300),stay('future','2028-03-01',40400)
  ];
  const before=structuredClone(state);
  const ranges={
    today:[day,day],lastMonth:['2028-01-29','2028-01-29'],lastYear:['2027-02-28','2027-02-28'],
    month:['2028-02-01',day],previousMonthToDate:['2027-02-01','2027-02-28'],
    year:['2028-01-01',day],previousYearToDate:['2027-01-01','2027-02-28']
  };
  assert.equal(turnover(state,day,day),26700);
  for(const lang of ['zh','en','ms']){
    const html=render(state,lang);
    for(const [key,[from,to]] of Object.entries(ranges)){
      assert.ok(html.includes(`data-home-turnover="${key}">${turnover(state,from,to)}<`),key);
    }
    assert.match(html,/data-home-metric="fee"><dt>[^<]+<\/dt><dd>20000<\/dd>/);
    assert.match(html,/data-home-unallocated/);
    assert.doesNotMatch(html,/NaN|Infinity/);
  }
  assert.deepEqual(state,before);
});

test('home keeps seven default tiles, six queues and role-aware keyboard access to night audit',()=>{
  const state=seed(),opts={businessDate:day,lastAudit:{actor:'测试 <desk>'}};
  const html=render(state,'zh',opts);
  assert.deepEqual(Array.from(html.matchAll(/data-home="([^"]+)"/g),m=>m[1]),[
    'configure','calendar','overview','room-summary','orders','business','cashflow','nightAudit','save-memo'
  ]);
  for(const label of ['日历房态','单日房态','房情表','住宿订单','营业总览','流水汇总','夜审','今日预抵','今日预离','今日新办','未排房','待处理','异常订单','今日营业额','月累计营业额','去年月累计','年累计营业额','去年年累计','房费收入']){
    assert.ok(html.includes('>'+label+'<'),label);
  }
  assert.match(html,/测试 &lt;desk&gt;/);
  assert.doesNotMatch(html,/NaN|Infinity|%u6D4B/);
  assert.match(html,/<button [^>]*data-home="nightAudit"/);
  assert.doesNotMatch(render(state,'ms',opts,()=>false),/data-home="nightAudit"/);
  const custom=render(state,'en',{items:['rateHistory','cashNotes']});
  assert.match(custom,/data-home="rateHistory"[^]*data-home="cashNotes"/);
  assert.doesNotMatch(custom,/data-home="calendar"/);
});

test('unusable ledger amounts do not show partial turnover or block home navigation',()=>{
  const state=seed();
  state.orders=[{...stay('malformed',day,12000),extraCharges:[
    {businessDate:day,kind:'charge',quantity:1,unitAmount:0.5}
  ]}];
  const html=render(state);
  assert.match(html,/role="alert">report_amount</);
  assert.doesNotMatch(html,/data-home-turnover/);
  assert.match(html,/data-home="calendar"/);
});
