import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {Store} from '../server/store.js';
import {previewRateBatch,rateItemChanged} from '../src/rates.js';

test('one receipt and revision cover several independent plans, type mappings, overlapping dates and children',()=>{
  const db=new Store(':memory:'),propertyId='TEST-KL';
  try{
    db.seedTestProperties();
    const user=db.createUser({username:'rates-target',password:randomUUID(),role:'admin',propertyIds:[propertyId]});
    const read=()=>db.read(user);
    const call=command=>({key:randomUUID(),expectedRevision:read().revisions[propertyId],command:{propertyId,...command}});
    const room=read().resources.find(r=>r.productId==='room').roomTypeId;
    const bed=read().resources.find(r=>r.productId==='bed').roomTypeId;
    for(const [code,ids,extra] of [['STD',[room,bed]],['LONG',[room]],['DER',[room],{parentCode:'STD',adjustmentMode:'percent',adjustment:1000}]]){
      db.command(user,call({type:'rate_plan_save',code,name:'TEST '+code,roomTypeIds:ids,...extra}));
    }
    const targets=[{planCode:'STD',roomTypeId:room,amount:10001},{planCode:'STD',roomTypeId:bed,amount:2500},{planCode:'LONG',roomTypeId:room,amount:9800}];
    const ranges=[{from:'2027-12-31',to:'2028-01-02'},{from:'2028-01-01',to:'2028-01-03'}];
    const op=call({type:'rates_bulk_update',targets,ranges,weekdays:[1,5,6],sale:'closed',cta:true,maxStay:6});
    const old=read(),snapshot=structuredClone(old);
    const preview=previewRateBatch(old,op.command);
    assert.deepEqual(old,snapshot);
    assert.equal(preview.length,12);
    assert.deepEqual([...new Set(preview.map(r=>r.after.date))],['2027-12-31','2028-01-01','2028-01-03']);
    const result=db.command(user,op);
    assert.equal(db.command(user,op).replayed,true);
    const now=read();
    assert.deepEqual(now.rateChanges.map(r=>r.after),preview.map(r=>r.after));
    assert.equal(now.rateCells.length,12);
    assert.equal(now.revisions[propertyId],op.expectedRevision+1);
    assert.equal(new Set(now.rateChanges.map(r=>r.batchId)).size,1);
    assert.ok(now.rateChanges.every(r=>r.batchId===result.id&&r.actor==='rates-target'&&r.after.sale==='closed'&&r.after.cta===true));
    assert.equal(now.rateCells.find(r=>r.planCode==='DER').amount,11001);
    for(const extra of [
      {targets:[targets[0],targets[0]]},{targets:[targets[0],{...targets[2],roomTypeId:bed}]},
      {targets:[targets[0],{...targets[1],amount:-1}]},{targets:[{...targets[0],planCode:'DER'}]},
      {targets:[]},{targets:[null]},{amount:100},{roomTypeIds:[room]},{weekdays:[4]},
      {priceMode:'delta',ranges:[...ranges,{from:'2028-01-07',to:'2028-01-07'}]}
    ]){
      assert.throws(()=>db.command(user,call({...op.command,...extra})),/rate_/);
      assert.deepEqual(read().rateChanges,now.rateChanges);
      assert.deepEqual(read().rateCells,now.rateCells);
      assert.equal(read().revisions[propertyId],now.revisions[propertyId]);
    }
    const next=call({...op.command,priceMode:'percent',targets:targets.map(t=>({...t,amount:-1000})),cta:false,sale:'open'});
    db.command(user,next);
    assert.equal(read().rateCells.find(r=>r.planCode==='STD'&&r.roomTypeId===room).amount,9001);
    assert.deepEqual(read().rateChanges.slice(0,12),now.rateChanges);
    for(const key of ['resources','orders','blocks'])assert.deepEqual(read()[key],old[key]);
  }finally{db.close();}
});

test('initial explicit price records do not infer changes to unset restrictions',()=>{
  const after={amount:0,sale:'open',minStay:0,maxStay:0,cta:false,ctd:true};
  const keys=Object.keys(after);
  assert.deepEqual(keys.filter(k=>rateItemChanged(null,after,k)),['amount','ctd']);
  assert.deepEqual(keys.filter(k=>rateItemChanged(after,{...after,maxStay:4,ctd:false},k)),['maxStay','ctd']);
});
