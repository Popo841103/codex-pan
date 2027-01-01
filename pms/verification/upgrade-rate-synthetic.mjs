// Node 24+, from the repository root:
// node pms/verification/upgrade-rate-synthetic.mjs ../work/pms-security-45db201/release/pms
// Only a trusted source checkout is accepted. The database is always newly created here.
import assert from 'node:assert/strict';
import {createHash,randomUUID} from 'node:crypto';
import {lstatSync,mkdtempSync,readFileSync,realpathSync,rmdirSync,unlinkSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {basename,dirname,join} from 'node:path';
import {pathToFileURL} from 'node:url';

assert.equal(process.argv.length,3,'Supply only the reviewed 30fe0a7 PMS program directory.');
assert(lstatSync(process.argv[2]).isDirectory(),'Expected the previous program directory, never a database.');
const base=realpathSync(process.argv[2]);
// Pin the legacy store and pricing code even if the local release folder is later reused.
for(const [path,digest] of [
  ['server/store.js','4b20d04d6bb581f82d143b428251c1140ad72a09754ae3148d43c13c3bcbe418'],
  ['src/demo-store.js','1feb349678f9cb71a291c1387df192e2407fe537cbb1b1aa38096e359f4a30bf'],
  ['src/rates.js','1c8d28ec9c9d6abbe33cbd8cd130c29c27ef8ae2ea4b8389fdef8460f51cd949'],
]){
  const text=readFileSync(join(base,path),'utf8').replace(/\r\n/g,'\n');
  assert.equal(createHash('sha256').update(text).digest('hex'),digest,'Unexpected baseline '+path);
}
// Scope the CLI to its generated accounts, independent of host credentials and external services.
delete process.env.PMS_ADMIN_TOTP_KEYS;
globalThis.fetch=()=>assert.fail('Network access is not part of this rehearsal');
const {Store:Previous}=await import(pathToFileURL(join(base,'server/store.js')).href);
const {rateAvailability:oldAvailability}=await import(pathToFileURL(join(base,'src/rate-availability.js')).href);
const {quoteRateStay:oldQuote}=await import(pathToFileURL(join(base,'src/rates.js')).href);
const {folio:oldFolio}=await import(pathToFileURL(join(base,'src/demo-store.js')).href);
const {Store}=await import('../server/store.js');
const {folio}=await import('../src/demo-store.js');
const {quoteRateStay}=await import('../src/rates.js');
const {rateAvailability}=await import('../src/rate-availability.js');
assert.notEqual(Previous,Store);

const first='TEST-KL',other='TEST-PG',ids=[first,other];
const dates=['2027-12-31','2028-01-01','2028-01-02','2028-01-03'],start=dates[0],end='2028-01-04';
const rows=(s,sql)=>s.db.prepare(sql).all();
// Exercise the operations handoff query on this process's synthetic database only.
// Count memberships once per account, with no identifying columns in the result.
const sharedCount=s=>s.db.prepare(`SELECT COUNT(*) AS total FROM (
  SELECT user_id FROM user_properties GROUP BY user_id HAVING COUNT(DISTINCT property_id)>1
)`).get().total;
function records(s){
  assert.equal(s.db.prepare('PRAGMA integrity_check').get().integrity_check,'ok');
  assert.deepEqual(rows(s,'PRAGMA foreign_key_check'),[]);
  return {
    properties:rows(s,'SELECT * FROM properties ORDER BY id'),
    claims:rows(s,'SELECT * FROM claims ORDER BY property_id,atom,night'),
    audit:rows(s,'SELECT * FROM audit ORDER BY rowid'),
    receipts:rows(s,'SELECT * FROM receipts ORDER BY rowid'),
    users:rows(s,'SELECT id,username,role,active,origin FROM users ORDER BY id'),
    grants:rows(s,'SELECT * FROM user_properties ORDER BY user_id,property_id')
  };
}
function balance(order,calculate=folio){
  const {charge,paid,deposit,due}=calculate(order);
  return {charge,paid,deposit,due};
}

const parent=realpathSync(tmpdir()),prefix='jovian-rate-upgrade-',folder=mkdtempSync(join(parent,prefix));
const original=lstatSync(folder),file=join(folder,'synthetic.sqlite');
let db;
try{
  db=new Previous(file);
  db.seedTestProperties();
  assert.equal(sharedCount(db),0);
  const password=randomUUID(),deskPassword=randomUUID();
  const owner=db.createUser({username:'test-owner',role:'admin',propertyIds:ids,password});
  const desk=db.createUser({username:'test-desk',role:'operations',propertyIds:[other],password:deskPassword});
  assert.equal(sharedCount(db),1);
  let actor=owner;
  const read=()=>db.read(actor);
  const request=(propertyId,type,fields)=>({key:randomUUID(),expectedRevision:read().revisions[propertyId],
    command:{type,propertyId,date:start,...fields}});
  const send=(...args)=>db.command(actor,request(...args));
  const types={},oldAmounts={[first]:10000,[other]:7500};
  const prices=(id,amount)=>({planCode:'STD',roomTypeIds:[types[id]],amount,priceMode:'fixed'});
  let payment,receipt;
  for(const id of ids){
    const resourceId=id+'-R1',roomTypeId=read().resources.find(r=>r.id===resourceId).roomTypeId;
    types[id]=roomTypeId;
    send(id,'rate_plan_save',{code:'STD',name:'Standard',roomTypeIds:[roomTypeId]});
    send(id,'rate_plan_save',{code:'PLUS',name:'Linked',parentCode:'STD',roomTypeIds:[roomTypeId],
      adjustmentMode:'delta',adjustment:1000});
    send(id,'rates_bulk_update',{...prices(id,oldAmounts[id]),weekdays:[1,2,3,4,5,6,7],ranges:[{from:start,to:dates[3]}]});
    send(id,'create_reservation',{guest:'TEST Booking',bookingKind:'individual',companyName:'',source:'direct',
      mode:'reserve',autoAssign:false,stays:[{ratePlanCode:'PLUS',productId:'room',resourceId,roomTypeId,
        gender:'any',start,end,nightly:1,adults:1,children:0,infants:0,occupants:[{name:'TEST Guest',gender:'any'}]}]});
    const order=read().orders.find(o=>o.propertyId===id);
    assert.equal(order.resourceId,resourceId);
    assert.deepEqual(order.nightlyRates,dates.map(date=>({date,amount:oldAmounts[id]+1000})));
    const command=request(id,'payment',{orderId:order.id,kind:'payment',method:'cash',amount:18000});
    const result=db.command(actor,command);
    if(id===first){payment=command;receipt=result;}
    send(id,'payment',{orderId:order.id,kind:'deposit_in',method:'cash',amount:5000});
  }
  const before=read(),saved=records(db);
  assert.equal(before.orders.length,2);
  assert.equal(before.rateChanges.length,16);
  // Each full room night occupies 24 hourly slots, even on a standard stay.
  assert.equal(saved.claims.length,ids.length*dates.length*24);
  for(const id of ids){
    assert.deepEqual(saved.claims.filter(c=>c.property_id===id).map(c=>c.night),
      dates.flatMap(day=>Array.from({length:24},(_,hour)=>day+'@'+String(hour).padStart(2,'0'))));
  }
  assert.equal(saved.properties.length,2);
  const availability=(state,id,lookup)=>[...dates,end].map(day=>lookup(state,id,types[id],day,start));
  const counts=ids.map(id=>availability(before,id,oldAvailability));
  for(const days of counts){
    assert(days[0]>0);
    assert.deepEqual(days.slice(0,4),Array(4).fill(days[4]-1));
  }
  db.close();db=null;
  db=new Store(file);
  assert.deepEqual(records(db),saved,'Opening the old database must not rewrite business records');
  actor=db.login(owner.username,password).user;
  assert.equal(actor.id,owner.id);
  const clerk=db.login(desk.username,deskPassword).user;
  assert.equal(clerk.id,desk.id);
  assert.deepEqual(db.read(clerk).deskAccess.propertyIds,[other]);

  const history=(state,id)=>state.rateChanges.filter(r=>r.propertyId===id);
  function verify(updated){
    const state=read();
    assert.equal(sharedCount(db),1,'Property memberships changed during upgrade or replay');
    for(const key of ['orders','reservations','resources','blocks','roomTypes','ratePlans','businessDates']){
      assert.deepEqual(state[key],before[key],key);
    }
    assert.deepEqual(ids.map(id=>availability(state,id,rateAvailability)),counts);
    for(const id of ids){
      const charge=(oldAmounts[id]+1000)*4;
      assert.deepEqual(balance(state.orders.find(o=>o.propertyId===id)),{charge,paid:18000,deposit:5000,due:charge-18000});
      const amountAt=date=>updated&&id===first&&date!==dates[2]?12345:oldAmounts[id];
      for(const ratePlanCode of ['STD','PLUS']){
        const quote=quoteRateStay(state,id,{ratePlanCode,roomTypeId:types[id],start,end});
        assert.deepEqual(quote.nightlyRates,dates.map(date=>({date,amount:amountAt(date)+(ratePlanCode==='PLUS'?1000:0)})));
      }
      assert.deepEqual(history(state,id).slice(0,8),history(before,id));
      assert.equal(state.revisions[id],before.revisions[id]+Number(updated&&id===first));
    }
    const current=records(db);
    if(!updated){
      assert.deepEqual(state.rateCells,before.rateCells);
      assert.deepEqual(state.rateChanges,before.rateChanges);
      assert.deepEqual(current,saved,'Login, reads and quotes must preserve the legacy business rows');
      return;
    }
    for(const key of ['users','grants','claims'])assert.deepEqual(current[key],saved[key],key);
    for(const key of ['receipts','audit']){
      assert.equal(current[key].length,saved[key].length+1,key);
      assert.deepEqual(current[key].slice(0,-1),saved[key],key);
    }
    assert.equal(current.properties.length,2);
    assert.deepEqual(current.properties.find(r=>r.id===other),saved.properties.find(r=>r.id===other));
    assert.deepEqual(history(state,other),history(before,other));
    const added=history(state,first).slice(8);
    assert.equal(added.length,6);
    assert.equal(new Set(added.map(r=>r.batchId)).size,1);
    assert.deepEqual(added.map(r=>r.after.date).sort(),[start,start,dates[1],dates[1],dates[3],dates[3]]);
    for(const row of added){
      assert.deepEqual(row.before,before.rateCells.find(r=>r.propertyId===first&&r.planCode===row.after.planCode&&r.date===row.after.date));
      assert.equal(row.after.amount,row.after.planCode==='STD'?12345:13345);
    }
  }
  verify(false);
  const update=request(first,'rates_bulk_update',{...prices(first,12345),weekdays:[1,2,3,4,5,6],
    ranges:[{from:start,to:dates[2]},{from:dates[1],to:dates[3]}]});
  const result=db.command(actor,update);
  verify(true);
  const after=records(db);
  db.close();db=null;
  db=new Store(file);
  actor=db.login(owner.username,password).user;
  assert.deepEqual(db.command(actor,payment),{...receipt,replayed:true});
  assert.deepEqual(db.command(actor,update),{...result,replayed:true});
  verify(true);
  assert.deepEqual(records(db),after,'Restart and receipt replay must leave the updated records untouched');

  // Code-only rollback: every runtime opens this same temporary database.
  // Restoring the old snapshot instead would hide the loss of post-upgrade business.
  const resourceId=first+'-R2',roomTypeId=types[first];
  const stay={resourceId,roomTypeId,ratePlanCode:'PLUS',productId:'room',gender:'any',start,end,
    adults:1,children:0,infants:0,occupants:[{name:'TEST New Guest',gender:'any'}]};
  const booking=request(first,'create_reservation',{guest:'TEST New Booking',bookingKind:'individual',
    companyName:'',source:'direct',mode:'reserve',autoAssign:false,stays:[stay]});
  const booked=db.command(actor,booking);
  const orderId=read().orders.find(o=>o.reservationId===booked.id).id;
  const tender=request(first,'payment',{orderId,lines:[
    {kind:'payment',method:'cash',amount:12000},
    {kind:'payment',method:'card',amount:7500},
    {kind:'deposit_in',method:'cash',amount:3000}
  ]});
  const paid=db.command(actor,tender);
  const posted=read(),newRows=records(db),findStay=state=>state.orders.find(o=>o.id===orderId);
  const rates=dates.map(date=>({date,amount:date===dates[2]?11000:13345}));
  const body=snapshot=>JSON.parse(snapshot.properties.find(r=>r.id===first).body);
  for(const key of ['rateChanges','rateCells','ratePlans'])assert.deepEqual(body(newRows)[key],body(after)[key],key);
  for(const key of ['audit','receipts']){
    assert.equal(newRows[key].length,after[key].length+2,key);
    assert.deepEqual(newRows[key].slice(0,-2),after[key],key);
  }
  assert.equal(posted.orders.length,3);
  assert.equal(posted.reservations.length,3);
  assert.equal(posted.rateChanges.length,22);
  assert.equal(posted.revisions[first],before.revisions[first]+3);
  assert.equal(newRows.claims.length,288);
  assert.deepEqual(findStay(posted).nightlyRates,rates);
  assert.equal(findStay(posted).transactions.length,3);
  assert(findStay(posted).transactions.every(r=>r.cashierBatchId===paid.id));
  assert.equal(posted.audit.find(a=>a.id===paid.id).cashierBatchId,paid.id);
  const originalOrders=state=>state.orders.filter(o=>o.id!==orderId);
  const expectedFree=counts[0].map((n,i)=>i===dates.length?n:n-1);
  const replays=[[payment,receipt],[update,result],[booking,booked],[tender,paid]];
  function reconcile(legacy,extra){
    const state=read(),newOrder=findStay(state);
    const lookup=legacy?oldAvailability:rateAvailability;
    assert.equal(sharedCount(db),1);
    assert.equal(actor.id,owner.id);
    assert.deepEqual(originalOrders(state),before.orders);
    for(const field of ['rateCells','ratePlans','rateChanges','reservations','resources','roomTypes','blocks','businessDates']){
      assert.deepEqual(state[field],posted[field],field);
    }
    assert.deepEqual(state.audit.find(a=>a.id===paid.id),posted.audit.find(a=>a.id===paid.id));
    assert.deepEqual(availability(state,first,lookup),expectedFree);
    assert.deepEqual(availability(state,other,lookup),counts[1]);
    assert.deepEqual((legacy?oldQuote:quoteRateStay)(state,first,stay).nightlyRates,rates);
    assert.deepEqual(balance(newOrder,legacy?oldFolio:folio),{charge:51035,paid:19500+extra,deposit:3000,due:31535-extra});
    assert.equal(newOrder.transactions.length,extra?4:3);
    assert.deepEqual({...newOrder,transactions:newOrder.transactions.slice(0,3)},findStay(posted));
    assert.equal(state.revisions[first],posted.revisions[first]+Number(extra>0));
    assert.equal(state.revisions[other],before.revisions[other]);
    const snapshot=records(db);
    assert.deepEqual(snapshot.properties.find(r=>r.id===other),saved.properties.find(r=>r.id===other));
    for(const key of ['claims','users','grants'])assert.deepEqual(snapshot[key],newRows[key],key);
    for(const key of ['audit','receipts']){
      assert.equal(snapshot[key].length,newRows[key].length+Number(extra>0),key);
      assert.deepEqual(snapshot[key].slice(0,newRows[key].length),newRows[key],key);
    }
    for(const [command,replay] of replays)assert.deepEqual(db.command(actor,command),{...replay,replayed:true});
    assert.deepEqual(records(db),snapshot,'Reading and replaying existing commands must preserve all business records');
  }
  reconcile(false,0);
  db.close();db=null;
  db=new Previous(file);
  actor=db.login(owner.username,password).user;
  assert.deepEqual(records(db),newRows,'Opening with 30fe0a7 must preserve all candidate rows');
  reconcile(true,0);
  // Exercise a real legacy write to the same stay, not just a read or health check.
  const topUp=request(first,'payment',{orderId,kind:'payment',method:'cash',amount:5000});
  const topUpResult=db.command(actor,topUp);
  replays.push([topUp,topUpResult]);
  const rolledBack=records(db);
  const updatedBody=body(rolledBack),extraLine=findStay(updatedBody).transactions.pop();
  assert.equal(extraLine.id,topUpResult.id);
  assert.deepEqual([extraLine.kind,extraLine.method,extraLine.amount],['payment','cash',5000]);
  assert.deepEqual(updatedBody,body(newRows),'The legacy write must only append its payment to the property');
  reconcile(true,5000);
  db.close();db=null;
  db=new Store(file);
  actor=db.login(owner.username,password).user;
  reconcile(false,5000);
  assert.deepEqual(records(db),rolledBack,'Returning to the candidate must preserve the 30fe0a7 payment and history');
  console.log('PASS 30fe0a7 -> candidate | 2 properties & accounts | 2 reservations, 8 room nights, 192 slots, payments and deposits unchanged');
  console.log('PASS 16 legacy price changes retained | 1 batch, 6 new changes, 3 dates | base & linked quotes | restart and replay');
  console.log('PASS synthetic-only shared membership aggregate | empty, populated, upgrade, update and restart');
  console.log('PASS candidate -> 30fe0a7 -> candidate | 3 reservations, 288 slots, 22 price changes | mixed tender, legacy top-up, deposit and 5 receipt replays');
}finally{
  db?.close();
  const entry=lstatSync(folder);
  assert(realpathSync(folder)===folder&&dirname(folder)===parent&&basename(folder).startsWith(prefix));
  assert(entry.isDirectory()&&entry.dev===original.dev&&entry.ino===original.ino);
  for(const suffix of ['','-shm','-wal','-journal']){
    const path=file+suffix,stat=lstatSync(path,{throwIfNoEntry:false});
    if(!stat)continue;
    assert(stat.isFile()&&realpathSync(path)===path);
    unlinkSync(path);
  }
  rmdirSync(folder);
}
