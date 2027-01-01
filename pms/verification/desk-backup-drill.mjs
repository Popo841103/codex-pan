// Synthetic SQLite drill only. No live paths, application keys or network services.
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {lstatSync,mkdtempSync,realpathSync,rmdirSync,unlinkSync} from 'node:fs';
import {basename,dirname,join} from 'node:path';
import {tmpdir} from 'node:os';
import {backup,DatabaseSync} from 'node:sqlite';
import {Store} from '../server/store.js';
import {folio,preview} from '../src/demo-store.js';

if(process.argv.length!==2)throw Error('Synthetic drill accepts no arguments or database paths');
const root=realpathSync(tmpdir()),prefix='jovian-desk-drill-';
const dir=mkdtempSync(join(root,prefix)),original=lstatSync(dir);
const files=['source.sqlite','snapshot.sqlite','restored.sqlite'].map(name=>join(dir,name));
const propertyId='TEST-PG',room='TEST-PG-R1',date='2028-02-29',end='2028-03-01';
function integrity(db){
  assert.equal(db.prepare('PRAGMA integrity_check').get().integrity_check,'ok');
  assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(),[]);
}
let source,snapshot,restored;
try{
  source=new Store(files[0]);
  source.seedTestProperties();
  const actor=source.createUser({username:'TEST-drill',password:randomUUID(),role:'operations',propertyIds:[propertyId]});
  const read=db=>db.read(actor);
  const request=(db,type,fields)=>({key:randomUUID(),expectedRevision:read(db).revisions[propertyId],
    command:{type,propertyId,date,...fields}});
  const send=(db,type,fields)=>db.command(actor,request(db,type,fields));
  const orderId=send(source,'create',{guest:'TEST backup',resourceId:room,productId:'room',gender:'any',start:date,end,nightly:12500}).id;
  send(source,'checkin',{orderId});
  const payment=request(source,'payment',{orderId,lines:[
    {kind:'payment',method:'cash',amount:12500},{kind:'deposit_in',method:'cash',amount:5000}
  ]});
  const receipt=source.command(actor,payment),before=read(source);
  const slots=db=>db.db.prepare('SELECT count(*) AS n FROM claims WHERE property_id=? AND atom=? AND owner=?')
    .get(propertyId,room,orderId).n;
  function unchanged(db){
    const state=read(db);
    for(const field of ['orders','audit','revisions'])assert.deepEqual(state[field],before[field]);
    assert.equal(state.orders[0].status,'checked_in');
    const {charge,paid,due,deposit}=folio(state.orders[0]);
    assert.deepEqual({charge,paid,due,deposit},{charge:12500,paid:12500,due:0,deposit:5000});
    assert.deepEqual(preview(state,propertyId).map(p=>[p.resourceId,p.start,p.end]),[[room,date,end]]);
    assert.equal(slots(db),24);
  }
  // Keep the source open, including uncheckpointed WAL content. Never copy a live file.
  await backup(source.db,files[1]);
  snapshot=new DatabaseSync(files[1],{readOnly:true});
  integrity(snapshot);
  await backup(snapshot,files[2]);
  restored=new Store(files[2]);
  integrity(restored.db);
  unchanged(restored);
  assert.deepEqual(restored.command(actor,payment),{...receipt,replayed:true});
  unchanged(restored);
  send(restored,'payment',{orderId,date:end,kind:'deposit_out',method:'cash',amount:5000});
  send(restored,'checkout',{orderId,date:end});
  const finished=read(restored).orders[0];
  assert.equal(finished.status,'checked_out');
  assert.equal(folio(finished).deposit,0);
  assert.equal(folio(finished).paid,12500);
  assert.equal(slots(restored),0);
  unchanged(source);
}finally{
  restored?.close();snapshot?.close();source?.close();
  const stat=lstatSync(dir);
  assert.ok(realpathSync(dir)===dir&&dirname(dir)===root&&basename(dir).startsWith(prefix));
  assert.ok(stat.isDirectory()&&stat.dev===original.dev&&stat.ino===original.ino);
  for(const file of files)for(const suffix of ['','-wal','-shm','-journal']){
    const path=file+suffix,entry=lstatSync(path,{throwIfNoEntry:false});
    if(!entry)continue;
    assert.ok(entry.isFile()&&realpathSync(path)===path);
    unlinkSync(path);
  }
  rmdirSync(dir);
}
console.log('PASS synthetic SQLite backup and restore | integrity and foreign keys | stay, inventory and audit | payment replay and deposit | isolated checkout | cleanup');
