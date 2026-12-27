import test from 'node:test';
import assert from 'node:assert/strict';
import {changeRates} from '../src/rates.js';
import {rateHistoryPage} from '../web/workspace-ui.js';

const propertyId='TEST-KL',roomTypeId='R',actor='TEST <admin>',at='2027-01-01T16:05:07.000Z';
const day=date=>({from:date,to:date});
const first='2027-01-04',second='2027-01-05',gap='2027-01-06',last='2027-01-08';
function sample(){
  const state={roomTypes:[{propertyId,id:roomTypeId,names:{zh:'双床房',en:'Twin',ms:'Kembar'}}]};
  const send=(id,payload)=>changeRates(state,{propertyId,id,at,actor,roomTypeIds:[roomTypeId],...payload});
  send('plan',{type:'rate_plan_save',code:'BASE',name:'TEST <rate>'});
  send('child',{type:'rate_plan_save',code:'LOW',name:'TEST child',parentCode:'BASE',adjustmentMode:'percent',adjustment:-1000});
  const bulk={type:'rates_bulk_update',planCode:'BASE',ranges:[{from:first,to:last},day(first)],weekdays:[1,2,5],priceMode:'fixed',amount:12000};
  send('init',{...bulk,sale:'closed',minStay:2,maxStay:5,cta:true,ctd:true});
  send('release',{...bulk,ranges:[day(second)],sale:'open',cta:false,ctd:false,minStay:0,maxStay:0});
  send('delta',{...bulk,priceMode:'delta',amount:-500,cta:false});
  send('percent',{...bulk,priceMode:'percent',amount:500,ranges:[day(last)]});
  return state;
}
function render(state,filter={},lang='zh'){
  return rateHistoryPage({state,propertyId,lang,filter,t:k=>k,currency:n=>'MYR '+(n/100).toFixed(2),
    escape:v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')});
}
function rows(...args){return render(...args).split('<tbody>')[1].split('</tbody>')[0].split('<tr data-rate-history-row').slice(1);}
test('history intersects actual price days with weekdays, change item and Malaysian operation day before grouping',()=>{
  const s=sample(),before=structuredClone(s);
  assert.equal(rows(s).length,6); // Price is the initial item. Reopening changed restrictions only.
  assert.equal(rows(s,{item:''}).length,8);
  const f={planCode:'BASE',roomTypeId,actor,atFrom:'2027-01-02',atTo:'2027-01-02',item:'cta'};
  assert.equal(rows(s,f).length,3);
  assert.equal(rows(s,{...f,atFrom:'',atTo:'2027-01-01'}).length,0);
  assert.equal(rows(s,{...f,from:gap,to:gap}).length,0);
  assert.equal(rows(s,{...f,from:second,to:second}).length,2);
  const blocked=rows(s,{...f,from:first,to:first});
  assert.equal(blocked.length,2);
  assert(!blocked.join('').includes(second));
  assert.match(blocked.join(''),/2027-01-02 00:05:07/);
  for(const item of ['minStay','maxStay','sale','ctd'])assert.equal(rows(s,{...f,item}).length,2);
  assert.equal(rows(s,{...f,from:last,to:first}).length,0);
  assert.match(render(s,{...f,from:last,to:first}),/role="alert"/);
  assert.deepEqual(s,before);
});
test('history shows exact affected periods, before and after, adjustment modes and derived parent',()=>{
  const s=sample(),html=render(s,{item:'',planCode:'BASE'});
  assert.match(html,/2027-01-04 → 2027-01-05/);
  assert.doesNotMatch(html,/2027-01-04 → 2027-01-08|周三|周四/);
  assert.match(html,/周一、周二、周五/);
  assert.match(html,/MYR 120\.00 → MYR 115\.00/);
  assert.match(html,/MYR 115\.00 → MYR 120\.75/);
  assert.match(html,/\+5\.00%/);
  assert.match(html,/停售 → 开售/);
  assert.match(html,/禁止 → 允许/);
  assert.match(html,/TEST &lt;admin&gt;/);
  assert.doesNotMatch(html,/<admin>|<rate>|undefined|NaN/);
  assert.match(rows(s,{planCode:'LOW'}).join(''),/派生.*BASE/);
  for(const [lang,name] of [['zh','双床房'],['en','Twin'],['ms','Kembar']]){
    const table=render(s,{},lang).split('<table>')[1];
    assert(table.includes(name));
    assert.equal(table.match(/<th>/g).length,8);
  }
});
test('history keeps legacy rows without batch IDs separate, scopes lookup lists and preserves missing timestamps',()=>{
  const s=sample(),r=s.rateChanges[0],legacy={...r,at:null,batchId:undefined,priceMode:undefined,actor:null};
  s.rateChanges=[legacy,{...legacy,after:{...legacy.after,date:last}},{...r,propertyId:'TEST-PG',actor:'OUTSIDE'}];
  s.roomTypes=[{propertyId:'TEST-PG',id:roomTypeId,names:{zh:'OUTSIDE'}}];
  s.ratePlans=[{propertyId:'TEST-PG',code:'BASE',name:'OUTSIDE'}];
  assert.equal(rows(s).length,2);
  assert.equal(rows(s,{atFrom:'2027-01-01'}).length,0);
  const html=render(s);
  assert.match(html,/option value="BASE"/);
  assert.match(html,/option value="R"/);
  assert.doesNotMatch(html,/1970|undefined|NaN|OUTSIDE/);
});
