import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {PassThrough, Duplex} from 'node:stream';
import {Store} from '../server/store.js';
import {saveMailConfig, setMailSend, runMailInbox, MailChannel, matchMailOrder, channelOfMail, mailStatus} from '../server/mail-inbox.js';
import {parseMail, imapFetch, smtpSend, decodeWords} from '../server/mail-client.js';

const propertyId='TEST-KL';
const agodaMail=(id,text,messageId)=>[
 'From: "Agoda Guest" <synthetic-guest@agoda-messaging.com>',
 'To: info@example.test',
 'Subject: =?UTF-8?B?'+Buffer.from('Message from guest – Booking ID '+id).toString('base64')+'?=',
 'Message-ID: '+messageId,
 'Date: Sun, 06 Dec 2026 01:00:00 +0000',
 'MIME-Version: 1.0',
 'Content-Type: multipart/alternative; boundary="b1"','',
 '--b1','Content-Type: text/plain; charset=UTF-8','Content-Transfer-Encoding: quoted-printable','',
 text.replace(/=/g,'=3D'),'--b1','Content-Type: text/html; charset=UTF-8','','<p>'+text+'</p>','--b1--',''].join('\r\n');

function setup(t,{fetchMail,send}={}){
 const store=new Store(':memory:');store.seedTestProperties();store.integrationKey=Buffer.alloc(32,9);
 store.guest.mail=new MailChannel(store,{fetchMail,send});
 t.after(()=>store.close());
 store.createUser({username:'mail-admin',password:randomUUID(),role:'admin',propertyIds:[propertyId]});
 const user=store.db.prepare('SELECT id FROM users WHERE username=?').get('mail-admin');
 const body=JSON.parse(store.db.prepare('SELECT body FROM properties WHERE id=?').get(propertyId).body);
 body.orders.push({id:'ord-ag',propertyId,guest:'Synthetic Guest',status:'confirmed',start:'2026-12-10',end:'2026-12-12',source:'agoda',channelOrderId:'1234567890',transactions:[]});
 store.db.prepare('UPDATE properties SET body=? WHERE id=?').run(JSON.stringify(body),propertyId);
 return {store,user};
}

test('parseMail：解出 RFC2047 主题、quoted-printable 正文、回复地址',()=>{
 const m=parseMail(agodaMail('1234567890','Can I check in early? a=b','<m1@x>'));
 assert.equal(m.subject,'Message from guest – Booking ID 1234567890');
 assert.equal(m.text,'Can I check in early? a=b');
 assert.equal(m.replyTo,'synthetic-guest@agoda-messaging.com');
 assert.equal(channelOfMail(m),'agoda');
 assert.equal(decodeWords('=?UTF-8?Q?caf=C3=A9_ok?='),'café ok');
});

test('邮件收件：按订单号挂到 Agoda 订单会话，不重复导入；密码加密存库、不回显',async t=>{
 const box=[{uid:1,raw:agodaMail('1234567890','Can I check in early?','<m1@x>')},{uid:2,raw:agodaMail('999999999','Wrong booking','<m2@x>')},{uid:3,raw:'From: news@example.test\r\nSubject: hi\r\n\r\nspam'}];
 const calls=[];
 const fetchMail=async a=>{calls.push(a);return {uidValidity:7,messages:box.filter(m=>m.uid>a.sinceUid)};};
 const {store,user}=setup(t,{fetchMail});
 await assert.rejects(async()=>runMailInbox(store,propertyId,{fetchMail}).then(r=>{if(r.errors.length)throw Error(r.errors[0]);}),/not_configured/);
 const saved=saveMailConfig(store,user,{propertyId,address:'info@example.test',password:'synthetic-mail-secret'});
 assert.equal(saved.configured,true);assert.doesNotMatch(JSON.stringify(saved),/synthetic-mail-secret/);
 assert.doesNotMatch(JSON.stringify(store.db.prepare('SELECT * FROM mail_config').get()),/synthetic-mail-secret/);
 const r=await runMailInbox(store,propertyId,{fetchMail});
 assert.deepEqual(r.errors,[]);assert.equal(r.fetched,3);assert.equal(r.imported,1);assert.equal(r.linked,1);assert.equal(r.unmatched.length,1);assert.equal(r.ignored,1);
 assert.equal(calls[0].password,'synthetic-mail-secret');assert.equal(calls[0].host,'imap.hostinger.com');
 const again=await runMailInbox(store,propertyId,{fetchMail});
 assert.equal(again.fetched,0);assert.equal(calls[1].sinceUid,3);
 const view=store.guest.read(user,propertyId,{channel:'agoda'});
 assert.equal(view.threads.length,1);assert.equal(view.threads[0].unread,1);assert.equal(view.provider.configured,true);
 assert.equal(mailStatus(store,user,propertyId).report.fetched,0);
});

test('邮件回复：默认关闭；打开后发到 Agoda 转发地址，回复引用原邮件',async t=>{
 const sent=[];
 const fetchMail=async()=>({uidValidity:1,messages:[{uid:1,raw:agodaMail('1234567890','Hello','<m1@x>')}]});
 const {store,user}=setup(t,{fetchMail,send:async a=>{sent.push(a);return {accepted:true};}});
 saveMailConfig(store,user,{propertyId,address:'info@example.test',password:'synthetic-mail-secret'});
 await runMailInbox(store,propertyId,{fetchMail});
 const thread=store.db.prepare('SELECT * FROM ota_threads').get();
 const send=()=>store.guest.command(user,{key:'mail-'+randomUUID().slice(0,8),expectedRevision:store.db.prepare('SELECT revision FROM ota_threads WHERE id=?').get(thread.id).revision,command:{type:'guest_send',propertyId,threadId:thread.id,body:'Yes, from 12:00.',confirmed:true}});
 await assert.rejects(send,/messages_send_disabled/);
 setMailSend(store,user,{propertyId,enabled:true});
 const r=await send();assert.equal(r.status,'provider_accepted');
 assert.equal(sent.length,1);assert.equal(sent[0].to,'synthetic-guest@agoda-messaging.com');assert.equal(sent[0].from,'info@example.test');
 assert.equal(sent[0].inReplyTo,'<m1@x>');assert.match(sent[0].subject,/1234567890/);assert.equal(sent[0].text,'Yes, from 12:00.');
});

test('matchMailOrder：订单号要完整出现，不能是更长数字的一部分',()=>{
 const orders=[{id:'a',source:'agoda',channelOrderId:'12345'}];
 assert.equal(matchMailOrder(orders,{subject:'Booking 12345',text:''},'agoda').id,'a');
 assert.equal(matchMailOrder(orders,{subject:'Booking 9123456',text:''},'agoda'),null);
 assert.equal(matchMailOrder(orders,{subject:'Booking 12345',text:''},'tripcom'),null);
});

// 用一对内存管道模拟 IMAP / SMTP 服务器，验证客户端协议。
function fakeServer(script){
 const toClient=new PassThrough(),fromClient=new PassThrough();
 const socket=new Duplex({read(){},write(chunk,enc,cb){fromClient.write(chunk);cb();}});
 toClient.on('data',d=>socket.push(d));
 socket.destroy=()=>{};
 let buf='';fromClient.on('data',d=>{buf+=d.toString();let i;while((i=buf.indexOf('\r\n'))>=0){const line=buf.slice(0,i);buf=buf.slice(i+2);script.onLine(line,s=>toClient.write(s));}});
 setImmediate(()=>script.greet(s=>toClient.write(s)));
 return async()=>socket;
}
test('IMAP 客户端：登录、取新邮件原文',async()=>{
 const raw='Subject: x\r\n\r\nhello';const seen=[];let dataMode=false;
 const connect=fakeServer({greet:w=>w('* OK ready\r\n'),onLine:(line,w)=>{seen.push(line);const [tag,...rest]=line.split(' ');const c=rest.join(' ');
  if(c.startsWith('LOGIN'))w(tag+' OK\r\n');
  else if(c==='SELECT INBOX')w('* OK [UIDVALIDITY 42]\r\n'+tag+' OK\r\n');
  else if(c.startsWith('UID SEARCH'))w('* SEARCH 5 6\r\n'+tag+' OK\r\n');
  else if(c.startsWith('UID FETCH'))w('* 1 FETCH (UID '+c.split(' ')[2]+' BODY[] {'+raw.length+'}\r\n'+raw+')\r\n'+tag+' OK\r\n');
  else w(tag+' OK\r\n');}});
 const r=await imapFetch({host:'h',user:'u@x',password:'p"q',sinceUid:4,connect});
 assert.equal(r.uidValidity,42);assert.deepEqual(r.messages.map(m=>m.uid),[5,6]);assert.equal(r.messages[0].raw,raw);
 assert.ok(seen.some(l=>l.includes('LOGIN "u@x" "p\\"q"')));
});
test('SMTP 客户端：AUTH LOGIN 后发出 base64 正文',async()=>{
 const seen=[];let inData=false;
 const connect=fakeServer({greet:w=>w('220 hi\r\n'),onLine:(line,w)=>{seen.push(line);
  if(inData){if(line==='.'){inData=false;w('250 queued\r\n');}return;}
  if(line.startsWith('EHLO'))w('250-hello\r\n250 AUTH LOGIN\r\n');else if(line==='AUTH LOGIN')w('334 VXNlcm5hbWU6\r\n');
  else if(seen.length===3)w('334 UGFzc3dvcmQ6\r\n');else if(seen.length===4)w('235 ok\r\n');
  else if(line==='DATA'){inData=true;w('354 go\r\n');}else w('250 ok\r\n');}});
 const r=await smtpSend({host:'h',user:'u@x',password:'p',from:'u@x',to:'g@agoda-messaging.com',subject:'Re: 订单',text:'你好',connect});
 assert.equal(r.accepted,true);
 assert.ok(seen.includes('RCPT TO:<g@agoda-messaging.com>'));
 assert.ok(seen.includes(Buffer.from('你好').toString('base64')));
});
