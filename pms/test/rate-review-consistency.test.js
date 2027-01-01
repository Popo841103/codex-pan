import test from 'node:test';
import assert from 'node:assert/strict';
import {dailyPriceReference} from '../web/reservation-ui.js';
import {bookingPreparation} from '../src/financial-reports.js';
const propertyId='TEST-A',roomTypeId='room', planCode='WK';
const from='2028-02-28', clash='2028-02-29', to='2028-03-01';
const fixture=()=>{
 const cell={propertyId,roomTypeId,planCode,date:clash,sale:'open',amount:10000};
 return {
   properties:[{id:propertyId}],resources:[],sites:[{propertyId,planCodes:[planCode]}],
   roomTypes:[{propertyId,id:roomTypeId,defaultRatePlanCode:planCode}],
   ratePlans:[{propertyId,code:planCode,roomTypeIds:[roomTypeId],name:'Plan A',kind:'independent',defaultAmount:12000}],
   rateCells:[{...cell,date:from,amount:0},cell,{...cell,amount:25000,sale:'closed'},
     {...cell,date:to,amount:18000,sale:'closed'},{...cell,date:from,propertyId:'TEST-B'}]
 };
};
test('nightly reference refuses both conflicting prices and never substitutes the default for a duplicate',()=>{
 const s=fixture();
 for(const rateCells of [s.rateCells,s.rateCells.toReversed()]){
  const data={...s,rateCells},before=structuredClone(data);
  for(const ratePlanCode of ['',planCode]){
   const result=dailyPriceReference(data,propertyId,{roomTypeId,ratePlanCode,start:from,end:'2028-03-03'});
   assert.deepEqual(result.prices.map(p=>p.amount),[0,null,18000,12000]);
   assert.equal(result.prices[1].conflict,true);
   assert.equal(result.prices[2].closed,true);
  }
  assert.deepEqual(data,before);
 }
});
test('nightly references reject invalid terms and missing parents without replacing a manual draft',()=>{
 const row={roomTypeId,start:from,end:to,nightly:'61.00',rates:{[clash]:'60.00'}};
 for(const modify of [
   s=>{s.rateCells[0].sale='maybe';},
   s=>{s.rateCells[0].amount=null;},
   s=>{Object.assign(s.rateCells[0],{minStay:5,maxStay:2});},
   s=>{Object.assign(s.ratePlans[0],{kind:'derived',parentCode:'DETACHED'});},
   s=>{s.rateCells=[];s.ratePlans[0].weekdayAmounts=[14000,null,14000,14000,14000,14000,14000];}
 ]){
   const s=fixture();modify(s);
   const before=structuredClone({s,row});
   for(const ratePlanCode of ['',planCode]){
     const [first]=dailyPriceReference(s,propertyId,{...row,ratePlanCode}).prices;
     assert.equal(first.amount,null);
     assert.equal(first.invalid,true);
     assert.equal(first.closed,false);
   }
   assert.deepEqual({s,row},before);
 }
});
test('booking preparation excludes ambiguous rows from both priced and open counts',()=>{
 const s=fixture(),before=structuredClone(s);
 const [row]=bookingPreparation(s,{propertyId,from,to}).rows;
 assert.deepEqual([row.pricedDays,row.openDays,row.missingDays],[2,1,1]);
 assert.deepEqual(s,before);
});

test('preparation only counts valid dated prices, respecting a missing parent and stay restrictions',()=>{
 const s=fixture();
 const cell=s.rateCells[0];
 s.rateCells=[{...cell,amount:36100,sale:'pending'}, {...cell,date:clash,minStay:2,cta:true}];
 const metrics=()=>{
  const [r]=bookingPreparation(s,{propertyId,from,to}).rows;
  return [r.pricedDays,r.openDays,r.missingDays];
 };
 assert.deepEqual(metrics(),[1,1,2]);
 Object.assign(s.ratePlans[0],{kind:'derived',parentCode:'DETACHED'});
 assert.deepEqual(metrics(),[0,0,3]);
});
import {changeRates,previewRateBatch} from '../src/rates.js';
import {parityReport,parityCsv} from '../src/financial-reports.js';
import {rateHistoryPage,reportCell} from '../web/workspace-ui.js';

test('a first override keeps the default shown in preview through later plan changes, including a zero day',()=>{
 const s=fixture();s.orders=[];s.rateCells=[];
 s.ratePlans[0].weekdayAmounts=[0,13579,18500,9000,9000,9000,9000];
 const cmd={type:'rates_bulk_update',propertyId,roomTypeIds:[roomTypeId],planCode,amount:15000,
   ranges:[{from,to:clash},{from:clash,to:clash}],weekdays:[1,2,3,4,5,6,7],id:'rate-A',actor:'TEST',at:'2028-02-27T16:00:00Z'};
 const preview=previewRateBatch(s,cmd);
 assert.throws(()=>previewRateBatch(s,{...cmd,priceMode:'delta',amount:50}),/rate_missing/);
 changeRates(s,cmd);
 const original=structuredClone(s.rateChanges);
 assert.deepEqual(s.rateChanges.map(r=>r.before),[null,null]);
 s.ratePlans[0].weekdayAmounts.fill(99999);
 const report=parityReport(s,{kind:'rateHistory',propertyId,from,to:clash,adjustmentItem:'amount'});
 assert.deepEqual(report.rows.map(r=>r.before&&JSON.parse(r.before)),[
   {source:'default',amount:0},{source:'default',amount:13579}]);
 assert.deepEqual(preview.map(c=>c.defaultBefore),[0,13579]);
 assert.match(parityCsv(report),/13579/);
 for(const [lang,label] of [['zh','默认价'],['en','Default rate'],['ms','Kadar lalai']]){
  const html=rateHistoryPage({state:s,propertyId,lang,t:k=>k,escape:String,currency:n=>(n/100).toFixed(2)});
  assert(html.includes(label));assert.match(html,/135\.79/);assert.match(html,/\b0\.00\b/);
  assert(!html.includes('999.99'));
  assert(reportCell(report,'before',report.rows[1].before,{},lang).includes(label));
 }
 assert.deepEqual(s.rateChanges,original);
 changeRates(s,{...cmd,id:'rate-B',priceMode:'delta',amount:100});
 assert.deepEqual(s.rateChanges.slice(2).map(r=>r.before.amount),[15000,15000]);
 assert(!s.rateChanges.slice(2).some(r=>'defaultBefore' in r));
});

test('a dated override matching the captured default is a save, not an amount change',()=>{
 for(const amount of [12000,0]){
  const state=fixture();state.orders=[];state.rateCells=[];
  state.ratePlans[0].weekdayAmounts=[amount,10000,9000,9000,9000,9000,9000];
  changeRates(state,{type:'rates_bulk_update',propertyId,roomTypeIds:[roomTypeId],planCode,amount,cta:true,
   ranges:[{from,to:clash},{from:clash,to}],weekdays:[1,2],id:'first',actor:'TEST',at:'2028-02-27T16:01:00Z'});
  assert.equal(state.rateChanges.length,2);
  state.ratePlans[0].weekdayAmounts.fill(10000);
  const snapshot=structuredClone(state);
  const query=adjustmentItem=>parityReport(state,{kind:'rateHistory',propertyId,from,to,planCode,adjustmentItem});
  assert.deepEqual(query('amount').rows.map(r=>r.date),[clash]);
  assert.deepEqual(query('cta').rows.map(r=>r.date),[from,clash]);
  assert.deepEqual(query('').rows.map(r=>r.date),[from,clash]);
  const csv=parityCsv(query('amount'));
  assert(csv.includes(clash)&&!csv.includes(from));
  for(const [lang,source] of [['en','Default rate'],['zh','默认价'],['ms','Kadar lalai']]){
   const html=item=>rateHistoryPage({state,propertyId,lang,filter:{item,planCode},t:k=>k,escape:String,currency:n=>(n/100).toFixed(2)});
   const dates=item=>html(item).split('data-history-dates>')[1].split('</td>')[0];
   assert.equal(dates('amount'),clash);
   assert(dates('cta').includes(from)&&dates('cta').includes(clash));
   const detail=html('cta').split('data-history-detail>')[1].split('</td>')[0];
   assert(detail.includes(source)&&detail.includes((amount/100).toFixed(2)));
   const value=(amount/100).toFixed(2);
   assert(!detail.includes(' '+value+' ('+source+') → '+value));
   assert(detail.includes('100.00 ('+source+') → '+value));
  }
  assert.deepEqual(state,snapshot);
 }
});

test('legacy missing before data is not filled with a present-day default',()=>{
 const s=fixture();s.orders=[];
 s.rateChanges=[{propertyId,after:s.rateCells[0],before:null,at:'2028-02-28T04:00:00Z'}];
 const r=parityReport(s,{propertyId,kind:'rateHistory',from,to});
 assert.equal(r.rows[0].before,'');
 const html=rateHistoryPage({state:s,propertyId,lang:'en',t:k=>k,escape:String,currency:n=>(n/100).toFixed(2)});
 assert.match(html,/— → 0\.00/);assert(!html.includes('120.00'));
});

test('a known default shows its initial stay limits and sale status across history and the report, without backfilling missing records',()=>{
 const state=fixture();state.orders=[];state.rateCells=[];
 const command={type:'rates_bulk_update',propertyId,roomTypeIds:[roomTypeId],planCode,amount:12000,
  ranges:[{from,to:from}],weekdays:[1,2,3,4,5,6,7],id:'first',actor:'TEST',at:'2028-02-01T00:00:00Z'};
 changeRates(state,command);
 changeRates(state,{...command,id:'last',at:'2028-02-02T00:00:00Z',ranges:[...command.ranges,{from:to,to}],
  sale:'closed',minStay:3,maxStay:6,cta:true,ctd:true});
 const saved=structuredClone(state.rateChanges);
 state.ratePlans[0].defaultAmount=99999;
 const report=parityReport(state,{kind:'rateHistory',propertyId,from,to,adjustmentItem:'sale'});
 assert.deepEqual(report.rows.map(r=>r.date),[from,to]);
 for(const [lang,source,open,limit,allow] of [['zh','默认价','开售','不限','允许'],['en','Default rate','Open','No limit','Allowed'],
                                           ['ms','Kadar lalai','Dibuka','Tiada had','Dibenarkan']]){
  const history=()=>rateHistoryPage({state,propertyId,lang,filter:{item:'sale'},t:k=>k,escape:String,currency:n=>(n/100).toFixed(2)});
  const savedText=history().split('data-history-detail>')[1].split('</td>')[0];
  assert(savedText.includes(source));
  assert.doesNotMatch(savedText,/— →|999\.99/);
  const [dated,initial]=report.rows.map(r=>reportCell(report,'before',r.before,{},lang));
  assert(initial.includes(source)&&initial.includes('120.00'));
  assert.equal(initial.replace(' · '+source,''),dated);
  for(const term of [open,limit,allow])assert(initial.includes(term));
 }
 assert.deepEqual(state.rateChanges,saved);
 delete state.rateChanges.at(-1).defaultBefore;
 const old=parityReport(state,{kind:'rateHistory',propertyId,from,to,adjustmentItem:'sale'});
 assert.equal(old.rows.at(-1).before,'');
 const html=rateHistoryPage({state,propertyId,lang:'en',filter:{item:'sale'},t:k=>k,escape:String,currency:String});
 assert.match(html,/— → Closed/);
});
