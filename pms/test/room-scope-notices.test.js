import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {Store} from '../server/store.js';

const propertyId='TEST-KL',otherId='TEST-PG',date='2028-07-03';
const room=propertyId+'-legacy-room-any',bed=propertyId+'-legacy-bed-any';
const actions=['create_reservation','booking_request_decision','edit','assign','clean'];
function fixture(t,{wide=false}={}){
  const s=new Store(':memory:');t.after(()=>s.close());s.seedTestProperties();
  const user=(username,role)=>s.createUser({username,role,password:randomUUID(),propertyIds:[propertyId,otherId]});
  const boss=user('test-boss','admin'),desk=user('test-desk','operations'),reader=user('test-reader','viewer');
  const send=(u,command,id=propertyId)=>s.command(u,{key:randomUUID(),
    expectedRevision:s.db.prepare('SELECT revision FROM properties WHERE id=?').get(id).revision,
    command:{propertyId:id,...command}});
  for(const [id,slug] of [[propertyId,'kl-test'],[otherId,'pg-test']])send(boss,{type:'site_save',slug,
    enabled:true,title:{en:'Test'},roomTypeIds:[],planCodes:[]},id);
  const ask=(name,roomTypeId,opts={})=>s.submitBookingRequest({slug:'kl-test',roomTypeId,
    from:date,to:'2028-07-05',name,contact:'synthetic@example.com',guests:1,language:'en',...opts});
  const mixed=()=>ask('TEST MIXED',room,{selections:[room,bed].map(roomTypeId=>({roomTypeId,rooms:1}))});
  const setRole=(roomTypeIds,grants=actions)=>{
    const role=send(boss,{type:'role_save',name:'Test room team',roomTypeIds,actions:grants,...(roleId?{roleId}:{})});
    if(!roleId)send(boss,{type:'member_save',username:desk.username,propertyRoles:{[propertyId]:role.id}});
    roleId=role.id;
  };
  let roleId;
  if(!wide)setRole([room]);
  return {s,boss,desk,reader,ask,mixed,send,setRole};
}

test('requests, history and decisions require the whole selection in the current property room scope',t=>{
  const {s,boss,desk,reader,ask,mixed,send,setRole}=fixture(t);
  const visible=ask('TEST ROOM',room),hidden=ask('TEST BED',bed),both=mixed();
  const other=ask('TEST OTHER',otherId+'-legacy-room-any',{slug:'pg-test'});
  const scope=s.read(desk);
  assert.deepEqual(new Set(scope.bookingRequests.map(r=>r.id)),new Set([visible.id,other.id]));
  assert.deepEqual(new Set(scope.bookingRequestEvents.map(e=>e.requestId)),new Set([visible.id,other.id]));
  assert.equal(s.read(boss).bookingRequests.length,4);
  const decide=(u,row,decision)=>send(u,{type:'booking_request_decision',requestId:row.id,decision,reason:'TEST reason'});
  for(const request of [hidden,both])for(const choice of ['decline','accept']){
    assert.throws(()=>decide(desk,request,choice),e=>e.status===403&&e.message==='room_type_scope');
  }
  for(const choice of ['decline','accept'])assert.throws(()=>decide(reader,visible,choice),e=>e.status===403);
  assert.ok(s.read(boss).bookingRequests.every(r=>r.status==='pending'));
  assert.equal(s.read(boss).orders.length,0);
  assert.equal(decide(desk,visible,'accept').requestStatus,'accepted');
  assert.equal(decide(boss,both,'decline').status,'declined');
  assert.ok(s.read(desk).bookingRequestEvents.every(e=>e.requestId!==both.id));
  setRole([room,bed]);
  assert.equal(decide(desk,hidden,'decline').status,'declined');
  assert.ok(s.read(desk).bookingRequestEvents.some(e=>e.requestId===both.id&&e.action==='decline'));
});

test('stored notices obey the current room scope after reassignment and mark-all skips invisible notices',t=>{
  const {s,boss,desk,ask,mixed,send,setRole}=fixture(t,{wide:true});
  const visible=ask('TEST ROOM',room),hidden=ask('TEST BED',bed),both=mixed();
  const old=s.notificationFeed(desk);
  assert.equal(old.unread,3);
  setRole([room]);
  assert.deepEqual(s.notificationFeed(desk).items.map(n=>n.requestId),[visible.id]);
  const invisible=old.items.find(n=>n.requestId===hidden.id);
  assert.throws(()=>send(desk,{type:'notification_read',notificationId:invisible.id}),e=>e.status===404);
  assert.equal(send(desk,{type:'notification_read',all:true}).read,1);
  assert.equal(s.notificationFeed(desk).unread,0);
  assert.equal(s.notificationFeed(boss).unread,3);
  setRole([]);
  const restored=s.notificationFeed(desk);
  assert.deepEqual(new Set(restored.items.filter(n=>!n.readAt).map(n=>n.requestId)),new Set([hidden.id,both.id]));
});

test('custom roles receive only actionable booking notices and waiting counts for fully visible requests',t=>{
  const {s,desk,reader,boss,ask,mixed,setRole}=fixture(t);
  const visible=ask('TEST ROOM',room);ask('TEST BED',bed);mixed();
  s.db.prepare('UPDATE booking_requests SET created_at=? WHERE property_id=?').run(new Date(Date.now()-48*3600000).toISOString(),propertyId);
  const list=s.read(desk).notifications;
  assert.deepEqual(list.filter(n=>n.kind==='booking_request').map(n=>n.requestId),[visible.id]);
  assert.deepEqual(list.filter(n=>n.kind==='request_waiting').map(n=>[n.requestId,n.magnitude]),[[visible.id,1]]);
  assert.equal(s.notificationFeed(reader).unread,0);
  assert.equal(s.notificationFeed(boss).unread,6);
  setRole([room],['create_reservation']);
  assert.equal(s.notificationFeed(desk).unread,0);
});

test('arrival exceptions and dirty room counts use visible stays and resources without changing the property',t=>{
  const {s,boss,desk,send}=fixture(t);
  send(boss,{type:'business_date_init',date});
  for(const [productId,roomTypeId] of [['room',room],['bed',bed]]){
    send(boss,{type:'create',productId,roomTypeId,gender:'any',start:date,end:'2028-07-05',nightly:12000,guest:'TEST '+productId});
  }
  const body=JSON.parse(s.db.prepare('SELECT body FROM properties WHERE id=?').get(propertyId).body);
  for(const id of [room,bed])body.resources.find(r=>r.roomTypeId===id).cleaning='dirty';
  s.db.prepare('UPDATE properties SET body=? WHERE id=?').run(JSON.stringify(body),propertyId);
  const before=s.read(boss);
  const feed=s.notificationFeed(desk);
  for(const kind of ['no_show','unassigned_arrival']){
    assert.deepEqual(feed.items.filter(n=>n.kind===kind).map(n=>n.guest),['TEST room']);
  }
  assert.equal(feed.items.find(n=>n.kind==='rooms_to_clean').count,1);
  assert.equal(before.notifications.find(n=>n.kind==='rooms_to_clean').count,2);
  assert.deepEqual(s.read(boss).revisions,before.revisions);
});
