import test from 'node:test';
import assert from 'node:assert/strict';
import {navigation,shellWords,directorySettingPage} from '../web/workspace-ui.js';

const settings=['resourcesSettings','ratePlans','hourlySettings','bundles','mealSettings','itemSettings','roomGroupSettings','sortSettings','operationsDisplay','promoCodes'];
test('accommodation settings keep their own navigation state and respect integration visibility',()=>{
  for(const lang of ['zh','en','ms']){
    const t=key=>shellWords[lang][key]||key;
    for(const view of settings){
      const menu=navigation(view,t);
      assert.match(menu.main,/data-view="resourcesSettings" class="active"/);
      assert.match(menu.side,new RegExp('data-view="'+view+'" class="active" aria-current="page"'));
      assert.deepEqual([...menu.side.matchAll(/data-view="([^"]+)"/g)].slice(0,settings.length).map(m=>m[1]),settings);
      assert.doesNotMatch(menu.side,/data-view="nobedsSync"/);
      assert.ok(menu.side.includes('data-view="selfCheckinSettings"'));
      for(const key of ['hourlySettings','mealSettings','itemSettings','roomGroupSettings','sortSettings','frontDeskSettings','selfCheckinSettings']){
        assert.notEqual(t(key),key);
        assert.ok(menu.side.includes(t(key)));
      }
    }
  }
});
test('scoped setting pages show the corresponding directory only and never expose customer history',()=>{
  const state={properties:[{id:'A'}],orders:[{propertyId:'A',guest:'EXCLUDED-GUEST'}],roomTypes:[],directoryHistory:[
    {propertyId:'A',kind:'item',entryId:'a',name:'TEST-ITEM',unitAmount:1499},
    {propertyId:'A',kind:'customer',entryId:'b',name:'EXCLUDED-CUSTOMER'},
    {propertyId:'B',kind:'item',entryId:'c',name:'EXCLUDED-PROPERTY',unitAmount:999}
  ],customerTagHistory:[{propertyId:'A',orderId:'EXCLUDED-TAG'}]};
  for(const [view,kinds] of Object.entries({hourlySettings:['hourly'],mealSettings:['mealCategory','meal'],itemSettings:['item']})){
    const opts={view,state,propertyId:'A',lang:'zh',t:key=>shellWords.zh[key],escape:s=>String(s??'')};
    const page=directorySettingPage({...opts,admin:true});
    assert.deepEqual([...page.matchAll(/data-directory-save="([^"]+)"/g)].map(m=>m[1]),kinds);
    assert.doesNotMatch(page,/EXCLUDED|data-customer-tag|undefined/);
    if(view==='itemSettings')assert.match(page,/TEST-ITEM · MYR 14.99/);
    else assert.doesNotMatch(page,/TEST-ITEM/);
    const reader=directorySettingPage({...opts,admin:false});
    assert.doesNotMatch(reader,/EXCLUDED|data-directory-save|<form|data-customer-tag/);
    if(view==='itemSettings')assert.match(reader,/TEST-ITEM/);
  }
});
