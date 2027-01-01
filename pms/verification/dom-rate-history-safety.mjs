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
const narrowed=write('role_save',{name:'Rooms only',actions:['rates_bulk_update'],roomTypeIds:[room]});
const errors=[],realFetch=global.fetch;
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
  if(path==='/api/state')return response(read());
  if(path==='/api/notifications')return response({items:[],unread:0});
  throw Error('Unexpected local request: '+path);
};
const $=selector=>{const e=document.querySelector(selector);assert(e,selector);return e;};
const filter=()=>$('#rate-history-filter [name=roomTypeId]');
const rows=()=>[...document.querySelectorAll('[data-rate-history-row]')];
try{
  await import('../web/app.js');
  $('[data-property="TEST-KL"]').click();
  $('#global-nav [data-view=calendar]').click();
  $('#nav [data-view=rateHistory]').click();
  assert.equal(rows().length,4);
  filter().value=bed;
  filter().dispatchEvent(new dom.window.Event('change',{bubbles:true}));
  assert.equal(rows().length,2);
  await $('#refresh').onclick();
  assert.equal(filter().value,bed,'an ordinary refresh keeps a valid filter');
  write('member_save',{username:staff.username,propertyRoles:{[propertyId]:narrowed.id}});
  const reduced=read();
  assert.equal(reduced.rateChanges.length,8);
  assert(reduced.rateChanges.every(r=>r.after.roomTypeId===room));
  await $('#refresh').onclick();
  assert.equal(filter().value,'');
  assert(![...filter().options].some(o=>o.value===bed));
  assert.equal(rows().length,2,'All must not silently filter by a room type removed from the current role');
  for(const row of rows())assert.equal(row.querySelector('[data-history-dates]').textContent,
    '2028-03-01, 2028-03-03, 2028-03-06, 2028-03-08');
  const visible=rows().map(row=>row.textContent);
  $('[data-rate-history-reset]').click();
  assert.deepEqual(rows().map(row=>row.textContent),visible);
  const change=(el,value)=>{
    el.value=value;
    el.dispatchEvent(new dom.window.Event('change',{bubbles:true}));
  };
  const field=name=>$('[data-parity-query] [name="'+name+'"]');
  const set=(name,value)=>change(field(name),value);
  const reportRows=()=>[...document.querySelectorAll('[data-parity-results] tbody tr')];
  const batch=reduced.rateChanges[0].batchId;
  const failures=[];
  for(const [lang,closed] of [['zh','停售'],['en','Closed'],['ms','Ditutup']]){
    change($('#language'),lang);
    $('#global-nav [data-view=calendar]').click();
    $('#nav [data-view=rateHistory]').click();
    const roomLabel=rows()[0].cells[0].textContent;
    const actor=rows()[0].cells[6].textContent;
    assert.match(roomLabel,{zh:/房间/,en:/Room/,ms:/Bilik/}[lang]);
    assert.equal(actor,admin.username);
    $('#global-nav [data-view=dataCenter]').click();
    $('#nav [data-view=parityWorkspace]').click();
    set('kind','rateHistory');
    set('from','2028-03-01');set('to','2028-03-08');
    set('adjustmentItem','sale');set('planCode','BASE');
    assert.equal(reportRows().length,4);
    assert(reportRows().every(row=>row.textContent.includes('MYR 123.45')&&row.textContent.includes(closed)));
    const roomOption=[...field('roomTypeId').options].find(o=>o.value===room);
    if(roomOption?.textContent!==roomLabel)failures.push([lang,'room filter label']);
    if(!reportRows().every(row=>row.cells[4].textContent===roomLabel))failures.push([lang,'room label']);
    for(const [value,count] of [[' '+actor+' ',4],['  ',4],[actor.toLowerCase(),0],[' '+staff.username+' ',0]]){
      set('actor',value);
      if(reportRows().length!==count)failures.push([lang,'actor',value,count,reportRows().length]);
    }
    set('actor','');
    for(const [value,count] of [[' MYR 123.45 ',4],['123.45',4],[closed,4],['MYT',4],
      [roomLabel,4],
      [batch.slice(0,8).toUpperCase(),4],[batch,4],['propertyId',0],['MYR 49.20',0],['MYR 135.80',0]]){
      set('search',value);
      if(reportRows().length!==count)failures.push([lang,value===batch?'full batch':value,count,reportRows().length]);
    }
    set('search',closed);
    const create=URL.createObjectURL,revoke=URL.revokeObjectURL,click=window.HTMLAnchorElement.prototype.click;
    let blob;
    try{
      URL.createObjectURL=value=>{blob=value;return 'blob:synthetic';};
      URL.revokeObjectURL=()=>{};window.HTMLAnchorElement.prototype.click=()=>{};
      $('[data-parity-csv]').click();
      const csv=await blob.text();
      const lines=csv.split('\r\n').slice(1);
      if(lines.length!==4||!lines.every(line=>line.includes('MYR 123.45')&&line.includes(closed)))failures.push([lang,'CSV']);
      assert(!csv.includes(batch)&&!csv.includes('propertyId')&&!csv.includes('49.20')&&!csv.includes('135.80'));
      set('search',roomLabel);set('actor',' '+actor+' ');
      blob=null;
      $('[data-parity-csv]').click();
      const copied=(await blob.text()).split('\r\n').slice(1);
      if(copied.length!==4||!copied.every(line=>line.includes(roomLabel)&&line.includes(actor)&&line.includes('MYR 123.45')))
        failures.push([lang,'CSV copied room and actor']);
      set('actor','');
    }finally{
      URL.createObjectURL=create;URL.revokeObjectURL=revoke;window.HTMLAnchorElement.prototype.click=click;
    }
    set('search','');set('operationFrom','2099-12-31');
    assert.equal(reportRows().length,0);
    for(const kind of ['dailyInventory','failedReservations','transactionDetail','rateHistory']){
      set('kind',kind);
      const hidden=kind!=='rateHistory';
      for(const name of ['operationFrom','operationTo','adjustmentItem']){
        const input=field(name);
        if(input.disabled!==hidden||input.closest('label').hidden!==hidden||
          new FormData(input.form).has(name)===hidden)failures.push([lang,kind,name]);
      }
    }
    assert.equal(field('operationFrom').value,'2099-12-31');
    assert.equal(field('adjustmentItem').value,'sale');
    assert.equal(reportRows().length,0);
    set('operationFrom','');assert.equal(reportRows().length,4);
  }
  assert.deepEqual(failures,[]);
  // The other definition is invisible to this role. A collision must
  // still prevent a usable price and never rewrite the original history.
  const raw=()=>store.db.prepare('SELECT body FROM properties WHERE id=?').get(propertyId).body;
  const legacy=JSON.parse(raw());
  const template=legacy.ratePlans.find(p=>p.code==='BASE');
  legacy.ratePlans.push({...template,name:'TEST hidden twin',archived:true,roomTypeIds:[bed]},
    {...template,name:'TEST hidden invalid',code:'CORRUPT',roomTypeIds:bed});
  store.db.prepare('UPDATE properties SET body=? WHERE id=?').run(JSON.stringify(legacy),propertyId);
  const saved=raw();
  await $('#refresh').onclick();
  for(const lang of ['zh','en','ms']){
    change($('#language'),lang);
    $('#global-nav [data-view=calendar]').click();
    $('#nav [data-view=rates]').click();
    change($('#rate-page-date'),'2028-03-01');
    const cell=$('[data-rate-plan="BASE"] [data-rate-cell="2028-03-01"]');
    assert(cell.querySelector('[data-rate-cell-conflict]'));
    assert(!cell.querySelector('[data-rate-sale],[data-rate-restrictions]'));
    assert.doesNotMatch(cell.textContent,/123\.45|49\.20/);
    assert.doesNotMatch($('#content').textContent,/TEST hidden|CORRUPT/);
    $('#nav [data-view=rateHistory]').click();
    $('[data-rate-history-reset]').click();
    assert.equal(rows().length,2);
    assert(rows().every(row=>!row.textContent.includes('49.20')));
  }
  assert.equal(raw(),saved);
  assert.deepEqual(read().rateChanges,reduced.rateChanges);
  // A front desk clerk copies the price as displayed, including its currency,
  // grouping separator and locale-specific space. Keep the hidden bed distinct.
  write('rate_plan_save',{code:'HIGH',name:'HIGH',roomTypeIds:[room,bed]});
  write('rates_bulk_update',{targets:[{roomTypeId:room,planCode:'HIGH',amount:123456},
    {roomTypeId:bed,planCode:'HIGH',amount:123457}],weekdays:[1,2,3],
    ranges:[{from:'2028-02-28',to:'2028-03-01'},{from:'2028-02-29',to:'2028-02-29'}]});
  const priced=raw();
  await $('#refresh').onclick();
  const create=URL.createObjectURL,revoke=URL.revokeObjectURL,click=window.HTMLAnchorElement.prototype.click;
  let exported;
  try{
    URL.createObjectURL=value=>{exported=value;return 'blob:synthetic';};
    URL.revokeObjectURL=()=>{};window.HTMLAnchorElement.prototype.click=()=>{};
    for(const lang of ['zh','en','ms']){
      change($('#language'),lang);
      $('#global-nav [data-view=calendar]').click();
      $('#nav [data-view=rateHistory]').click();
      change($('#rate-history-filter [name=planCode]'),'HIGH');
      assert.equal(rows().length,1);
      const copied=rows()[0].querySelector('[data-history-detail]').textContent.split('→ ').at(-1);
      assert.match(copied,/^(RM|MYR)\s*1,234\.56$/);
      $('#global-nav [data-view=dataCenter]').click();
      $('#nav [data-view=parityWorkspace]').click();
      set('kind','rateHistory');set('from','2028-02-28');set('to','2028-03-01');
      set('adjustmentItem','amount');set('planCode','HIGH');
      for(const [value,count] of [[copied,3],['1,234.56',3],['1234.56',3],['MYR 1234.56',3],
        ['RM 1,234.57',0],['1234.57',0],['1234.59',0],['12,34.56',0]]){
        set('search',value);
        if(reportRows().length!==count)failures.push([lang,value,'table',count,reportRows().length]);
        exported=null;
        $('[data-parity-csv]').click();
        const lines=(await exported.text()).split('\r\n').slice(1);
        if(lines.length!==count)failures.push([lang,value,'CSV',count,lines.length]);
        for(const row of lines){
          assert(row.includes('MYR 1234.56')&&row.includes('HIGH'));
          assert.doesNotMatch(row,/1234\.57|123\.45|49\.20|propertyId/);
        }
      }
    }
  }finally{
    URL.createObjectURL=create;URL.revokeObjectURL=revoke;window.HTMLAnchorElement.prototype.click=click;
  }
  assert.equal(raw(),priced);
  assert.deepEqual(failures,[]);
  assert.deepEqual(errors,[]);
  console.log('Scoped rate history passed: revoked selection cleared, permitted multi-range parent and child retained.');
}finally{
  global.fetch=realFetch;
  dom.window.close();
  store.close();
}
