// No input files, deployed targets or real credentials. Run from pms with Node >=24.
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {Store} from '../server/store.js';
import {makeServer} from '../server/http.js';
import {folio} from '../src/demo-store.js';
import {occupiesInventory} from '../src/inventory-actions.js';

const propertyId='TEST-PG', resourceId='TEST-PG-R1', rounds=16;
const day=n=>new Date(Date.UTC(2028,1,20+n)).toISOString().slice(0,10);

async function drill(scenario){
  const store=new Store(':memory:'), server=makeServer(store);
  const timings=[], counts={applied:0,stale:0,replayed:0};

  try {
    store.seedTestProperties();
    await new Promise((ok,fail)=>server.once('error',fail).listen(0,'127.0.0.1',ok));
    const base='http://127.0.0.1:'+server.address().port;
    async function desk(index){
      const username='TEST-clerk-'+index,password=randomUUID();
      store.createUser({username,password,role:'operations',propertyIds:[propertyId]});
      const headers={Origin:base,'Content-Type':'application/json'};
      const post=body=>({method:'POST',headers,body:JSON.stringify(body),redirect:'error'});
      const auth=await fetch(base+'/api/login',post({username,password}));
      assert.equal(auth.status,200);
      headers.Cookie=auth.headers.get('set-cookie').split(';')[0];
      headers['X-CSRF-Token']=(await auth.json()).csrf;
      async function request(payload,expectedError){
        const start=performance.now();
        const r=await fetch(base+(payload?'/api/commands':'/api/state'),{
          ...payload?post(payload):{headers,redirect:'error'},signal:AbortSignal.timeout(15000)});
        const data=await r.json();
        timings.push(performance.now()-start);
        if(expectedError){
          assert.equal(r.status,expectedError.status);
          assert.equal(data.error,expectedError.code);
          return data;
        }
        if(payload&&r.status===409){
          assert.equal(data.error,'stale_revision');
          counts.stale++;
        }else{
          assert.equal(r.status,200,data.error);
          if(payload)counts[data.replayed?'replayed':'applied']++;
        }
        return data;
      }
      return request;
    }
    const desks=await Promise.all([0,1,2,3].map(desk));
    const state=desks[0];
    const initial=await state();
    const roomTypeId=initial.resources.find(r=>r.id===resourceId).roomTypeId;
    let revision=initial.revisions[propertyId];
    await scenario({store,counts,desks,state,initial,revision,roomTypeId,timings});
  } finally {
    server.closeAllConnections();
    await new Promise(resolve=>server.close(resolve));
    store.close();
  }
}

async function frontDesk({store,counts,desks,state,initial,revision,roomTypeId,timings}){
  async function contest(type,fields,{retry=false}={}){
    // All clerks loaded the same version. New cash commands must never be
    // silently resubmitted against a newer balance after another clerk wins.
    const views=await Promise.all(desks.map(read=>read()));
    for(const view of views)assert.equal(view.revisions[propertyId],revision);
    const requests=desks.map(()=>({expectedRevision:revision,key:randomUUID(),command:{type,propertyId,...fields}}));
    const results=await Promise.all(desks.map((submit,i)=>submit(requests[i])));
    const won=results.findIndex(r=>!r.error);
    assert.equal(results.filter(r=>!r.error).length,1);
    assert.equal(results[won].revision,++revision);
    if(retry){
      // Simulate a lost response, retry the original request from its owner.
      const replies=await Promise.all(desks.map(()=>desks[won](requests[won])));
      for(const replay of replies)assert.deepEqual(replay,{...results[won],replayed:true});
    }
    return results[won].id;
  }
  for(let i=0;i<rounds;i++){
    const date=day(i),end=day(i+1),guest='SYNTHETIC '+i;
    const id=await contest('create_reservation',{date,guest,mode:'reserve',bookingKind:'individual',autoAssign:false,
      stays:[{roomTypeId,resourceId,productId:'room',gender:'any',start:date,end,nightly:10000,occupants:[{name:guest,gender:'any'}]}]});
    const s=await state();
    assert.equal(s.orders.length,i+1);
    const orderId=s.orders.find(o=>o.reservationId===id).id;
    await contest('checkin',{date,orderId});
    await contest('payment',{date,orderId,lines:[{kind:'payment',method:'cash',amount:10000},
      {kind:'deposit_in',method:'cash',amount:2500}]},{retry:true});
    await contest('payment',{date:end,orderId,method:'cash',kind:'deposit_out',amount:2500},{retry:true});
    await contest('checkout',{date:end,orderId});
  }
  const finalViews=await Promise.all(desks.map(read=>read()));
  const final=finalViews[0];
  for(const view of finalViews){
    assert.equal(view.revisions[propertyId],revision);
    assert.deepEqual(view.orders,final.orders);
  }
  assert.equal(final.orders.length,rounds);
  for(const o of final.orders){
    assert.equal(o.status,'checked_out');
    assert.equal(occupiesInventory(o),false);
    assert.deepEqual(o.transactions.map(x=>x.kind),['payment','deposit_in','deposit_out']);
    const {paid,deposit,charge,due}=folio(o);
    assert.deepEqual({paid,deposit,charge,due},{paid:10000,deposit:0,charge:10000,due:0});
  }
  assert.equal(store.db.prepare('SELECT count(*) AS n FROM claims WHERE property_id=?').get(propertyId).n,0);
  assert.deepEqual(counts,{applied:5*rounds,stale:15*rounds,replayed:8*rounds});
  timings.sort((a,b)=>a-b);
  console.log('PASS local synthetic HTTP desk drill',JSON.stringify({
    desks:desks.length,rounds,...counts,requestsExcludingLogin:timings.length,
    p95ms:Math.ceil(timings[Math.ceil(.95*timings.length)-1]),maxMs:Math.ceil(timings.at(-1))
  }));

  // R1's scheduled checkout has passed, but its guest is still in the room.
  // The four desks must agree on the only free room, including lost responses.
  const walkIn=(date,end,guest,unit)=>({date,guest,mode:'checkin',bookingKind:'individual',autoAssign:true,
    stays:[{roomTypeId,resourceId:unit,productId:'room',gender:'any',start:date,end,arrivalTime:'15:00',departureTime:'12:00',
      nightly:8650,adults:1,children:0,infants:0,occupants:[{name:guest,gender:'any'}]}]});
  const priorId=await contest('create_reservation',walkIn(day(rounds),day(rounds+1),'TEST Prior',resourceId));
  const prior=(await state()).orders.find(o=>o.reservationId===priorId);
  assert.equal(prior.resourceId,resourceId);
  assert.equal(prior.status,'checked_in');
  const available=walkIn(day(rounds+1),day(rounds+2),'TEST Walk-in',null);
  const winner=await contest('create_reservation',available,{retry:true});
  const after=await state(),arrived=after.orders.find(o=>o.reservationId===winner);
  assert.equal(arrived.resourceId,'TEST-PG-R2');
  assert.equal(arrived.status,'checked_in');
  assert.equal(folio(arrived).charge,8650);
  assert.deepEqual(arrived.transactions,[]);
  assert.deepEqual(after.orders.find(o=>o.id===prior.id),prior);
  assert.deepEqual(after.orders.filter(o=>o.status==='checked_out'),final.orders);
  assert.equal(after.orders.length,rounds+2);
  // New attempts with a fresh revision must still reject unavailable inventory.
  const receipts=()=>store.db.prepare('SELECT count(*) AS n FROM receipts').get().n;
  const original=receipts();
  await Promise.all(desks.map((send,i)=>send({expectedRevision:revision,key:randomUUID(),
    command:{type:'create_reservation',propertyId,...available,guest:'TEST No vacancy '+i}},
    {status:400,code:'occupied'})));
  assert.equal(receipts(),original);
  for(const view of await Promise.all(desks.map(read=>read()))){
    assert.equal(view.revisions[propertyId],revision);
    for(const key of ['orders','reservations','resources','blocks'])assert.deepEqual(view[key],after[key]);
  }
  assert.deepEqual(counts,{applied:5*rounds+2,stale:15*rounds+6,replayed:8*rounds+4});
  console.log('PASS last room HTTP: R1 remains occupied, one walk-in R2, three stale versions, four replays, four fresh refusals without receipts');
}

async function roomRace({store,counts,desks,state,initial,revision,roomTypeId}){
  // Race four different actions for the same final room-night. The
  // optimistic version guard is necessary but not sufficient: refreshed
  // losing actions need an independent inventory guard.
  const nextDay=day(3),last=day(4),first=day(2),target='TEST-PG-R2';
  const room=(guest,unit,start,end)=>({type:'create',propertyId,productId:'room',roomTypeId,resourceId:unit,guest,
    start,end,date:first,gender:'any',source:'direct',nightly:10000});
  const action=async command=>{
    const r=await desks[0]({expectedRevision:revision,key:randomUUID(),command:{propertyId,date:first,...command}});
    assert.equal(r.revision,++revision);
    return r.id;
  };
  const original=await action(room('TEST Extend',target,first,nextDay));
  await action({type:'payment',orderId:original,lines:[{method:'cash',kind:'payment',amount:9000},{method:'cash',kind:'deposit_in',amount:1200}]});
  const move=await action(room('TEST Move',resourceId,nextDay,last));
  const restore=await action(room('TEST Restore',target,nextDay,last));
  await action({type:'cancel',orderId:restore,reason:'TEST cancellation',finalCharge:0});
  const before=await state();
  const commands=[
    {type:'edit',orderId:original,guest:'TEST Extend',start:first,end:last,source:'direct',nightly:10000},
    {type:'assign',orderId:move,resourceId:target},
    {type:'restore_cancel',orderId:restore},
    room('TEST New',target,nextDay,last)
  ].map(command=>({propertyId,date:first,...command}));
  const requests=commands.map(command=>({command,key:randomUUID(),expectedRevision:revision}));
  const raced=await Promise.all(desks.map((send,i)=>send(requests[i])));
  const won=raced.findIndex(r=>!r.error);
  assert.equal(counts.stale,3);
  assert.equal(raced[won].revision,++revision);
  const after=await state();
  const occupant=after.orders.filter(o=>occupiesInventory(o)&&o.resourceId===target&&o.start<=nextDay&&nextDay<o.end);
  assert.equal(occupant.length,1);
  assert.equal(occupant[0].id,[original,move,restore,raced[3].id][won]);
  const receipts=()=>store.db.prepare('SELECT count(*) AS n FROM receipts').get().n;
  const saved=receipts();
  assert.equal(saved,revision-initial.revisions[propertyId]);
  const replay=await desks[won](requests[won]);
  assert.deepEqual(replay,{...raced[won],replayed:true});
  for(const [i,send] of desks.entries()){
    if(i!==won)await send({command:commands[i],key:randomUUID(),expectedRevision:revision},
      {status:409,code:'inventory_conflict'});
  }
  for(const view of await Promise.all(desks.map(read=>read()))){
    for(const key of ['orders','reservations','resources','blocks','audit','revisions'])assert.deepEqual(view[key],after[key]);
    for(const old of before.orders){
      const current=view.orders.find(o=>o.id===old.id);
      assert.deepEqual(current.transactions,old.transactions);
      if(old.id!==occupant[0].id)assert.deepEqual(current,old);
    }
    const {paid,deposit,charge,due}=folio(view.orders.find(o=>o.id===original));
    assert.deepEqual({paid,deposit,charge,due},{paid:9000,deposit:1200,charge:won===0?20000:10000,due:won===0?11000:1000});
  }
  assert.equal(receipts(),saved);
  console.log('PASS edit, assign, restore and create compete for one room: one winner, three stale, one replay, three fresh conflicts, balances unchanged except valid extension');
}

await drill(frontDesk);
await drill(roomRace);
