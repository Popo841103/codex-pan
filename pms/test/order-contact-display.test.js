import test from 'node:test';
import assert from 'node:assert/strict';
import {seed,apply} from '../src/demo-store.js';
import {filterOrders} from '../src/order-filters.js';
import {renderColumn} from '../web/order-columns.js';
import {countryOptions,languageOptions} from '../web/guest-locales.js';

const propertyId='TEST-KL',day='2027-03-10',ctx={propertyId,lang:'en'};
const stay={productId:'room',roomTypeId:'TEST-KL-legacy-room-any',gender:'any',start:day,end:'2027-03-12',
  occupants:[{name:'TEST',gender:'any'}],nightly:10000};
const actor={propertyId,date:day,at:day+'T09:00:00Z'};
const initial=apply(seed(),{...actor,type:'create_reservation',id:'test-parent',guest:'OLD',bookingKind:'individual',
  country:'MY',guestLanguage:'ms',phone:'+60 (12) 345-6789',email:'old@example.test',source:'direct',autoAssign:false,
  mode:'reserve',stays:[stay,stay]});
const current=apply(initial,{...actor,type:'edit',id:'test-change',orderId:initial.orders[0].id,
  guest:'NEW <A>',phone:'+60 12-900 1234',email:'updated@example.test',country:'ID',guestLanguage:'id',source:'direct',
  start:stay.start,end:stay.end,nightly:stay.nightly});
const group={...current.reservations[0],parent:true,stays:current.orders};

test('an amended contact is visible on the right stay, while the original parent record stays unchanged',()=>{
  const before=structuredClone(current);
  assert.equal(renderColumn('guest',group,ctx),'NEW &lt;A&gt; / OLD');
  assert.equal(renderColumn('guest',{...group,stays:[group.stays[0]]},ctx),'NEW &lt;A&gt;');
  assert.equal(renderColumn('guest',{...group,stays:[group.stays[0],group.stays[0]]},ctx),'NEW &lt;A&gt;');
  assert.equal(renderColumn('email',group,ctx),'updated@example.test / old@example.test');
  assert.deepEqual(current,before);
  assert.equal(current.reservations[0].guest,'OLD');
});

test('contact columns use visible stays only and do not fall back to hidden or other-property names',()=>{
  const other={...group.stays[1],propertyId:'TEST-PG'};
  const limited={...group,partialScope:true,stays:[group.stays[0],other]};
  const expected={guest:'NEW &lt;A&gt;',country:'Indonesia',guestLanguage:'Indonesian',
     email:'updated@example.test',phone:'+60 12-900 1234'};
  for(const [key,value] of Object.entries(expected)){
    assert.equal(renderColumn(key,limited,ctx),value);
    assert.equal(renderColumn(key,{...limited,stays:[other]},ctx),'—');
    assert.equal(renderColumn(key,{...limited,stays:[]},ctx),'—');
  }
  assert.equal(renderColumn('guest',{...group,stays:[{propertyId,guest:' '}]},ctx),'—');
});

test('country and preferred language come from distinct directories and historical text is preserved',()=>{
  const values=(column,lang,entries)=>renderColumn(column,{stays:entries.map(v=>({propertyId,[column]:v}))},{propertyId,lang});
  for(const lang of ['en','zh','ms']){
    for(const [key,fn,codes] of [['country',countryOptions,['MY','ID','CN']],['guestLanguage',languageOptions,['ms','id','yue','zh-Hant']]]){
      const rows=fn(lang);
      const names=codes.map(code=>rows.find(x=>x.value===code).label);
      assert.equal(values(key,lang,codes.map(code=>code.toLowerCase())),names.join(' / '));
      assert.equal(values(key,lang,[codes[0],codes[0],' ','<legacy>']),names[0]+' / — / &lt;legacy&gt;');
    }
  }
});

test('formatted phone searches return only matching local stays without changing order or filters',()=>{
  const state={...current,orders:[...current.orders,{...current.orders[0],propertyId:'TEST-PG',id:'other'}]};
  const before=structuredClone(state),matches=query=>filterOrders(state,propertyId,day,{query}).map(o=>o.id);
  for(const q of ['new <a>','UPDATED@EXAMPLE.TEST','+60129001234','12 (900) 1234','900-12']){
    assert.deepEqual(matches(q),[group.stays[0].id],q);
  }
  assert.deepEqual(matches('123456789'),[group.stays[1].id]);
  assert.deepEqual(matches('X900-12'),[]);
  assert.deepEqual(matches('()'),[]);
  assert.deepEqual(filterOrders(state,propertyId,day,{query:'9001234',status:'cancelled'}),[]);
  assert.deepEqual(state,before);
});
