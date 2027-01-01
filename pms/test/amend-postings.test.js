import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {seed,apply,folio,previewStayAmendment} from '../src/demo-store.js';
import {orderChargeLines} from '../src/financial-reports.js';
import {Store} from '../server/store.js';

const propertyId='TEST-KL',date='2028-02-28',leap='2028-02-29',end='2028-03-01',next='2028-03-02';
const send=(state,type,extra={})=>apply(state,{propertyId,type,id:randomUUID(),date,actor:'TEST',at:'2028-02-27T18:00:00Z',...extra});
const occupants=[{name:'TEST Original',gender:'any'}];
const booking=(extra={})=>({guest:'TEST desk',country:'SG',bookingKind:'individual',autoAssign:false,source:'direct',mode:'reserve',
  stays:[{start:date,end,productId:'room',gender:'any',resourceId:propertyId+'-R1',roomTypeId:propertyId+'-legacy-room-any',
    nightly:10000,nightlyRates:[{date,amount:10000},{date:leap,amount:12500}],occupants,arrivalTime:'14:35',departureTime:'11:20',
    extraCharges:[{name:'TEST entry',quantity:1,kind:'charge',unitAmount:800},{name:'TEST discount',quantity:2,kind:'discount',unitAmount:150}],...extra}]});
function change(o,fields={}){
  return {orderId:o.id,source:o.source,guest:o.guest,start:o.start,end:o.end,nightly:o.nightly,notes:'TEST note',
    occupants:[{name:'TEST updated',gender:'any'}],...fields};
}
function extras(o){return orderChargeLines(o).lines.filter(r=>r.kind!=='room');}

test('moving a stay with occupants preserves the original posting dates for charges and discounts',()=>{
  let s=send(seed(),'create_reservation',booking());
  const original=s.orders[0],orderId=original.id;
  s=send(s,'payment',{orderId,kind:'payment',method:'cash',amount:10000});
  s=send(s,'payment',{orderId,kind:'deposit_in',method:'cash',amount:3000});
  const moved=send(s,'edit',change(original,{start:leap,end:next})).orders[0];
  assert.deepEqual(moved.extraCharges,original.extraCharges);
  assert.deepEqual(extras(moved),extras(original));
  assert.deepEqual(moved.transactions,s.orders[0].transactions);
  assert.deepEqual(moved.nightlyRates,[{date:leap,amount:12500},{date:end,amount:10000}]);
  assert.deepEqual(folio(moved),{charge:23000,paid:10000,due:13000,deposit:3000,nights:2});
  assert.equal(moved.arrivalTime,'14:35');assert.equal(moved.departureTime,'11:20');
  assert.equal(moved.occupants[0].name,'TEST updated');
});

test('a desk edit preserves posted tax identity, catalogue metadata and audit days in shared storage',t=>{
  const db=new Store(':memory:');db.seedTestProperties();t.after(()=>db.close());
  const user=db.createUser({username:'TEST-admin',password:randomUUID(),role:'admin',propertyIds:[propertyId]});
  const read=()=>db.read(user),stay=()=>read().orders[0];
  const post=(type,fields={})=>db.command(user,{key:randomUUID(),expectedRevision:read().revisions[propertyId],command:{type,propertyId,date,...fields}});
  post('business_date_init');
  post('display_preferences_save',{preferences:{taxes:{tourism:{enabled:true,amount:1000,exemptCountries:['MY'],platformCollected:[]}}}});
  post('create_reservation',booking());
  const orderId=stay().id;
  post('checkin',{orderId});
  post('night_audit',{mode:'manual'});
  const itemId=post('directory_entry_save',{kind:'item',name:'TEST item',unitAmount:350}).id;
  post('item_charge',{orderId,date:leap,itemId,quantity:2,note:'TEST booked late'});
  const before=stay(),history=read().completionHistory;
  const tax=before.extraCharges.find(r=>r.taxType==='tourism');
  assert(tax.id&&tax.businessDate===date&&tax.quantity===2);
  assert.equal(before.extraCharges.at(-1).businessDate,leap);
  assert.equal(before.extraCharges.at(-1).itemId,itemId);
  const savings=post('edit',change(before,{date:leap}));
  assert(savings.id);
  assert.deepEqual(stay().extraCharges,before.extraCharges);
  post('edit',change(stay(),{date:leap,end:next,nightly:14000}));
  assert.deepEqual(stay().extraCharges,before.extraCharges);
  assert.deepEqual(extras(stay()),extras(before));
  assert.deepEqual(read().completionHistory,history);
  assert.deepEqual(stay().nightlyRates.map(r=>r.amount),[10000,14000,14000]);
  assert.equal(folio(stay()).charge,41200);
  const frozen=read();
  assert.throws(()=>post('edit',change(stay(),{date:leap,occupants:[]})),/occupancy/);
  assert.deepEqual(read(),frozen);
});

test('additional postings do not count against the new-reservation 20-line form when changing a name',()=>{
  const rows=Array.from({length:20},(_,i)=>({name:'TEST '+i,kind:'charge',unitAmount:25,quantity:1}));
  let s=send(seed(),'business_date_init');
  assert.throws(()=>send(s,'create_reservation',booking({extraCharges:[...rows,rows[0]]})),/reservation_input/);
  s=send(s,'create_reservation',booking({extraCharges:rows}));
  s=send(s,'directory_entry_save',{kind:'item',name:'TEST item',unitAmount:125});
  const orderId=s.orders[0].id,itemId=s.directoryHistory.at(-1).entryId;
  s=send(s,'item_charge',{orderId,itemId,quantity:1,note:'TEST additional'});
  assert.equal(s.orders[0].extraCharges.length,21);
  const updated=send(s,'edit',change(s.orders[0]));
  assert.deepEqual(updated.orders[0].extraCharges,s.orders[0].extraCharges);
  assert.equal(send(updated,'checkin',{orderId}).orders[0].status,'checked_in');
});

test('preview and committed stay agree for every editable date and rate, including an overpayment and a closed night',()=>{
  let s=send(seed(),'create_reservation',booking());
  const orderId=s.orders[0].id;
  s=send(s,'payment',{orderId,kind:'payment',method:'cash',amount:21000});
  s=send(s,'payment',{orderId,kind:'deposit_in',method:'cash',amount:6000});
  s=send(s,'business_date_init',{date:leap});
  const before=structuredClone(s),o=s.orders[0];
  for(const [fields,amount,due] of [[{end:leap},10500,-10500],[{end:next},33000,12000],[{end:next,nightly:14000},38500,17500]]){
    const command=change(o,fields);
    const totals=previewStayAmendment(s,o,command);
    assert.equal(totals.charge,amount);
    assert.equal(totals.due,due);
    assert.equal(totals.deposit,6000);
    assert.deepEqual(totals,folio(send(s,'edit',command).orders[0]));
  }
  assert.throws(()=>previewStayAmendment(s,o,change(o,{start:leap})),/audited/);
  assert.throws(()=>previewStayAmendment(s,o,change(o,{end:date})),/date_range/);
  assert.deepEqual(s,before);
});

const r1=propertyId+'-R1',r2=propertyId+'-R2';
function lateDeparture(resourceId,firstBlocked=11){
  let s=send(seed(),'business_date_init');
  s=send(s,'create_reservation',booking({end:leap,nightlyRates:[{date,amount:10000}]}));
  s=send(s,'checkin',{orderId:s.orders[0].id});
  // The second stay was booked before the first guest missed checkout.
  s=send(s,'create_reservation',booking({resourceId,start:leap,nightlyRates:[{date:leap,amount:12500}]}));
  for(let n=firstBlocked;n<=10;n++)
    s=send(s,'block',{resourceId:propertyId+'-R'+n,start:end,end:next,reason:'TEST maintenance'});
  return send(s,'night_audit',{mode:'manual'});
}

for(const [kind,resourceId,blockFrom] of [['fixed',r1,11],['unassigned',null,2]])
  for(const [action,fields] of [['extend',{end:next}],['shift',{start:end,end:next}]])
    for(const phase of ['preview','edit'])
      test(phase+' cannot '+action+' the '+kind+' stay into an overdue room',()=>{
        const s=lateDeparture(resourceId,blockFrom),before=structuredClone(s),o=s.orders[1];
        assert.equal(s.businessDate,leap);
        assert.equal(o.resourceId,resourceId);
        const command=change(o,fields);
        assert.throws(()=>phase==='preview'?previewStayAmendment(s,o,command):send(s,'edit',command),
          /continuous allocation|occupied/);
        assert.deepEqual(s,before);
      });

test('a spare room on each night is insufficient when only the overdue room spans both nights',()=>{
  const s=send(lateDeparture(null,3),'block',{date:leap,resourceId:r2,start:leap,end,reason:'TEST maintenance'});
  const before=structuredClone(s),o=s.orders[1],extend=change(o,{end:next});
  // R3–R10 can take the first night and R2 the second, but none can take both.
  assert.throws(()=>previewStayAmendment(s,o,extend),/continuous allocation|occupied/);
  assert.throws(()=>send(s,'edit',extend),/continuous allocation|occupied/);
  const shift=change(o,{start:end,end:next});
  assert.deepEqual(previewStayAmendment(s,o,shift),folio(send(s,'edit',shift).orders[1]));
  assert.deepEqual(s,before);
});

test('updating guest details on a pre-existing arrival does not require a new room after a missed checkout',()=>{
  const s=lateDeparture(r1),o=s.orders[1],command=change(o);
  assert.deepEqual(previewStayAmendment(s,o,command),folio(o));
  const updated=send(s,'edit',command);
  assert.equal(updated.orders[1].notes,command.notes);
  assert.equal(updated.orders[1].resourceId,r1);
  assert.deepEqual(updated.orders[1].nightlyRates,o.nightlyRates);
  assert.deepEqual(updated.orders[0],s.orders[0]);
  assert.deepEqual(updated.blocks,s.blocks);
});

test('an overdue guest does not prevent an extension with a continuous alternative or force assignment',()=>{
  for(const resourceId of [r2,null]){
    const s=lateDeparture(resourceId,3),o=s.orders[1],command=change(o,{end:next});
    const totals=previewStayAmendment(s,o,command);
    const updated=send(s,'edit',command);
    assert.equal(updated.orders[1].resourceId,resourceId);
    assert.equal(totals.charge,23000);
    assert.deepEqual(folio(updated.orders[1]),totals);
    assert.deepEqual(updated.orders[0],s.orders[0]);
    assert.deepEqual(updated.blocks,s.blocks);
  }
});

test('an overdue guest can extend their own stay and reprice only open nights',()=>{
  const s=lateDeparture(r2),o=s.orders[0],command=change(o,{end:next,nightly:14000});
  const totals=previewStayAmendment(s,o,command);
  const updated=send(s,'edit',command);
  assert.deepEqual(updated.orders[0].nightlyRates,[{date,amount:10000},{date:leap,amount:14000},{date:end,amount:14000}]);
  assert.deepEqual(folio(updated.orders[0]),totals);
  assert.deepEqual(updated.blocks,s.blocks);
});
