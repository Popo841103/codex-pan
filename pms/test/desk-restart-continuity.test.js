import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {lstatSync,mkdtempSync,realpathSync,rmdirSync,unlinkSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {basename,dirname,join} from 'node:path';
import {Store} from '../server/store.js';
import {folio,preview} from '../src/demo-store.js';

const propertyId='TEST-PG',first='TEST-PG-R1',second='TEST-PG-R2';
const date='2028-02-28',move='2028-02-29',end='2028-03-01';

function database(t){
  const root=realpathSync(tmpdir()),prefix='jovian-desk-restart-';
  const folder=mkdtempSync(join(root,prefix)),file=join(folder,'desk.sqlite');
  const original=lstatSync(folder),stores=new Set();
  const closeAll=()=>{for(const db of stores){db.close();stores.delete(db);}};
  t.after(()=>{
    closeAll();
    const dir=realpathSync(folder),stat=lstatSync(folder);
    assert.ok(dir===folder&&dirname(dir)===root&&basename(dir).startsWith(prefix));
    assert.ok(stat.isDirectory()&&stat.dev===original.dev&&stat.ino===original.ino);
    // Never remove an unexpected file, directory or link.
    for(const suffix of ['','-wal','-shm','-journal']){
      const path=file+suffix,entry=lstatSync(path,{throwIfNoEntry:false});
      if(!entry)continue;
      assert.ok(entry.isFile()&&realpathSync(path)===path);
      unlinkSync(path);
    }
    rmdirSync(dir);
  });
  return {open(){const db=new Store(file);stores.add(db);return db;},closeAll};
}

test('two desks contend for one stay, then recover the move, cash receipt and deposit after a full SQLite restart',t=>{
  const {open,closeAll}=database(t);
  const left=open();
  left.seedTestProperties();
  const right=open();
  function desk(store,username){
    const password=randomUUID();
    store.createUser({username,password,role:'operations',propertyIds:[propertyId]});
    return db=>db.login(username,password).user;
  }
  const loginA=desk(left,'TEST-desk-A'),loginB=desk(right,'TEST-desk-B');
  const a=loginA(left),b=loginB(right);
  const request=(state,type,fields)=>({key:randomUUID(),expectedRevision:state.revisions[propertyId],
    command:{propertyId,type,date,...fields}});
  left.command(a,request(left.read(a),'block',{resourceId:second,start:date,end:move,reason:'TEST first night'}));
  // Both desks prepared their requests against the same inventory before either committed.
  const reserve=(state,guest)=>request(state,'create_reservation',{mode:'reserve',bookingKind:'individual',
    guest,autoAssign:true,stays:[{roomTypeId:state.resources.find(r=>r.id===first).roomTypeId,productId:'room',
      gender:'any',start:date,end,nightly:10000,occupants:[{name:guest,gender:'any'}]}]});
  const winner=reserve(left.read(a),'TEST A'),loser=reserve(right.read(b),'TEST B');
  const saved=left.command(a,winner);
  assert.throws(()=>right.command(b,loser),/stale_revision/);
  assert.throws(()=>right.command(b,{...loser,expectedRevision:saved.revision}),/inventory_conflict/);
  const state=right.read(b);
  assert.equal(state.orders.length,1);
  const [stay]=state.orders,orderId=stay.id;
  assert.equal(stay.reservationId,saved.id);
  assert.equal(stay.resourceId,first);
  right.command(b,request(state,'checkin',{orderId}));
  const payment=request(left.read(a),'payment',{orderId,lines:[
    {kind:'payment',method:'cash',amount:20000},{kind:'deposit_in',method:'cash',amount:5000}
  ]});
  const receipt=left.command(a,payment);
  right.command(b,request(right.read(b),'assign',{orderId,date:move,fromDate:move,resourceId:second,reason:'TEST move'}));
  const before=left.read(a);
  closeAll();

  const reopened=open(),cashier=loginA(reopened),deskB=loginB(reopened);
  const read=()=>reopened.read(deskB);
  const claims=()=>reopened.db.prepare('SELECT atom,substr(night,1,10) AS day,count(*) AS hours FROM claims WHERE property_id=? AND owner=? GROUP BY atom,day ORDER BY day')
    .all(propertyId,orderId).map(r=>[r.atom,r.day,r.hours]);
  const restored=read();
  assert.deepEqual(restored.orders,before.orders);
  assert.deepEqual(restored.revisions,before.revisions);
  assert.equal(restored.orders[0].status,'checked_in');
  assert.deepEqual(claims(),[[first,date,24],[second,move,24]]);
  assert.deepEqual(preview(restored,propertyId).map(p=>[p.resourceId,p.start,p.end]),[[first,date,move],[second,move,end]]);
  const {charge,paid,deposit,due}=folio(restored.orders[0]);
  assert.deepEqual({charge,paid,deposit,due},{charge:20000,paid:20000,deposit:5000,due:0});
  // A desk that lost the response retries its original request, including the old revision.
  assert.deepEqual(reopened.command(cashier,payment),{...receipt,replayed:true});
  assert.throws(()=>reopened.command(cashier,{...payment,command:{...payment.command,lines:payment.command.lines.slice(0,1)}}),/idempotency_mismatch/);
  assert.throws(()=>reopened.command(deskB,request(read(),'checkout',{orderId,date:end})),/balance/);
  assert.deepEqual(read().orders,before.orders);
  assert.deepEqual(read().audit,before.audit);
  assert.deepEqual(read().revisions,before.revisions);

  reopened.command(deskB,request(read(),'payment',{orderId,date:end,kind:'deposit_out',method:'cash',amount:5000}));
  reopened.command(deskB,request(read(),'checkout',{orderId,date:end}));
  const finished=read().orders[0];
  assert.equal(finished.status,'checked_out');
  assert.equal(folio(finished).deposit,0);
  assert.equal(folio(finished).paid,20000);
  assert.deepEqual(finished.transactions.map(x=>x.kind),['payment','deposit_in','deposit_out']);
  assert.deepEqual(claims(),[]);
});
