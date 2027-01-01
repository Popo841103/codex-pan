// Independent arithmetic for a price change on a live draft. Pure synthetic
// reducers only. No database, clock, credentials, network or customer data.
import assert from 'node:assert/strict';
import {seed,apply,folio,previewStayAmendment} from '../src/demo-store.js';
import {extraChargeDetail,guestLedger,roomChargeDetail,roomMovementLog} from '../src/financial-reports.js';

const counts={cases:0,accepted:0,refused:0,days:0,due:0,refund:0};
for(const anchor of ['2027-12-30','2028-02-28','2028-06-29']){
  const day=i=>new Date(Date.parse(anchor+'T00:00:00Z')+i*86400000).toISOString().slice(0,10);
  // A user action after midnight MYT while the posting day is still the previous day.
  const at=anchor+'T16:02:00Z';
  const sourceRates=[6411,8352,10001,12122];
  for(const propertyId of ['TEST-KL','TEST-PG']){
    let seq=0;
    const send=(s,type,fields={})=>apply(s,{type,propertyId,id:'TEST-'+(++seq),date:anchor,at,actor:'TEST',...fields});
    let fixture=send(seed(),'business_date_init',{date:day(-2)});
    const occupants=[{name:'TEST',gender:'any'}];
    fixture=send(fixture,'create_reservation',{guest:'TEST',mode:'reserve',source:'direct',bookingKind:'individual',autoAssign:false,
      stays:[{productId:'room',gender:'any',resourceId:propertyId+'-R1',roomTypeId:propertyId+'-legacy-room-any',
        start:anchor,end:day(4),nightly:7511,occupants,nightlyRates:sourceRates.map((amount,i)=>({date:day(i),amount})),
        extraCharges:[{kind:'charge',quantity:2,unitAmount:330,name:'TEST fee'},{kind:'discount',quantity:1,unitAmount:130,name:'TEST discount'}]}]});
    const orderId=fixture.orders[0].id;
    for(const [kind,amount] of [['payment',16500],['deposit_in',5100],['refund',400],['deposit_out',100]])
      fixture=send(fixture,'payment',{orderId,kind,amount,method:'cash',date:day(-2)});
    const original=fixture.orders[0];
    for(const audited of [0,1,2]){
      let state=fixture;
      if(audited){
        state=send(state,'night_audit',{date:day(-2)});
        state=send(state,'night_audit',{date:day(-1)});
        state=send(state,'checkin',{orderId});
        for(let i=0;i<audited;i++)state=send(state,'night_audit',{date:day(i)});
        assert.equal(state.businessDate,day(audited));
      }
      const unchanged=structuredClone(state);
      for(const start of audited?[0]:[-1,0,1,2])for(const nights of [1,2,3,4,5,7])for(const nightly of [7511,9107,0]){
        const end=start+nights;
        const command={orderId,guest:'TEST',source:'direct',occupants,start:day(start),end:day(end),nightly};
        counts.cases++;
        // No deleting a posted night. Do not set a new price on a fully frozen stay.
        const frozenUntil=audited?audited:-2; // before any audit, the initial business date is day(-2)
        if(end<frozenUntil||(end===frozenUntil&&nightly!==7511)){
          assert.throws(()=>previewStayAmendment(state,state.orders[0],command),/audited/);
          assert.throws(()=>send(state,'edit',command),/audited/);
          counts.refused++;
          continue;
        }
        const expected=[];
        for(let i=start;i<end;i++){
          const old=i>=0&&i<sourceRates.length;
          const keep=old&&(nightly===7511||i<frozenUntil);
          expected.push({date:day(i),amount:keep?sourceRates[i]:nightly});
        }
        const base=expected.reduce((sum,r)=>sum+r.amount,0);
        const charge=base+530,due=charge-16100;
        const bill={nights,charge,due,paid:16100,deposit:5000};
        assert.deepEqual(previewStayAmendment(state,state.orders[0],command),bill);
        const saved=send(state,'edit',command),stay=saved.orders[0];
        assert.deepEqual(folio(stay),bill);
        assert.deepEqual(stay.nightlyRates,expected);
        assert.deepEqual(stay.extraCharges,original.extraCharges);
        assert.deepEqual(stay.transactions,original.transactions);
        const range={propertyId,from:day(-2),to:day(10)};
        assert.equal(roomChargeDetail(saved,range).roomTotal,base);
        assert.deepEqual(extraChargeDetail(saved,range).daily,[{date:anchor,amount:530}]);
        const movements=roomMovementLog(saved,{propertyId,from:day(1),to:day(1)}).rows.filter(r=>r.type==='edit');
        assert.equal(movements.length,1);
        assert.equal(movements[0].beforeCharge,sourceRates.reduce((a,b)=>a+b)+530);
        assert.equal(movements[0].afterCharge,charge);
        for(let i=-2;i<=end;i++){
          const through=day(i),balance=guestLedger(saved,{propertyId,date:through}).totals;
          const accrued=expected.filter(x=>x.date<=through).reduce((n,r)=>n+r.amount,i>=0?530:0);
          assert.equal(balance.charge,accrued);
          assert.equal(balance.paid,16100);
          assert.equal(balance.due,accrued-16100);
          assert.equal(balance.deposit,5000);
          counts.days++;
        }
        counts.accepted++;
        counts[due<0?'refund':'due']++;
      }
      assert.deepEqual(state,unchanged);
    }
  }
}
assert.equal(counts.cases,counts.accepted+counts.refused);
assert(counts.due&&counts.refund&&counts.refused);
console.log('PASS amendment reconciliation',JSON.stringify(counts));
