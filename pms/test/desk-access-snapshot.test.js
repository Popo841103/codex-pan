import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {Store} from '../server/store.js';

test('desk access follows global and local roles even when the property revision stays the same',()=>{
  const store=new Store(':memory:');
  try{
    store.seedTestProperties();
    const propertyId='TEST-KL',propertyIds=[propertyId];
    const owner=store.createUser({username:'TEST-owner',role:'admin',password:randomUUID(),propertyIds});
    const member=store.createUser({username:'TEST-desk',role:'admin',password:randomUUID(),propertyIds});
    const initial=store.read(member);
    store.command(owner,{key:randomUUID(),expectedRevision:initial.revisions[propertyId],command:{
      type:'member_save',propertyId,username:member.username,role:'viewer',propertyRoles:{[propertyId]:'viewer'}
    }});
    const fresh=store.read(member);
    assert.deepEqual(fresh.revisions,initial.revisions);
    assert.equal(initial.deskAccess.role,'admin');
    assert.equal(fresh.deskAccess.role,'viewer');
    assert(!fresh.deskAccess.allowedActions.includes('assign'));
    assert(!fresh.deskAccess.allowedActionsByProperty[propertyId].includes('assign'));
    assert.deepEqual(Object.keys(fresh.deskAccess).sort(),['allowedActions','allowedActionsByProperty','propertyIds','propertyRoles','role']);
  }finally{store.close();}
});
test('empty admin snapshot carries the same narrow set of access fields',()=>{
  const store=new Store(':memory:');
  try{
    const user=store.createUser({username:'TEST-empty',role:'admin',password:randomUUID(),propertyIds:[]});
    const empty=store.read(user);
    assert.equal(empty.noPropertyYet,true);
    assert.equal(empty.deskAccess.role,'admin');
    assert.deepEqual(empty.deskAccess.propertyIds,[]);
    assert.deepEqual(empty.deskAccess.allowedActionsByProperty,{});
  }finally{store.close();}
});
