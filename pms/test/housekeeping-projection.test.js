import test from 'node:test';
import assert from 'node:assert/strict';
import * as store from '../src/demo-store.js';

const propertyId='TEST-KL',otherProperty='TEST-PG';
const r1='TEST-KL-R1',r2='TEST-KL-R2',bed='TEST-KL-B1';
const first='2027-12-29',prev='2027-12-30',day='2027-12-31',next='2028-01-01',end='2028-01-02';
function fixture(){
  let state=store.seed(),seq=0;
  function send(type,fields={}){
    state=store.apply(state,{type,id:'hk-'+(++seq),date:day,at:day+'T03:00:00Z',propertyId,...fields});
  }
  function stay(id,resourceId,start,finish,fields={}){
    send('create',{id,resourceId,start,end:finish,productId:'room',gender:'any',guest:'TEST '+id,
      notes:'TEST guest note',source:'direct',nightly:10000,...fields});
  }
  return {get state(){return state;},send,stay};
}
const checkout=resourceId=>({resourceId,taskType:'checkout'});
const stayover=resourceId=>({resourceId,taskType:'stayover'});
function expectJobs(state,date,expected,property=propertyId){
  const before=structuredClone(state);
  const rows=store.housekeepingSchedule(state,property,date);
  assert.deepEqual(state,before,'preview must not change assignments, orders or tasks');
  assert.deepEqual(rows.toSorted((a,b)=>a.resourceId.localeCompare(b.resourceId)),expected,
    'return only the correct resource and task type, without guest fields');
}

test('housekeeping ignores unrelated stays regardless of input order and does not clean on arrival',()=>{
  const f=fixture();
  f.stay('old',r1,first,prev);
  f.stay('future',r1,next,end);
  f.stay('due',r1,prev,next);
  expectJobs(f.state,first,[]);
  expectJobs(f.state,prev,[checkout(r1)]);
  expectJobs(f.state,day,[stayover(r1)]);
  expectJobs(f.state,next,[checkout(r1)]);
  f.state.orders.reverse();
  expectJobs(f.state,day,[stayover(r1)]);
  expectJobs(f.state,next,[checkout(r1)]);
});

test('housekeeping uses the dated room segment for a stay-over and the last room on departure',()=>{
  const f=fixture();
  f.stay('moved',r1,first,end);
  f.send('checkin',{orderId:'moved',date:first});
  f.send('assign',{orderId:'moved',resourceId:r2,fromDate:day,reason:'TEST move'});
  expectJobs(f.state,prev,[stayover(r1)]);
  expectJobs(f.state,day,[stayover(r2)]);
  expectJobs(f.state,next,[stayover(r2)]);
  expectJobs(f.state,end,[checkout(r2)]);
  f.send('payment',{orderId:'moved',kind:'payment',method:'cash',amount:40000});
  f.send('checkout',{orderId:'moved',date:end});
  expectJobs(f.state,day,[]);
  expectJobs(f.state,end,[checkout(r2)]);
});

test('housekeeping uses the recomputed departure after an early checkout, not the released night',()=>{
  const f=fixture();
  f.stay('early',r1,prev,end);
  f.send('checkin',{orderId:'early',date:prev});
  f.send('assign',{orderId:'early',resourceId:r2,fromDate:day,reason:'TEST move'});
  f.send('payment',{orderId:'early',kind:'payment',method:'cash',amount:20000});
  f.send('checkout',{orderId:'early',date:next,confirmed:true,earlyChoice:'recompute'});
  expectJobs(f.state,next,[checkout(r2)]);
  expectJobs(f.state,end,[]);
});

test('housekeeping excludes cancellation, reservation box, unassigned restoration and hourly stays',()=>{
  const f=fixture();
  f.stay('cancelled',r1,prev,day);
  f.send('cancel',{orderId:'cancelled',reason:'TEST cancel',finalCharge:0});
  f.stay('moved',r1,prev,next);
  f.send('assign',{orderId:'moved',resourceId:r2,fromDate:day,reason:'TEST move'});
  f.send('box_stays',{orderIds:['moved'],reason:'TEST hold'});
  expectJobs(f.state,day,[]);
  expectJobs(f.state,next,[]);
  f.send('restore_stays',{orderIds:['moved'],reason:'TEST release',autoAssign:false});
  f.send('business_date_init',{date:day});
  f.send('directory_entry_save',{kind:'hourly',name:'TEST hourly',roomTypeId:'TEST-KL-legacy-room-any',
    minHours:1,maxHours:8,unitHours:1,baseAmount:1000,unitAmount:500});
  const hourlyId=store.directoryEntries(f.state,propertyId,'hourly')[0].entryId;
  f.send('create_hourly',{guest:'TEST hourly',hourlyId,resourceId:r1,usageDate:day,startTime:'10:00',hours:2});
  expectJobs(f.state,day,[]);
  expectJobs(f.state,next,[]);
});

test('housekeeping scopes by property and bed, returning at most one candidate per resource and date',()=>{
  const f=fixture();
  f.stay('guest',bed,prev,next,{productId:'bed',gender:'female'});
  f.stay('room',r2,prev,day);
  f.stay('another property','TEST-PG-R1',prev,next,{propertyId:otherProperty});
  // A duplicate row in an imported snapshot must not turn into a second task.
  f.state.orders.push({...f.state.orders.find(o=>o.id==='guest'),id:'duplicate'});
  expectJobs(f.state,day,[stayover(bed),checkout(r2)]);
  expectJobs(f.state,day,[stayover('TEST-PG-R1')],otherProperty);
  expectJobs(f.state,next,[checkout(bed)]);
});

test('housekeeping checks latest task status on the selected date, including cancellations and subsequent replacements',()=>{
  const f=fixture();
  f.stay('due',r1,prev,next);
  const task=(status,taskId)=>f.send('housekeeping_task',{taskId,status,resourceId:r1,taskType:'stayover',note:'TEST clean',assignee:''});
  task('open');
  const id=store.housekeepingTasks(f.state,propertyId)[0].taskId;
  expectJobs(f.state,day,[]);
  expectJobs(f.state,next,[checkout(r1)]);
  task('in_progress',id);
  expectJobs(f.state,day,[]);
  task('cancelled',id);
  expectJobs(f.state,day,[stayover(r1)]);
  task('open');
  const replacement=store.housekeepingTasks(f.state,propertyId).find(t=>t.taskId!==id);
  task('done',replacement.taskId);
  expectJobs(f.state,day,[]);
  expectJobs(f.state,next,[checkout(r1)]);
});
