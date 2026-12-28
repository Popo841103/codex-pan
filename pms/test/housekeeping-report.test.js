import test from 'node:test';
import assert from 'node:assert/strict';
import {apply, directoryEntries, seed} from '../src/demo-store.js';
import {parityCsv, parityReport} from '../src/financial-reports.js';

const propertyId='TEST-KL',r1='TEST-KL-R1',r2='TEST-KL-R2',roomTypeId='TEST-KL-legacy-room-any';
const prev='2027-03-31',day='2027-04-01',next='2027-04-02';
function fixture(){
  let state=seed(),seq=0;
  const send=(type,details={})=>{
    state=apply(state,{type,propertyId,at:day+'T02:00:00Z',id:'test-'+(++seq),actor:'TEST staff',date:day,...details});
  };
  const query=(kind,filters={})=>parityReport(state,{propertyId,kind,from:day,to:day,...filters});
  const calendar=filters=>query('housekeepingCalendar',filters);
  const list=filters=>query('housekeepingList',filters);
  const stay=(id,resourceId,extra={})=>send('create',{id,resourceId,guest:'TEST confidential',source:'direct',
    gender:'any',productId:'room',start:prev,end:next,nightly:12000,...extra});
  return {get state(){return state;},send,calendar,list,stay};
}
const pick=(report,resourceId,date='')=>report.rows.find(r=>r.resourceId===resourceId&&r.date===date);
const turnover=report=>report.rows.filter(r=>r.arrivals||r.departures).map(r=>[r.date,r.resourceId,r.arrivals,r.departures]);

test('housekeeping list and CSV filter current task versions by scheduled day, never by operation time',()=>{
  const f=fixture();
  const task=(id,date,assignee,extra={})=>f.send('housekeeping_task',{id,date,assignee,resourceId:r1,status:'open',note:'',...extra});
  task('old',prev,'outside-before');
  task('morning',day,'first');
  task('afternoon',day,'second');
  task('tomorrow',next,'outside-after');
  task('edited',day,'first',{taskId:'morning',status:'done',at:next+'T03:00:00Z'});
  f.state.operationsHistory.push({...f.state.operationsHistory[0],propertyId:'TEST-PG',date:day,taskId:'foreign'});
  const before=structuredClone(f.state);
  for(const row of [pick(f.calendar(),r1,day),pick(f.list(),r1)]){
    assert.equal(row.tasks,'morning:done / afternoon:open');
    assert.equal(row.assignees,'first / second');
  }
  assert.doesNotMatch(parityCsv(f.list()),/outside-|foreign/);
  assert.equal(f.list({search:'outside-before'}).rows.length,0);
  assert.equal(pick(f.list({to:next}),r1).tasks,'morning:done / afternoon:open / tomorrow:open');
  assert.deepEqual(f.state,before);
});

test('housekeeping uses Malaysia inspection timestamps across midnight even when the business date remains open',()=>{
  const f=fixture();
  f.send('business_date_init',{date:prev});
  f.send('directory_entry_save',{kind:'inspectionItem',name:'TEST linen',active:true});
  const itemId=directoryEntries(f.state,propertyId,'inspectionItem')[0].entryId;
  const inspect=(at,passed)=>f.send('inspection_record',{at,resourceId:r1,results:[{itemId,passed}],note:''});
  inspect(prev+'T15:59:59Z',true);
  inspect(prev+'T16:00:00Z',false);
  inspect(day+'T15:59:59Z',true);
  inspect(day+'T16:00:00Z',false);
  const cal=f.calendar({from:prev,to:next});
  assert.equal(pick(cal,r1,prev).lastInspection,prev+'T15:59:59Z');
  assert.equal(pick(cal,r1,day).lastInspection,day+'T15:59:59Z');
  assert.equal(pick(cal,r1,next).lastInspection,day+'T16:00:00Z');
  assert.equal(pick(cal,r1,next).inspectionPassed,false);
  assert.equal(pick(f.list(),r1).lastInspection,day+'T15:59:59Z');
  assert.equal(pick(f.list(),r1).inspectionPassed,true);
  assert.equal(pick(f.list({from:'2027-04-03',to:'2027-04-03'}),r1).lastInspection,'');
  assert.equal(pick(cal,r1,day).cleaning,'');
  assert.equal(pick(f.list(),r1).cleaning,'clean');
});

test('arrival and departure follow their own room segments, and a room move does not create another stay',()=>{
  const f=fixture(),range={from:prev,to:next};
  f.stay('move',r1);
  f.send('assign',{orderId:'move',resourceId:r2,fromDate:day,reason:'TEST room move'});
  assert.deepEqual(turnover(f.calendar(range)),[[prev,r1,1,0],[next,r2,0,1]]);
  const firstRoom=f.calendar({...range,resourceId:r1});
  assert.equal(firstRoom.rows.length,3);
  assert.deepEqual(turnover(firstRoom),[[prev,r1,1,0]]);
  assert.deepEqual(f.list({resourceId:r2}).rows.map(r=>r.resourceId),[r2]);
  f.send('box_stays',{orderIds:['move'],reason:'TEST hold'});
  assert.deepEqual(turnover(f.calendar(range)),[]);
  f.send('restore_stays',{orderIds:['move'],reason:'TEST no room',autoAssign:false});
  assert.deepEqual(turnover(f.calendar(range)),[]);
  f.stay('cancelled','TEST-KL-R3');
  f.send('cancel',{orderId:'cancelled',reason:'TEST cancel',finalCharge:0});
  assert.deepEqual(turnover(f.calendar(range)),[]);
});

test('hourly check-out uses the usage day, without a synthetic departure the next day',()=>{
  const f=fixture();
  f.send('business_date_init');
  f.send('directory_entry_save',{kind:'hourly',name:'TEST hourly',roomTypeId,minHours:1,maxHours:8,
    unitHours:1,baseAmount:1000,unitAmount:500});
  const hourlyId=directoryEntries(f.state,propertyId,'hourly')[0].entryId;
  f.send('create_hourly',{guest:'TEST hourly',hourlyId,resourceId:r1,usageDate:day,startTime:'11:00',hours:2});
  assert.deepEqual(turnover(f.calendar({to:next})),[[day,r1,1,1]]);
});

test('a suite contributes once and exports no booking identities on its component rooms',()=>{
  const f=fixture();
  f.send('room_type_save',{id:'bundle',names:{en:'TEST suite'},productId:'suite',gender:'any',maxGuests:4});
  f.send('suite_save',{id:'combined',roomTypeId:'bundle',roomIds:[r1,r2],label:'TEST suite'});
  f.stay('suite-booking','combined',{productId:'suite',roomTypeId:'bundle'});
  const report=f.calendar({from:prev,to:next});
  assert.deepEqual(turnover(report),[[prev,'combined',1,0],[next,'combined',0,1]]);
  assert.deepEqual(turnover(f.calendar({from:prev,to:next,roomTypeId})),[]);
  assert.doesNotMatch(parityCsv(report),/confidential|suite-booking/);
});
