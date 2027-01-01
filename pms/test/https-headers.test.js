import assert from 'node:assert/strict';
import test from 'node:test';
import {get} from 'node:http';
import {makeServer} from '../server/http.js';
import {Store} from '../server/store.js';

async function site(t,publicOrigin){
  const store=new Store(':memory:');
  const server=makeServer(store,{publicOrigin,publicSignupEnabled:false});
  await new Promise((resolve,reject)=>server.once('error',reject).listen(0,'127.0.0.1',resolve));
  t.after(async()=>{
    await new Promise(resolve=>server.close(resolve));
    store.close();
  });
  const port=server.address().port;
  return (path,headers={})=>new Promise((resolve,reject)=>{
    get({hostname:'127.0.0.1',port,path,headers},response=>{
      response.resume();
      response.once('end',()=>resolve({status:response.statusCode,headers:response.headers}));
    }).once('error',reject);
  });
}

test('public HTTPS responses protect just the configured PMS host, including guest pages and refused signup',async t=>{
  const read=await site(t,'https://pms.example.test');
  for(const [path,status] of [['/web/',200],['/checkin/',200],['/signup',403],['/healthz',200]]){
    const out=await read(path,{Host:'pms.example.test'});
    assert.equal(out.status,status,path);
    assert.equal(out.headers['strict-transport-security'],'max-age=86400');
    assert.equal(out.headers['permissions-policy'],'geolocation=(), microphone=(), usb=()');
    assert.equal(out.headers['x-content-type-options'],'nosniff');
    assert.match(out.headers['content-security-policy'],/frame-ancestors 'none'/);
    assert.equal(out.headers['cache-control'],'no-store');
  }
  const local=await read('/healthz');
  assert.equal(local.status,200);
  assert.equal(local.headers['strict-transport-security'],undefined);
  const wrong=await read('/web/',{Host:'other.example.test'});
  assert.equal(wrong.status,403);
  assert.equal(wrong.headers['strict-transport-security'],undefined);
});

test('plain local use cannot opt in to HTTPS enforcement via forwarded headers',async t=>{
  const read=await site(t);
  const out=await read('/web/',{'X-Forwarded-Proto':'https','X-Forwarded-Host':'pms.example.test'});
  assert.equal(out.status,200);
  assert.equal(out.headers['strict-transport-security'],undefined);
  assert.equal(out.headers['permissions-policy'],'geolocation=(), microphone=(), usb=()');
});
