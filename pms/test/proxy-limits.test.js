import test from 'node:test';
import assert from 'node:assert/strict';
import {request} from 'node:http';
import {randomUUID} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {Store} from '../server/store.js';
import {makeServer} from '../server/http.js';

// Only the in-memory test server is contacted. All client addresses below are synthetic.
const origin='https://pms-test.example.com';
const a={'X-Real-IP':'192.0.2.10'},b={'X-Real-IP':'192.0.2.20'};
async function fixture(t,{proxy=true,peer}={}){
  const store=new Store(':memory:');
  store.seedTestProperties();
  const server=makeServer(store,{publicOrigin:proxy?origin:undefined,publicSignupEnabled:true});
  if(peer)server.prependListener('request',req=>Object.defineProperty(req.socket,'remoteAddress',{value:peer,configurable:true}));
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  t.after(()=>new Promise(resolve=>{server.closeAllConnections();server.close(()=>{store.close();resolve();});}));
  const port=server.address().port;
  const base=proxy?origin:'http://127.0.0.1:'+port;
  const post=(path,headers,body={})=>new Promise((resolve,reject)=>{
    const form=body instanceof URLSearchParams;
    const req=request({host:'127.0.0.1',port,path,method:'POST',headers:{
      Host:new URL(base).host,Origin:base,'Content-Type':form?'application/x-www-form-urlencoded':'application/json',...headers
    }},res=>{res.resume();res.once('end',()=>resolve(res.statusCode));});
    req.once('error',reject);
    req.end(form?body.toString():JSON.stringify(body));
  });
  return {store,post};
}

test('the local HTTPS proxy isolates login failures by both client and username',async t=>{
  const {store,post}=await fixture(t);
  const password=randomUUID();
  for(const username of ['test-one','test-two'])store.createUser({username,password,role:'operations',propertyIds:['TEST-KL']});
  const login=(headers,username,password)=>post('/api/login',headers,{username,password});
  for(let i=0;i<10;i++)assert.equal(await login(a,'test-one','invalid'),401);
  assert.equal(await login(a,'test-one',password),429);
  assert.equal(await login(b,'test-one',password),200);
  assert.equal(await login(a,'test-two',password),200);
  assert.equal(await login({...a,'X-Forwarded-For':'192.0.2.30'},'test-one',password),429);
});

test('proxy trust excludes non-loopback peers, direct local mode and malformed address headers',async t=>{
  for(const config of [{peer:'198.51.100.5'},{proxy:false},{}]){
    const {post}=await fixture(t,config);
    const recovery=headers=>post('/api/account-recovery',headers);
    for(let i=0;i<10;i++)assert.equal(await recovery({}),400);
    for(const headers of [{'X-Forwarded-For':'192.0.2.30'},{'X-Real-IP':'not-an-address'},
        {'X-Real-IP':'192.0.2.2, 192.0.2.1'},{'X-Real-IP':['192.0.2.2','192.0.2.1']},
        {'X-Real-IP':'fe80::1%eth0'},{'X-Real-IP':'192.0.2.10:4567'}]){
      assert.equal(await recovery(headers),429);
    }
    assert.equal(await recovery(a),config.peer||config.proxy===false?429:400);
  }
});

test('signup, booking, followup and recovery quotas distinguish valid clients and normalize address aliases',async t=>{
  const {post}=await fixture(t);
  const badForm=new URLSearchParams({password:'a',confirm:'b'});
  for(const [path,body,count,status] of [
    ['/signup',badForm,5,303],
    ['/sites/test/request',new URLSearchParams({company:'test'}),20,303],
    ['/sites/test/manage',new URLSearchParams({company:'test'}),20,404],
    ['/api/account-recovery',{},10,400],
  ]){
    for(let i=0;i<count;i++)assert.equal(await post(path,a,body),status,path);
    assert.equal(await post(path,a,body),429,path);
    assert.equal(await post(path,{'X-Real-IP':'::ffff:192.0.2.10'},body),429,path);
    assert.equal(await post(path,b,body),status,path);
  }
  const recovery=ip=>post('/api/account-recovery',{'X-Real-IP':ip});
  for(let i=0;i<10;i++)assert.equal(await recovery('2001:db8::1'),400);
  assert.equal(await recovery('2001:0DB8:0:0:0:0:0:1'),429);
  assert.equal(await recovery('2001:db8::2'),400);
});

test('check-in lookup keeps its identity guard while separating the address quota',async t=>{
  const {post}=await fixture(t);
  const lookup=(headers,identifier)=>post('/api/self-checkin/lookup',headers,{propertyId:'TEST-KL',identifier});
  for(let i=0;i<6;i++)assert.equal(await lookup(a,'same'),400);
  assert.equal(await lookup(b,'same'),429);
  for(let i=6;i<120;i++)assert.equal(await lookup(a,'test-'+i),400);
  assert.equal(await lookup(a,'other'),429);
  assert.equal(await lookup(b,'other'),400);
});

test('HTTPS deployment overwrites X-Real-IP at the local proxy',()=>{
  const config=readFileSync(new URL('../deploy/nginx-pms-https.conf',import.meta.url),'utf8');
  assert.match(config,/^\s*proxy_pass http:\/\/127\.0\.0\.1:18010;/m);
  assert.deepEqual(config.match(/^\s*proxy_set_header X-Real-IP .*;/gmi)?.map(s=>s.trim()),['proxy_set_header X-Real-IP $remote_addr;']);
  const caddy=readFileSync(new URL('../deploy/Caddyfile.snippet',import.meta.url),'utf8');
  assert.match(caddy,/^\s*header_up X-Real-IP \{http\.request\.remote\.host\}\s*$/m);
});
