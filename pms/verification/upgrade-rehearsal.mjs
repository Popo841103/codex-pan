// Run the pinned, previously reviewed release against disposable data, then
// open an SQLite backup with the working tree. Never accepts a database path.
import assert from 'node:assert/strict';
import {backup} from 'node:sqlite';
import {randomUUID} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {basename,dirname,join} from 'node:path';
import {tmpdir} from 'node:os';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {lstatSync,mkdirSync,mkdtempSync,realpathSync,rmdirSync,unlinkSync,writeFileSync} from 'node:fs';
import {Store} from '../server/store.js';
import {folio,housekeepingTasks} from '../src/demo-store.js';

assert.equal(process.argv.length,2,'No input files or connection parameters accepted');
const base='45db2019dbaaafb27b04be653607d58050336190';
const cwd=fileURLToPath(new URL('../../',import.meta.url));
const git=(...args)=>execFileSync('git',args,{cwd,windowsHide:true});
const names=git('ls-tree','-r','--name-only',base,'pms/server','pms/src').toString().trim().split(/\r?\n/)
  .filter(x=>/^pms\/(server|src)\/[a-z0-9-]+\.js$/.test(x));
assert(names.includes('pms/server/store.js'));
const root=realpathSync(tmpdir()),prefix='jovian-upgrade-check-',dir=mkdtempSync(join(root,prefix)),original=lstatSync(dir);
const files=[],dirs=[],source=join(dir,'old.sqlite'),copy=join(dir,'candidate.sqlite');
let prev,next;
const kl='TEST-KL',pg='TEST-PG',propertyIds=[kl,pg];
const date='2028-02-29',end='2028-03-02',month='2028-02';
function sqlState(s){
  const result={};
  for(const table of ['properties','claims','audit','receipts','member_audit','user_properties','role_definitions','member_permissions']){
    result[table]=s.db.prepare('SELECT * FROM '+table+' ORDER BY rowid').all();
  }
  result.users=s.db.prepare('SELECT id,username,role,active,origin FROM users ORDER BY id').all();
  return result;
}
function healthy(s){
  assert.equal(s.db.prepare('PRAGMA integrity_check').get().integrity_check,'ok');
  assert.deepEqual(s.db.prepare('PRAGMA foreign_key_check').all(),[]);
}
function write(path,data){
  writeFileSync(path,data,{flag:'wx'});files.push(path);
}
try{
  for(const folder of ['server','src']){
    const path=join(dir,folder);
    mkdirSync(path);dirs.push(path);
  }
  write(join(dir,'package.json'),'{"type":"module","private":true}');
  for(const name of names)write(join(dir,name.slice(4)),git('cat-file','blob',base+':'+name));
  const {Store:Previous}=await import(pathToFileURL(join(dir,'server','store.js')).href);
  const db=new Previous(source);prev=db;
  db.seedTestProperties();
  const owner=db.createUser({username:'TEST-UpgradeAdmin',password:randomUUID(),role:'admin',propertyIds});
  const pw=randomUUID();
  const operator=db.createUser({username:'TEST-UpgradeDesk',password:pw,role:'operations',propertyIds});
  const read=s=>s.read(owner);
  const request=(s,propertyId,type,extra={})=>({key:randomUUID(),expectedRevision:read(s).revisions[propertyId],
    command:{type,propertyId,date,...extra}});
  const send=(s,propertyId,type,extra)=>s.command(owner,request(s,propertyId,type,extra));
  const role=send(db,pg,'role_save',{name:'TEST audit viewer',actions:['memo_save']});
  send(db,pg,'member_save',{username:operator.username,propertyRoles:{[pg]:role.id}});
  send(db,pg,'member_permission_save',{username:operator.username,actions:['clean']});
  send(db,kl,'business_date_init');
  const from=new Date(Date.now()-60000).toISOString();
  send(db,kl,'shift_mode_save',{mode:'shift_person'});
  send(db,kl,'shift_save',{name:'Morning',start:'07:00',end:'15:00'});
  const partner=send(db,kl,'create',{guest:'TEST ON ACCOUNT',source:'direct',resourceId:kl+'-R2',productId:'room',gender:'any',start:'2028-02-27',end:date,nightly:5000}).id;
  send(db,kl,'checkin',{orderId:partner,date:'2028-02-27'});
  const accountId=send(db,kl,'ar_account_save',{name:'TEST Company'}).id;
  const itemId=send(db,kl,'ar_post',{orderId:partner,accountId,dueDate:end}).id;
  send(db,kl,'checkout',{orderId:partner});
  const stay=send(db,kl,'create',{guest:'TEST IN HOUSE',source:'booking',resourceId:kl+'-R1',productId:'room',gender:'any',start:date,end,nightly:12500}).id;
  const reserved=send(db,pg,'create',{guest:'TEST RESERVED',resourceId:pg+'-B1',productId:'bed',gender:'female',start:date,end,nightly:3500}).id;
  send(db,kl,'checkin',{orderId:stay});
  const originalTask=send(db,kl,'housekeeping_task',{resourceId:kl+'-R3',date:end,taskType:'checkout',
    status:'open',note:'TEST legacy task',assignee:''}).id;
  // This deployed version posts one payment line per command.
  const payment=request(db,kl,'payment',{orderId:stay,kind:'payment',method:'cash',amount:25000});
  const receipt=db.command(owner,payment);
  send(db,kl,'payment',{orderId:stay,kind:'deposit_in',method:'cash',amount:5000});
  send(db,kl,'commission_save',{orderId:stay,amount:1500,reference:'TEST-INV',settled:true});
  send(db,kl,'shift_handover',{shiftTypeId:'shift-morning',from,to:new Date(Date.now()+60000).toISOString(),countedCash:30000});
  send(db,kl,'night_audit',{mode:'manual'});
  const periodId=send(db,kl,'ar_close_month',{month}).id;
  send(db,kl,'commission_close_month',{month});
  const afterDate='2028-03-01';
  send(db,kl,'ar_close_month',{date:afterDate,periodId,accountId,itemId,direction:'credit',amount:500,reason:'TEST adjustment'});
  send(db,kl,'commission_save',{date:afterDate,orderId:stay,correction:true,reference:'TEST-CREDIT',amount:1200,settled:true,note:'TEST correction'});
  const before=read(db),rows=sqlState(db);
  assert.equal(before.commissionPeriods[0].total,1500);
  assert.equal(before.arPeriods.length,1);
  assert.equal(before.arPeriods[0].balances.find(a=>a.accountId===accountId).closing,10000);
  assert.equal(before.arItems.find(item=>item.id===itemId).open,9500);
  assert.equal(before.orders.find(o=>o.id===stay).commissionCorrections[0].amount,-300);
  assert.equal(before.nightAudits.length,1);
  assert.equal(before.handovers.length,1);
  assert.equal(rows.properties.length,2);
  assert(rows.claims.length>0&&rows.audit.length>0);
  healthy(db);
  await backup(db.db,copy);
  next=new Store(copy);
  const check=s=>{
    healthy(s);
    assert.deepEqual(sqlState(s),rows);
    const after=read(s);
    for(const field of ['revisions','orders','audit','arPeriods','arItems','arEvents','commissionPeriods','nightAudits','handovers','businessDates','resources','roomTypes','operationsHistory']){
      assert.deepEqual(after[field],before[field],field);
    }
    const {charge,paid,deposit,due}=folio(after.orders.find(o=>o.id===stay));
    assert.deepEqual({charge,paid,deposit,due},{charge:25000,paid:25000,deposit:5000,due:0});
    assert.equal(after.orders.find(o=>o.id===reserved).resourceId,pg+'-B1');
    const desk=s.read(operator).deskAccess;
    assert.deepEqual(desk.propertyIds,propertyIds);
    assert.equal(desk.propertyRoles[pg],role.id);
    assert.deepEqual(desk.allowedActionsByProperty[pg].slice().sort(),['clean','memo_save']);
  };
  check(next);
  assert.equal(next.login(operator.username,pw).user.id,operator.id);
  assert.deepEqual(next.command(owner,payment),{...receipt,replayed:true});
  check(next);
  const originalAccess=read(next).members.find(m=>m.id===operator.id);
  send(next,kl,'member_save',{username:operator.username,removePropertyIds:[pg],expectedMemberVersion:originalAccess.memberVersion});
  assert.deepEqual(next.read(operator).deskAccess.propertyIds,[kl]);
  assert.deepEqual(read(next).revisions,before.revisions);
  send(next,kl,'payment',{orderId:stay,kind:'deposit_out',method:'cash',date:end,amount:5000});
  send(next,kl,'checkout',{orderId:stay,date:end});
  next.close();next=null;next=new Store(copy);
  healthy(next);
  const final=read(next),finished=final.orders.find(o=>o.id===stay);
  assert.equal(finished.status,'checked_out');
  assert.equal(folio(finished).paid,25000);
  assert.equal(folio(finished).deposit,0);
  assert.deepEqual(next.read(operator).deskAccess.propertyIds,[kl]);
  assert.deepEqual(final.orders.find(o=>o.id===reserved),before.orders.find(o=>o.id===reserved));
  assert.equal(final.revisions[pg],before.revisions[pg]);
  assert.equal(final.revisions[kl],before.revisions[kl]+2);
  for(const field of ['arPeriods','arItems','arEvents','commissionPeriods','nightAudits','handovers','businessDates'])assert.deepEqual(final[field],before[field]);
  // Old records have no reliable origin. Never infer one during upgrade.
  assert.deepEqual(final.operationsHistory,before.operationsHistory);
  const legacy=housekeepingTasks(final,kl).find(t=>t.taskId===originalTask);
  assert.equal(legacy.note,'TEST legacy task');
  assert(!legacy.scheduleReview&&!legacy.scheduleSource);
  const generated=request(next,kl,'housekeeping_task',{resourceId:kl+'-R1',date:end,taskType:'checkout',
    status:'open',note:'',assignee:'',scheduleSource:'calendar'});
  const taskReceipt=next.command(owner,generated);
  next.close();next=null;next=new Store(copy);
  healthy(next);
  assert.deepEqual(next.command(owner,generated),{...taskReceipt,replayed:true});
  const restarted=read(next);
  assert.equal(restarted.revisions[kl],final.revisions[kl]+1);
  assert.equal(restarted.operationsHistory.length,final.operationsHistory.length+1);
  const tasks=housekeepingTasks(restarted,kl);
  assert.deepEqual(tasks.find(t=>t.taskId===originalTask),legacy);
  const latest=tasks.find(t=>t.taskId===taskReceipt.id);
  assert.equal(latest.scheduleSource,'calendar');
  assert.equal(latest.scheduleReview,false);
  for(const field of ['orders','resources','blocks','arPeriods','commissionPeriods','nightAudits','handovers'])
    assert.deepEqual(restarted[field],final[field]);
  check(db);
  console.log('PASS legacy housekeeping preserved and generated task receipt replayed after restart');
  console.log('PASS '+base.slice(0,7)+' -> candidate | 2 stores | previous login & grants | '+rows.claims.length+' claims | '+rows.receipts.length+' receipts | prior payment replay | handover, night audit, AR and commission corrections | membership, deposit return, checkout and restart');
}finally{
  next?.close();prev?.close();
  const entry=lstatSync(dir);
  assert(realpathSync(dir)===dir&&dirname(dir)===root&&basename(dir).startsWith(prefix));
  assert(entry.isDirectory()&&entry.dev===original.dev&&entry.ino===original.ino);
  for(const file of [source,copy])for(const suffix of ['','-shm','-wal','-journal'])files.push(file+suffix);
  for(const file of files){
    const st=lstatSync(file,{throwIfNoEntry:false});
    if(!st)continue;
    assert(st.isFile()&&realpathSync(file)===file);
    unlinkSync(file);
  }
  for(const folder of [...dirs,dir]){
    assert(realpathSync(folder)===folder&&lstatSync(folder).isDirectory());
    rmdirSync(folder);
  }
}
