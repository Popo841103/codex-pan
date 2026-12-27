import test from 'node:test';
import assert from 'node:assert/strict';
import {reportScope,reportCell,reportColumn,parityReportTable,parityLabel,staffReportValue} from '../web/workspace-ui.js';
import {parityCsv} from '../src/financial-reports.js';
const fixture={orders:[],resources:[],roomTypes:[],directoryHistory:[]};
for(const propertyId of ['TEST-OTHER','TEST-HERE']){
 fixture.orders.push({id:'SAME',resourceId:'R1',propertyId,guest:propertyId+' guest'});
 fixture.resources.push({id:'R1',propertyId,label:propertyId+' room'});
 fixture.roomTypes.push({id:'T',propertyId,names:{en:propertyId+' type'}});
 fixture.directoryHistory.unshift({entryId:'M1',propertyId,name:propertyId+' menu'});
}
test('a receipt reference or free text never expands to an unrelated guest, room or directory name',()=>{
 const scope=reportScope(fixture,'TEST-HERE');
 for(const key of ['note','actor','method','reference','batchId','id','reverses','reservationId','source','guest']){
  for(const v of ['SAME','T','R1','M1'])assert.equal(staffReportValue(key,v,scope,'en'),v);
 }
 assert.equal(staffReportValue('mealId','M1',scope,'en'),'TEST-HERE menu');
 assert.equal(staffReportValue('orderId','SAME',scope,'en'),'TEST-HERE guest · TEST-HERE room');
});
test('cashier table and CSV select the same property and type grouped columns identically',()=>{
 const scope=reportScope(fixture,'TEST-HERE');
 const render=(report,lang)=>{
  const table=parityReportTable(report,lang,String,scope);
  const rows=report.rows.map(r=>Object.fromEntries(report.columns.map(k=>[k,reportCell(report,k,r[k],scope,lang)])));
  return [table,parityCsv({...report,rows},k=>parityLabel(reportColumn(report,k),lang))];
 };
 const report={kind:'transactionSummary',dimension:'roomTypeId',dimension2:'method',from:'2027-01-01',to:'2027-01-01',
  columns:['key','key2','count','netDeposit'],rows:[{key:'T',key2:'SAME',count:1,netDeposit:650}],totals:{count:1,netDeposit:650,netAccommodation:0}};
 for(const lang of ['zh','ms','en']){
  for(const out of render(report,lang)){
   assert.match(out,/TEST-HERE type/);assert.match(out,/SAME/);assert.match(out,/MYR 6\.50/);
   assert.doesNotMatch(out,/TEST-OTHER|guest|TEST-HERE room/);
  }
  const detail={...report,kind:'transactionDetail',columns:['orderId','resourceId','method','netDeposit'],rows:[
   {orderId:'SAME',resourceId:'R1',method:'cash',netDeposit:650}]};
  for(const out of render(detail,lang)){
   assert.match(out,/TEST-HERE guest · TEST-HERE room/);assert.doesNotMatch(out,/TEST-OTHER/);
  }
 }
});
