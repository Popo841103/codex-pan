import test from 'node:test';
import assert from 'node:assert/strict';
import {seed,apply,housekeepingTasks,directoryEntries} from '../src/demo-store.js';
const propertyId='TEST-KL';let seq=0;
const send=(s,type,extra={})=>apply(s,{propertyId,id:'hk-'+(++seq),at:'2027-04-02T03:00:'+String(seq).padStart(2,'0')+'Z',date:'2027-04-02',type,...extra});
test('保洁任务：类型、完成时记录易耗品，旧任务默认"其他"',()=>{
 let s=send(seed(),'directory_entry_save',{kind:'consumable',name:'毛巾'});const towel=directoryEntries(s,propertyId,'consumable')[0];
 s=send(s,'housekeeping_task',{resourceId:'TEST-KL-R1',date:'2027-04-02',status:'open',note:'',assignee:'',taskType:'checkout'});
 const t=housekeepingTasks(s,propertyId)[0];assert.equal(t.taskType,'checkout');
 assert.throws(()=>send(s,'housekeeping_task',{taskId:t.taskId,resourceId:'TEST-KL-R1',date:'2027-04-02',status:'done',note:'',assignee:'',consumables:[{itemId:'nope',quantity:1}]}),/input/);
 s=send(s,'housekeeping_task',{taskId:t.taskId,resourceId:'TEST-KL-R1',date:'2027-04-02',status:'done',note:'',assignee:'',consumables:[{itemId:towel.entryId,quantity:2}]});
 const done=housekeepingTasks(s,propertyId)[0];assert.equal(done.status,'done');assert.equal(done.taskType,'checkout');assert.deepEqual(done.consumables,[{itemId:towel.entryId,name:'毛巾',quantity:2}]);
 s=send(s,'housekeeping_task',{resourceId:'TEST-KL-R1',date:'2027-04-03',status:'open',note:'',assignee:''});assert.equal(housekeepingTasks(s,propertyId).at(-1).taskType,'other');
});
