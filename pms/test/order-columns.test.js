import test from 'node:test';import assert from 'node:assert/strict';import {normalizeColumns,columnLabel,renderColumn,preferenceKey} from '../web/order-columns.js';

test('legacy column preferences survive unchanged and new fields are opt-in per user and property',async()=>{
  const {loadColumns,saveColumns,defaultColumns}=await import('../web/order-columns.js');
  const values=new Map(),storage={getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v)};
  const legacy=['arrival','guest','charge','status','netExtras','settlement'];
  const key='jovian-order-columns:'+JSON.stringify(['TEST-user','TEST-KL']);
  values.set(key,JSON.stringify(legacy));
  values.set(preferenceKey('TEST-user','TEST-PG'),JSON.stringify(['source','guest']));
  assert.deepEqual(loadColumns(storage,'TEST-user','TEST-KL'),legacy);
  assert.equal(values.get(key),JSON.stringify(legacy));
  assert.deepEqual(loadColumns(storage,'TEST-second','TEST-KL'),defaultColumns);
  saveColumns(storage,'TEST-user','TEST-KL',[...legacy,'roomType','roomGroup','ratePlan','bundle']);
  assert.deepEqual(loadColumns(storage,'TEST-user','TEST-KL'),[...legacy,'roomType','roomGroup','ratePlan','bundle']);
  assert.deepEqual(loadColumns(storage,'TEST-user','TEST-PG'),['source','guest']);
  assert.deepEqual(loadColumns(storage,'TEST-second','TEST-KL'),defaultColumns);
});

test('room and plan labels are scoped to the selected property and match calendar grouping',()=>{
  const context={lang:'zh',propertyId:'KL',
    roomTypes:[
      {propertyId:'PG',id:'t',names:{zh:'other'}},
      {propertyId:'KL',id:'t',names:{zh:'床位 <A>',en:'Bed A',ms:'Katil A'},defaultRatePlanCode:'base'}
    ],
    resources:[
      {propertyId:'PG',id:'bed',roomId:'other',label:'other'},
      {propertyId:'KL',id:'bed',roomId:'physical',label:'A1',roomTypeId:'t',productId:'bed'}
    ],
    ratePlans:[
      {propertyId:'PG',code:'base',name:'other'},
      {propertyId:'KL',code:'base',name:'A & B',archived:true}
    ],
    roomGroups:[{roomIds:['physical'],name:'North <room>'},{roomIds:['other'],name:'other'}]
  };
  const stay={propertyId:'KL',resourceId:'bed',group:'same-room',ratePlanCode:'base'};
  const group={stays:[stay]};
  const before=structuredClone({group,context});
  assert.deepEqual(normalizeColumns(['roomType','bundle','ratePlan','roomGroup']),['roomType','bundle','ratePlan','roomGroup']);
  assert.equal(renderColumn('allocation',group,context),'A1');
  assert.equal(renderColumn('roomType',group,context),'床位 &lt;A&gt;');
  assert.equal(renderColumn('roomType',group,{...context,lang:'ms'}),'Katil A');
  assert.equal(renderColumn('roomGroup',group,context),'North &lt;room&gt;');
  assert.equal(renderColumn('ratePlan',group,context),'A &amp; B');
  assert.equal(renderColumn('bundle',group,context),'否');
  assert.deepEqual({group,context},before);
  for(const id of ['roomType','bundle','ratePlan','roomGroup']){
    assert.equal(renderColumn(id,{stays:[{...stay,propertyId:'PG'}]},context),'—');
    for(const lang of ['en','ms','zh'])assert.notEqual(columnLabel(id,lang),id);
  }
  const unknown={stays:[{...stay,ratePlanCode:null}]};
  assert.equal(renderColumn('ratePlan',unknown,context),'—');
  assert.equal(renderColumn('roomGroup',{stays:[{...stay,resourceId:null}]},context),'—');
});

test('mixed stays keep their distinct bundle flags and only show a stored hourly plan',()=>{
  const group={stays:[
    {propertyId:'KL',productId:'suite',hourly:{name:'<day>'}},
    {propertyId:'KL',productId:'room',ratePlanCode:'unknown'}
  ]};
  assert.equal(renderColumn('bundle',group,{lang:'en',propertyId:'KL'}),'Yes / No');
  assert.equal(renderColumn('bundle',group,{lang:'ms',propertyId:'KL'}),'Ya / Tidak');
  assert.equal(renderColumn('ratePlan',group,{propertyId:'KL'}),'&lt;day&gt; / —');
});
test('preferences discard unknown and repeated columns and recover an empty selection',()=>{assert.deepEqual(normalizeColumns(['email','bad','email','guest']),['email','guest']);assert(normalizeColumns([]).includes('guest'));assert(normalizeColumns('{bad').includes('guest'));});
test('contact values are escaped and property preference keys do not collide',()=>{assert.equal(renderColumn('guest',{guest:'<img>',stays:[]}), '&lt;img&gt;');assert.notEqual(preferenceKey('a-b','c'),preferenceKey('a','b-c'));assert.equal(columnLabel('email','ms'),'E-mel');});
test('multi-room totals count each child and retain independent deposits',()=>{const g={stays:[{adults:2,children:1,infants:0},{adults:1,children:0,infants:1}]};assert.equal(renderColumn('guests',g),'5');assert.equal(renderColumn('deposit',g,{folio:()=>({deposit:2500}),currency:n=>String(n)}),'5000');});

test('rendered table selects columns and safely distinguishes parent and child actions',async()=>{const {renderOrderTable}=await import('../web/order-columns.js');const html=renderOrderTable([{id:'parent"<',guest:'<TEST>',parent:true,stays:[]},{id:'child',guest:'B',stays:[]}],['guest'],{lang:'zh',t:k=>k});assert.match(html,/联系人/);assert.match(html,/data-open-reservation="parent&quot;/);assert.match(html,/data-open-stay="child"/);assert.doesNotMatch(html,/<TEST>/);assert.match(renderOrderTable([],['guest']),/<tbody><\/tbody>/);});

test('multi-stay demographic columns and unit nights sum independent stays',()=>{const group={stays:[{start:'2027-01-30',end:'2027-02-02',adults:2,children:1,infants:1},{start:'2027-02-01',end:'2027-02-02',adults:1,children:0,infants:0}]};assert.equal(renderColumn('adults',group),'3');assert.equal(renderColumn('children',group),'1');assert.equal(renderColumn('infants',group),'1');assert.equal(renderColumn('unitNights',group),'4');});

test('original room charges and signed extras stay independent of cancellation and deposits',()=>{const g={stays:[{start:'2027-01-01',end:'2027-01-03',nightlyRates:[{amount:10000},{amount:12000}],finalCharge:5000,extraCharges:[{kind:'charge',quantity:2,unitAmount:1000},{kind:'discount',quantity:1,unitAmount:500}],transactions:[{kind:'deposit_in',amount:9000}]},{start:'2027-01-02',end:'2027-01-03',nightly:8000}]};assert.equal(renderColumn('originalRoomCharge',g),'30000');assert.equal(renderColumn('netExtras',g),'1500');});

test('settlement groups use explicit closure and preserve partial multi-room status',async()=>{const {settlementStatus}=await import('../web/order-columns.js');assert.equal(settlementStatus({stays:[{folioClosed:false,due:0},{folioClosed:true}]}),'folioPartial');assert.equal(settlementStatus({stays:[{due:0}]}),'folioOpen');assert.equal(settlementStatus({stays:[{folioClosed:true},{folioClosed:true}]}),'folioClosed');assert.equal(renderColumn('settlement',{stays:[{folioClosed:true},{}]},{t:k=>k}),'folioPartial');});
