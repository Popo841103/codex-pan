import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {Store} from '../server/store.js';

const kl='TEST-KL',pg='TEST-PG';
function setup(t){
  const store=new Store(':memory:');store.seedTestProperties();
  t.after(()=>store.close());
  const account=(name,role,propertyIds=[kl,pg])=>store.createUser({username:'TEST-'+name,role,propertyIds,password:randomUUID()});
  const manager=account('owner','admin'),clerk=account('desk','viewer'),local=account('local','admin',[kl]);
  const read=actor=>store.read(actor||manager);
  function send(fields,actor=manager,key=randomUUID()){
    const command={type:'member_save',propertyId:kl,username:clerk.username,...fields};
    return store.command(actor,{key,expectedRevision:read().revisions[command.propertyId],command});
  }
  const member=actor=>read(actor).members.find(x=>x.username===clerk.username);
  const change=extra=>({expectedMemberVersion:member().memberVersion,...extra});
  const prior=read();
  send({propertyRoles:{[kl]:'operations',[pg]:'finance'}});
  send({type:'member_permission_save',actions:['clean','rate_plan_save']});
  send({type:'member_permission_save',propertyId:pg,actions:['clean']});
  return {store,manager,clerk,local,member,change,send,read,prior,account};
}
const refuses=(fn,code)=>assert.throws(fn,e=>e.message===code);

test('adding memberships never resets retained property roles or records omitted properties as revoked',t=>{
  const {send,member,read}=setup(t);
  const old=member();
  send({propertyIds:[pg]});
  const saved=member();
  assert.deepEqual(saved.propertyRoles,old.propertyRoles);
  assert.deepEqual(saved.extraPermissions,old.extraPermissions);
  assert.deepEqual(saved.propertyIds,[kl,pg]);
  const row=read().memberAudit.find(m=>m.id===saved.memberVersion);
  assert.deepEqual(row.propertyIds,[kl,pg]);
  assert.deepEqual(row.propertyRoles,old.propertyRoles);
});

test('explicit removal preserves the other property, ledger and historical grants in the audit only',t=>{
  const {store,send,clerk,read,change,member,prior}=setup(t);
  const old=member(),version=old.memberVersion,key=randomUUID();
  assert.ok(version);
  const command=change({removePropertyIds:[kl]});
  const result=send(command,undefined,key);
  const saved=member();
  assert.notEqual(saved.memberVersion,version);
  assert.deepEqual(saved.propertyIds,[pg]);
  assert.deepEqual(saved.propertyRoles,{[pg]:'finance'});
  assert.deepEqual(saved.extraPermissions,{[pg]:['clean']});
  assert.deepEqual(read(clerk).deskAccess.propertyIds,[pg]);
  assert.deepEqual(store.permissionsFor(clerk,kl),[]);
  refuses(()=>send({type:'memo_save',text:'TEST'},clerk),'forbidden');
  assert.deepEqual(send(command,undefined,key),{...result,replayed:true});
  const audit=read().memberAudit.filter(row=>row.id===result.id);
  assert.equal(audit.length,1);
  assert.deepEqual(audit[0].previous.propertyIds,[kl,pg]);
  assert.deepEqual(audit[0].previous.propertyRoles,old.propertyRoles);
  assert.deepEqual(audit[0].previous.extraPermissions[kl],['clean','rate_plan_save']);
  assert.deepEqual(audit[0].propertyIds,[pg]);
  assert.deepEqual(audit[0].removedPropertyIds,[kl]);
  send(change({propertyId:pg,propertyIds:[kl]}));
  assert.equal(member().propertyRoles[kl],undefined);
  assert.equal(member().extraPermissions[kl],undefined);
  assert.deepEqual(store.permissionsFor(clerk,kl),store.actionsFor('viewer'));
  for(const field of ['orders','revisions','rateChanges','audit','handovers','arEvents'])
    assert.deepEqual(read()[field],prior[field],field);
});

test('a single intentional transfer keeps the account, removes the original scope and never creates a no-store account',t=>{
  const {clerk,send,read,change,member}=setup(t);
  send(change({removePropertyIds:[pg]}));
  const before=read();
  refuses(()=>send(change({removePropertyIds:[kl]})),'member_scope');
  refuses(()=>send(change({propertyIds:[kl],removePropertyIds:[kl]})),'member_scope');
  refuses(()=>send(change({removePropertyIds:[pg]})),'member_scope');
  refuses(()=>send(change({propertyRoles:{[pg]:'finance'}})),'member_scope');
  assert.deepEqual(read(),before);
  send(change({propertyIds:[pg],removePropertyIds:[kl]}));
  assert.equal(member().id,clerk.id);
  assert.deepEqual(read(clerk).deskAccess.propertyIds,[pg]);
  assert.deepEqual(member().propertyRoles,{});
});

test('concurrent grant edits invalidate old member or removal drafts without altering a newer assignment',t=>{
  const {send,member,change,read}=setup(t);
  const remove=change({removePropertyIds:[kl]}),edit=change({role:'operations'}),extras=change({type:'member_permission_save',actions:[]});
  send({type:'member_permission_save',actions:['payment']});
  const visible=read();
  for(const obsolete of [remove,edit,extras,{removePropertyIds:[kl]}])refuses(()=>send(obsolete),'member_stale');
  assert.deepEqual(read(),visible);
  assert.deepEqual(member().extraPermissions[kl],['payment']);
});

test('only the managed property is projected in member details and in both sides of an audit',t=>{
  const {local,read,member,send}=setup(t);
  const row=member(local);
  assert.deepEqual(row.propertyIds,[kl]);
  assert.deepEqual(row.propertyRoles,{[kl]:'operations'});
  assert.deepEqual(row.extraPermissions,{[kl]:['clean','rate_plan_save']});
  assert.equal(row.accountEditable,false);
  const a=read(local).memberAudit;
  assert(a.length>0);
  assert(!JSON.stringify(a).includes(pg));
  for(const props of [{role:'finance'},{active:false},{password:randomUUID()},{propertyIds:[kl]}])
    refuses(()=>send(props,local),'member_scope');
  send({propertyRoles:{[kl]:'viewer'}},local);
  assert.deepEqual(member().propertyRoles,{[kl]:'viewer',[pg]:'finance'});
});

test('a property manager can only assign inside the store they manage',t=>{
  const {send,member,account,change,store}=setup(t);
  const lead=account('lead','viewer');
  const role=send({type:'role_save',name:'TEST manager',actions:['member_save',...store.actionsFor('viewer')]});
  send({username:lead.username,propertyRoles:{[kl]:role.id}});
  refuses(()=>send({propertyRoles:{[pg]:'viewer'}},lead),'member_scope');
  refuses(()=>send(change({removePropertyIds:[kl]}),lead),'forbidden');
  send({propertyRoles:{[kl]:'viewer'}},lead);
  assert.equal(member().propertyRoles[pg],'finance');
  assert.equal(member().propertyRoles[kl],'viewer');
});

test('removals cannot be implicit, self-directed or combined with a target not held by the actor',t=>{
  const {send,change,manager,local,read}=setup(t);
  const snapshot=read();
  refuses(()=>send(change({username:manager.username,removePropertyIds:[pg]})),'member_self');
  refuses(()=>send(change({removePropertyIds:[pg]}),local),'member_scope');
  for(const v of [[],null,[kl,kl],['TEST-NONE']])refuses(()=>send(change({removePropertyIds:v})),'member_scope');
  assert.deepEqual(read(),snapshot);
});

test('a role editor cannot discard room types outside the visible list or overwrite a newer role',t=>{
  const {account,send,read}=setup(t);
  const desk=account('bed-desk','viewer',[kl]);
  const type=id=>read().resources.find(r=>r.id===kl+id).roomTypeId;
  const room=type('-R1'),bed=type('-B25');
  const edit=send({type:'role_save',name:'TEST Bed manager',actions:['member_save','role_save'],roomTypeIds:[bed]});
  send({username:desk.username,propertyRoles:{[kl]:edit.id}});
  const existing=send({type:'role_save',name:'TEST Rooms',actions:['clean'],roomTypeIds:[room]});
  const role=()=>read().roles.find(r=>r.id===existing.id);
  const initial=role();
  const rename={type:'role_save',roleId:existing.id,name:'TEST Renamed',actions:['clean']};
  refuses(()=>send({...rename,roomTypeIds:[]},desk),'room_type_scope');
  refuses(()=>send({...rename,roomTypeIds:[bed]},desk),'room_type_scope');
  refuses(()=>send({...rename,roleId:edit.id,roomTypeIds:[room]},desk),'room_type_scope');
  assert.deepEqual(role(),initial);
  assert(initial.roleVersion);
  const draft={...rename,expectedRoleVersion:initial.roleVersion,roomTypeIds:[bed]};
  const key=randomUUID();
  send(draft,undefined,key);
  assert.equal(send(draft,undefined,key).replayed,true);
  const saved=role();
  assert.notEqual(saved.roleVersion,initial.roleVersion);
  assert.deepEqual(saved.roomTypeIds,[bed]);
  const row=read().memberAudit.find(a=>a.roleId===existing.id&&a.previous);
  assert.deepEqual(row.previous.roomTypeIds,[room]);
  refuses(()=>send({...draft,roomTypeIds:[room]}),'member_stale');
  refuses(()=>send({type:'role_delete',roleId:existing.id,expectedRoleVersion:initial.roleVersion}),'member_stale');
  assert.deepEqual(role(),saved);
});
