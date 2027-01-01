// node pms/verification/rate-history-reconciliation.mjs
// Only synthetic in-memory state and the calendar's pure HTML renderer. No DOM or server.
import assert from 'node:assert/strict';
import {apply,seed} from '../src/demo-store.js';
import {previewRateBatch} from '../src/rates.js';
import {parityReport} from '../src/financial-reports.js';
import {rateHistoryPage} from '../web/workspace-ui.js';

const year={from:'2028-01-01',to:'2028-12-31'},properties=['TEST-KL','TEST-PG'];
const ranges=[
  {from:year.from,to:'2028-03-06'},
  {from:'2028-02-01',to:'2028-07-08'},
  {from:'2028-11-24',to:year.to}
];
const weekdays=[1,2,4,5,7];
const batches=[
  ['fixed',[7551,3045,12450],'A','2028-01-01T15:59:59Z',{minStay:1,maxStay:4,cta:true,sale:'closed'}],
  ['percent',[813,-1000,0],'B','2028-01-01T16:00:00Z',{minStay:0,cta:false,ctd:true}],
  ['delta',[0,0,-100],'C','2028-01-03T16:00:00Z',{ctd:false,sale:'open',maxStay:0}]
];
function* dates(from,to){
  for(let ms=Date.parse(from);ms<=Date.parse(to);ms+=86400000)yield new Date(ms).toISOString().slice(0,10);
}
const expectedDates=[...dates(year.from,year.to)].filter(date=>
  ranges.some(r=>r.from<=date&&date<=r.to)&&weekdays.includes(new Date(date).getUTCDay()||7));

let state=seed(),sequence=0,batchCount=0,checks=0,matches=0;
// Stable synthetic labels let the calendar rows be matched to report IDs directly.
for(const type of state.roomTypes){
  type.names={en:type.id};
  type.legacy=false;
}
for(const propertyId of properties){
  const room=propertyId+'-legacy-room-any',bed=propertyId+'-legacy-bed-female';
  function send(type,fields){
    state=apply(state,{propertyId,type,id:'TEST-'+(++sequence),actor:'INIT',at:'2027-12-31T15:59:59Z',...fields});
  }
  function plan(code,roomTypeIds,extra={}){
    send('rate_plan_save',{code,name:code,roomTypeIds,...extra});
  }
  plan('BASE',[room,bed]);
  plan('WK',[room]);
  plan('UP',[room,bed],{parentCode:'BASE',adjustmentMode:'percent',adjustment:1250});
  plan('DIS',[room],{parentCode:'WK',adjustmentMode:'delta',adjustment:-501});
  for(const [priceMode,[a,b,c],actor,at,limits] of batches){
    const targets=[{roomTypeId:room,planCode:'BASE',amount:a},{roomTypeId:bed,planCode:'BASE',amount:b},
      {roomTypeId:room,planCode:'WK',amount:c}];
    const command={propertyId,ranges,weekdays,priceMode,targets,actor,at,...limits};
    const before=state.rateChanges.length;
    const preview=structuredClone(previewRateBatch(state,command));
    assert.deepEqual([...new Set(preview.map(r=>r.after.date))],expectedDates);
    send('rates_bulk_update',command);
    const written=state.rateChanges.slice(before);
    assert.deepEqual(written,preview.map(change=>({propertyId,batchId:'TEST-'+sequence,actor,at,...change})));
    batchCount++;
  }
}

// Actor identifies the batch within each property. Preserve duplicates to catch double counting.
const key=(type,plan,day,actor)=>[type,plan,day,actor].join('|');
function calendarRows(propertyId,filter){
  const html=rateHistoryPage({state,propertyId,lang:'en',filter,t:String,escape:String,currency:String});
  const rows=[];
  for(const [,row] of html.matchAll(/<tr data-rate-history-row>(.*?)<\/tr>/gs)){
    const cells=Array.from(row.matchAll(/<td[^>]*>(.*?)<\/td>/gs),m=>m[1]);
    assert.equal(cells.length,8,'Check rateHistoryPage column layout');
    const [type,plan,runs,,,,actor]=cells;
    for(const run of runs.split(', ')){
      const [first,last=first]=run.split(' → ');
      for(const day of dates(first,last))rows.push(key(type,plan,day,actor));
    }
  }
  return rows.sort();
}

for(const propertyId of properties){
  const filters=[{}, {from:'2028-02-28',to:'2028-03-01'}, {from:'2028-08-01',to:'2028-11-15'},
    {actor:'B',planCode:'UP',roomTypeId:propertyId+'-legacy-bed-female'},
    {atFrom:'2028-01-02',atTo:'2028-01-02'}, {atFrom:'2028-01-01',atTo:'2028-01-01',planCode:'WK'}];
  for(const item of ['','amount','sale','cta','ctd','minStay','maxStay'])for(const selected of filters){
    const filter={...year,...selected,item};
    const {from,to,planCode,roomTypeId,actor,atFrom,atTo}=filter;
    const report=parityReport(state,{kind:'rateHistory',propertyId,from,to,planCode,roomTypeId,actor,
      operationFrom:atFrom,operationTo:atTo,adjustmentItem:item});
    const actual=calendarRows(propertyId,filter);
    const expected=report.rows.map(r=>key(r.roomTypeId,r.planCode,r.date,r.actor)).sort();
    assert.deepEqual(actual,expected,JSON.stringify({propertyId,...filter}));
    checks++;
    matches+=actual.length;
  }
}
assert.deepEqual([batchCount,state.rateChanges.length,checks,matches],[6,5832,84,42156]);
console.log(`Rate history passed: ${batchCount} batches, ${state.rateChanges.length} saved rows, ${checks} queries, ${matches} matching entries.`);
