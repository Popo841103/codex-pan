import test from 'node:test';
import assert from 'node:assert/strict';
import {folio} from '../src/demo-store.js';
import {filterOrders} from '../src/order-filters.js';
import {defaultColumns,loadColumns,saveColumns,preferenceKey,renderColumn,renderOrderTable} from '../web/order-columns.js';

const propertyId='TEST-KL',other='TEST-PG',day='2027-04-02';
const newColumns=['stayType','cash','collection'];
const stay=(id,extra={})=>({id,propertyId,reservationId:'TEST-multi',start:day,end:'2027-04-03',
  status:'confirmed',nightly:7000,productId:'room',...extra});
const context={propertyId,lang:'en',folio};
const matches=(state,filters)=>filterOrders(state,propertyId,day,filters).map(o=>o.id);

test('new list columns are opt-in, preserve saved ordering and stay within one user and store',()=>{
  const old=['settlement','id','guest','bundle','ratePlan'];
  const storage=new Map([[preferenceKey('desk',propertyId),JSON.stringify(old)]]);
  const prefs={getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)};
  assert.deepEqual(loadColumns(prefs,'desk',propertyId),old);
  assert(!defaultColumns.some(k=>newColumns.includes(k)));
  const updated=['guest',...newColumns,'id'];
  saveColumns(prefs,'desk',propertyId,[...updated,'cash']);
  assert.deepEqual(loadColumns(prefs,'desk',propertyId),updated);
  assert.deepEqual(loadColumns(prefs,'desk',other),defaultColumns);
  assert.deepEqual(loadColumns(prefs,'second',propertyId),defaultColumns);
});

test('bundle filter intersects with other criteria on the same stay in a mixed parent',()=>{
  const state={orders:[
    stay('whole',{productId:'suite',source:'direct',collection:'channel'}),
    stay('room',{productId:'room',source:'booking',resourceId:'A'}),
    stay('bed',{productId:'bed',source:'direct'}),
    stay('hour',{hourly:{hours:2},productId:'room',source:'direct'}),
    stay('other',{propertyId:other,productId:'suite'})
  ]};
  const before=structuredClone(state);
  assert.deepEqual(matches(state,{bundle:'yes'}),['whole']);
  assert.deepEqual(matches(state,{bundle:'yes',source:'booking'}),[]);
  assert.deepEqual(matches(state,{bundle:'no',stayType:'normal'}),['room','bed']);
  assert.deepEqual(matches(state,{bundle:'no',stayType:'hourly'}),['hour']);
  assert.deepEqual(matches(state,{bundle:'all'}),matches(state,{}));
  assert.deepEqual(state,before);
});

test('bundle labels and filters agree on local resource fallback, recorded products and boxed stays',()=>{
  const resources=[{propertyId:other,id:'A',productId:'room'},{propertyId,id:'A',productId:'suite'},
    {propertyId:other,id:'B',productId:'suite'}];
  const state={resources,orders:[
    stay('known',{productId:'bed',resourceId:'A'}),
    stay('legacy',{productId:null,resourceId:'A'}),
    stay('absent',{productId:null,resourceId:'B'}),
    stay('boxed',{inventoryStatus:'boxed',productId:'suite'}),
    stay('stale',{inventoryStatus:'boxed',productId:null,resourceId:'A'})
  ]};
  assert.deepEqual(matches(state,{bundle:'yes'}),['legacy','boxed']);
  assert.deepEqual(matches(state,{bundle:'no'}),['known']);
  assert.deepEqual(matches(state,{bundle:'yes',tab:'boxed'}),['boxed']);
  assert.deepEqual(matches(state,{bundle:'all',tab:'boxed'}),['boxed','stale']);
  assert.deepEqual(state.orders.map(o=>renderColumn('bundle',{stays:[o]},{...context,resources})),
    ['No','Yes','—','Yes','—']);
});

test('cash labels reflect each stay balance, separately from settlement, deposit and collection source',()=>{
  const payment=amount=>({kind:'payment',amount});
  const state={orders:[
    stay('short',{transactions:[payment(5000),{kind:'deposit_in',amount:2000}],collection:'channel'}),
    stay('over',{transactions:[payment(9000)]}),
    stay('ar',{arMoves:[{amount:7000}]}),
    stay('box',{inventoryStatus:'boxed',transactions:[payment(1000)]}),
    stay('credit',{transactions:[payment(5500)],folioTransfers:[{amount:1500}]}),
    stay('refund',{transactions:[payment(7000),{kind:'refund',amount:2000}]})
  ]};
  for(const [cash,label,ids] of [['unpaid','Outstanding',['short','refund']],['paid','Balanced',['ar','credit']],
    ['overpaid','Overpaid',['over','box']]]){
    assert.deepEqual(matches(state,{cash}),ids);
    for(const o of state.orders.filter(o=>ids.includes(o.id)))assert.equal(renderColumn('cash',{stays:[o]},context),label);
  }
  const group={stays:state.orders};
  assert.equal(renderColumn('cash',group,context),'Outstanding / Overpaid / Balanced');
  assert.equal(renderColumn('settlement',group,context),'folioOpen');
  assert.equal(renderColumn('cash',group,{propertyId}),'—');
  assert.equal(renderColumn('cash',group,{...context,folio:()=>({due:NaN})}),'—');
  assert.equal(renderColumn('collection',{stays:[stay('x',{collection:'<unknown>'})]},context),'—');
});

test('mixed stays use distinct localized labels without exposing a different property',()=>{
  const group={id:'TEST-multi',parent:true,stays:[stay('base'),stay('hour',{hourly:{hours:2},
    collection:'channel',finalCharge:0})]};
  const cases={
    zh:['入住类型','收银状态','收取方式','正常入住 / 钟点房','未收齐 / 账目已平','酒店收款 / 渠道收款'],
    en:['Stay type','Payment status','Payment collected by','Regular / Hourly','Outstanding / Balanced','Hotel collects / Channel collects'],
    ms:['Jenis penginapan','Status bayaran','Kutipan bayaran','Biasa / Mengikut jam','Belum dibayar penuh / Seimbang','Hotel kutip / Saluran kutip']
  };
  for(const [lang,expected] of Object.entries(cases)){
    const table=renderOrderTable([group],newColumns,{...context,lang});
    for(const label of expected)assert(table.includes(label),label);
  }
  for(const id of newColumns)assert.equal(renderColumn(id,{stays:[stay('other',{propertyId:other})]},context),'—');
});
