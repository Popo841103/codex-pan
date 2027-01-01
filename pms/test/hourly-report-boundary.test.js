import test from 'node:test';
import assert from 'node:assert/strict';
import {apply,directoryEntries,folio,seed} from '../src/demo-store.js';
import {
  accommodationReport,cashflowReport,commissionDetail,guestLedger,parityCsv,parityReport,
  registrationRecord,roomChargeDetail,roomMovementLog,roomOccupantDetail
} from '../src/financial-reports.js';

const propertyId='TEST-KL',roomTypeId='TEST-KL-legacy-room-any',day='2028-02-29',next='2028-03-01';
const query=(from=day,to=from)=>({propertyId,from,to,roomTypeId,businessDate:day});
function fixture({overnight=false,midnight=false}={}){
  let state=seed(),sequence=0;
  const send=(type,extra)=>{state=apply(state,{propertyId,type,date:day,at:day+'T02:00:00Z',
    actor:'TEST',id:'fixture-'+(++sequence),...extra});};
  send('directory_entry_save',{kind:'hourly',name:'TEST short',roomTypeId,minHours:1,maxHours:4,
    unitHours:1,baseAmount:4000,unitAmount:1500});
  const hourlyId=directoryEntries(state,propertyId,'hourly')[0].entryId;
  send('create_hourly',{id:'short',guest:'TEST short',resourceId:'TEST-KL-R1',hourlyId,
    usageDate:day,startTime:midnight?'22:00':'10:00',hours:2});
  for(const [kind,amount] of [['payment',3500],['deposit_in',1200]]){
    send('payment',{kind,orderId:'short',method:'cash',amount});
  }
  if(overnight)send('create',{id:'overnight',guest:'TEST overnight',resourceId:'TEST-KL-R2',
    start:day,end:next,nightly:10000,source:'direct',roomTypeId,productId:'room',gender:'any'});
  assert.equal(state.orders.find(o=>o.id==='short').end,next);
  return state;
}

test('hourly departures occur on the usage date, with no stayover or phantom next-day departure',()=>{
  const state=fixture({overnight:true,midnight:true}),before=structuredClone(state);
  const current=parityReport(state,{...query(),kind:'dailyInventory'}).rows[0];
  const [today,tomorrow]=parityReport(state,{...query(day,next),kind:'futureInventory'}).rows;
  assert.deepEqual(current,today);
  assert.deepEqual([today.occupied,today.staying,today.arriving,today.departing],[2,1,2,1]);
  assert.deepEqual([tomorrow.occupied,tomorrow.staying,tomorrow.arriving,tomorrow.departing],[0,0,0,1]);
  const matrix=parityReport(state,{...query(day,next),kind:'futureInventory',layout:'matrix'}).rows;
  const counts=key=>[day,next].map(date=>matrix.find(r=>r.metric===key)[date]);
  assert.deepEqual(counts('staying'),[1,0]);
  assert.deepEqual(counts('departing'),[1,1]);
  assert.deepEqual(state,before);
});

for(const kind of ['customerDetails','invoice','ledgerRecords']){
  test(kind+' includes the real departure day, never the exclusive hourly inventory boundary',()=>{
    const state=fixture({overnight:true});
    const report=date=>parityReport(state,{kind,...query(date),...(kind==='ledgerRecords'?{section:'staySummary'}:{})});
    assert.deepEqual([...new Set(report(next).rows.map(r=>r.orderId))],['overnight']);
    const first=report(day),rows=first.rows.filter(r=>r.orderId==='short');
    const bill=kind==='invoice'?rows.find(r=>r.kind==='folio'):rows[0];
    assert.deepEqual([bill.charge,bill.paid,bill.due,bill.deposit],[5500,3500,2000,1200]);
    if(kind==='invoice'){
      assert.equal(rows.find(r=>r.kind==='hourly').amount,5500);
    }else{
      assert.deepEqual([bill.start,bill.end],[day,day]);
      const csv=parityCsv(first).split('\r\n').find(r=>r.includes('"short"'));
      assert(!csv.includes(next));
    }
  });
}

test('guest balances carry forward without changing the actual hourly departure date or counting deposits as revenue',()=>{
  const state=fixture(),before=structuredClone(state);
  const [short]=state.orders;
  for(const date of [day,next]){
    const row=guestLedger(state,{propertyId,date}).rows.find(r=>r.orderId===short.id);
    assert.equal(row.end,day);
    assert.deepEqual([row.charge,row.paid,row.due,row.depositHeld],[5500,3500,2000,1200]);
  }
  assert.equal(accommodationReport(state,query()).total,5500);
  assert.equal(accommodationReport(state,query(next)).total,0);
  assert.equal(cashflowReport(state,{...query(),kind:'transactionDetail',dateType:'end'}).rows.length,2);
  assert.equal(cashflowReport(state,{...query(next),kind:'transactionDetail',dateType:'end'}).rows.length,0);
  assert.equal(folio(short).charge,5500);
  assert.deepEqual(state,before);
});

test('occupants, registration and commission details count overnight stays only and preserve charges',()=>{
  const state=fixture({overnight:true}),before=structuredClone(state);
  const occupants=roomOccupantDetail(state,query()),registered=registrationRecord(state,query());
  const commissions=commissionDetail(state,query());
  for(const report of [occupants,registered,commissions]){
    const byId=id=>report.rows.find(r=>r.orderId===id);
    assert.deepEqual([byId('short').end,byId('short').nights],[day,0]);
    assert.deepEqual([byId('overnight').end,byId('overnight').nights],[next,1]);
  }
  for(const report of [roomOccupantDetail,registrationRecord]){
    assert.equal(report(state,query(),{basis:'overlap'}).rows.length,2);
    assert.equal(report(state,query(next),{basis:'overlap'}).rows.length,0);
  }
  assert.equal(occupants.totals.nights,1);
  assert.equal(commissions.totals.nights,1);
  assert.equal(commissions.channels[0].nights,1);
  assert.equal(commissions.totals.charge,15500);
  assert.equal(commissions.totals.paid,3500);
  assert.equal(commissions.totals.commission,null);
  const charges=roomChargeDetail(state,query());
  assert.deepEqual([charges.nightCount,charges.hourlyCount,charges.total],[1,1,15500]);
  assert.deepEqual(state,before);
});

test('movement report displays a matching hourly snapshot without changing old events or inferring missing dates',()=>{
  let state=fixture();
  state=apply(state,{propertyId,type:'checkin',date:day,at:day+'T02:00:00Z',id:'TEST-in',orderId:'short'});
  const original=state.audit.find(r=>r.type==='checkin');
  assert.equal(original.stayChange.before.end,next);
  const incomplete=structuredClone(original);
  incomplete.id='TEST-incomplete';
  incomplete.actor='TEST incomplete';
  delete incomplete.stayChange.before.end;
  incomplete.stayChange.after.start='2028-02-28';
  state.audit.unshift(incomplete);
  const before=structuredClone(state);
  const rows=roomMovementLog(state,query()).rows.filter(r=>r.type==='checkin');
  const check=rows.find(r=>r.actor!=='TEST incomplete');
  assert.deepEqual([check.beforeEnd,check.afterEnd,check.movement],[day,day,'checkin']);
  const other=rows.find(r=>r.actor==='TEST incomplete');
  assert.deepEqual([other.beforeEnd,other.afterEnd],[null,next]);
  assert.deepEqual(state,before);
  const legacy=structuredClone(state);
  delete legacy.orders[0].start;
  for(const event of legacy.audit.filter(r=>r.type==='checkin'))delete event.stayChange.before.start;
  const preserved=roomMovementLog(legacy,query()).rows.find(r=>r.type==='checkin'&&r.actor!=='TEST incomplete');
  assert.equal(preserved.beforeEnd,next,'two missing starts do not prove that the date ranges matched');
});
