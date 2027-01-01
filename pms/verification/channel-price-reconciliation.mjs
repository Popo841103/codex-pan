// Independent arithmetic for a fictional resort. Every ID, room type, inventory
// share, amount and date is generated here. No remote provider or saved database.
import assert from 'node:assert/strict';
import {createDailyAvailabilityReader} from '../src/rate-availability.js';
import {parityReport} from '../src/financial-reports.js';
import {pushRows} from '../server/nobeds-push.js';

const propertyId='TEST-CAPACITY',planCode='DRILL';
const day=n=>new Date(Date.UTC(2028,0,1+n)).toISOString().slice(0,10);
const common={propertyId,productId:'room',gender:'any'};
const types=Array.from({length:12},(_,i)=>({...common,id:'type-'+i}));
const map=Object.fromEntries(types.map((t,i)=>[501+i,t.id]));
const rooms=Array.from({length:372},(_,i)=>({...common,id:'u-'+i,roomId:'r-'+i,roomTypeId:types[i%12].id,atoms:['atom-'+i]}));
const weekdays=[15101,15202,15303,15404,15505,22606,22707];
const plan={propertyId,code:planCode,kind:'independent',name:'Test',roomTypeIds:types.map(t=>t.id),weekdayAmounts:weekdays};
const slots=[];
const orders=[],blocks=[];
for(const [i,r] of rooms.entries()){
  const type=i%12;
  // One room in each type is out of service for maintenance.
  if(i<12){
    blocks.push({propertyId,atoms:r.atoms,start:day(57),end:day(64)});
    slots.push({i,type,from:57,to:64});continue;
  }
  const from=(i*7)%355,to=from+1+i%7;
  const late=i%3===0;
  orders.push({...common,roomTypeId:r.roomTypeId,resourceId:r.id,id:'stay-'+i,start:day(from),end:day(to),
    arrivalTime:'15:00',departureTime:late?'20:00':'12:00',status:'confirmed'});
  slots.push({i,type,from,to:to+Number(late)});
}
// Fixed rate exceptions on both sides of leap day and on far-future dates.
const cells=[];
for(const [type,t] of types.entries()){
 for(const n of [0,57,58,59,60,171,172,173,351,363,364]){
   cells.push({propertyId,roomTypeId:t.id,date:day(n),planCode,
     sale:n===59||n===173?'closed':'open',amount:18050+type,minStay:[57,60,171,351,363,364].includes(n)?3:0});
 }
}
const state={businessDate:day(-1),roomTypes:types,resources:rooms,orders,blocks,ratePlans:[plan],rateCells:cells};
const before=structuredClone(state);
const start=performance.now();
// Daily availability is untimed. In particular a 20:00 departure still
// blocks the timed channel arrival, but does not sell another room night.
const daily=createDailyAvailabilityReader(state,propertyId,state.businessDate);
const ahead=parityReport(state,{propertyId,businessDate:state.businessDate,kind:'futureInventory',from:day(52),to:day(82)});
assert.equal(ahead.rows.length,372);
const keyed=new Map(ahead.rows.map(r=>[r.roomTypeId+'/'+r.date,r.available]));
for(let i=0;i<types.length;i++)for(let d=0;d<365;d++){
  const taken=slots.filter(s=>s.type===i&&s.from<=d&&s.to-Number(s.i>=12&&s.i%3===0)>d).length;
  const count=daily(types[i].id,day(d));
  assert.equal(count,31-taken);
  if(d>=52&&d<=82)assert.equal(keyed.get(types[i].id+'/'+day(d)),count);
}
console.log('PASS 4380 untimed calendar cells and 372 inventory report cells.');
const full=pushRows(state,propertyId,map,planCode,day(0),365);
const short=pushRows(state,propertyId,map,planCode,day(0),180);
assert.deepEqual(state,before);
assert.equal(full.problemCount,0);assert.equal(full.skipped,0);
assert.equal(full.rows.length,4380);assert.equal(full.closed,24);
assert.equal(short.rows.length,2160);
assert.deepEqual(short.rows,full.rows.filter(r=>r.date<day(180)));
const index=new Map(full.rows.map(r=>[r.nobedsRoomId+'/'+r.date,r]));
assert.equal(index.size,full.rows.length);
for(let i=0;i<types.length;i++)for(let d=0;d<365;d++){
 const min=[57,60,171,351,363,364].includes(d)?3:0;
 const end=d+(min||1);
 const closed=[59,173].some(n=>d<=n&&n<end);
 const taken=slots.filter(s=>s.type===i&&s.from<end&&s.to>d).length;
 const price=[0,57,58,59,60,171,172,173,351,363,364].includes(d)?18050+i:weekdays[(5+d)%7];
 assert.deepEqual(index.get((501+i)+'/'+day(d)),{nobedsRoomId:501+i,date:day(d),price:price/100,minStay:min,available:closed?0:31-taken});
}
console.log('PASS synthetic 372 rooms, 360 stays, 12 maintenance blocks, 12 types. 4,380 daily cells checked independently, 2,160 common cells identical. Leap day, late departures, minimum stays, closures. No network.',Math.round(performance.now()-start),'ms');
