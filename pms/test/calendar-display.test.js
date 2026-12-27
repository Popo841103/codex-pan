import test from 'node:test';
import assert from 'node:assert/strict';
import {seed,apply} from '../src/demo-store.js';
import {dailyStayPage,roomDisplayOrder,stayDisplayName} from '../web/workspace-ui.js';

const propertyId='TEST-KL',date='2028-02-29';
const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const render=(state,options={})=>dailyStayPage({state,propertyId,date,escape:esc,lang:'en',...options});
const ids=html=>Array.from(html.matchAll(/data-daily-unit="([^"]+)"/g),m=>m[1]);
const order=(s,mode)=>[...s.resources].sort(roomDisplayOrder(s,propertyId,mode)).map(r=>r.id);

test('display order keeps physical rooms together across types and sorts room and bed numbers naturally',()=>{
  const state={properties:[{id:propertyId}],roomTypes:[],physicalRooms:[
    {id:'one',label:'A10',propertyId:'OTHER'},{id:'one',label:'A2',propertyId},{id:'two',label:'A10',propertyId}],
    resources:[
      {id:'c',roomTypeId:'T2',roomId:'one',label:'Bed 10'},
      {id:'b',roomTypeId:'T1',roomId:'two',label:'Bed 1'},
      {id:'a',roomTypeId:'T1',roomId:'one',label:'Bed 2'}
    ]};
  const before=structuredClone(state);
  assert.deepEqual(order(state,'room'),['a','c','b']);
  assert.deepEqual(order(state,'product'),['a','b','c']);
  assert.deepEqual(state,before);
});

test('standalone sale units without a physical-room record sort by visible room label, not their internal IDs',()=>{
  const state={properties:[{id:propertyId}],resources:[{id:'a',label:'Suite 10'},{id:'b',label:'Suite 2'}]};
  assert.deepEqual(order(state,'room'),['b','a']);
});

test('display modes group cards independently, honour property rankings and never change inventory',()=>{
  const state=seed();
  const [first,second]=['TEST-KL-R1','TEST-KL-R2'];
  const type=id=>state.resources.find(r=>r.id===id).roomTypeId;
  const bedType=type('TEST-KL-B1');
  state.properties.find(p=>p.id===propertyId).displayPreferences={
    roomTypeOrder:[bedType,type(first)],roomOrder:[second,first],
    groups:[{id:'east',name:'East',roomIds:[first,'TEST-KL-D1']},{id:'west',name:'West',roomIds:[second]}],
    groupOrder:['east','west']
  };
  state.properties.find(p=>p.id!==propertyId).displayPreferences={roomOrder:[first,second],groupOrder:['west','east']};
  const before=structuredClone(state);
  const products=ids(render(state)),rooms=ids(render(state,{dailyGroup:'room'}));
  const groups=ids(render(state,{dailyGroup:'group'}));
  assert.equal(type(products[0]),bedType);
  assert.deepEqual(rooms.slice(0,2),[second,first]);
  assert.deepEqual(groups.slice(0,8),[first,...Array.from({length:6},(_,i)=>'TEST-KL-B'+(i+1)),second]);
  assert.deepEqual(ids(render(state,{dailyGroup:'group',roomGroup:'east'})),groups.slice(0,7));
  assert.deepEqual(ids(render(state,{dailyGroup:'unknown'})),products);
  assert.deepEqual(state,before);
});

test('daily list uses only the first available occupant on request and supports escaped name lookup in all languages',()=>{
  const state=apply(seed(),{type:'create',id:'SYNTHETIC',propertyId,date,guest:'TEST Contact',productId:'room',
    gender:'any',start:date,end:'2028-03-02',nightly:1234,resourceId:'TEST-KL-R1',at:date+'T00:00:00Z'});
  const order=state.orders[0];
  order.occupants=[{name:'  '},{name:'  <TEST Guest>  '},{name:'Additional guest'}];
  state.orders.push({...order,propertyId:'OTHER',occupants:[{name:'Outside'}]});
  assert.equal(stayDisplayName(order),'TEST Contact');
  assert.equal(stayDisplayName(order,true),'<TEST Guest>');
  assert.equal(stayDisplayName({...order,occupants:[{name:''}]},true),'TEST Contact');
  const before=structuredClone(state);
  for(const lang of ['zh','en','ms']){
    const plain=render(state,{lang});
    assert.match(plain,/data-cal-tool="display"/);
    assert.match(plain,/TEST Contact/);
    assert.doesNotMatch(plain,/TEST Guest|Additional guest|Outside/);
    assert.doesNotMatch(render(state,{lang,query:'test guest'}),/data-open-stay=/);
    for(const query of ['test guest','contact']){
      const html=render(state,{lang,query,showOccupant:true});
      assert.match(html,/&lt;TEST Guest&gt;/);
      assert.doesNotMatch(html,/<TEST Guest>|TEST Contact|Additional guest|Outside/);
    }
  }
  order.status='checked_in';
  assert.match(render(state,{date:'2028-03-03',showOccupant:true}),/&lt;TEST Guest&gt;/);
  order.status='confirmed';
  assert.deepEqual(state,before);
});
