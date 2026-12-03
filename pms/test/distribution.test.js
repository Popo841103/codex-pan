import assert from 'node:assert/strict';
import {test} from 'node:test';
import {
  calendarExportUrl, distributionCatalog, distributionWords,
  readDistributionDraft, saveDistributionDraft, validateCalendarImport,
} from '../web/distribution-ui.js';
import {navigation} from '../web/workspace-ui.js';

test('Channels exposes Booking Engine, Payments and iCal in all PMS languages', () => {
  for (const locale of ['zh','en','ms']) {
    const words = distributionWords[locale];
    for (const key of ['noImports','noExports','noRates','noFees','unconnected','urlHint']) {
      assert.ok(words[key], `${locale}: ${key}`);
    }
    for (const view of ['bookingEngineSetup','bookingPayments','icalWorkspace']) {
      const menu = navigation(view, key => words[key] || key);
      assert.match(menu.main,/data-view="channels" class="active"/);
      assert.ok(menu.side.includes(`data-view="${view}" class="active" aria-current="page"`));
      assert.ok(menu.side.includes(words[view]));
    }
  }
  assert.equal(distributionWords.zh.bookingEngineSetup,'预订引擎');
  assert.equal(distributionWords.en.noImports,'No import links yet.');
  assert.equal(distributionWords.ms.noExports,'Tiada pautan eksport lagi.');
});

test('distribution drafts are isolated by property and signed-in user', () => {
  const values = new Map();
  const storage = {getItem:key => values.get(key),setItem:(key,value) => values.set(key,value)};
  saveDistributionDraft(storage,'test-user','TEST-A',draft => {
    draft.prices.room = 10000;
    draft.seo.bookingEngineSetup = '<script>testFixture()</script>';
  });
  saveDistributionDraft(storage,'test-user','TEST-A',draft => { draft.compare = {enabled:true,multiplier:1.3}; });
  assert.deepEqual(readDistributionDraft(storage,'test-user','TEST-A').prices,{room:10000});
  assert.equal(readDistributionDraft(storage,'test-user','TEST-A').seo.bookingEngineSetup,'<script>testFixture()</script>');
  assert.deepEqual(readDistributionDraft(storage,'test-user','TEST-B').prices,{});
  assert.deepEqual(readDistributionDraft(storage,'test-other','TEST-A').seo,{});
});

test('iCal accepts only eligible property rooms, active configured sources and synthetic HTTPS URLs', () => {
  const type = {id:'type',propertyId:'TEST-A'};
  const room = {id:'room',propertyId:'TEST-A',roomTypeId:type.id,productId:'room'};
  const scoped = distributionCatalog({
    roomTypes:[type,{id:'archived',propertyId:'TEST-A',archived:true}],
    ratePlans:[{code:'A',propertyId:'TEST-A'},{code:'B',propertyId:'TEST-B'}],
    resources:[room,{...room,id:'other-property',propertyId:'TEST-B'},{...room,id:'archived',archived:true},
      {...room,id:'retired-type',roomTypeId:'archived'},{...room,id:'bed',productId:'bed'}],
  },'TEST-A');
  assert.deepEqual(scoped.types,[type]);
  assert.deepEqual(scoped.rooms,[room]);
  assert.deepEqual(scoped.plans.map(plan => plan.code),['A']);
  const sources = [{sourceId:'traveloka',active:true},{sourceId:'other',active:false}];
  const draft = {roomId:room.id,sourceId:'traveloka',url:'https://calendar.example/synthetic.ics'};
  assert.deepEqual(validateCalendarImport(draft,scoped.rooms,sources,[]),draft);
  for (const patch of [{roomId:'other-property'},{sourceId:'other'},{sourceId:''}]) {
    assert.throws(() => validateCalendarImport({...draft,...patch},scoped.rooms,sources,[]),/invalid/);
  }
  for (const url of ['javascript:void(0)','http://calendar.test/x','https://calendar.test/?x',
    'https://calendar.test/#x','https://calendar.test/#','https://login@calendar.test/x',
    'https://calendar.test.invalid/x','https://calendar.invalid/x','x']) {
    assert.throws(() => validateCalendarImport({...draft,url},scoped.rooms,sources,[]),/urlHint/);
  }
  assert.throws(() => validateCalendarImport(draft,scoped.rooms,sources,[draft]),/duplicate/);
  assert.equal(calendarExportUrl('TEST-A','room/1','https://pms.jovianhome.com'),
    'https://pms.jovianhome.com/web/test-ical/TEST-A/room%2F1.ics');
});
