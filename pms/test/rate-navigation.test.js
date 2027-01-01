import test from 'node:test';import assert from 'node:assert/strict';import {navigation} from '../web/workspace-ui.js';
test('rate inventory belongs to rooms navigation and exposes its own current page',()=>{const n=navigation('rates',k=>k);assert(n.side.includes('data-view="rates"'));assert.match(n.side,/data-view="rates"[^>]*aria-current="page"/);assert.match(n.main,/data-view="calendar" class="active"/);});
test('the Rooms shortcut can land on Single day without redirecting the explicit Calendar or Rates pages',()=>{
  for(const view of ['rates','calendar','dailyStays']){
    const {main,side}=navigation(view,k=>k,false,'dailyStays');
    assert.match(main,/data-view="dailyStays" class="active"/);
    assert.match(side,/data-view="calendar"/);
    if(view==='dailyStays')assert.match(side,/data-view="calendar"[^>]*aria-current="page"/);
    assert.match(side,/data-view="rates"/);
  }
  const invalid=navigation('calendar',k=>k,false,'orders');
  assert.match(invalid.main,/data-view="calendar" class="active"/);
});
