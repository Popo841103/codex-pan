// Validate two ways of arriving against independent, integer-minor-unit sums.
// Only in-memory examples. No external PMS, account or file inputs.
import assert from 'node:assert/strict';
import {seed,apply,folio,arrivalTaxQuote} from '../src/demo-store.js';
import {reservationSummary} from '../src/reservations.js';
import {extraChargeDetail,guestLedger,roomChargeDetail} from '../src/financial-reports.js';

const result={paths:0,paired:0,missing:0,incomplete:0,posted:0,dates:0};
for(const start of ['2027-12-31','2028-02-28','2028-06-30']){
  const day=i=>new Date(Date.parse(start+'T00:00:00Z')+i*86400000).toISOString().slice(0,10);
  // Operation after midnight local time. The property has not yet closed its original day.
  const at=start+'T16:01:00Z';
  for(const propertyId of ['TEST-KL','TEST-PG']){
    const actor='TEST desk';
    let n=0;
    const make=(s,type,fields={})=>apply(s,{type,propertyId,actor,id:'TEST-'+(++n),date:start,at,...fields});
    const initial=make(seed(),'business_date_init');
    const rows=[1,3].map((length,i)=>{
      const id=propertyId+'-R'+(i+1),room=initial.resources.find(r=>r.id===id);
      const nightlyRates=Array.from({length},(_,j)=>({date:day(j),amount:5105+i*828+j*63}));
      return {start,end:day(length),productId:room.productId,roomTypeId:room.roomTypeId,
        gender:'any',occupants:[{name:'TEST '+i,gender:'any'}],nightly:nightlyRates[0].amount,nightlyRates};
    });
    const rates=rows.flatMap(r=>r.nightlyRates);
    for(const unit of [null,0,1025,2450]){
      const state=make(initial,'display_preferences_save',{preferences:{taxes:{tourism:{
        amount:unit??1500,enabled:unit!==null,exemptCountries:['MY'],platformCollected:['agoda']
      }}}});
      const untouched=structuredClone(state);
      for(const [country,source,collect] of [
        ['MY','direct',false],['my','direct',false],['Malaysia','direct',false],['马来西亚','direct',false],
        ['SG','agoda',false],['SG','direct',true],['SG','booking',true],['','direct',false]
      ]){
        const request={country,source,guest:'TEST guest',bookingKind:'individual',autoAssign:true,stays:rows};
        const reserve=make(state,'create_reservation',{...request,mode:'reserve'});
        const before=structuredClone(reserve);
        const ids=reserve.reservations[0].stayIds;
        const arrive=(s,id)=>make(s,'checkin',{orderId:id});
        if(!country&&unit!==null){
          assert.throws(()=>make(state,'create_reservation',{...request,mode:'checkin'}),/tourism_country/);
          assert.throws(()=>arrive(reserve,ids[0]),/tourism_country/);
          assert.deepEqual(reserve,before);
          result.missing++;continue;
        }
        // The first child is valid. A failure in the second must not retain a partial arrival or charges.
        const partial=structuredClone(request);
        partial.stays[1].occupants[0].name='';
        assert.throws(()=>make(state,'create_reservation',{...partial,mode:'checkin'}),/occupant_names/);
        assert.deepEqual(state,untouched);
        result.incomplete++;
        const taxPerNight=collect&&unit?unit:0;
        const direct=make(state,'create_reservation',{...request,mode:'checkin'});
        const separate=ids.reduce(arrive,reserve);
        assert.deepEqual(before,reserve);
        for(const s of [direct,separate]){
          const {stays,totals}=reservationSummary(s,s.reservations[0],folio);
          assert.equal(stays.length,2);
          const full=rates.reduce((v,r)=>v+r.amount,0);
          assert.equal(totals.charge,full+4*taxPerNight);
          assert.equal(totals.due,totals.charge);
          assert.equal(totals.paid+totals.deposit,0);
          for(const row of stays){
            const held=reserve.orders.find(x=>x.end===row.end);
            const preview=arrivalTaxQuote(reserve,held);
            assert.equal(preview.amount,taxPerNight*(row.end===day(1)?1:3));
            assert.equal(folio(row).charge,folio(held).charge+preview.amount);
            assert.equal(row.status,'checked_in');
            assert.equal(arrivalTaxQuote(s,row).amount,0);
          }
          const period={propertyId,from:start,to:day(3)};
          const extras=extraChargeDetail(s,period);
          assert.deepEqual(extras.daily,taxPerNight?[{date:start,amount:4*taxPerNight}]:[]);
          assert.equal(extras.rows.length,taxPerNight?2:0);
          assert(extras.rows.every(e=>e.actor===actor&&e.at===at));
          assert.equal(roomChargeDetail(s,period).roomTotal,full);
          for(let i=0;i<=3;i++){
            const b=guestLedger(s,{propertyId,date:day(i)}).totals;
            assert.equal(b.due,rates.filter(r=>r.date<=day(i)).reduce((v,r)=>v+r.amount,4*taxPerNight));
            result.dates++;
          }
          result.paths++;result.posted+=extras.rows.length;
        }
        result.paired++;
      }
      assert.deepEqual(untouched,state);
    }
  }
}
assert.equal(result.paired+result.missing,192);
assert.equal(result.paths,result.paired*2);
console.log('Arrival reconciliation PASS',JSON.stringify(result));
