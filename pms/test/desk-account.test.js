import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { Backend } from '../web/backend.js';
import { Store } from '../server/store.js';
import { makeServer } from '../server/http.js';

test('a new member form cannot replace a colleague added by a second administrator',t=>{
  const store=new Store(':memory:');t.after(()=>store.close());store.seedTestProperties();
  const propertyId='TEST-KL',propertyIds=[propertyId,'TEST-PG'];
  const owner=username=>store.createUser({username,password:randomUUID(),role:'admin',propertyIds});
  const first=owner('TEST-owner'),second=owner('TEST-second');
  const input={key:randomUUID(),expectedRevision:0,command:{type:'member_save',createOnly:true,
    propertyId,username:'TEST-colleague',password:randomUUID(),role:'viewer',propertyIds}};
  const saved=store.command(first,input);
  assert(saved.created);
  const original=store.read(first);
  assert.deepEqual(store.command(first,input),{...saved,replayed:true});
  assert.throws(()=>store.command(second,{...input,key:randomUUID(),command:{
    ...input.command,propertyIds:[propertyId],role:'operations',password:randomUUID()
  }}),e=>e.status===409&&e.message==='member_exists');
  assert.deepEqual(store.read(first),original);
  assert.throws(()=>store.command(first,{...input,command:{...input.command,role:'operations'}}),
    e=>e.status===409&&e.message==='idempotency_mismatch');
});

test('a desk tab must not follow another operator into state, receipts, history or notifications',async t=>{
  const store=new Store(':memory:');store.seedTestProperties();
  const server=makeServer(store);
  await new Promise(done=>server.listen(0,'127.0.0.1',done));
  t.after(async()=>{server.closeAllConnections();await new Promise(done=>server.close(done));store.close();});
  const base='http://127.0.0.1:'+server.address().port;
  // Both simulated tabs share this test browser's synthetic login.
  let shared='',last;
  function tab(){
    return new Backend(async(path,opts)=>{
      const res=await fetch(base+path,{...opts,redirect:'error',headers:{Origin:base,Cookie:shared,...opts.headers}});
      if(res.headers.has('set-cookie'))shared=res.headers.get('set-cookie').split(';')[0];
      last=await res.clone().json();return res;
    });
  }
  async function login(username,property){
    const password=randomUUID(),c=tab();
    store.createUser({username,password,propertyIds:[property],role:'operations'});
    await c.connect();await c.login(username,password);return c;
  }
  const a=await login('TEST-alpha','TEST-KL');
  assert.deepEqual((await a.state()).properties.map(p=>p.id),['TEST-KL']);
  const b=await login('TEST-bravo','TEST-PG');
  const snapshot=await b.state();
  for(const read of [
    ()=>a.state(),()=>a.notifications(),()=>a.auditHistory({propertyId:'TEST-PG'}),
    ()=>a.request('/api/state',{headers:{'X-Jovian-Receipt':randomUUID(),'X-Jovian-Property':'TEST-KL'}}),
    ()=>a.logout()
  ]){
    await assert.rejects(read,e=>e.status===401&&e.message==='login_required');
    assert.deepEqual(last,{error:'login_required'});
  }
  assert.deepEqual(await b.state(),snapshot);
  await b.logout();
  await assert.rejects(()=>a.state(),e=>e.status===401);
});
