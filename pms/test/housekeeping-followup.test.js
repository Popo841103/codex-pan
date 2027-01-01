import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {apply,seed,directoryEntries,housekeepingTasks,housekeepingSchedule} from '../src/demo-store.js';
import {Store} from '../server/store.js';
import {parityCsv,parityReport} from '../src/financial-reports.js';
import {reportCell,parityReportTable} from '../web/workspace-ui.js';

const propertyId='TEST-KL',resourceId=propertyId+'-R1',r2=propertyId+'-R2';
const start='2028-02-28',leap='2028-02-29',end='2028-03-01',next='2028-03-02';
const booking={productId:'room',gender:'any',guest:'TEST occupant',notes:'TEST private',source:'direct',resourceId,start,end,nightly:10000};
const task={resourceId,date:end,status:'open',taskType:'checkout',note:'',assignee:''};
const auto={...task,scheduleSource:'arrival'};
const jobs=s=>housekeepingTasks(s,propertyId);
function setup(entered=true){
  let state=seed();
  function send(type,fields={}){
    state=apply(state,{type,propertyId,id:randomUUID(),date:start,at:start+'T05:00:00Z',...fields});
  }
  send('create',booking);
  const orderId=state.orders[0].id;
  if(entered)send('checkin',{orderId});
  return {send,orderId,get state(){return state;},get current(){return jobs(state)[0];}};
}
test('automatic departure tasks cannot be duplicated, relabelled, or signed off against a superseded checkout',()=>{
  const f=setup(),orderId=f.orderId;
  f.send('housekeeping_task',auto);
  const {taskId}=f.current;
  assert.equal(f.current.scheduleSource,'arrival');
  assert(!JSON.stringify(f.current).includes(orderId));
  assert.doesNotMatch(JSON.stringify(f.current),/TEST occupant|TEST private/);
  for(const bad of [auto,{...task,taskId,resourceId:r2},{...task,taskId,date:next},{...task,taskId,taskType:'other'}])
    assert.throws(()=>f.send('housekeeping_task',bad),/state/);
  f.send('housekeeping_task',{...task,taskId,status:'in_progress',note:'TEST keep'});
  f.send('assign',{orderId,resourceId:r2,fromDate:leap,date:leap,reason:'TEST move'});
  assert.equal(f.current.scheduleReview,true);
  assert.equal(f.current.note,'TEST keep');
  assert.deepEqual(housekeepingSchedule(f.state,propertyId,end),[{resourceId:r2,taskType:'checkout'}]);
  const before=structuredClone(f.state);
  for(const status of ['open','in_progress','done'])
    assert.throws(()=>f.send('housekeeping_task',{...task,taskId,status,scheduleReview:false}),/state/);
  assert.deepEqual(f.state,before);
  f.send('housekeeping_task',{...task,taskId,status:'cancelled',note:'TEST keep'});
  f.send('housekeeping_task',{...task,resourceId:r2,scheduleSource:'calendar'});
  assert.equal(f.current.status,'cancelled');
  assert(!f.current.scheduleReview);
  assert.equal(jobs(f.state).length,2);
  assert.equal(f.state.operationsHistory.filter(x=>x.taskId===taskId).length,3);
  for(const k of ['orders','blocks','resources'])assert.deepEqual(f.state[k],before[k]);
});

test('extension, early departure and undo check-in are re-evaluated without rewriting task history',()=>{
  for(const scenario of ['extend','early','undo']){
    const f=setup(),orderId=f.orderId;
    f.send('housekeeping_task',auto);
    const old=structuredClone(f.state.operationsHistory);
    if(scenario==='extend')f.send('edit',{...booking,orderId,end:next});
    if(scenario==='early'){
      f.send('payment',{orderId,kind:'payment',method:'cash',amount:10000});
      f.send('checkout',{orderId,date:leap,confirmed:true,earlyChoice:'recompute'});
    }
    if(scenario==='undo')f.send('undo_checkin',{orderId,reason:'TEST undo'});
    assert.equal(f.current.scheduleReview,true,scenario);
    assert.deepEqual(f.state.operationsHistory,old);
    if(scenario==='undo'){
      f.send('checkin',{orderId});
      assert(!f.current.scheduleReview);
    }else assert.deepEqual(housekeepingSchedule(f.state,propertyId,scenario==='extend'?next:leap),[{resourceId,taskType:'checkout'}]);
  }
});

test('both operations reports and staff CSV flag a moved departure without inventing a task status',()=>{
  const f=setup();
  f.send('housekeeping_task',auto);
  const {taskId}=f.current;
  f.send('assign',{orderId:f.orderId,resourceId:r2,fromDate:start,reason:'TEST changed'});
  for(const kind of ['housekeepingCalendar','housekeepingList']){
    const report=parityReport(f.state,{kind,propertyId,from:end,to:end});
    const row=report.rows.find(r=>r.resourceId===resourceId);
    assert.equal(row.tasks,taskId+':open:schedule_review');
    for(const [lang,label] of [['zh','排期已变'],['en','Schedule changed'],['ms','Jadual berubah']]){
      const format=v=>reportCell(report,'tasks',v,f.state,lang);
      const html=parityReportTable(report,lang,x=>String(x??''),f.state);
      const csv=parityCsv({columns:['tasks'],rows:[{tasks:format(row.tasks)}]},x=>x);
      for(const value of [html,csv]){
        assert(value.includes(label));
        assert(!value.includes(':schedule_review'));
        assert(!value.includes('TEST occupant'));
      }
    }
  }
  assert.equal(f.current.status,'open');
});

test('manual tasks remain independent, schedule creation must match the room, date and actual candidate',()=>{
  const f=setup(false);
  assert.throws(()=>f.send('housekeeping_task',auto),/state/);
  for(const bad of [{resourceId:r2},{date:next},{taskType:'stayover'},{taskType:'other'}])
    assert.throws(()=>f.send('housekeeping_task',{...task,scheduleSource:'calendar',...bad}),/state/);
  f.send('housekeeping_task',{...task,date:leap,taskType:'stayover',scheduleSource:'calendar'});
  f.send('housekeeping_task',task);
  f.send('housekeeping_task',{...task,taskType:'other'});
  f.send('cancel',{orderId:f.orderId,finalCharge:0,reason:'TEST cancel'});
  const list=jobs(f.state);
  assert.equal(list[0].scheduleReview,true);
  assert(!list[1].scheduleReview&&!list[2].scheduleReview);
  f.send('housekeeping_task',{...task,taskId:list[1].taskId,status:'done'});
  assert.equal(jobs(f.state)[1].status,'done');
});

test('retiring stale tasks cannot edit staff notes, transfer work or introduce consumption',()=>{
  const f=setup();
  f.send('directory_entry_save',{kind:'consumable',name:'TEST cloth'});
  const itemId=directoryEntries(f.state,propertyId,'consumable')[0].entryId;
  const consumables=[{itemId,quantity:9}];
  f.send('housekeeping_task',{...auto,note:'TEST prior',assignee:'TEST original'});
  const {taskId}=f.current;
  f.send('assign',{orderId:f.orderId,resourceId:r2,fromDate:start,reason:'TEST change'});
  const retire={...task,taskId,status:'cancelled',note:'TEST prior'};
  const before=structuredClone(f.state);
  for(const fields of [{consumables},{assignee:'TEST new'},{note:'TEST replacement'}]){
    assert.throws(()=>f.send('housekeeping_task',{...retire,...fields}),/state/);
  }
  assert.throws(()=>f.send('housekeeping_task',{...task,consumables}),/state/);
  assert.deepEqual(f.state,before);
  f.send('housekeeping_task',retire);
  assert.equal(f.current.status,'cancelled');
  assert.equal(f.current.assignee,'');
  assert.deepEqual(f.current.consumables,[]);
  assert.equal(f.current.note,'TEST prior');
  assert.equal(f.state.operationsHistory[0].assignee,'TEST original');
});

test('shared service revalidates generated tasks after a refreshed revision and replays the first receipt only',t=>{
  const db=new Store(':memory:');
  t.after(()=>db.close());db.seedTestProperties();
  const admin=db.createUser({username:'test-hk-review',password:randomUUID(),role:'admin',propertyIds:[propertyId]});
  const read=()=>db.read(admin),rev=()=>read().revisions[propertyId];
  const save=(type,fields,key=randomUUID(),expectedRevision=rev())=>db.command(admin,{command:{type,propertyId,date:start,...fields},key,expectedRevision});
  const orderId=save('create',booking).id;
  save('checkin',{orderId});
  const key=randomUUID(),revision=rev(),taskId=save('housekeeping_task',auto,key,revision).id;
  save('assign',{orderId,resourceId:r2,fromDate:start,reason:'TEST transfer'});
  const before=read();
  assert.equal(jobs(before)[0].scheduleReview,true);
  assert.throws(()=>save('housekeeping_task',{...task,taskId,status:'done'}),/state/);
  assert.equal(save('housekeeping_task',auto,key,revision).replayed,true);
  assert.deepEqual(read(),before);
});
