import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {Store} from '../server/store.js';
import {makeServer} from '../server/http.js';

test('an optional desk receipt is read-only, current-account only and excludes all business content',async t=>{
  const store=new Store(':memory:');store.seedTestProperties();
  const server=makeServer(store);
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  t.after(async()=>{server.closeAllConnections();await new Promise(resolve=>server.close(resolve));store.close();});
  const base='http://127.0.0.1:'+server.address().port,propertyId='TEST-PG',key=randomUUID();
  async function actor(username){
    const password=randomUUID();
    const user=store.createUser({username,password,role:'operations',propertyIds:[propertyId,'TEST-KL']});
    const r=await fetch(base+'/api/login',{method:'POST',redirect:'error',headers:{Origin:base,'Content-Type':'application/json'},body:JSON.stringify({username,password})});
    assert.equal(r.status,200);
    const cookie=r.headers.get('set-cookie').split(';')[0];
    const read=async(lookup,property=propertyId,status=200)=>{
      const s=await fetch(base+'/api/state',{headers:{Cookie:cookie,...(lookup?{'X-Jovian-Receipt':lookup,'X-Jovian-Property':property}:{})},redirect:'error'});
      assert.equal(s.status,status);
      return (await s.json()).commandReceipt;
    };
    return {user,read};
  }
  const a=await actor('TEST-one'),b=await actor('TEST-two');
  const input={key,expectedRevision:0,command:{type:'create',propertyId,date:'2028-02-01',guest:'TEST confidential',productId:'room',
    resourceId:'TEST-PG-R1',start:'2028-02-01',end:'2028-02-02',gender:'any',nightly:10000}};
  const result=store.command(a.user,input);
  const baseline=store.read(a.user);
  const count=()=>store.db.prepare('SELECT count(*) AS n FROM receipts').get().n;
  const n=count();
  assert.equal(await a.read(),undefined);
  assert.deepEqual(await a.read(key),{saved:true,revision:result.revision});
  assert.deepEqual(await a.read(key,'TEST-KL'),{saved:false});
  assert.deepEqual(await b.read(key),{saved:false});
  assert.deepEqual(await a.read(randomUUID()),{saved:false});
  await a.read('bad',propertyId,400);
  assert.deepEqual(store.read(a.user),baseline);
  assert.equal(count(),n);
  store.db.prepare('DELETE FROM user_properties WHERE user_id=? AND property_id=?').run(a.user.id,propertyId);
  assert.deepEqual(await a.read(key),{saved:false});
  assert.equal(count(),n);
});
