// node pms/verification/dom-rate-query-refresh.mjs <path to jsdom/lib/api.js>
// All reads and both property updates are synthetic, in process, without a socket.
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {Store} from '../server/store.js';

if(!process.argv[2])throw Error('Supply the jsdom module path.');
const {JSDOM,VirtualConsole}=await import(pathToFileURL(process.argv[2]).href);
const store=new Store(':memory:'),kl='TEST-KL',pg='TEST-PG';
store.seedTestProperties();
const account=role=>store.createUser({username:'TEST-'+role,password:randomUUID(),role,propertyIds:[kl,pg]});
const admin=account('admin'),staff=account('viewer');
const room=kl+'-legacy-room-any',bed=kl+'-legacy-bed-female';
const read=()=>store.read(staff);
const write=(propertyId,command)=>store.command(admin,{key:randomUUID(),expectedRevision:store.read(admin).revisions[propertyId],
  command:{propertyId,...command}});
const dates=['2028-03-01','2028-03-03','2028-03-06','2028-03-08'];
const both={weekdays:[1,3,5],ranges:[{from:dates[0],to:dates[1]},{from:dates[1],to:dates[3]}]};
for(const site of [kl,pg]){
  const roomTypeIds=[site+'-legacy-room-any',site+'-legacy-bed-female'];
  for(const code of ['BASE','EXTRA']){
    write(site,{type:'rate_plan_save',code,name:code,roomTypeIds});
    write(site,{type:'rates_bulk_update',roomTypeIds,planCode:code,amount:site===kl?4920:8700,sale:'closed',...both});
  }
}
const restricted=write(kl,{type:'role_save',name:'Rooms only',actions:['rates_bulk_update'],roomTypeIds:[room]});
const query={kind:'rateHistory',from:dates[0],to:dates.at(-1),planCode:'BASE',roomTypeId:bed,
  operationFrom:'2020-01-01',operationTo:'2099-12-31',adjustmentItem:'sale',actor:admin.username,search:'MYR 49.20'};

const errors=[],realFetch=global.fetch;
const dom=new JSDOM(readFileSync(new URL('../web/index.html',import.meta.url),'utf8'),{
  url:'https://test.invalid/web/',runScripts:'outside-only',virtualConsole:new VirtualConsole().on('jsdomError',e=>errors.push(e))
});
dom.window.HTMLDialogElement.prototype.showModal=function(){this.open=true;};
dom.window.HTMLDialogElement.prototype.close=function(){this.open=false;};
for(const k of ['window','document','FormData','localStorage'])global[k]=dom.window[k];
global.fetch=async path=>{
  const response=result=>({ok:true,status:200,json:async()=>result});
  if(path==='/api/mode')return response({mode:'shared-development'});
  if(path==='/api/session')return response({user:store.publicUser(staff)});
  if(path==='/api/state')return response(read());
  if(path==='/api/notifications')return response({items:[],unread:0});
  throw Error('Unexpected test request: '+path);
};
const $=selector=>{const node=document.querySelector(selector);assert(node,selector);return node;};
const change=(input,value)=>{
  input.value=value;assert.equal(input.value,value,input.name||input.id);
  input.dispatchEvent(new window.Event('change',{bubbles:true}));
};
const field=key=>$('[data-parity-query] [name="'+key+'"]');
const reports=()=>{
  $('#global-nav [data-view=dataCenter]').click();
  $('#nav [data-view=parityWorkspace]').click();
};
const choose=()=>{for(const [key,value] of Object.entries(query))change(field(key),value);};
const rows=()=>[...document.querySelectorAll('[data-parity-results] tbody tr')];
const selection=()=>Object.fromEntries(Object.keys(query).map(key=>[key,field(key).value]));
const create=URL.createObjectURL,revoke=URL.revokeObjectURL,click=window.HTMLAnchorElement.prototype.click;
let exported,filename;
URL.createObjectURL=blob=>{exported=blob;return 'blob:synthetic';};
URL.revokeObjectURL=()=>{};
window.HTMLAnchorElement.prototype.click=function(){filename=this.download;};
async function csv(){
  exported=filename=null;
  $('[data-parity-csv]').click();
  assert(exported,'CSV expected');
  assert.equal(filename,'jovian-rateHistory-'+query.from+'-'+query.to+'.csv');
  return (await exported.text()).split('\r\n').slice(1);
}
async function verify(label,updated=false){
  assert.deepEqual(selection(),query,label);
  const expected=updated?[...dates,dates[1]]:dates;
  const displayed=rows();
  assert.deepEqual(displayed.map(row=>row.cells[0].textContent).sort(),[...expected].sort(),label);
  const lines=await csv();
  assert.deepEqual(lines.map(line=>line.split('"')[1]).sort(),[...expected].sort(),label+' CSV');
  for(const line of lines){
    assert(line.includes('"BASE"')&&line.includes('MYR 49.20')&&line.includes(admin.username),label);
    assert.doesNotMatch(line,/EXTRA|87\.00|propertyId/);
  }
  // Compare each rendered row with the actual CSV and the newly changed price.
  assert.deepEqual(lines,displayed.map(row=>[...row.cells].map(cell=>'"'+cell.textContent.replaceAll('"','""')+'"').join(',')));
  assert.equal(lines.filter(line=>line.includes('MYR 55.25')).length,updated?1:0);
}
function cleared(label){
  for(const key of ['roomTypeId','planCode','actor','search','operationFrom','operationTo','adjustmentItem']){
    assert.equal(field(key).value,'',label+' '+key);
  }
  assert.notEqual(field('from').value,query.from,label);
  assert(![...field('roomTypeId').options].some(o=>o.value===bed),label);
  assert(!rows().some(r=>r.textContent.includes('MYR 55.25')),label);
}

try{
  await import('../web/app.js');
  $('[data-property="TEST-KL"]').click();
  change($('#date'),'2028-02-28'); // Keep the default report day distinct from both query endpoints.
  reports();choose();
  await verify('initial');
  await $('#refresh').onclick();
  await verify('unchanged refresh');
  write(kl,{type:'rates_bulk_update',roomTypeIds:[bed],planCode:'BASE',amount:5525,sale:'open',
    weekdays:both.weekdays,ranges:[{from:dates[1],to:dates[1]}]});
  await $('#refresh').onclick();
  await verify('new data',true);
  for(const lang of ['ms','en','zh']){
    change($('#language'),lang);
    await verify(lang,true);
    for(const pressed of ['true','false']){
      $('.fav-star').click();
      assert.equal($('.fav-star').getAttribute('aria-pressed'),pressed);
      await verify(lang+' favourite '+pressed,true);
    }
  }
  change($('#property'),pg);
  reports();cleared('property changed');
  change(field('kind'),'rateHistory');
  change(field('from'),query.from);change(field('to'),query.to);
  const pgLines=await csv();
  assert.equal(pgLines.length,16);
  assert(pgLines.every(line=>line.includes('MYR 87.00')&&!line.includes('49.20')&&!line.includes('55.25')));

  // A legacy catalog may have archived types. Simulate receiving one only in the
  // second synthetic property's isolated database. Its price history stays intact.
  const pgBed=pg+'-legacy-bed-female',pgRoom=pg+'-legacy-room-any';
  change(field('roomTypeId'),pgBed);
  change(field('planCode'),'BASE');
  assert.equal((await csv()).length,4);
  const saved=read().rateChanges;
  const property=JSON.parse(store.db.prepare('SELECT body FROM properties WHERE id=?').get(pg).body);
  property.roomTypes.find(t=>t.id===pgBed).archived=true;
  store.db.prepare('UPDATE properties SET body=?,revision=revision+1 WHERE id=?').run(JSON.stringify(property),pg);
  await $('#refresh').onclick();
  for(const lang of ['zh','ms','en']){
    if($('#language').value!==lang)change($('#language'),lang);
    assert.equal(field('kind').value,'rateHistory');
    assert.equal(field('planCode').value,'BASE');
    assert.equal(field('roomTypeId').value,pgBed);
    const unavailable=field('roomTypeId').selectedOptions[0];
    assert(unavailable.hasAttribute('data-rate-filter-unavailable'));
    assert.match(unavailable.textContent,{zh:/不可用/,ms:/tidak tersedia/,en:/unavailable/}[lang]);
    assert.equal($('[data-parity-query] output').textContent,unavailable.textContent);
    assert.equal(rows().length,0);
    const download=$('[data-parity-csv]');
    exported=filename=null;
    assert(download.disabled);
    download.click();
    assert.equal(exported,null);
    assert.equal(filename,null);
  }
  change(field('roomTypeId'),pgRoom);
  assert.equal(rows().length,4);
  assert.equal((await csv()).length,4);
  assert.deepEqual(read().rateChanges,saved);

  change($('#property'),kl);
  reports();choose();
  await verify('prior to role change',true);
  write(kl,{type:'member_save',username:staff.username,propertyRoles:{[kl]:restricted.id}});
  const narrowed=read();
  assert(narrowed.rateChanges.filter(r=>r.propertyId===kl).every(r=>r.after.roomTypeId===room));
  await $('#refresh').onclick();
  cleared('restricted desk');
  change(field('kind'),'rateHistory');change(field('from'),query.from);change(field('to'),query.to);
  change(field('planCode'),'BASE');
  const lines=await csv();
  assert.equal(lines.length,4);
  assert(lines.every(line=>line.includes('MYR 49.20')&&!line.includes('55.25')&&!line.includes('87.00')));
  assert.deepEqual(read().rateChanges,narrowed.rateChanges);
  assert.deepEqual(errors,[]);
  console.log('PASS: refreshed rate records and CSV retain filters in three languages and favourites, block archived selections, reset on property or scope changes.');
}finally{
  URL.createObjectURL=create;URL.revokeObjectURL=revoke;window.HTMLAnchorElement.prototype.click=click;
  global.fetch=realFetch;dom.window.close();store.close();
}
