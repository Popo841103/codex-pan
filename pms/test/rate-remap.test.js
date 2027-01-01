import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {apply,seed} from '../src/demo-store.js';
import {changeRates,previewRateBatch,quoteRateStay} from '../src/rates.js';
import {parityReport} from '../src/financial-reports.js';
import {Store} from '../server/store.js';

const kl='TEST-KL',pg='TEST-PG';
const room=id=>id+'-legacy-room-any',bed=id=>id+'-legacy-bed-female';
const both=id=>[room(id),bed(id)];
const parent=id=>({type:'rate_plan_save',name:'Base',code:'P',roomTypeIds:both(id)});
const child=roomTypeIds=>({type:'rate_plan_save',name:'Derived',code:'D',parentCode:'P',adjustmentMode:'delta',adjustment:-200,roomTypeIds});
const edit=roomTypeIds=>({type:'rate_plan_update',planCode:'D',name:'Derived',roomTypeIds});
const dates=['2028-02-29','2028-03-02'];
const price=(id,amount)=>({type:'rates_bulk_update',planCode:'P',roomTypeIds:[room(id)],amount,
  ranges:dates.map(date=>({from:date,to:date})),weekdays:[1,2,3,4,5,6,7]});
const quote=(s,id)=>quoteRateStay(s,id,{ratePlanCode:'D',roomTypeId:room(id),start:dates[0],end:'2028-03-01'});
const run=(s,id,cmd)=>apply(s,{...cmd,propertyId:id,id:randomUUID(),actor:'Synthetic',at:'2028-01-01T00:00:00Z'});

test('first mapping copies only priced dates, rounds each percent adjustment, and isolates same codes in other properties',()=>{
  let s=seed();
  for(const id of [pg,kl]){
    s=run(s,id,parent(id));
    s=run(s,id,price(id,id===pg?20000:10005));
    s=run(s,id,{...child(id===pg?both(id):[bed(id)]),adjustmentMode:'percent',adjustment:1000});
  }
  const before=structuredClone(s);
  s=run(s,kl,edit(both(kl)));
  assert.equal(quote(s,kl).nightly,11006);
  assert.equal(quote(s,pg).nightly,22000);
  for(const key of ['ratePlans','rateChanges','rateCells']){
    assert.deepEqual(s[key].filter(x=>x.propertyId===pg),before[key].filter(x=>x.propertyId===pg));
  }
  const added=s.rateChanges.slice(before.rateChanges.length);
  assert.deepEqual(added.map(r=>[r.before,r.after.date,r.after.planCode,r.after.amount]),dates.map(d=>[null,d,'D',11006]));
  s=run(s,kl,edit([bed(kl)]));
  assert.throws(()=>quote(s,kl),/rate_plan/);
  s=run(s,kl,edit(both(kl)));
  s=run(s,kl,{...edit(both(kl)),name:'Renamed'});
  assert.deepEqual(s.rateChanges,before.rateChanges.concat(added));
});

function fixture(t){
  const db=new Store(':memory:');
  t.after(()=>db.close());
  db.seedTestProperties();
  const admin=db.createUser({username:'TEST-rate-remap',password:randomUUID(),role:'admin',propertyIds:[kl]});
  const read=()=>db.read(admin);
  const request=command=>({command:{...command,propertyId:kl},key:randomUUID(),expectedRevision:read().revisions[kl]});
  const send=command=>db.command(admin,request(command));
  send(parent(kl));
  send(child(both(kl)));
  send(price(kl,10000));
  assert.equal(quote(read(),kl).nightly,9800);
  send(edit([bed(kl)]));
  return {db,admin,read,request,send};
}

test('reattaching uses current parent prices and restrictions in one replay-safe derived history batch',t=>{
  const {db,admin,read,request,send}=fixture(t);
  const limits={sale:'closed',cta:true,ctd:true,minStay:2,maxStay:6};
  send({...price(kl,12000),...limits});
  const before=read(),input=request({...edit(both(kl)),actor:'spoof',id:'spoof',at:'2020-01-01T00:00:00Z'});
  db.command(admin,input);
  assert.equal(db.command(admin,input).replayed,true);
  const s=read();
  assert.throws(()=>quote(s,kl),/rate_closed/);
  assert.equal(s.revisions[kl],input.expectedRevision+1);
  assert.equal(s.rateCells.length,before.rateCells.length);
  assert.deepEqual(s.rateChanges.slice(0,before.rateChanges.length),before.rateChanges);
  const added=s.rateChanges.slice(before.rateChanges.length);
  assert.deepEqual(added.map(r=>r.after.date),dates);
  assert.equal(new Set(added.map(r=>r.batchId)).size,1);
  const history=(state,adjustmentItem)=>parityReport(state,{propertyId:kl,kind:'rateHistory',
    from:dates[0],to:dates[1],roomTypeId:room(kl),planCode:'D',adjustmentItem}).rows;
  for(const field of Object.keys(limits)){
    assert.deepEqual(history(s,field).map(r=>[r.date,r.batchId]),dates.map(d=>[d,added[0].batchId]));
  }
  for(const r of added){
    assert.equal(r.actor,'TEST-rate-remap');
    assert.ok(r.batchId&&r.batchId!=='spoof'&&r.at!==input.command.at);
    assert.equal(r.priceMode,'derived');
    assert.equal(r.parentCode,'P');
    assert.equal(r.before.amount,9800);
    assert.equal(r.before.sale,'open');
    assert.deepEqual(r.after,{...r.before,...limits,amount:11800});
  }
  send(edit([bed(kl)]));
  send({...price(kl,12000),sale:'open',cta:false,ctd:false,minStay:0,maxStay:0});
  send(edit(both(kl)));
  const reopened=read();
  assert.equal(quote(reopened,kl).nightly,11800);
  assert.deepEqual(reopened.rateChanges.slice(-2).map(r=>r.before.sale),['closed','closed']);
  assert.deepEqual(history(reopened,'amount'),history(s,'amount'));
  assert.equal(history(reopened,'sale').length,4);
});

test('a later date underflow rejects the whole remap, including name, first date, audit and revision',t=>{
  const {read,send}=fixture(t);
  send(price(kl,12500));
  send({...price(kl,199),ranges:price(kl,199).ranges.slice(1)});
  const before=read(),cmd={...edit(both(kl)),name:'Invalid remap'};
  assert.throws(()=>send(cmd),/rate_input/);
  const after=read();
  for(const key of ['ratePlans','rateCells','rateChanges','audit','revisions'])assert.deepEqual(after[key],before[key]);
  const draft=structuredClone(before);
  assert.throws(()=>changeRates(draft,{...cmd,propertyId:kl}),/rate_input/);
  assert.deepEqual(draft,before);
});

test('a damaged derived mode cannot turn a surcharge into a fixed price in preview, submission or remapping',t=>{
  const {db,send,read}=fixture(t);
  send(edit(both(kl)));
  const body=JSON.parse(db.db.prepare('SELECT body FROM properties WHERE id=?').get(kl).body);
  const childPlan=body.ratePlans.find(p=>p.code==='D');
  childPlan.adjustment=1500;
  db.db.prepare('UPDATE properties SET body=? WHERE id=?').run(JSON.stringify(body),kl);
  send(price(kl,11000));
  assert.equal(quote(read(),kl).nightly,12500);
  const legacy=JSON.parse(db.db.prepare('SELECT body FROM properties WHERE id=?').get(kl).body);
  legacy.ratePlans.find(p=>p.code==='D').adjustmentMode='fixed';
  db.db.prepare('UPDATE properties SET body=? WHERE id=?').run(JSON.stringify(legacy),kl);
  const before=read(),batch={...price(kl,14500),propertyId:kl,sale:'open'};
  assert.throws(()=>previewRateBatch(before,batch),/rate_input/);
  assert.throws(()=>send(batch),/rate_input/);
  assert.deepEqual(read(),before);
  send(edit([bed(kl)]));
  send(batch);
  const detached=read();
  assert.throws(()=>send(edit(both(kl))),/rate_input/);
  assert.deepEqual(read(),detached);
});
