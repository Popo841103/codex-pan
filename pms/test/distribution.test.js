import {randomUUID} from 'node:crypto';
import {mkdtempSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {Store} from '../server/store.js';
import {makeServer} from '../server/http.js';
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {
  calendarExportUrl, distributionCatalog, distributionWords, emptyDistributionDraft,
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

test('an old local screen cannot overwrite a newer site setting or a damaged draft', () => {
  let raw;
  const storage = {getItem:()=>raw,setItem:(_,value)=>{raw=value;}};
  const read = ()=>readDistributionDraft(storage,'user','TEST-KL');
  const previous = read();
  const save = (site,expected)=>saveDistributionDraft(storage,'user','TEST-KL',draft=>{
    draft.sites[site]={enabled:true};
  },expected);
  save('bookingEngineSetup',previous);
  const current = raw;
  assert.throws(()=>save('chinese',previous),/conflict/);
  assert.equal(raw,current);
  save('chinese',read());
  assert.deepEqual(Object.keys(read().sites),['bookingEngineSetup','chinese']);
  for(const value of ['{','null','[]','{"sites":[]}','{"fees":{}}']){
    raw=value;
    assert.throws(()=>save('red',previous));
    assert.equal(raw,value);
  }
  const unreadable={getItem(){throw Error('unavailable')},setItem(){raw='overwritten'}};
  assert.throws(()=>saveDistributionDraft(unreadable,'user','TEST-KL',()=>{}));
  assert.notEqual(raw,'overwritten');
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

test('shared drafts survive a restart and enforce account, property, revision and calendar scope', async t => {
  const directory = mkdtempSync(join(tmpdir(), 'pms-drafts-'));
  const dbPath = join(directory, 'test.sqlite');
  let store = new Store(dbPath);
  let server;
  t.after(async () => {
    if (server?.listening) await new Promise(resolve => server.close(resolve));
    store.close();
    rmSync(directory,{recursive:true,force:true});
  });
  store.seedTestProperties();
  const credentials = username => ({username,password:randomUUID()});
  const alice = credentials('draft-alice'), bob = credentials('draft-bob');
  const viewer = credentials('draft-viewer');
  const user = store.createUser({...alice,role:'admin',propertyIds:['TEST-KL','TEST-PG']});
  store.createUser({...bob,role:'admin',propertyIds:['TEST-KL']});
  store.createUser({...viewer,role:'viewer',propertyIds:['TEST-KL']});

  const before = store.read(user);
  const room = distributionCatalog(before,'TEST-KL').rooms[0];
  const otherRoom = distributionCatalog(before,'TEST-PG').rooms[0];
  store.command(user,{key:randomUUID(),expectedRevision:before.revisions['TEST-KL'],command:{
    propertyId:'TEST-KL',type:'channel_source_save',sourceId:'traveloka',name:'Fixture source',active:true,reason:'Synthetic fixture',
  }});
  const propertyRevision = store.read(user).revisions['TEST-KL'];

  let base;
  async function listen() {
    server = makeServer(store);
    await new Promise(resolve => server.listen(0,'127.0.0.1',resolve));
    base = 'http://127.0.0.1:' + server.address().port;
  }
  const getUrl = id => '/api/distribution-draft?' + new URLSearchParams({propertyId:id});
  async function login(account) {
    const response = await fetch(base+'/api/login',{method:'POST',
      headers:{Origin:base,'Content-Type':'application/json'},body:JSON.stringify(account)});
    assert.equal(response.status,200);
    const {csrf} = await response.json();
    const cookie = response.headers.get('set-cookie').split(';')[0];
    return (id, input, withCsrf=true) => fetch(base+getUrl(id),{
      method:input ? 'POST' : 'GET',
      headers:{Cookie:cookie,Origin:base,'Content-Type':'application/json',...(withCsrf ? {'X-CSRF-Token':csrf} : {})},
      body:input ? JSON.stringify(input) : undefined,
    });
  }

  await listen();
  const firstSession = await login(alice);
  const secondSession = await login(alice);
  const otherAccount = await login(bob);
  const readOnly = await login(viewer);
  const empty = {revision:0,draft:emptyDistributionDraft()};
  const fresh = await firstSession('TEST-KL');
  assert.equal(fresh.headers.get('cache-control'),'no-store');
  assert.deepEqual(await fresh.json(),empty);
  assert.equal((await fetch(base+getUrl('TEST-KL'))).status,401);

  const draft = emptyDistributionDraft();
  draft.sites.bookingEngineSetup = {enabled:true,builder:{title:'测试 draf',
    desktop:'data:image/png;base64,'+'A'.repeat(40000)}};
  draft.prices[room.roomTypeId] = 12900;
  draft.imports = [{id:randomUUID(),roomId:room.id,sourceId:'traveloka',url:'https://calendar.example/room.ics'}];
  draft.exports = [{id:randomUUID(),roomId:room.id}];
  const save = {revision:0,draft};

  assert.equal((await firstSession('TEST-KL',save,false)).status,403);
  assert.equal((await readOnly('TEST-KL',save)).status,403);
  assert.equal((await otherAccount('TEST-PG')).status,403);
  assert.equal((await otherAccount('TEST-PG',save)).status,403);
  for (const patch of [{roomId:otherRoom.id},{url:'https://calendar.invalid/room.ics'},{sourceId:'unconfigured'}]) {
    const changed = {...draft,imports:[{...draft.imports[0],...patch}]};
    assert.equal((await firstSession('TEST-KL',{revision:0,draft:changed})).status,400);
  }
  assert.equal((await firstSession('TEST-KL',{revision:0,draft:{
    ...draft,exports:[{...draft.exports[0],roomId:otherRoom.id}],
  }})).status,400);
  assert.deepEqual(await (await firstSession('TEST-KL')).json(),empty);

  const saved = await firstSession('TEST-KL',save);
  assert.equal(saved.status,200);
  assert.deepEqual(await saved.json(),{revision:1,draft});
  assert.deepEqual(await (await secondSession('TEST-KL')).json(),{revision:1,draft});
  assert.equal((await secondSession('TEST-KL',save)).status,409);
  assert.deepEqual(await (await firstSession('TEST-PG')).json(),empty);
  assert.deepEqual(await (await otherAccount('TEST-KL')).json(),empty);
  assert.deepEqual(await (await readOnly('TEST-KL')).json(),empty);
  assert.equal(store.read(user).revisions['TEST-KL'],propertyRevision);

  await new Promise(resolve => server.close(resolve));
  store.close();
  store = new Store(dbPath);
  await listen();
  const newBrowser = await login(alice);
  assert.deepEqual(await (await newBrowser('TEST-KL')).json(),{revision:1,draft});
  assert.equal((await newBrowser('TEST-KL',{revision:1,draft:{...draft,imports:[]}})).status,200);
  assert.deepEqual((await (await newBrowser('TEST-KL')).json()).draft.imports,[]);
  store.db.prepare('DELETE FROM user_properties WHERE user_id=? AND property_id=?').run(user.id,'TEST-KL');
  assert.equal((await newBrowser('TEST-KL')).status,403);
  assert.equal((await newBrowser('TEST-KL',{revision:2,draft})).status,403);
});
