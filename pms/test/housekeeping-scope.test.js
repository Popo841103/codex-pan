import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {Store} from '../server/store.js';
import {housekeepingTasks} from '../src/demo-store.js';

const kl='TEST-KL',pg='TEST-PG',room=kl+'-R1',bed=kl+'-B1',day='2028-02-29';
const task=(resourceId,fields={})=>({type:'housekeeping_task',resourceId,date:day,status:'open',assignee:'',note:'',...fields});
const outOfScope={status:403,message:'room_type_scope'};
const badAssignee={status:400,message:'scope'};

function setup(t){
  const store=new Store(':memory:');
  t.after(()=>store.close());
  store.seedTestProperties();
  const create=(username,role='operations',propertyIds=[kl,pg])=>store.createUser({username,password:randomUUID(),role,propertyIds});
  const admin=create('test-hk-admin','admin'),staff=create('test-hk-cleaner');
  function send(user,command,propertyId=kl,key=randomUUID(),expectedRevision=store.read(admin).revisions[propertyId]){
    return store.command(user,{command:{...command,propertyId},key,expectedRevision});
  }
  const roomTypeId=store.read(admin).resources.find(r=>r.id===room).roomTypeId;
  const role=send(admin,{type:'role_save',name:'TEST room team',actions:['clean'],roomTypeIds:[roomTypeId]});
  send(admin,{type:'member_save',username:staff.username,propertyRoles:{[kl]:role.id}});
  return {store,admin,staff,send,create};
}

test('housekeeping changes require access to both the saved and requested room of the same property',t=>{
  const {store,admin,staff,send}=setup(t);
  const other=send(admin,task(pg+'-B1'),pg).id;
  const hidden=send(admin,task(bed)).id;
  const visible=send(staff,task(room,{assignee:staff.username})).id;
  const before=store.read(admin);
  assert.throws(()=>send(staff,task(room,{taskId:hidden,status:'done'})),outOfScope);
  assert.throws(()=>send(staff,task(bed,{taskId:visible,status:'in_progress'})),outOfScope);
  assert.throws(()=>send(staff,task(room,{taskId:other,status:'cancelled'})),{status:400,message:'scope'});
  assert.deepEqual(store.read(admin),before);
  send(staff,task(kl+'-R2',{taskId:visible,status:'in_progress',assignee:staff.username}));
  assert.equal(housekeepingTasks(store.read(staff),kl)[0].resourceId,kl+'-R2');
  send(staff,task(pg+'-B1',{taskId:other,status:'done',assignee:staff.username}),pg);
  assert.equal(housekeepingTasks(store.read(staff),pg)[0].status,'done');
});

test('moving a cleaning task outside a role hides its obsolete open row and scoped audit, preserving full history',t=>{
  const {store,admin,staff,send}=setup(t);
  const taskId=send(admin,task(room,{note:'TEST prior assignment'})).id;
  send(admin,task(room,{taskId,status:'in_progress'}));
  assert.equal(housekeepingTasks(store.read(staff),kl)[0].status,'in_progress');
  send(admin,task(bed,{taskId,status:'in_progress',note:'TEST private bed'}));
  const peer=send(staff,task(room,{note:'TEST visible'})).id;
  const full=store.read(admin),limited=store.read(staff);
  assert.deepEqual(housekeepingTasks(limited,kl).map(t=>t.taskId),[peer]);
  assert.equal(limited.operationsHistory.some(e=>e.taskId===taskId),false);
  assert.equal(limited.audit.some(a=>a.operationsChange?.taskId===taskId),false);
  const history=user=>store.auditHistory(user,{propertyId:kl,kind:'property',revision:full.revisions[kl]}).items;
  assert(!history(staff).some(e=>e.id===taskId));
  assert(history(admin).some(e=>e.id===taskId));
  assert.equal(full.operationsHistory.filter(e=>e.taskId===taskId).length,3);
  send(admin,task(room,{taskId,status:'done'}));
  const back=store.read(staff);
  assert.equal(housekeepingTasks(back,kl).find(e=>e.taskId===taskId).status,'done');
  assert(!JSON.stringify(back).includes('TEST private bed'));
  assert.equal(store.read(admin).operationsHistory.filter(e=>e.taskId===taskId).length,4);
});

test('the assigned cleaner needs active membership, clean and the target room type in this property',t=>{
  const {store,admin,staff,send,create}=setup(t);
  const viewer=create('test-hk-read','viewer'),away=create('test-hk-away','operations',[pg]);
  const limited=task(bed,{assignee:staff.username});
  const before=store.read(admin);
  assert.throws(()=>send(admin,limited),badAssignee);
  assert.throws(()=>send(admin,task(room,{assignee:viewer.username})),badAssignee);
  assert.throws(()=>send(admin,task(room,{assignee:away.username})),badAssignee);
  assert.throws(()=>send(viewer,task(room)),{status:403,message:'forbidden'});
  assert.deepEqual(store.read(admin),before);
  const id=send(admin,task(room,{assignee:staff.username})).id;
  assert.throws(()=>send(admin,{...limited,taskId:id}),badAssignee);
  assert.equal(housekeepingTasks(store.read(admin),kl)[0].resourceId,room);
  send(admin,task(pg+'-B1',{assignee:staff.username}),pg);
  send(admin,{type:'member_permission_save',username:viewer.username,actions:['clean']});
  send(admin,task(bed,{taskId:id,assignee:viewer.username}));
  assert.equal(housekeepingTasks(store.read(admin),kl)[0].assignee,viewer.username);
  assert.throws(()=>send(admin,task(pg+'-B1',{assignee:viewer.username}),pg),badAssignee);
});

test('receipt replay does not reassign a revoked cleaner and a new assignment rechecks current access',t=>{
  const {store,admin,staff,send}=setup(t);
  const command=task(room,{assignee:staff.username}),key=randomUUID();
  const revision=store.read(admin).revisions[kl];
  const id=send(admin,command,kl,key,revision).id;
  send(admin,{type:'member_save',username:staff.username,active:false});
  const before=store.read(admin);
  const replay=send(admin,command,kl,key,revision);
  assert.equal(replay.id,id);
  assert.equal(replay.replayed,true);
  assert.throws(()=>send(admin,command),badAssignee);
  assert.deepEqual(store.read(admin),before);
  send(admin,task(room,{taskId:id,assignee:admin.username,status:'done'}));
  assert.equal(housekeepingTasks(store.read(admin),kl)[0].status,'done');
});
