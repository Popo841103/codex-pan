// Run with the path to jsdom/lib/api.js. The read surface below never opens a socket.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {Store} from '../server/store.js';

if(!process.argv[2])throw Error('Supply the jsdom module path.');
const {JSDOM,VirtualConsole}=await import(pathToFileURL(process.argv[2]).href);
const store=new Store(':memory:');
store.seedTestProperties();
const propertyId='TEST-KL',room=propertyId+'-legacy-room-any',bed=propertyId+'-legacy-bed-female';
const person=role=>store.createUser({username:'TEST-'+role,password:randomUUID(),role,propertyIds:[propertyId]});
const admin=person('admin'),staff=person('viewer');
const read=()=>store.read(staff);
const write=(type,fields)=>store.command(admin,{key:randomUUID(),expectedRevision:store.read(admin).revisions[propertyId],
  command:{propertyId,type,...fields}});
for(const [code,options] of [['BASE',{}],['DER',{parentCode:'BASE',adjustmentMode:'percent',adjustment:1000}]]){
  write('rate_plan_save',{code,name:code,roomTypeIds:[room,bed],...options});
}
write('rates_bulk_update',{targets:[{roomTypeId:room,planCode:'BASE',amount:12345},{roomTypeId:bed,planCode:'BASE',amount:4920}],
  sale:'closed',weekdays:[1,3,5],ranges:[{from:'2028-03-01',to:'2028-03-03'},{from:'2028-03-03',to:'2028-03-08'}]});
write('rate_plan_save',{code:'SOLO',name:'Single type',roomTypeIds:[room]});
const permissions={
  rate_plan_save:'#rate-plan-form',
  rate_plan_archive:'#rate-archive-form',
  rates_bulk_update:'#rate-bulk-form'
};
const errors=[],realFetch=global.fetch;
let showLegacy=false;
const dom=new JSDOM(readFileSync(new URL('../web/index.html',import.meta.url),'utf8'),{
  url:'https://test.invalid/web/',runScripts:'outside-only',virtualConsole:new VirtualConsole().on('jsdomError',e=>errors.push(e))
});
dom.window.HTMLDialogElement.prototype.showModal=function(){this.setAttribute('open','');};
dom.window.HTMLDialogElement.prototype.close=function(){this.removeAttribute('open');};
dom.window.confirm=()=>true;
for(const key of ['window','document','FormData','localStorage'])global[key]=dom.window[key];
global.fetch=async path=>{
  const response=value=>({status:200,ok:true,json:async()=>value});
  if(path==='/api/mode')return response({mode:'shared-development'});
  if(path==='/api/session')return response({user:store.publicUser(staff)});
  if(path==='/api/state'){
    const state=read();
    if(showLegacy){
      const sample=state.rateChanges.find(r=>r.after.roomTypeId===room);
      const legacy=structuredClone(sample);
      legacy.after.date='2028-02-30';
      if(legacy.before)legacy.before.date=legacy.after.date;
      legacy.at='2028-02-30T16:00:00Z';
      legacy.batchId='TEST-legacy-invalid';
      state.rateChanges.push(legacy);
    }
    return response(state);
  }
  if(path==='/api/notifications')return response({items:[],unread:0});
  throw Error('Unexpected local request: '+path);
};
const $=selector=>{const e=document.querySelector(selector);assert(e,selector);return e;};
const change=(el,value)=>{
  el.value=value;
  el.dispatchEvent(new dom.window.Event('change',{bubbles:true}));
};
const interactive=selector=>[...document.querySelectorAll(selector)].filter(el=>!el.closest('[hidden]')&&!el.matches(':disabled'));
const failures=[];
function check(ok,message){if(!ok)failures.push(message);}
function verifyGrid(root,roomName,limited){
  const grid=$(root+' .rate-calendar');
  assert.equal(!!grid.querySelector('[data-rate-type="'+bed+'"]'),!limited);
  for(const [code,amount] of [['BASE','123.45'],['DER','135.80']]){
    const row=$(root+' .rate-calendar [data-rate-type="'+room+'"][data-rate-plan="'+code+'"]');
    assert(row.cells[0].textContent.startsWith(roomName));
    assert(row.querySelector('[data-rate-cell="2028-03-01"] strong').textContent.includes(amount));
  }
}
const rows=()=>[...document.querySelectorAll('[data-rate-history-row]')];
try{
  await import('../web/app.js');
  $('[data-property="TEST-KL"]').click();
  for(const action of ['viewer',...Object.keys(permissions)]){
    const limited=action!=='viewer';
    if(limited){
      const role=write('role_save',{name:action,actions:[action],roomTypeIds:[room]});
      write('member_save',{username:staff.username,propertyRoles:{[propertyId]:role.id}});
      await $('#refresh').onclick();
    }
    const before=store.read(admin);
    for(const [lang,name] of [['zh',/房间/],['en',/Room/],['ms',/Bilik/]]){
      const label=action+' / '+lang+' ';
      change($('#language'),lang);
      $('#global-nav [data-view=calendar]').click();
      $('#nav [data-view=rateHistory]').click();
      assert.equal(rows().length,limited?2:4);
      const roomName=rows().find(row=>row.textContent.includes('123.45')).cells[0].textContent;
      assert.match(roomName,name);
      $('#nav [data-view=rates]').click();
      change($('#rate-page-date'),'2028-03-01');
      verifyGrid('#content',roomName,limited);
      const bulk=action==='rates_bulk_update';
      assert.equal(interactive('#content [data-rate-batch-open]').length,bulk?1:0);
      $('#content [data-rates-open]').click();
      assert($('#utility-dialog').open);
      verifyGrid('#utility-body',roomName,limited);
      const tables=$('#utility-body').querySelectorAll('table');
      assert(tables[0].textContent.includes('BASE')&&tables[0].textContent.includes('DER'));
      const recent=[...tables[tables.length-1].tBodies[0].rows];
      assert.equal(recent.length,limited?8:16);
      assert.equal(recent.filter(r=>r.cells[1].textContent==='BASE / '+roomName&&r.cells[3].textContent.includes('123.45')).length,4);
      assert.equal(recent.filter(r=>r.cells[1].textContent==='DER / '+roomName&&r.cells[3].textContent.includes('135.80')).length,4);
      assert(recent.every(r=>r.cells[4].textContent.includes(admin.username)&&r.cells[4].textContent.includes('MYT')));
      assert(!recent.some(r=>/[a-f0-9]{8}-[a-f0-9]{4}-/i.test(r.textContent)));
      for(const [permission,selector] of Object.entries(permissions)){
        const fields=interactive(selector+' :is(input,select,button,textarea)');
        check(!!fields.length===(action===permission),label+selector+' enabled controls '+fields.length);
      }
      const body=$('#utility-body').textContent;
      check(!body.includes(propertyId+'-legacy-'),label+'raw room type ID');
      check(!/没有此门店或操作的权限|Property or action not permitted|Hartanah atau tindakan tidak dibenarkan/i.test(body),label+'permission error on open');
      if(action==='rate_plan_save'){
        const options=[...$('#rate-plan-form [name=roomTypeId]').options];
        assert.deepEqual(options.map(o=>o.value),[room]);
        check(options[0].textContent===roomName,label+'plan room type label');
      }
      if(action==='rate_plan_archive'){
        assert.deepEqual([...$('#rate-archive-form [name=planCode]').options].map(o=>o.value),['SOLO']);
      }
      if(bulk)assert.equal(document.querySelectorAll('#rate-bulk-form [data-rate-target]').length,2);
      $('#utility-close').click();
    }
    assert.deepEqual(store.read(admin),before,'opening rate views must not write');
  }
  // Simulate an old record only in the read response, never in the stored calendar.
  const snapshot=store.read(admin);
  showLegacy=true;
  await $('#refresh').onclick();
  for(const lang of ['zh','en','ms']){
    change($('#language'),lang);
    $('#content [data-rates-open]').click();
    const latest=[...$('#utility-body').querySelectorAll('table')].at(-1).tBodies[0].rows[0];
    assert.equal(latest.cells[0].textContent,'—');
    assert.equal(latest.cells[4].querySelector('small').textContent,'—');
    assert.match(latest.cells[3].textContent,/123\.45|135\.80/);
    $('#utility-close').click();
    $('#nav [data-view=rateHistory]').click();
    const legacy=rows().find(r=>r.cells[2].textContent==='—');
    assert(legacy);
    assert.equal(legacy.cells[3].textContent,'—');
    assert(legacy.cells[7].textContent.startsWith('—'));
    $('#nav [data-view=rates]').click();
  }
  assert.deepEqual(store.read(admin),snapshot);
  assert.deepEqual(errors,[]);
  assert.deepEqual(failures,[]);
  console.log('PASS rates read-only, scoped plan creation, archive and bulk access, calendar and history in zh/en/ms');
}finally{
  global.fetch=realFetch;
  dom.window.close();
  store.close();
}
