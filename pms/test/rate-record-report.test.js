import test from 'node:test';
import assert from 'node:assert/strict';
import {apply,seed} from '../src/demo-store.js';
import {parityReport,parityCsv} from '../src/financial-reports.js';
import {parityReportTable,reportColumn,reportCell,reportScope,parityLabel,rateHistoryPage,parityWorkspacePage,rateHistoryMatcher} from '../web/workspace-ui.js';

const propertyId='TEST-KL',roomTypeId='TEST-KL-legacy-room-any';
const from='2028-03-01',to='2028-03-03',operation='2028-02-29';
const batchId='a83e9b12-0312-46f6-934b-a978e649b832';
const beforeMidnight='2028-02-28T15:59:59Z',midnight='2028-02-28T16:00:00Z';
function fixture(){
  let state=seed();
  const send=(id,at,command)=>{
    state=apply(state,{id,propertyId,date:'2028-02-28',actor:'TEST rate desk',at,...command});
  };
  for(const code of ['STD','ALT']){
    send('plan-'+code,beforeMidnight,{type:'rate_plan_save',code,name:'TEST '+code,roomTypeIds:[roomTypeId]});
  }
  const bulk={type:'rates_bulk_update',priceMode:'fixed',roomTypeIds:[roomTypeId],
    ranges:[{from,to:from},{from:to,to}],weekdays:[1,2,3,4,5,6,7]};
  send('old',beforeMidnight,{...bulk,planCode:'STD',amount:9250,minStay:1,maxStay:5,ctd:true});
  send(batchId,midnight,{...bulk,planCode:'STD',amount:10475,minStay:2,maxStay:7,sale:'closed',cta:true,ctd:false});
  send('other',midnight,{...bulk,planCode:'ALT',amount:12300,cta:true});
  const sibling=structuredClone(state.rateChanges.find(r=>r.batchId===batchId));
  sibling.propertyId=sibling.before.propertyId=sibling.after.propertyId='TEST-PG';
  sibling.actor='TEST outside';
  sibling.after.amount=99999;
  state.rateChanges.unshift(sibling);
  return state;
}
const history=(state,filters={})=>parityReport(state,{kind:'rateHistory',propertyId,from,to,
  operationFrom:operation,operationTo:operation,planCode:'STD',...filters});

test('rate report accepts a copied MYR price without matching a different amount or hidden metadata',()=>{
  const state=fixture();
  for(const row of state.rateChanges.filter(r=>r.propertyId===propertyId&&r.batchId===batchId)){
    row.after.amount=row.after.date===from?123456:1123456;
  }
  const report=history(state);
  const untouched=structuredClone(report);
  for(const lang of ['zh','en','ms']){
    const search=value=>report.rows.filter(rateHistoryMatcher(report,reportScope(state,propertyId,String),lang,value)).map(r=>r.date).sort();
    for(const value of ['RM\u00a01,234.56','MYR\u202f1,234.56','rm1234.56','1,234.56','1234.56',' MYR 1234.56 ']){
      assert.deepEqual(search(value),[from],lang+' '+value);
    }
    for(const value of ['234.56','12,34.56','1,234.57','USD 1,234.56','RM 999.99','propertyId']){
      assert.deepEqual(search(value),[],lang+' '+value);
    }
    for(const value of ['MYR 92.50','TEST rate desk',batchId,batchId.slice(0,8)])assert.deepEqual(search(value),[from,to]);
  }
  assert.deepEqual(report,untouched);
});

test('a copied price, a percentage and a number in a label do not select each other for export',()=>{
  let state=fixture();
  const day='2028-03-02',planCode='STD';
  const save=(id,priceMode,amount)=>{
    state=apply(state,{type:'rates_bulk_update',propertyId,id,at:midnight,date:operation,actor:'TEST 7.89 desk',
      planCode,roomTypeIds:[roomTypeId],ranges:[{from:day,to:day}],weekdays:[1,2,3,4,5,6,7],priceMode,amount});
  };
  save('initial','fixed',10000);
  save('increase','percent',1234);
  save('decrease','percent',-234);
  save('money','delta',234);
  save('discount','delta',-234);
  save('five','percent',500);
  save('minusFive','percent',-500);
  save('fifteen','percent',1500);
  save('fraction','percent',5050);
  const report=history(state,{from:day,to:day});
  assert.equal(report.rows.length,9);
  const before=structuredClone(report);
  for(const lang of ['zh','en','ms']){
    const search=value=>report.rows.filter(rateHistoryMatcher(report,reportScope(state,propertyId,String),lang,value))
      .map(r=>r.batchId).sort();
    for(const term of ['2.34','+2.34','RM 2.34','MYR +2.34'])assert.deepEqual(search(term),['money'],lang+' '+term);
    for(const term of ['-2.34','MYR -2.34'])assert.deepEqual(search(term),['discount']);
    for(const term of ['2.34%','+2.34%','12.34','7.89','RM 7.89'])assert.deepEqual(search(term),[],lang+' '+term);
    for(const term of ['12.34%','+12.34%'])assert.deepEqual(search(term),['increase']);
    assert.deepEqual(search('-2.34%'),['decrease']);
    assert.deepEqual(search('112.34'),['decrease','increase']);
    for(const term of ['5%','5.0%','+5%','5.00 %'])assert.deepEqual(search(term),['five']);
    for(const term of ['-5%','-5.0%','-5.00%'])assert.deepEqual(search(term),['minusFive']);
    for(const term of ['0%','50%'])assert.deepEqual(search(term),[]);
    assert.deepEqual(search('50.5%'),['fraction']);
    assert.equal(search('TEST 7.89 desk').length,9);
  }
  assert.deepEqual(report,before);
});

test('history results, operator choices and CSV omit conflicting cell identities without editing the ledger',()=>{
  const state=fixture(),valid=state.rateChanges.find(r=>r.batchId===batchId&&r.propertyId===propertyId);
  delete valid.before.propertyId;
  delete valid.after.propertyId;
  state.rateChanges=[valid];
  for(const [side,field,value] of [
    ['before','propertyId','TEST-PG'],['after','propertyId','TEST-PG'],
    ['before','roomTypeId','wrong-type'],['before','date',to],['before','planCode','ALT']
  ]){
    const row=structuredClone(valid);
    row[side][field]=value;
    row.actor='TEST foreign entry';
    row.before.amount=76543;
    state.rateChanges.push(row);
  }
  const saved=structuredClone(state.rateChanges);
  const report=history(state);
  assert.equal(report.rows.length,1);
  assert.doesNotMatch(parityCsv(report,String),/TEST foreign entry|76543/);
  for(const lang of ['zh','en','ms']){
    const page=rateHistoryPage({state,propertyId,lang,t:String,escape:String,currency:String});
    assert.match(page,/TEST rate desk/);
    assert.doesNotMatch(page,/TEST foreign entry|76543/);
  }
  assert.deepEqual(state.rateChanges,saved);
});

test('one sparse multi-year rate update is traceable by property, batch and MYT operation day',()=>{
  let state=seed();
  const dates=['2028-03-01','2029-03-02','2031-12-31'];
  const ranges=dates.map(date=>({from:date,to:date}));
  for(const site of ['TEST-PG',propertyId]){
    const roomTypeIds=[site+'-legacy-room-any'];
    const send=(id,at,command)=>{state=apply(state,{propertyId:site,id,actor:site+' desk',date:'2028-02-28',at,...command});};
    send('plan-'+site,beforeMidnight,{type:'rate_plan_save',code:'STD',name:'Synthetic',roomTypeIds});
    const bulk={type:'rates_bulk_update',roomTypeIds,planCode:'STD',ranges,weekdays:[1,2,3,4,5,6,7]};
    send('previous-'+site,beforeMidnight,{...bulk,amount:9250});
    send(batchId,midnight,{...bulk,amount:site===propertyId?10475:99999,cta:true});
    send('another-'+site,midnight,{...bulk,amount:11000,cta:false});
  }
  const saved=structuredClone(state),range={from:dates[0],to:dates.at(-1)};
  const lookup=filters=>history(state,{...range,search:batchId,...filters}).rows;
  for(const search of [batchId,batchId.slice(0,8).toUpperCase()]){
    const rows=lookup({search,adjustmentItem:'cta'});
    assert.deepEqual(rows.map(r=>r.date),dates);
    assert(rows.every(r=>r.actor==='TEST-KL desk'&&r.batchId===batchId&&
      JSON.parse(r.before).amount===9250&&JSON.parse(r.after).amount===10475));
  }
  assert.deepEqual(lookup({to:dates[1]}).map(r=>r.date),dates.slice(0,2));
  assert.deepEqual(lookup({from:'2028-03-02',to:'2029-03-01'}),[]);
  assert.deepEqual(lookup({operationFrom:'2027-01-01',operationTo:'2028-02-28'}),[]);
  assert.deepEqual(lookup({operationFrom:'2027-01-01',operationTo:operation}).map(r=>r.date),dates);
  assert.deepEqual(lookup({operationFrom:from,operationTo:dates.at(-1)}),[]);
  assert.deepEqual(lookup({adjustmentItem:'ctd'}),[]);
  assert.deepEqual(state,saved);
});

for(const [planCode,field,value] of [['STD','ctd',false],['LINK','sale','open']]){
  test('a same-price '+planCode+' repair of null '+field+' appears on just the damaged date in history and CSV',()=>{
    let state=seed();
    const dates=['2031-01-01','2034-02-02'];
    const send=(id,at,command)=>{
      state=apply(state,{propertyId,id,at,date:operation,actor:'TEST rate desk',roomTypeIds:[roomTypeId],...command});
    };
    send('base',beforeMidnight,{type:'rate_plan_save',code:'STD',name:'TEST standard'});
    send('linked',beforeMidnight,{type:'rate_plan_save',code:'LINK',name:'TEST linked',
      parentCode:'STD',adjustmentMode:'delta',adjustment:1000});
    const bulk={type:'rates_bulk_update',planCode:'STD',priceMode:'fixed',amount:10000,
      ranges:dates.map(date=>({from:date,to:date})),weekdays:[1,2,3,4,5,6,7]};
    send('original',beforeMidnight,bulk);
    const cell=date=>state.rateCells.find(row=>row.planCode===planCode&&row.date===date);
    // Explicit null is invalid. An absent field on an old row has the usual
    // default and must not appear as a second change in an unchanged batch.
    cell(dates[0])[field]=null;
    delete cell(dates[1])[field];
    const original=structuredClone(state.rateChanges);
    send(batchId,midnight,{...bulk,[field]:value});
    const saved=structuredClone(state);
    const range={from:dates[0],to:dates[1],planCode,search:batchId.slice(0,8)};
    const report=history(state,{...range,adjustmentItem:field});
    assert.deepEqual(report.rows.map(r=>[r.date,r.batchId]),[[dates[0],batchId]]);
    assert.deepEqual(history(state,{...range,adjustmentItem:'amount'}).rows,[]);
    const row=report.rows[0],prior=JSON.parse(row.before),current=JSON.parse(row.after);
    assert.equal(prior[field],null);
    assert.equal(current[field],value);
    assert.equal(current.amount,prior.amount);
    assert.equal(cell(dates[0])[field],value);
    assert.deepEqual(state.rateChanges.slice(0,original.length),original);
    const scope=reportScope(state,propertyId);
    for(const [lang,allowed,open] of [['zh','允许','开售'],['en','Allowed','Open'],['ms','Dibenarkan','Dibuka']]){
      const entry=Object.fromEntries(report.columns.map(k=>[k,reportCell(report,k,row[k],scope,lang)]));
      const expected=field==='ctd'?allowed:open;
      if(field==='ctd'){
        assert.match(entry.before,/CTD —/);
        assert(entry.after.includes('CTD '+expected));
      }else{
        assert(entry.before.includes('MYR 110.00 · — ·'));
        assert(entry.after.includes('MYR 110.00 · '+expected+' ·'));
      }
      const csv=parityCsv({...report,rows:[entry]},k=>parityLabel(reportColumn(report,k),lang));
      assert.equal(csv.split('\r\n').length,2);
      // The report heading includes both filter endpoints. Inspect just
      // the rendered data rows when checking which nights changed.
      const table=parityReportTable(report,lang,String,scope);
      assert(table.includes(dates[0]+' → '+dates[1]));
      for(const output of [csv,table.split('<tbody>')[1].split('</tbody>')[0]]){
        assert(output.includes(entry.before)&&output.includes(entry.after));
        assert(output.includes(dates[0])&&!output.includes(dates[1]));
        assert(output.includes(batchId.slice(0,8))&&!output.includes(batchId));
      }
      const page=rateHistoryPage({state,propertyId,lang,t:k=>k,escape:String,currency:String,
        filter:{planCode,item:field,atFrom:operation,atTo:operation}});
      assert(page.includes('— → '+expected));
      const affected=page.match(/data-history-dates>([^<]+)</)?.[1];
      assert.equal(affected,dates[0]);
    }
    assert.deepEqual(state,saved);
  });
}

test('a malformed recorded restriction must not be displayed as a confirmed price or rule',()=>{
  const state=fixture();
  const change=state.rateChanges.find(r=>r.propertyId===propertyId&&r.batchId===batchId&&r.after.date===from);
  Object.assign(change.before,{amount:-1,minStay:'3',maxStay:500,cta:'false',ctd:0});
  const saved=structuredClone(state);
  const report=history(state,{to:from,adjustmentItem:'cta'}),scope=reportScope(state,propertyId);
  assert.equal(report.rows.length,1);
  assert.deepEqual(JSON.parse(report.rows[0].before),change.before,'keep the precise original evidence');
  for(const lang of ['zh','en','ms']){
    const row=report.rows[0];
    const prior=reportCell(report,'before',row.before,scope,lang);
    assert.match(prior,/^— · [^·]+ · [^·]+ — · [^·]+ — · CTA — · CTD —$/);
    const page=rateHistoryPage({state,propertyId,lang,t:k=>k,escape:String,currency:n=>'MYR '+(n/100).toFixed(2),
      filter:{planCode:'STD',item:'cta',from,to:from,atFrom:operation,atTo:operation}});
    const detail=page.match(/data-history-detail>([^<]+)</)?.[1];
    assert.equal(detail.match(/— →/g)?.length,5,detail);
    assert(!detail.includes('-0.01')&&!detail.includes('500'));
    assert(detail.includes('104.75'));
  }
  assert.deepEqual(state,saved);
});

test('an impossible minimum and maximum stay are both unknown in history, reports and CSV',()=>{
  const state=fixture();
  const prior=state.rateChanges.find(r=>r.propertyId===propertyId&&r.batchId===batchId&&r.after.date===from).before;
  Object.assign(prior,{minStay:5,maxStay:2});
  const saved=structuredClone(state);
  const report=history(state,{adjustmentItem:'minStay'}),scope=reportScope(state,propertyId);
  assert.deepEqual(JSON.parse(report.rows[0].before),prior);
  for(const lang of ['zh','en','ms']){
    const rendered=report.rows.map(row=>Object.fromEntries(report.columns.map(k=>[k,reportCell(report,k,row[k],scope,lang)])));
    assert.match(rendered[0].before,/MYR 92\.50 · [^·]+ · [^·]+ — · [^·]+ — · CTA/);
    assert.match(rendered[1].before,/ · [^·]+ 1 · [^·]+ 5 · CTA/);
    const csv=parityCsv({...report,rows:rendered},k=>parityLabel(reportColumn(report,k),lang));
    const table=parityReportTable(report,lang,String,scope);
    for(const output of [csv,table])assert(output.includes(rendered[0].before)&&output.includes(rendered[0].after));
    const page=rateHistoryPage({state,propertyId,lang,t:String,escape:String,currency:String,
      filter:{planCode:'STD',item:'minStay',from,to:from,atFrom:operation,atTo:operation}});
    const detail=page.match(/data-history-detail>([^<]+)</)?.[1];
    assert.match(detail,/— → 2/);
    assert.match(detail,/— → 7/);
  }
  assert.deepEqual(state,saved);
});

test('history and report filters never assign a conflicting code to the last plan name',()=>{
  const state=fixture();
  const std=state.ratePlans.find(p=>p.code==='STD');
  const twin={...std,archived:true,name:'TEST archived alternative'};
  for(const plans of [[std,twin],[twin,std],[{...std,codeConflict:true}]]){
    const input={...state,ratePlans:[...plans,{...std,propertyId:'TEST-PG',name:'TEST other property'}]};
    const saved=structuredClone(input);
    for(const lang of ['zh','en','ms']){
      const page=rateHistoryPage({state:input,propertyId,lang,t:k=>k,escape:String,currency:String,filter:{planCode:'STD'}});
      const form=parityWorkspacePage({state:input,propertyId,lang,date:from,kind:'rateHistory',escape:String});
      for(const html of [page,form]){
        assert.equal((html.match(/<option value="STD"/g)||[]).length,1);
        assert.match(html,/<option value="STD"[^>]*>STD<\/option>/);
        assert.doesNotMatch(html,/TEST archived alternative|TEST STD|TEST other property/);
      }
      assert.match(page,/<tr data-rate-history-row>.*?<\/td><td [^>]*>STD<\/td>/);
      assert(page.includes(from)&&page.includes(to));
      const normal=rateHistoryPage({state,propertyId,lang,t:k=>k,escape:String,currency:String});
      assert(normal.includes('TEST STD (STD)'));
    }
    assert.deepEqual(input,saved);
  }
});

test('wide rate history still validates both date pairs, scope and changed item',()=>{
  const state=fixture();
  const wide={from:'2027-01-01',to:'2029-12-31'};
  for(const invalid of [
    {from:'2027-02-29'},{to:'2029-02-29'},{from:'2030-01-01'},
    {operationFrom:'2028-02-30'},{operationTo:'2029-02-29'},{operationFrom:'2028-03-01'},
    {propertyId:''},{adjustmentItem:'roomTypeId'}
  ])assert.throws(()=>history(state,{...wide,...invalid}),/report_input/);
  assert.deepEqual(history(state,{...wide,to:'9999-12-31'}).rows.map(r=>r.date),[from,to]);
});

test('ordinary reports still cap at 366 days, inventory and housekeeping calendars at 31',()=>{
  const state=seed(),start='2028-01-01';
  for(const [kind,last,over] of [
    ['transactionSummary','2028-12-31','2029-01-01'],
    ['dailyInventory','2028-01-31','2028-02-01'],
    ['futureInventory','2028-01-31','2028-02-01'],
    ['housekeepingCalendar','2028-01-31','2028-02-01']
  ]){
    const query=end=>parityReport(state,{kind,propertyId,from:start,to:end,businessDate:start});
    assert.doesNotThrow(()=>query(last));
    assert.throws(()=>query(over),/report_range/);
  }
});

test('one short reference joins the MYT history, report and export with exact local adjustments and parent',()=>{
 let state=seed();
 const bed=propertyId+'-legacy-bed-female';
 const ranges=[{from,to:from},{from:to,to}],weekdays=[1,2,3,4,5,6,7];
 for(const site of ['TEST-PG',propertyId]){
  const ids=[site+'-legacy-room-any',site+'-legacy-bed-female'];
  const send=(id,at,command)=>{state=apply(state,{propertyId:site,id,actor:site+' desk',date:from,at,...command});};
  const base=site==='TEST-PG'?'OTHER':'BASE';
  send('parent'+site,beforeMidnight,{type:'rate_plan_save',code:base,name:base,roomTypeIds:ids});
  send('linked'+site,beforeMidnight,{type:'rate_plan_save',code:'LINK',name:'test child',roomTypeIds:[ids[1]],
    parentCode:base,adjustmentMode:'percent',adjustment:1000});
  send('initial'+site,beforeMidnight,{type:'rates_bulk_update',ranges,weekdays,roomTypeIds:ids,planCode:base,amount:10000});
  send(batchId,midnight,{type:'rates_bulk_update',ranges,weekdays,priceMode:'percent',targets:[
   {planCode:base,roomTypeId:ids[0],amount:500},{planCode:base,roomTypeId:ids[1],amount:-500}
  ]});
 }
 const saved=structuredClone(state);
 const report=history(state,{from:to,planCode:'',adjustmentItem:'amount'});
 assert.deepEqual(report.rows.map(r=>[r.roomTypeId,r.planCode,JSON.parse(r.after).amount]),[
  [roomTypeId,'BASE',10500],[bed,'BASE',9500],[bed,'LINK',10450]
 ]);
 for(const [lang,mode,derived,parent] of [['en','Percentage','Derived','Parent plan'],['zh','百分比','派生','母计划'],['ms','Peratus','Terbitan','Pelan induk']]){
  const scope=reportScope(state,propertyId);
  const rows=report.rows.map(row=>Object.fromEntries(report.columns.map(k=>[k,reportCell(report,k,row[k],scope,lang)])));
  const csv=parityCsv({...report,rows},k=>parityLabel(reportColumn(report,k),lang));
  const table=parityReportTable(report,lang,String,scope);
  const page=rateHistoryPage({state,propertyId,lang,filter:{from:to,to,atFrom:operation,atTo:operation},
   t:k=>k,escape:String,currency:n=>'MYR '+(n/100).toFixed(2)});
  for(const out of [page,table,csv]){
   assert.ok(out.includes(mode+' +5.00%')&&out.includes(mode+' -5.00%')&&out.includes(derived));
   assert.equal(out.split('a83e9b12').length-1,3);
   assert.doesNotMatch(out,/a83e9b12-|TEST-PG|OTHER|2028-03-01|2028-03-02/);
  }
  assert.ok(csv.split('\r\n')[0].includes(parent));
  assert.ok(csv.split('\r\n')[3].includes('BASE'));
  assert.match(page,/← BASE/);
 }
 assert.deepEqual(state,saved);
});

test('a missing source stays unknown and a direct amount adjustment keeps cents and sign',()=>{
 let state=fixture();
 const cmd={propertyId,date:from,at:midnight,actor:'synthetic',type:'rates_bulk_update',roomTypeIds:[roomTypeId],
  planCode:'STD',ranges:[{from,to:from}],weekdays:[1,2,3,4,5,6,7],priceMode:'delta',amount:-125};
 state=apply(state,{...cmd,id:'adjust'});
 const current=history(state,{actor:cmd.actor});
 const table=report=>parityReportTable(report,'en',String,reportScope(state,propertyId));
 assert.match(table(current),/Difference [^<]*-1\.25/);
 const row=state.rateChanges.at(-1);
 delete row.priceMode;delete row.batchId;delete row.adjustment;
 assert.doesNotMatch(table(history(state,{actor:cmd.actor})),/Difference|Fixed amount|Derived|Percentage|undefined|NaN/);
});

for(const unrelated of [{status:'confirmed'},{lineKind:'payment'}]){
  test('rate records survive unrelated '+Object.keys(unrelated)[0]+' criteria left by an earlier report',()=>{
    const state=fixture(),before=structuredClone(state);
    const report=history(state,{...unrelated,adjustmentItem:'cta'});
    assert.deepEqual(report.rows.map(r=>[r.date,r.batchId]),[[from,batchId],[to,batchId]]);
    assert.deepEqual(state,before);
  });
}

test('rate dates, plan, operator, change item and KL operation day intersect without filling a skipped date',()=>{
  const state=fixture(),before=structuredClone(state);
  const dayBefore='2028-02-28';
  assert.deepEqual(history(state,{operationFrom:dayBefore,operationTo:dayBefore}).rows.map(r=>r.batchId),['old','old']);
  assert.deepEqual(history(state,{planCode:'ALT'}).rows.map(r=>r.batchId),['other','other']);
  assert.equal(history(state,{actor:'TEST outside'}).rows.length,0);
  assert.equal(history(state,{from:'2028-03-02',to:'2028-03-02'}).rows.length,0);
  assert.equal(history(state,{planCode:'ALT',adjustmentItem:'ctd'}).rows.length,0);
  for(const adjustmentItem of ['amount','sale','minStay','maxStay','cta','ctd']){
    const rows=history(state,{actor:'TEST rate desk',adjustmentItem,roomTypeId,to:from}).rows;
    assert.equal(rows.length,1);
    assert.equal(rows[0].date,from);
    assert.equal(rows[0].at,midnight);
    assert.equal(JSON.parse(rows[0].before).amount,9250);
    assert.equal(JSON.parse(rows[0].after).amount,10475);
  }
  for(const search of ['A83E9B12',batchId]){
    const rows=history(state,{planCode:'',search}).rows;
    assert.deepEqual(rows.map(r=>r.batchId),[batchId,batchId]);
  }
  assert.deepEqual(state,before);
});

for(const [lang,open,closed,allowed,blocked] of [
  ['zh',/开售|在售|可售/,/停售/,/允许/,/禁止/],
  ['en',/\bopen\b/i,/closed|stop sell/i,/allow/i,/block|forbid|prohibit/i],
  ['ms',/dibuka|buka/i,/ditutup|tutup|henti jualan/i,/benar/i,/sekat|larang/i]
]){
  test('rate history table and CSV show the same MYT stamp, batch reference, money and restrictions in '+lang,()=>{
    const state=fixture(),before=structuredClone(state);
    const report=history(state,{to:from}),scope=reportScope(state,propertyId);
    assert.equal(report.rows.length,1);
    const raw=structuredClone(report);
    const formatted=report.rows.map(row=>Object.fromEntries(report.columns.map(k=>
      [k,reportCell(report,k,row[k],scope,lang)])));
    const entry=formatted[0];
    assert.match(entry.batchId,/a83e9b12/i);
    assert.match(entry.at,/2028-02-29 00:00:00.*MYT/);
    assert.match(entry.before,/MYR\s*92\.50/);
    assert.match(entry.after,/MYR\s*104\.75/);
    for(const [value,sale,arrival,departure,min,max] of [
      [entry.before,open,allowed,blocked,1,5],[entry.after,closed,blocked,allowed,2,7]
    ]){
      assert.match(value,sale);
      const groups=value.split(/\b(CTA|CTD)\b/i);
      const restrictions=new Map();
      for(let i=1;i<groups.length;i+=2)restrictions.set(groups[i].toUpperCase(),groups[i+1]);
      assert.match(restrictions.get('CTA')||'',arrival);
      assert.match(restrictions.get('CTD')||'',departure);
      assert.match(value,new RegExp('\\b'+min+'\\b'));
      assert.match(value,new RegExp('\\b'+max+'\\b'));
    }
    const table=parityReportTable(report,lang,String,scope);
    const csv=parityCsv({...report,rows:formatted},k=>parityLabel(reportColumn(report,k),lang));
    for(const output of [table,csv]){
      for(const field of ['batchId','at','before','after'])assert.ok(output.includes(entry[field]),field);
      for(const hidden of [batchId,midnight,'TEST outside','999.99','propertyId','roomTypeId'])assert.ok(!output.includes(hidden),hidden);
    }
    assert.deepEqual(report,raw);
    assert.deepEqual(state,before);
  });
}
