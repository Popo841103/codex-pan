import test from 'node:test';
import assert from 'node:assert/strict';
import {dailyPriceReference,createStayDraft,composerCommand} from '../web/reservation-ui.js';

const propertyId='TEST-KL',day='2028-02-28',end='2028-03-02';
function fixture(){
  const type={id:'RT',propertyId,defaultRatePlanCode:'BASE'};
  const plan={propertyId,code:'BASE',roomTypeIds:['RT'],name:'Synthetic base',
    weekdayAmounts:[1000,1100,1200,1300,1400,1500,1600],defaultAmount:1900};
  const cell={propertyId,planCode:'BASE',roomTypeId:'RT',date:'2028-02-29',amount:2310,sale:'open'};
  const state={
    roomTypes:[{...type,propertyId:'TEST-PG',defaultRatePlanCode:'OTHER'},type],
    ratePlans:[{...plan,propertyId:'TEST-PG',name:'Off property'},plan,
      {...plan,code:'OTHER',name:'Synthetic alternative',weekdayAmounts:undefined,defaultAmount:3050}],
    rateCells:[{...cell,propertyId:'TEST-PG',amount:99000},{...cell,roomTypeId:'OTHER',amount:88000},
      cell,{...cell,date:'2028-03-01',amount:0}]
  };
  const row={...createStayDraft({day,end,type}),ratePlanCode:'',nightly:'70',rates:{'2028-02-29':'82.50'}};
  return {state,type,plan,cell,row};
}

test('Daily price comparison reads only this property and type and does not reprice manual nights',()=>{
  const {state,row}=fixture(),before=structuredClone({state,row});
  const result=dailyPriceReference(state,propertyId,row);
  assert.equal(result.planName,'Synthetic base');
  assert.deepEqual(result.prices.map(r=>[r.date,r.amount]),[
    ['2028-02-28',1000],['2028-02-29',2310],['2028-03-01',0]
  ]);
  assert.deepEqual({state,row},before);
  assert.deepEqual(composerCommand({stays:[row],reminders:[]},'reserve').stays[0].nightlyRates.map(r=>r.amount),[7000,8250,7000]);
});

test('Selected plan takes precedence, without falling through to an unrelated reference',()=>{
  const {state,row}=fixture();
  row.ratePlanCode='OTHER';
  const ref=dailyPriceReference(state,propertyId,row);
  assert.equal(ref.planName,'Synthetic alternative');
  assert.deepEqual(ref.prices.map(r=>r.amount),[3050,3050,3050]);
  row.ratePlanCode='missing';
  assert(dailyPriceReference(state,propertyId,row).prices.every(r=>r.amount===null));
});

test('No invented rates for missing, archived or unmapped plans, closed distinct from missing',()=>{
  for(const breakMapping of [
    ({type})=>{delete type.defaultRatePlanCode;},
    ({plan})=>{plan.archived=true;},
    ({plan})=>{plan.roomTypeIds=['other'];},
    ({state})=>{state.roomTypes=[];}
  ]){
    const f=fixture();breakMapping(f);
    const ref=dailyPriceReference(f.state,propertyId,f.row);
    assert(!ref.planName);assert(ref.prices.every(r=>r.amount===null&&!r.closed));
  }
  const {state,row,plan,cell}=fixture();
  delete plan.weekdayAmounts;delete plan.defaultAmount;cell.sale='closed';
  const ref=dailyPriceReference(state,propertyId,row);
  assert.equal(ref.prices[0].amount,null);assert(ref.prices[1].closed);
  assert.throws(()=>dailyPriceReference(state,propertyId,{...row,end:day}),/date_range/);
});
