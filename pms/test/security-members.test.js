import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {Store} from '../server/store.js';
import {makeServer} from '../server/http.js';

const a='TEST-KL', b='TEST-PG';
async function fixture(t){
  const store=new Store(':memory:');
  store.seedTestProperties();
  const server=makeServer(store);
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  t.after(()=>{server.close();store.close();});
  const origin='http://127.0.0.1:'+server.address().port;
  const create=(username,role='viewer',propertyIds=[a,b])=>{
    const password=randomUUID(), user=store.createUser({username,password,role,propertyIds});
    return {user,password,auth:store.login(username,password)};
  };
  const send=async(actor,patch,propertyId=a)=>{
    const r=await fetch(origin+'/api/commands',{method:'POST',headers:{origin,'content-type':'application/json',
      'x-csrf-token':actor.auth.csrf,cookie:'jovian_session='+actor.auth.token},
      body:JSON.stringify({key:randomUUID(),expectedRevision:0,command:{type:'member_save',propertyId,...patch}})});
    await r.text();
    return r.status;
  };
  const root=create('test-owner','admin'), shared=create('test-shared');
  const role=actions=>store.command(root.user,{key:randomUUID(),expectedRevision:0,
    command:{type:'role_save',name:randomUUID(),actions,propertyId:a}}).id;
  return {store,create,send,root,shared,role};
}

test('password reset requires administration of every property and ends every login atomically',async t=>{
  const {store,create,send,root,shared}=await fixture(t);
  const partial=create('test-local','admin',[a]), username=shared.user.username;
  const next=randomUUID(), second=store.login(username,shared.password);
  const patch={username,password:next};
  assert.equal(await send(partial,patch),403);
  for(const auth of [shared.auth,second]) assert.equal(store.session(auth.token).user.id,shared.user.id);
  assert.throws(()=>store.login(username,next),{status:401});
  const third=store.login(username,shared.password);
  assert.equal(await send(root,patch),200);
  for(const auth of [shared.auth,second,third]) assert.throws(()=>store.session(auth.token),{status:401});
  assert.throws(()=>store.login(username,shared.password),{status:401});
  assert.equal(store.login(username,next).user.id,shared.user.id);
});

test('a property manager cannot grant in a second property or delegate powers they lack',async t=>{
  const {store,create,send,root,shared,role}=await fixture(t);
  const manager=create('test-manager'),username=shared.user.username;
  const managerRole=role(['member_save','role_save']), powerful=role(['payment']);
  assert.equal(await send(root,{username:manager.user.username,propertyRoles:{[a]:managerRole}}),200);
  const initial=store.permissionsFor(shared.user,b);
  for(const patch of [
    {propertyRoles:{[b]:'admin'}}, {propertyRoles:{[a]:managerRole,[b]:'admin'}},
    {propertyRoles:{[b]:null}}, {propertyIds:[b]}, {propertyRoles:{[a]:'admin'}},
    {propertyRoles:{[a]:powerful}}, {type:'member_permission_save',propertyId:b,actions:['payment']},
    {type:'role_save',roleId:managerRole,name:'More',actions:['payment']}
  ])assert.equal(await send(manager,{username,...patch}),403);
  assert.deepEqual(store.permissionsFor(shared.user,b),initial);
  assert.equal(store.propertyRole(shared.user,a),'viewer');
  assert.equal(await send(manager,{username,propertyRoles:{[a]:managerRole}}),200);
  assert.deepEqual(store.permissionsFor(shared.user,a),['member_save','role_save']);
});

test('an administrator demoted in one property cannot alter a shared account globally or restore a stronger fallback role',async t=>{
  const {store,create,send,root,shared,role}=await fixture(t);
  const reduced=create('test-reduced','admin'),username=shared.user.username;
  assert.equal(await send(root,{username:reduced.user.username,propertyRoles:{[b]:'viewer'}}),200);
  for(const change of [{password:randomUUID()},{active:false},{role:'admin'},{propertyRoles:{[b]:'admin'}}])
    assert.equal(await send(reduced,{username,...change}),403);
  const delegated=role(['member_save']), manager=create('test-regional');
  assert.equal(await send(root,{username:manager.user.username,propertyRoles:{[a]:delegated}}),200);
  assert.equal(await send(root,{username:reduced.user.username,propertyRoles:{[a]:'viewer'}}),200);
  assert.equal(await send(manager,{username:reduced.user.username,propertyRoles:{[a]:null}}),403);
  assert.equal(store.propertyRole(reduced.user,a),'viewer');
});

test('extra grants require both member management and the right to grant individual actions',async t=>{
  const {send,create,shared,root,role}=await fixture(t);
  const manager=create('test-extra');
  assert.equal(await send(root,{username:manager.user.username,propertyRoles:{[a]:role(['member_permission_save','payment'])}}),200);
  assert.equal(await send(manager,{type:'member_permission_save',username:shared.user.username,actions:['payment']}),403);
});
