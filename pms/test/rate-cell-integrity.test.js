import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {Store} from '../server/store.js';
import {seed} from '../src/demo-store.js';
import * as rates from '../src/rates.js';

const propertyId='TEST-KL',roomTypeId=propertyId+'-legacy-room-any',planCode='STD';
const date='2029-01-04',next='2029-01-05',other='2029-01-06';
const stay={ratePlanCode:planCode,roomTypeId,start:date,end:next};
const plan={propertyId,code:planCode,name:'Standard',roomTypeIds:[roomTypeId],kind:'independent',defaultAmount:13000};
const cell={propertyId,planCode,roomTypeId,date,amount:10000,sale:'open'};
const duplicate={...cell,amount:25000,sale:'closed',ctd:true};
const price={propertyId,type:'rates_bulk_update',targets:[{roomTypeId,planCode,amount:1000}],priceMode:'delta',
  weekdays:[1,2,3,4,5,6,7],ranges:[{from:date,to:date}]};
const linked={propertyId,type:'rate_plan_save',code:'CHILD',name:'Linked',roomTypeIds:[roomTypeId],
  parentCode:planCode,adjustmentMode:'delta',adjustment:1000};
const conflict=/^Error: rate_cell_conflict$/;
function fixture(){
  return {...seed(),ratePlans:[structuredClone(plan)],rateChanges:[],
    rateCells:[{...cell},{...duplicate},{...cell,date:other,amount:0},{...cell,propertyId:'TEST-PG',amount:12345}]};
}

test('the reader distinguishes absent, free, duplicated and same-key foreign prices without mutating rows',()=>{
  const s=fixture();s.rateCells.push({...cell});
  const before=structuredClone(s);
  assert.equal(typeof rates.createRateCellReader,'function');
  const read=rates.createRateCellReader(s,propertyId);
  assert.equal(read(planCode,roomTypeId,next),undefined);
  assert.equal(read(planCode,roomTypeId,other).amount,0);
  assert.equal(read(planCode,roomTypeId,date),null);
  assert.equal(read('OTHER',roomTypeId,date),undefined);
  assert.equal(read(planCode,'OTHER',date),undefined);
  assert.equal(rates.createRateCellReader(s,'TEST-PG')(planCode,roomTypeId,date).amount,12345);
  assert.deepEqual(s,before);
});

test('a duplicate dated price must not select an arbitrary open row or drop to a plan default',()=>{
  const s=fixture();
  for(const second of [duplicate,cell]){
    for(const pair of [[cell,second],[second,cell]]){
      s.rateCells=pair;
      assert.throws(()=>rates.quoteRateStay(s,propertyId,stay),conflict);
      assert.throws(()=>rates.channelDayTerms(s,propertyId,planCode,roomTypeId,date),/rate_input/);
      assert.equal(rates.quoteRateStay(s,propertyId,{...stay,start:next,end:other}).nightly,13000);
    }
  }
});

test('a conflicting departure date cannot bypass CTD, even if both rows have the same price',()=>{
  const s=fixture();
  s.rateCells=[cell,{...cell,date:next,ctd:false},{...cell,date:next,ctd:true}];
  assert.throws(()=>rates.quoteRateStay(s,propertyId,stay),conflict);
  s.rateCells.pop();
  assert.equal(rates.quoteRateStay(s,propertyId,stay).nightly,10000);
});

test('the whole batch is rejected on a later conflicting key, while a separate date stays editable',()=>{
  const s=fixture(),before=structuredClone(s);
  for(const priceMode of ['fixed','delta','percent']){
    const command={...price,priceMode,ranges:[{from:other,to:other},...price.ranges]};
    assert.throws(()=>rates.previewRateBatch(s,command),conflict);
    assert.throws(()=>rates.changeRates(s,command),conflict);
    assert.deepEqual(s,before);
  }
  rates.changeRates(s,{...price,ranges:[{from:other,to:other}]});
  assert.deepEqual(s.rateChanges.map(r=>[r.after.date,r.before.amount,r.after.amount]),[[other,0,1000]]);
  assert.deepEqual(s.rateCells.slice(0,2),before.rateCells.slice(0,2));
});

test('creating a derived plan cannot generate two child prices for one ambiguous parent cell',()=>{
  const s=fixture(),before=structuredClone(s);
  assert.throws(()=>rates.changeRates(s,linked),conflict);
  assert.deepEqual(s,before);
});

test('derived refresh does not overwrite a conflicting child during either bulk price changes or relinking',()=>{
  const s=fixture();
  s.rateCells=[{...cell}];
  rates.changeRates(s,linked);
  s.rateCells.push({...s.rateCells[1],amount:21000});
  const before=structuredClone(s);
  assert.throws(()=>rates.previewRateBatch(s,price),conflict);
  assert.throws(()=>rates.changeRates(s,price),conflict);
  assert.deepEqual(s,before);
  s.ratePlans[1].roomTypeIds=[];
  const detached=structuredClone(s);
  assert.throws(()=>rates.changeRates(s,{propertyId,type:'rate_plan_update',planCode:'CHILD',
    name:'Must not change',roomTypeIds:[roomTypeId]}),conflict);
  assert.deepEqual(s,detached);
  rates.changeRates(s,price);
  assert.equal(s.rateCells[0].amount,11000);
});

test('a damaged derived catalog cannot create duplicate child prices in a single update',()=>{
  const s=fixture();
  s.rateCells=[];
  rates.changeRates(s,linked);
  s.ratePlans.push({...s.ratePlans[1],adjustment:2000});
  const before=structuredClone(s);
  const fixed={...price,priceMode:'fixed'};
  assert.throws(()=>rates.previewRateBatch(s,fixed),/rate_plan/);
  assert.throws(()=>rates.changeRates(s,fixed),/rate_plan/);
  assert.throws(()=>rates.changeRates(s,{type:'rate_plan_update',propertyId,planCode:'CHILD',
    name:'Conflicted',roomTypeIds:[roomTypeId]}),/rate_plan/);
  assert.throws(()=>rates.changeRates(s,{type:'rate_plan_archive',propertyId,planCode:'CHILD'}),/rate_plan/);
  assert.deepEqual(s,before);
  // The same child code at another property is valid.
  s.ratePlans.at(-1).propertyId='TEST-PG';
  rates.changeRates(s,fixed);
  assert.deepEqual(s.rateCells.map(r=>[r.planCode,r.amount]),[['STD',1000],['CHILD',2000]]);
});

test('an ambiguous plan cannot supply a default, seed a new child, or hide a valid different plan',()=>{
  for(const archived of [false,true]){
    const s=fixture();
    s.rateCells=[cell];
    s.ratePlans.push({...plan,archived,defaultAmount:22000},{...plan,code:'OK'});
    const before=structuredClone(s);
    assert.equal(rates.createRateCellReader(s,propertyId)(planCode,roomTypeId,next),null);
    assert.equal(rates.activeDefaultPlan(s,propertyId,{propertyId,id:roomTypeId,defaultRatePlanCode:planCode}),undefined);
    assert.throws(()=>rates.quoteRateStay(s,propertyId,stay),/rate_plan/);
    assert.throws(()=>rates.changeRates(s,linked),/rate_parent/);
    assert.throws(()=>rates.changeRates(s,price),/rate_plan/);
    assert.deepEqual(s,before);
    rates.changeRates(s,{...price,priceMode:'fixed',targets:[{...price.targets[0],planCode:'OK'}]});
    assert.equal(rates.quoteRateStay(s,propertyId,{...stay,ratePlanCode:'OK'}).nightly,1000);
  }
});

test('a reused plan code does not undercut a valid public plan when an old plan was archived',t=>{
  const {store,send,read}=database(t);
  send({type:'site_save',slug:'test-plan',enabled:true,title:{en:'TEST'},roomTypeIds:[roomTypeId],planCodes:[planCode,'OK']});
  const body=JSON.parse(read().body);
  body.rateCells=body.rateCells.filter(r=>r.sale!=='closed');
  body.ratePlans.push({...plan,archived:true});
  store.db.prepare('UPDATE properties SET body=? WHERE id=?').run(JSON.stringify(body),propertyId);
  const before=read();
  assert.equal(store.publicAvailability({slug:'test-plan',from:date,to:next,guests:1}).roomTypes[0].total,18000);
  assert.deepEqual(read(),before);
});

function database(t){
  const store=new Store(':memory:');t.after(()=>store.close());
  store.seedTestProperties();
  const user=store.createUser({username:'TEST-duplicate-rates',password:randomUUID(),role:'admin',propertyIds:[propertyId]});
  const read=()=>store.db.prepare('SELECT revision, body FROM properties WHERE id=?').get(propertyId);
  const body=JSON.parse(read().body);
  body.ratePlans=[plan,{...plan,code:'OK'}];
  body.rateCells=[cell,duplicate,{...cell,planCode:'OK',amount:18000}];
  store.db.prepare('UPDATE properties SET body=? WHERE id=?').run(JSON.stringify(body),propertyId);
  const send=command=>store.command(user,{key:randomUUID(),expectedRevision:read().revision,command:{propertyId,...command}});
  return {store,send,read,user};
}

function scopedRates(t){
  const {store,read,send,user}=database(t);
  const save=body=>store.db.prepare('UPDATE properties SET body=? WHERE id=?').run(JSON.stringify(body),propertyId);
  const body=JSON.parse(read().body);
  body.rateCells=body.rateCells.filter(r=>r.sale!=='closed');
  save(body);
  const staff=store.createUser({username:'TEST-rate-limited',password:randomUUID(),role:'viewer',propertyIds:[propertyId]});
  const role=send({type:'role_save',name:'TEST rates',actions:['rates_bulk_update','rate_plan_update','rate_plan_archive'],roomTypeIds:[roomTypeId]});
  send({type:'member_save',username:staff.username,propertyRoles:{[propertyId]:role.id}});
  send(linked);
  const batch={...price,priceMode:'fixed',ranges:[...price.ranges,{from:other,to:other}]};
  send(batch);
  const submit=cmd=>store.command(staff,{key:randomUUID(),expectedRevision:read().revision,command:{propertyId,...cmd}});
  return {read,save,submit,batch,full:()=>store.read(user),limited:()=>store.read(staff)};
}

test('a scoped price view retains a hidden duplicate code conflict without exposing the other plan',t=>{
  const {read,save,submit,batch,full,limited}=scopedRates(t);
  const original=JSON.parse(read().body),history=limited().rateChanges;
  const hidden=propertyId+'-legacy-bed-female';
  for(const code of [planCode,'CHILD'])for(const archived of [true,false]){
    const extra={...plan,code,archived,name:'TEST hidden prices',roomTypeIds:[hidden]};
    save({...original,ratePlans:[extra,...original.ratePlans]});
    const before=read(),desk=limited(),admin=full();
    assert.equal(admin.ratePlans.length,original.ratePlans.length+1);
    assert.equal(desk.ratePlans.length,original.ratePlans.length);
    for(const value of [extra.name,hidden])assert(!JSON.stringify(desk).includes(value));
    for(const state of [admin,desk]){
      assert.equal(rates.createRateDisplayReader(state,propertyId)(code,roomTypeId,date).status,'conflict');
      assert.throws(()=>rates.quoteRateStay(state,propertyId,{...stay,ratePlanCode:code}),/rate_plan/);
      if(code===planCode){
        assert.throws(()=>rates.quoteRateStay(state,propertyId,{...stay,ratePlanCode:'CHILD'}),/rate_parent/);
        assert.equal(rates.activeDefaultPlan(state,propertyId,{...plan,id:roomTypeId,defaultRatePlanCode:code}),undefined);
      }
      assert.throws(()=>rates.previewRateBatch(state,batch),/rate_plan/);
      assert.equal(rates.quoteRateStay(state,propertyId,{...stay,ratePlanCode:'OK'}).nightly,18000);
    }
    assert.throws(()=>submit(batch),/rate_plan/);
    assert.deepEqual(desk.rateChanges,history);
    assert.deepEqual(read(),before);
  }
  // The same plan code outside this property has no bearing on the price.
  save({...original,ratePlans:[...original.ratePlans,{...plan,propertyId:'TEST-PG'}]});
  const update={...batch,targets:[{roomTypeId,planCode,amount:23000}]};
  assert.equal(rates.previewRateBatch(limited(),update).length,4);
  submit(update);
  assert.equal(rates.quoteRateStay(limited(),propertyId,stay).nightly,23000);
  assert.deepEqual(limited().rateChanges.slice(0,history.length),history);
});

test('malformed legacy room bindings do not break scoped reads or expose or grant hidden plans',t=>{
  const {read,save,submit,batch,full,limited}=scopedRates(t);
  const body=JSON.parse(read().body);
  const hidden=[propertyId+'-legacy-bed-female',{},null,undefined,[]].map((roomTypeIds,i)=>
    ({...plan,code:'BAD'+i,name:'TEST hidden '+i,archived:i===0,roomTypeIds}));
  body.ratePlans.push(...hidden);
  save(body);
  const before=read(),admin=full(),desk=limited();
  assert.equal(admin.ratePlans.length,body.ratePlans.length);
  assert.deepEqual(desk.ratePlans.map(p=>p.code),['STD','OK','CHILD']);
  assert(!JSON.stringify(desk).includes('TEST hidden'));
  for(const {code} of hidden){
    for(const type of ['rate_plan_update','rate_plan_archive']){
      assert.throws(()=>submit({type,planCode:code,name:'TEST',roomTypeIds:[roomTypeId]}),e=>e.status===403&&e.message==='room_type_scope');
    }
  }
  assert.deepEqual(read(),before);
  const update={...batch,targets:[{roomTypeId,planCode,amount:21000}]};
  assert.equal(rates.previewRateBatch(desk,update).length,4);
  submit(update);
  assert.equal(rates.quoteRateStay(limited(),propertyId,stay).nightly,21000);
  assert.deepEqual(full().ratePlans,admin.ratePlans);
});

test('an invalid hidden child binding blocks only the affected bulk preview as on the server',t=>{
  const {read,save,submit,batch,full,limited}=scopedRates(t);
  const body=JSON.parse(read().body);
  const child=body.ratePlans.find(p=>p.code==='CHILD');
  child.roomTypeIds=null;
  save(body);
  const before=read(),desk=limited();
  assert(!desk.ratePlans.some(p=>p.code==='CHILD'));
  for(const state of [full(),desk]){
    assert.throws(()=>rates.previewRateBatch(state,batch),/rate_plan/);
    assert.equal(rates.quoteRateStay(state,propertyId,stay).nightly,1000);
    assert.equal(rates.previewRateBatch(state,{...batch,targets:[{roomTypeId,planCode:'OK',amount:25000}]}).length,2);
  }
  assert.throws(()=>submit(batch),/rate_plan/);
  assert.deepEqual(read(),before);
});

test('a duplicate price blocks both desk reservation and repricing without changing property state or audit',t=>{
  const {store,read,send}=database(t),before=read();
  const count=()=>store.db.prepare('SELECT count(*) AS n FROM audit').get().n;
  const oldCount=count();
  const reserve={type:'create_reservation',guest:'TEST synthetic',bookingKind:'individual',source:'direct',
    autoAssign:false,date,mode:'reserve',stays:[{...stay,adults:1,children:0,infants:0,productId:'room',gender:'any',
      occupants:[{name:'TEST A',gender:'any'}]}]};
  for(const command of [price,reserve]){
    assert.throws(()=>send(command),e=>e.status===400&&e.message==='rate_cell_conflict');
    assert.deepEqual(read(),before);
    assert.equal(count(),oldCount);
  }
  send({...reserve,stays:[{...reserve.stays[0],ratePlanCode:'OK'}]});
  assert.deepEqual(JSON.parse(read().body).orders.map(o=>o.nightly),[18000]);
});

test('a stale derived parent or invalid sale flag never undercuts the next valid public price',t=>{
  const {store,send,read}=database(t);
  const body=JSON.parse(read().body);
  body.rateCells=body.rateCells.filter(r=>r.sale!=='closed');
  store.db.prepare('UPDATE properties SET body=? WHERE id=?').run(JSON.stringify(body),propertyId);
  send(linked);
  send({type:'site_save',slug:'test-prices',enabled:true,title:{en:'TEST'},roomTypeIds:[roomTypeId],planCodes:['CHILD','OK']});
  const query=()=>store.publicAvailability({slug:'test-prices',from:date,to:next,guests:1}).roomTypes[0];
  assert.equal(query().total,11000,'an unpublished, active parent can support a published child');
  const damaged=JSON.parse(read().body);
  const save=()=>store.db.prepare('UPDATE properties SET body=? WHERE id=?').run(JSON.stringify(damaged),propertyId);
  const base=damaged.ratePlans.find(p=>p.code===planCode);
  base.archived=true;save();
  assert.equal(query().total,18000);
  base.archived=false;base.roomTypeIds=[];save();
  assert.equal(query().total,18000);
  base.roomTypeIds=[roomTypeId];
  damaged.rateCells.find(c=>c.planCode==='CHILD').sale='unrecognized';save();
  const snapshot=read();
  assert.equal(query().total,18000);
  assert.equal(query().available,10);
  assert.deepEqual(read(),snapshot);
});

test('public quote skips a conflicted plan without hiding an independent valid rate or exposing a free price',t=>{
  const {store,send}=database(t);
  for(const [planCodes,total] of [[[planCode,'OK'],18000],[[planCode],null]]){
    send({type:'site_save',slug:'test-prices',enabled:true,title:{en:'TEST'},roomTypeIds:[roomTypeId],planCodes});
    const result=store.publicAvailability({slug:'test-prices',from:date,to:next,guests:1});
    assert.equal(result.roomTypes[0].total,total);
    assert.equal(result.priceKnown,total!==null);
  }
});
