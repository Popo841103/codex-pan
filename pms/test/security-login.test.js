import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID,createHash,scryptSync} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {Store} from '../server/store.js';
import {makeServer} from '../server/http.js';

const propertyId='TEST-KL';
function fixture(t){
  const store=new Store(':memory:');
  store.seedTestProperties();
  t.after(()=>store.close());
  const create=(username,role='admin',password=randomUUID())=>({
    ...store.createUser({username,role,password,propertyIds:[propertyId]}),password
  });
  return {store,create};
}

test('ten characters for new, changed, signup and recovery passwords, without locking out existing accounts',t=>{
  const {store,create}=fixture(t);
  const admin=create('demo-owner'),member=create('demo-clerk','viewer');
  const short=randomUUID().slice(0,9),valid=randomUUID().slice(0,10);
  // Simulate a pre-upgrade hash without weakening any password setter.
  const legacy=create('demo-legacy','viewer'),salt=randomUUID();
  store.db.prepare('UPDATE users SET salt=?,password_hash=? WHERE id=?')
    .run(salt,scryptSync(short,salt,64).toString('hex'),legacy.id);
  assert.equal(store.login(legacy.username,short).user.id,legacy.id);
  assert.throws(()=>create('demo-too-short','admin',short),{status:400});
  create('demo-new','viewer',valid);
  const change=password=>store.command(admin,{key:randomUUID(),expectedRevision:0,
    command:{type:'member_save',propertyId,username:member.username,password}});
  assert.throws(()=>change(short),{message:'password_length'});
  assert.equal(store.login(member.username,member.password).user.id,member.id);
  change(valid);
  assert.equal(store.login(member.username,valid).user.id,member.id);
  const token=randomUUID().replaceAll('-','').repeat(2),issuedAt=Date.now();
  const config={id:randomUUID(),username:admin.username,tokenHash:createHash('sha256').update(token).digest('hex'),issuedAt,expiresAt:issuedAt+60000};
  assert.throws(()=>store.recoverPassword(config,token,short),{message:'password_length'});
  assert.equal(store.recoverPassword(config,token,valid).ok,true);
  assert.throws(()=>store.signup({username:'trial-new',propertyId:'NEWTEST',name:'Test',password:short}),{message:'password_length'});
  assert.equal(JSON.parse(readFileSync(new URL('../server/account-recovery.json',import.meta.url),'utf8')),null);
});

test('administrator OTP challenge issues no session until verified, rejects replay and invalidates old sessions',async t=>{
  const {store,create}=fixture(t);
  const admin=create('demo-secure'),viewer=create('demo-regular','viewer');
  const old=store.login(admin.username,admin.password);
  // RFC 6238 Appendix B SHA-1 test vector at 59 seconds, truncated to six digits.
  store.configureAdminMfa({[admin.id]:'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ'});
  assert.throws(()=>store.session(old.token),{status:401});
  assert.equal(store.login(viewer.username,viewer.password).user.id,viewer.id);
  t.mock.timers.enable({apis:['Date'],now:59000});
  const server=makeServer(store);
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  t.after(()=>server.close());
  const origin='http://127.0.0.1:'+server.address().port;
  const login=async (otp,password=admin.password)=>{
    const r=await fetch(origin+'/api/login',{method:'POST',headers:{origin,'Content-Type':'application/json'},
      body:JSON.stringify({username:admin.username,password,otp})});
    const data=await r.json();
    if(r.status!==200)assert.equal(r.headers.has('set-cookie'),false);
    return {status:r.status,error:data.error};
  };
  assert.deepEqual(await login(undefined,randomUUID()),{status:401,error:'credentials'});
  assert.deepEqual(await login(),{status:401,error:'mfa_required'});
  assert.deepEqual(await login('000000'),{status:401,error:'mfa_invalid'});
  assert.equal((await login('287082')).status,200);
  assert.deepEqual(await login('287082'),{status:401,error:'mfa_invalid'});
  t.mock.timers.setTime(1111111109000);
  const next=store.login(admin.username,admin.password,'081804');
  assert.equal(store.session(next.token).user.id,admin.id);
  store.configureAdminMfa({[admin.id]:'A'.repeat(32)});
  assert.throws(()=>store.session(next.token),{status:401});
});

test('configured MFA covers property-level administrators, fails closed on missing or duplicate keys',t=>{
  const {store,create}=fixture(t);
  const owner=create('demo-chief'),local=create('demo-local','viewer');
  const old=store.login(local.username,local.password);
  store.configureAdminMfa({[owner.id]:'A'.repeat(32)});
  store.command(owner,{key:randomUUID(),expectedRevision:0,command:{type:'member_save',propertyId,
    username:local.username,propertyRoles:{[propertyId]:'admin'}}});
  assert.throws(()=>store.session(old.token),{status:401});
  assert.throws(()=>store.login(local.username,local.password),{status:401});
  store.configureAdminMfa({[owner.id]:'A'.repeat(32),[local.id]:'A'.repeat(32)});
  assert.throws(()=>store.login(owner.username,owner.password),{message:'mfa_unavailable'});
  store.configureAdminMfa({[owner.id]:'malformed'});
  assert.throws(()=>store.login(owner.username,owner.password),{message:'mfa_unavailable'});
});

test('the opt-in signup form and validation messages use the ten-character policy in all languages',async()=>{
  const {renderSignupPage}=await import('../server/http.js');
  for(const language of ['zh','en','ms']){
    const html=renderSignupPage({language,error:'password_length'});
    assert.equal(html.match(/minlength="10"/g)?.length,2);
    assert.doesNotMatch(html,/6 位|6 characters|6 aksara/);
  }
});
