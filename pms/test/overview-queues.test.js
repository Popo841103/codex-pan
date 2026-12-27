import test from 'node:test';
import assert from 'node:assert/strict';
import {overviewQueues,queueOrders} from '../src/dashboard.js';
import {filterOrders} from '../src/order-filters.js';
import {todayOverview} from '../web/dashboard-ui.js';

const pid='TEST-A',date='2028-02-29',beforeDate='2028-02-28',afterDate='2028-03-01';
const stay=(id,extra={})=>({
  id,propertyId:pid,guest:'TEST '+id,start:date,end:afterDate,resourceId:'r1',roomTypeId:'queen',
  status:'confirmed',nightly:10000,source:'direct',transactions:[],...extra
});
const hourly={usageDate:date,startTime:'16:00',endTime:'19:00'};
function fixture(){
  return {
    businessDates:{[pid]:beforeDate},
    roomTypes:[
      {id:'queen',propertyId:'TEST-B',names:{en:'PRIVATE type'}},
      {id:'queen',propertyId:pid,names:{zh:'大床房',en:'Queen',ms:'Bilik queen'}},
      {id:'bed',propertyId:pid,names:{zh:'床位',en:'Dorm',ms:'Katil'}}
    ],
    resources:[
      {id:'r1',label:'PRIVATE room',propertyId:'TEST-B',roomTypeId:'queen',productId:'room'},
      {id:'r1',label:'Room 1',propertyId:pid,roomTypeId:'queen',productId:'room',cleaning:'dirty'},
      {id:'r2',label:'Room 2',propertyId:pid,roomTypeId:'queen',productId:'room'},
      {id:'d1',label:'D1 B3',propertyId:pid,roomTypeId:'bed',productId:'bed'},
      {id:'s',label:'Suite',propertyId:pid,productId:'suite',cleaning:'dirty'},
      {id:'old',label:'Retired',propertyId:pid,productId:'room',archived:true,cleaning:'dirty'}
    ],
    blocks:[
      {propertyId:pid,start:date,end:afterDate},
      {propertyId:pid,start:beforeDate,end:date},
      {propertyId:pid,start:date,end:afterDate,releasedAt:'2028-02-29T01:00:00Z'},
      {propertyId:'TEST-B',start:date,end:afterDate}
    ],
    orders:[
      stay('one',{reservationId:'parent',phone:'000-1234',adults:2,children:1,infants:1,transactions:[
        {kind:'payment',amount:4000},{kind:'deposit_in',amount:5000}
      ]}),
      stay('two',{reservationId:'parent',roomTypeId:'bed',resourceId:null}),
      stay('arrived',{status:'checked_in',resourceId:'r2'}),
      stay('continuous',{status:'checked_in',start:beforeDate,roomSegments:[
        {start:beforeDate,end:date,resourceId:'r1'},{start:date,end:afterDate,resourceId:'r2'}
      ]}),
      stay('out',{status:'checked_in',start:beforeDate,end:date,roomSegments:[{start:beforeDate,end:date,resourceId:'r2'}]}),
      stay('gone',{status:'checked_out',start:beforeDate,end:date}),
      stay('hour-in',{hourly,status:'checked_in'}),
      stay('hour-out',{hourly,status:'checked_out'}),
      stay('late',{start:'2028-02-27',end:beforeDate,status:'checked_in'}),
      stay('next',{start:afterDate,end:'2028-03-02',resourceId:null}),
      stay('cancel',{status:'cancelled',resourceId:null}),
      stay('box',{inventoryStatus:'boxed',resourceId:null,transactions:[{kind:'payment',amount:3000}]}),
      stay('PRIVATE stay',{propertyId:'TEST-B'})
    ]
  };
}
const ids=data=>data.rows.map(row=>row.order.id);
const read=(state,tab,other={})=>overviewQueues(state,pid,date,{tab,...other});

test('overview tabs keep due, processed and in-house status separate from revenue, audit and reservation-box rules',()=>{
  const s=fixture(),before=structuredClone(s);
  for(const [tab,expected] of Object.entries({
    arrivals:['one','two'],checkedInToday:['arrived','hour-in'],departures:['out','hour-in'],
    departed:['gone','hour-out'],arrived:['arrived','continuous','hour-in'],unassigned:['two','next']
  }))assert.deepEqual(ids(read(s,tab)),expected,tab);
  assert.deepEqual(read(s,'arrivals').summary,{guests:5,orders:1,units:2});
  assert.equal(read(s,'departures').counts.arrivals,1);
  assert.deepEqual(ids(read(s,'unassigned',{calendar:true})),['two']);
  assert.deepEqual(read(s,'arrivals',{calendar:true}).metrics,{arrivals:2,departures:1,arrived:4,unassigned:1,dirty:1,blocked:1});
  assert.deepEqual(queueOrders(s,pid,date,'pending').map(o=>o.id),['box']);
  assert.deepEqual(s,before);
});

test('hourly departures share the usage date with the order list and do not reappear next morning',()=>{
  const s=fixture();
  assert.deepEqual(ids(read(s,'departures',{stayType:'hourly'})),['hour-in']);
  assert.deepEqual(ids(read(s,'departures',{stayType:'normal'})),['out']);
  assert.deepEqual(filterOrders(s,pid,date,{tab:'departures'}).map(o=>o.id),['out','hour-in']);
  assert.ok(!queueOrders(s,pid,afterDate,'departures').some(o=>o.hourly));
  assert.ok(queueOrders(s,pid,afterDate,'exceptions').some(o=>o.id==='hour-in'));
  assert.ok(filterOrders(s,pid,afterDate,{tab:'exceptions',exception:'late-departure'}).some(o=>o.id==='hour-in'));
  assert.ok(filterOrders(s,pid,date,{dateType:'end',from:date,to:date}).some(o=>o.id==='hour-out'));
  assert.ok(!queueOrders(s,pid,date,'exceptions').some(o=>o.id==='hour-in'));
});

test('only the visible property and assigned segment are searched, with no inferred room for a hold',()=>{
  const s=fixture();
  for(const [tab,opts,expected] of [
    ['arrivals',{query:'  TEST ONE '},['one']],['arrivals',{query:'1234'},['one']],
    ['arrivals',{query:'床位',lang:'zh'},['two']],['arrivals',{roomType:'bed'},['two']],
    ['arrivals',{query:'Room 1'},['one']],['arrivals',{query:'PRIVATE'},[]],
    ['arrived',{query:'room 2'},['arrived','continuous']],['departures',{query:'room 2'},['out']]
  ])assert.deepEqual(ids(read(s,tab,opts)),expected);
  Object.assign(s.roomTypes.find(r=>r.id==='bed'),{names:{zh:'',en:'',ms:''},productId:'bed',gender:'female'});
  const language={lang:'zh',t:k=>({bed:'床位',female:'女士'}[k]||k)};
  assert.deepEqual(ids(read(s,'arrivals',{...language,query:'女士'})),['two']);
  assert.ok(todayOverview(s,pid,date,language).includes('床位 · 女士'));
});

test('the created queue tracks creation business date, with Malaysia day fallback and no stay-date restriction',()=>{
  const s=fixture();
  s.orders=[
    stay('future',{start:afterDate,end:'2028-03-02',createdBusinessDate:date}),
    stay('here',{createdBusinessDate:beforeDate,createdAt:'2028-02-29T02:00:00Z'}),
    stay('legacy',{createdAt:'2028-02-28T16:00:00Z'})
  ];
  const opts={tab:'created',from:'2029-01-01'};
  assert.deepEqual(filterOrders(s,pid,date,opts).map(o=>o.id),['future','legacy']);
  assert.deepEqual(filterOrders(s,pid,date,opts),queueOrders(s,pid,date,'created'));
});

test('totals and tab counts use the whole filtered queue before pagination, page numbers are bounded',()=>{
  const s=fixture();
  s.orders=Array.from({length:52},(_,i)=>stay('row-'+i,{reservationId:'main-'+Math.floor(i/2)}));
  assert.equal(read(s,'arrivals',{page:0}).rows.length,50);
  const result=read(s,'arrivals',{page:999});
  assert.equal(result.page,2);
  assert.equal(result.pages,2);
  assert.equal(result.counts.arrivals,26);
  assert.deepEqual(result.summary,{orders:26,guests:52,units:52});
  assert.deepEqual(ids(result),['row-50','row-51']);
  const filtered=read(s,'arrivals',{query:'row-51',page:2});
  assert.equal(filtered.page,1);
  assert.equal(filtered.counts.arrivals,1);
  assert.equal(filtered.summary.units,1);
});

test('three-language overview renders a read-only, escaped table with hourly times and existing folio figures',()=>{
  const s=fixture();
  s.orders[0].guest='<TEST>';
  s.orders[0].phone='"><img>';
  s.orders[0].source='direct';
  const saved=structuredClone(s);
  for(const [lang,normal,room] of [['zh','正常入住','大床房'],['en','Standard','Queen'],['ms','Biasa','Bilik queen']]){
    const draw=opts=>todayOverview(s,pid,date,{lang,currency:value=>'M'+value,...opts});
    const html=draw({});
    assert.equal((html.match(/data-today-tab=/g)||[]).length,6);
    assert.equal((html.match(/data-open-stay=/g)||[]).length,2);
    assert.ok(html.includes(room)&&html.includes(normal));
    assert.match(html,/&lt;TEST&gt;/);
    assert.match(html,/&lt;img&gt;/);
    assert.match(html,/>M10000</);
    assert.match(html,/>M6000</);
    assert.doesNotMatch(html,/PRIVATE|<TEST>|<img>|M5000|undefined|NaN/);
    const hour=draw({tab:'departures',stayType:'hourly',calendar:true});
    assert.match(hour,/today-kpis/);
    assert.match(hour,/2028-02-29 16:00/);
    assert.match(hour,/2028-02-29 19:00/);
    assert.doesNotMatch(hour,/2028-03-01/);
    assert.match(draw({query:'"<>not present'}),/data-today-empty/);
  }
  assert.deepEqual(s,saved);
});
