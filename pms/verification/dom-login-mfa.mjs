// Local-only sign-in, generated challenge material and an in-memory database.
import assert from 'node:assert/strict';
import {createHmac, randomBytes, randomUUID} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {Store} from '../server/store.js';
import {makeServer} from '../server/http.js';

if(!process.argv[2])throw Error('Supply the jsdom module path.');
const {JSDOM,VirtualConsole}=await import(pathToFileURL(resolve(process.argv[2])).href);
const store=new Store(':memory:');
store.seedTestProperties();
const password=randomUUID(),propertyIds=['TEST-KL'];
const admin=store.createUser({username:'test-admin',password,role:'admin',propertyIds});
store.createUser({username:'test-clerk',password,role:'operations',propertyIds});
const secret=randomBytes(20),alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const encoded=[...secret].map(v=>v.toString(2).padStart(8,'0')).join('').match(/.{5}/g).map(bits=>alphabet[parseInt(bits,2)]).join('');
function token(delta=0){
  const counter=Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(Date.now()/30000)+delta));
  const digest=createHmac('sha1',secret).update(counter).digest();
  return String((digest.readUInt32BE(digest.at(-1)&15)&0x7fffffff)%1000000).padStart(6,'0');
}
const server=makeServer(store);
await new Promise(done=>server.listen(0,'127.0.0.1',done));
const base='http://127.0.0.1:'+server.address().port,realFetch=global.fetch,errors=[];
const dom=new JSDOM(readFileSync(new URL('../web/index.html',import.meta.url),'utf8'),{
  url:base+'/web/',runScripts:'outside-only',virtualConsole:new VirtualConsole().on('jsdomError',error=>errors.push(error))});
const {window}=dom;
window.HTMLDialogElement.prototype.showModal=function(){this.setAttribute('open','');};
window.HTMLDialogElement.prototype.close=function(){this.removeAttribute('open');};
Object.assign(global,{window,document:window.document,FormData:window.FormData,localStorage:window.localStorage});
let cookie='';
const attempted=[];
global.fetch=async(path,options={})=>{
  const url=new URL(path,base);
  assert.equal(url.origin,base);
  if(url.pathname==='/api/login'){
    assert.equal(url.search,'');
    assert.equal(options.method,'POST');
    attempted.push(Object.hasOwn(JSON.parse(options.body),'otp'));
  }
  const response=await realFetch(url,{...options,redirect:'error',signal:AbortSignal.timeout(8000),
    headers:{Origin:base,Cookie:cookie,...options.headers}});
  if(response.headers.has('set-cookie'))cookie=response.headers.get('set-cookie').split(';')[0];
  return response;
};
const $=selector=>document.querySelector(selector);
try{
  await import('../web/app.js');
  const form=$('#login-form'),{username,password:pass,otp}=form.elements;
  const panel=$('#login-mfa'),error=$('#login-error');
  assert(otp&&panel?.hidden&&otp.disabled,'No one-time code is requested before a challenge.');
  assert.equal(otp.autocomplete,'one-time-code');
  assert.equal(otp.type,'password');
  store.configureAdminMfa({[admin.id]:encoded});
  function setUser(value){
    username.value=value;
    username.dispatchEvent(new window.Event('input',{bubbles:true}));
    pass.value=password;
  }
  const submit=async()=>{
    assert(form.checkValidity());
    await form.onsubmit({target:form,preventDefault(){}});
    assert(!otp.value,'The one-time code must be blank after every attempt.');
    assert(!form.querySelector('button').disabled);
  };
  const language=value=>{
    $('#login-language').value=value;
    $('#login-language').dispatchEvent(new window.Event('change',{bubbles:true}));
  };
  setUser('test-admin');
  language('zh');
  await submit();
  assert(!panel.hidden&&!otp.disabled&&otp.required);
  assert(document.activeElement===otp);
  assert.match(panel.textContent,/验证码/);
  assert.match(error.textContent,/验证码/);
  assert(!form.checkValidity());
  for(const bad of ['12345','12345a','1234567']){otp.value=bad;assert(!form.checkValidity());}
  language('en');
  assert.match(panel.textContent,/one-time code/i);
  assert.match(error.textContent,/code/i);
  const valid=new Set([-2,-1,0,1,2].map(token));
  const wrong=['012345','000007','000011','000013','000023','000029'].find(v=>!valid.has(v));
  otp.value=wrong;
  await submit();
  assert(!panel.hidden);
  assert.match(error.textContent,/invalid|incorrect/i);
  assert(!error.textContent.includes(wrong));
  language('ms');
  assert.match(panel.textContent,/kod/i);
  assert.match(error.textContent,/salah|tidak sah/i);
  otp.value=wrong;
  setUser('test-clerk');
  assert(!otp.value&&otp.disabled&&panel.hidden&&!error.textContent);
  pass.value='incorrect';
  await submit();
  assert(panel.hidden);
  assert.match(error.textContent,/kata laluan/i);
  setUser('test-admin');
  await submit();
  assert(!panel.hidden);
  const code=token();
  otp.value=code;
  await submit();
  assert(!$('#login-dialog').open&&panel.hidden&&otp.disabled&&!pass.value);
  for(const value of [wrong,code]){
    for(const storage of [window.localStorage,window.sessionStorage])assert(!JSON.stringify(storage).includes(value));
    assert(!window.location.href.includes(value)&&!error.textContent.includes(value));
  }
  otp.value=wrong;
  await $('#logout').onclick();
  assert($('#login-dialog').open&&panel.hidden&&!otp.value&&otp.disabled);
  setUser('test-clerk');
  await submit();
  assert(!$('#login-dialog').open);
  assert.deepEqual(attempted,[false,true,false,false,true,false]);
  assert.equal(errors.length,0);
  console.log('DOM-LOGIN-MFA: PASS — trilingual challenge, retry, user switch, success, sign-out and ordinary login');
}finally{
  window.close();
  server.closeAllConnections();
  await new Promise(done=>server.close(done));
  store.close();
}
