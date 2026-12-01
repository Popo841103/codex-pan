import test from 'node:test';
import assert from 'node:assert/strict';
import {seed,apply,frontDeskRules} from '../src/demo-store.js';
const propertyId='TEST-KL';let seq=0;
const send=(s,type,extra={})=>apply(s,{propertyId,id:'fd-'+(++seq),at:'2027-04-02T03:00:'+String(seq).padStart(2,'0')+'Z',date:'2027-04-02',type,...extra});
test('前台设置 功能开关：脏房不允许入住、连住房夜审置脏',()=>{
 let s=send(seed(),'business_date_init',{date:'2027-04-02'});
 assert.deepEqual(frontDeskRules(s,propertyId),{blockDirtyCheckin:false,stayoverDirty:false,channelOrderNo:true,cleaningNote:false,closedInMetrics:false,hourlyAsNight:true,lateCheckoutMinutes:0});
 s=send(s,'display_preferences_save',{preferences:{frontDeskRules:{blockDirtyCheckin:true,stayoverDirty:true}}});
 assert.throws(()=>send(s,'display_preferences_save',{preferences:{frontDeskRules:{nope:true}}}),/input/);
 s=send(s,'create',{id:'stay',guest:'Synthetic D',productId:'room',gender:'any',resourceId:'TEST-KL-R1',start:'2027-04-02',end:'2027-04-05',nightly:10000});
 s.resources.find(r=>r.id==='TEST-KL-R1').cleaning='dirty';
 assert.throws(()=>send(s,'checkin',{orderId:'stay',date:'2027-04-02'}),/dirty_room/);
 s.resources.find(r=>r.id==='TEST-KL-R1').cleaning='clean';
 s=send(s,'checkin',{orderId:'stay',date:'2027-04-02'});
 s=send(s,'night_audit',{});
 assert.equal(s.resources.find(r=>r.id==='TEST-KL-R1').cleaning,'dirty');
});
test('前台设置：开启脏 / 净房备注后，批量置脏 / 净必须填写备注',()=>{
 let s=send(seed(),'display_preferences_save',{preferences:{frontDeskRules:{cleaningNote:true}}});
 assert.throws(()=>send(s,'bulk_clean',{resourceIds:['TEST-KL-R1'],cleaning:'dirty'}),/cleaning_note/);
 s=send(s,'bulk_clean',{resourceIds:['TEST-KL-R1'],cleaning:'dirty',note:'床单有污渍'});
 assert.equal(s.resources.find(r=>r.id==='TEST-KL-R1').cleaningNote,'床单有污渍');
});
