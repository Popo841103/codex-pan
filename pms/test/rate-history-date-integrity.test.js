import test from 'node:test';
import assert from 'node:assert/strict';
import {parityReport,parityCsv} from '../src/financial-reports.js';
import {parityLabel,parityReportTable,rateHistoryPage,reportCell,reportColumn,reportScope} from '../web/workspace-ui.js';

const propertyId='TEST-KL',roomTypeId='TEST-R',leap='2028-02-29';
const midnight='2028-02-28T16:00:00.000Z';
const period={from:'2027-02-01',to:'2028-03-31'};
function record(date,at,batchId='1234beef'){
  const key={propertyId,roomTypeId,date,planCode:'TEST'};
  return {propertyId,batchId,actor:'TEST desk',at,priceMode:'fixed',
    before:{...key,amount:12500,sale:'open'},after:{...key,amount:13500,sale:'closed'}};
}
const stateFor=(...rateChanges)=>({orders:[],roomTypes:[{id:roomTypeId,propertyId,names:{en:'TEST Room'}}],rateChanges});
const history=(state,lang,filter={})=>rateHistoryPage({state,propertyId,lang,filter,t:String,
  escape:String,currency:n=>'MYR '+(n/100).toFixed(2)}).split('<tbody>')[1].split('</tbody>')[0];
function results(state,lang,filter={}){
  const report=parityReport(state,{kind:'rateHistory',propertyId,...period,...filter});
  const scope=reportScope(state,propertyId);
  // Export the same localized columns as the operations workspace.
  const rows=report.rows.map(row=>Object.fromEntries(report.columns.map(k=>
    [k,reportCell(report,k,row[k],scope,lang)])));
  return {rows,table:parityReportTable(report,lang,String,scope),
    csv:parityCsv({...report,rows},key=>parityLabel(reportColumn(report,key),lang))};
}

test('an invalid saved rate day remains unknown without projecting it onto a weekday',()=>{
  for(const date of ['2028-02-30','2027-02-29','2028-02-29x','2028-02-29T12:00:00Z','0000-01-01',null, [leap]]){
    const state=stateFor(record(date,midnight)),saved=structuredClone(state);
    for(const lang of ['zh','en','ms']){
      const html=history(state,lang,{atFrom:leap,atTo:leap,item:'sale'});
      assert.match(html,/data-rate-history-row/);
      assert.match(html,/data-history-dates>—<\/td>\s*<td[^>]*>—<\/td>/);
      if(typeof date==='string')assert.ok(!html.includes(date));
      assert.equal(reportCell({kind:'rateHistory'},'date',date,{},lang),'—');
      assert.match(html,/2028-02-29 00:00:00/);
    }
    assert.deepEqual(state,saved);
  }
});

test('a calendar range or report must not absorb a malformed price date between two valid dates',()=>{
  const state=stateFor(record(leap,midnight,'abc12345'),record('2028-02-30',midnight,'bad12345'),
    record('2028-03-01',midnight,'def12345'),record('2028-02-29x',midnight,'bad12346'));
  const saved=structuredClone(state);
  for(const lang of ['zh','en','ms']){
    for(const filter of [period,{from:period.from},{to:period.to}]){
      const html=history(state,lang,filter);
      assert.equal(html.match(/data-rate-history-row/g)?.length,2);
      assert.doesNotMatch(html,/bad1234|2028-02-30|2028-02-29x/i);
    }
    const {rows,table,csv}=results(state,lang,{adjustmentItem:'sale'});
    assert.deepEqual(rows.map(r=>r.date).sort(),[leap,'2028-03-01']);
    assert.equal(csv.split('\r\n').length,3);
    for(const output of [table,csv])assert.doesNotMatch(output,/bad1234|2028-02-30|2028-02-29x/i);
  }
  assert.deepEqual(state,saved);
});

test('an impossible operation timestamp has no MYT day but its valid rate night stays in history and CSV',()=>{
  for(const at of ['2028-02-30T16:00:00.000Z','2027-02-29T00:00:00+08:00',
    '2028-02-29T24:00:00Z','2028-02-29T16:00:00','2028-02-29','2028-02-29T00:00:00+24:00',[midnight]]){
    const state=stateFor(record(leap,at)),saved=structuredClone(state);
    for(const lang of ['zh','en','ms']){
      const html=history(state,lang,{from:leap,to:leap});
      assert.match(html,/data-history-time>—/);
      assert.match(html,/data-history-dates>2028-02-29</);
      const {rows,table,csv}=results(state,lang,{from:leap,to:leap});
      assert.equal(rows.length,1);
      assert.equal(rows[0].at,'—');
      const raw=parityReport(state,{kind:'rateHistory',propertyId,...period});
      assert.equal(raw.rows[0].at,'');
      assert.doesNotMatch(parityCsv(raw),/2028-02-30|T24:00|\+24:00/);
      assert.match(csv,/"2028-02-29","—","TEST desk"/);
      for(const output of [html,table,csv]){
        assert.match(output,/MYR 135\.00/);
        assert.doesNotMatch(output,/2028-03-02|2027-03-01|Invalid Date|NaN/);
      }
    }
    assert.deepEqual(state,saved);
  }
});

test('missing room names use the same fallback in the calendar, table and export without borrowing another property',()=>{
  for(const id of ['bc4a1001-4a60-4900-a004-123423456789','R1']){
    const row=record(leap,midnight);
    row.before.roomTypeId=id;
    row.after.roomTypeId=id;
    const state=stateFor(row);
    state.roomTypes=[{propertyId:'TEST-PG',id,names:{en:'Other hotel'}}];
    const expected=id==='R1'?'R1':'—';
    for(const lang of ['zh','en','ms']){
      const html=history(state,lang,{roomTypeId:id});
      const {rows,table,csv}=results(state,lang,{roomTypeId:id});
      assert.equal(rows[0].roomTypeId,expected);
      for(const output of [html,table,csv]){
        assert.ok(output.includes(expected));
        assert.doesNotMatch(output,/Other hotel|bc4a1001/);
      }
    }
  }
});

test('a bad operation day never leaks into either one-sided or two-sided MYT filters',()=>{
  const state=stateFor(record(leap,'2028-02-30T16:00:00Z'));
  const saved=structuredClone(state);
  for(const [atFrom,atTo] of [[period.from,''],['',period.to],['2028-03-02','2028-03-02']]){
    assert.doesNotMatch(history(state,'en',{atFrom,atTo}),/data-rate-history-row/);
    const report=results(state,'en',{operationFrom:atFrom,operationTo:atTo});
    assert.equal(report.rows.length,0);
    assert.equal(report.csv.split('\r\n').length,1);
  }
  assert.deepEqual(state,saved);
});

test('leap-night prices stay separate from real operation instants on both sides of MYT midnight',()=>{
  const state=stateFor(record(leap,'2028-02-28T15:59:59.999Z','abcd1001'),
    record(leap,midnight,'abcd1002'),record(leap,'2028-02-29T23:59:59+08:00','abcd1003'),
    record(leap,'2028-02-29T16:00:00Z','abcd1004'));
  const saved=structuredClone(state);
  for(const lang of ['zh','en','ms']){
    for(const [day,times] of [['2028-02-28',['23:59:59']],[leap,['00:00:00','23:59:59']],['2028-03-01',['00:00:00']]]){
      const prices={from:leap,to:leap};
      const html=history(state,lang,{...prices,atFrom:day,atTo:day,item:'sale'});
      const {rows,table,csv}=results(state,lang,{...prices,operationFrom:day,operationTo:day,adjustmentItem:'sale'});
      assert.equal(html.match(/data-rate-history-row/g)?.length,times.length);
      assert.deepEqual(rows.map(r=>r.at).sort(),times.map(time=>day+' '+time+' MYT'));
      assert.ok(rows.every(r=>r.date===leap));
      for(const time of times)for(const output of [html,table,csv])assert.ok(output.includes(day+' '+time));
      assert.equal(csv.split('\r\n').length,times.length+1);
    }
  }
  assert.deepEqual(state,saved);
});

test('invalid calendar filter dates cannot silently widen the price or operation window',()=>{
  const state=stateFor(record(leap,midnight));
  for(const key of ['from','to','atFrom','atTo']){
    const bad=key.endsWith('o')?'2028-02-30':'2027-02-29';
    assert.doesNotMatch(history(state,'en',{[key]:bad}),/data-rate-history-row/);
  }
});
