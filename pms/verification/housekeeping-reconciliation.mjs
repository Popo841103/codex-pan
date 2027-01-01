// Synthetic-only transfer replay. Expected nights come from the input calendar,
// independently of the PMS segment helpers. No server, database or external data.
import assert from 'node:assert/strict';
import {apply,seed,folio,housekeepingTasks,housekeepingSchedule} from '../src/demo-store.js';
import {dashboard} from '../src/dashboard.js';
import {parityReport} from '../src/financial-reports.js';

let scenarios=0,nights=0,blocked=0,retired=0;
const propertyId='TEST-KL';
const plus=(day,n)=>new Date(Date.parse(day+'T00:00:00Z')+86400000*n).toISOString().slice(0,10);
for(const start of ['2027-12-30','2028-02-28','2028-04-29']){
 for(const productId of ['room','bed'])for(const arrived of [false,true]){
  const unit=productId==='room'?'R':'B',gender=productId==='room'?'any':'female';
  const first=propertyId+'-'+unit+'1',second=propertyId+'-'+unit+'2';
  for(let count=2;count<=5;count++)for(let i=1;i<count;i++){
   const end=plus(start,count),cut=plus(start,i);
   let state=seed(),seq=0;
   const command=(type,fields={},date=start)=>{
     state=apply(state,{type,propertyId,date,at:date+'T03:00:00Z',id:'test-'+(++seq),...fields});
   };
   const template={start,productId,gender,guest:'TEST',source:'direct'};
   command('create',{...template,id:'A',resourceId:first,end,nightly:12825});
   command('create',{...template,id:'B',resourceId:second,end:cut,nightly:8000});
   if(arrived)command('checkin',{orderId:'A'});
   const issue={resourceId:first,date:end,status:'open',taskType:'checkout',assignee:'',note:''};
   command('housekeeping_task',{...issue,scheduleSource:arrived?'arrival':'calendar'});
   const old=housekeepingTasks(state,propertyId)[0];
   assert(!old.scheduleReview);
   const baseline=state.orders.map(o=>folio(o));
   command('assign',{orderId:'A',fromDate:cut,resourceId:second,reason:'TEST transfer'},arrived?cut:start);
   assert.equal(housekeepingTasks(state,propertyId)[0].scheduleReview,true);
   const before=JSON.stringify(state);
   assert.throws(()=>command('housekeeping_task',{...issue,taskId:old.taskId,status:'done'}),/state/);
   assert.equal(JSON.stringify(state),before);
   blocked++;
   for(let offset=0;offset<count;offset++){
     const day=plus(start,offset),total=12825+(offset<i?8000:0),sold=offset<i?2:1;
     const desk=dashboard(state,propertyId,day).today,segment=desk[productId];
     assert.equal(segment.sold,sold);
     assert.equal(segment.fee,total);
     assert.equal(desk.roomFee,total);
     assert.equal(segment.adr,total/sold);
     nights++;
   }
   assert.equal(dashboard(state,propertyId,end).today[productId].sold,0);
   assert.deepEqual(housekeepingSchedule(state,propertyId,end),[{resourceId:second,taskType:'checkout'}]);
   const query={kind:'housekeepingCalendar',propertyId,from:start,to:end};
   const departures=parityReport(state,query).rows.filter(r=>r.departures>0);
   assert.deepEqual(departures.map(r=>[r.date,r.resourceId,r.departures]),[[cut,second,1],[end,second,1]]);
   const unchanged=structuredClone({resources:state.resources,orders:state.orders,blocks:state.blocks});
   command('housekeeping_task',{...issue,taskId:old.taskId,status:'cancelled'});
   command('housekeeping_task',{...issue,resourceId:second,scheduleSource:'calendar'});
   assert.deepEqual(housekeepingTasks(state,propertyId).map(t=>t.status),['cancelled','open']);
   assert.deepEqual(housekeepingSchedule(state,propertyId,end),[]);
   for(const k of Object.keys(unchanged))assert.deepEqual(state[k],unchanged[k]);
   assert.deepEqual(state.orders.map(o=>folio(o)),baseline);
   retired++;scenarios++;
  }
 }
}
assert.equal(scenarios,120);
assert.equal(nights,480);
console.log('PASS synthetic transfers',JSON.stringify({scenarios,nights,blocked,retired}));
