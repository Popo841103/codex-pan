// Optional in-process DOM verification. This does not operate a browser or the
// user's logged-in sessions. Supply an installed jsdom module path as argv[2].
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {randomUUID} from 'node:crypto';
import {Store} from '../server/store.js';
import {makeServer} from '../server/http.js';
if(!process.argv[2])throw Error('Supply the jsdom module path for this optional verification.');
const {JSDOM,VirtualConsole}=await import(pathToFileURL(resolve(process.argv[2])).href);
const store=new Store(':memory:');store.seedTestProperties();
const username='test-dom-'+randomUUID().slice(0,8),password=randomUUID();
const operator=store.createUser({username:'test-bulk-admin',password:randomUUID(),role:'admin',propertyIds:['TEST-KL','TEST-PG']});
const server=makeServer(store);await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const base=`http://127.0.0.1:${server.address().port}`,realFetch=fetch,errors=[];
let cookie='';
const dom=new JSDOM(readFileSync(new URL('../web/index.html',import.meta.url),'utf8'),{url:base+'/web/',runScripts:'outside-only',virtualConsole:new VirtualConsole().on('jsdomError',error=>errors.push(error))});
dom.window.HTMLDialogElement.prototype.showModal=function(){this.setAttribute('open','');};
dom.window.HTMLDialogElement.prototype.close=function(){this.removeAttribute('open');};
dom.window.confirm=()=>true;
global.window=dom.window;global.document=dom.window.document;global.FormData=dom.window.FormData;global.localStorage=dom.window.localStorage;
global.fetch=async(path,options={})=>{
  const response=await realFetch(new URL(path,base),{...options,signal:AbortSignal.timeout(8000),headers:{Origin:base,Cookie:cookie,...options.headers}});
  if(response.headers.has('set-cookie'))cookie=response.headers.get('set-cookie').split(';')[0];return response;
};
const $=selector=>{const node=document.querySelector(selector);assert(node,`Missing DOM control: ${selector}`);return node;};
const set=(selector,value)=>{const node=$(selector);if(node.type==='checkbox')node.checked=value;else node.value=value;node.dispatchEvent(new dom.window.Event('input',{bubbles:true}));node.dispatchEvent(new dom.window.Event('change',{bubbles:true}));};
const until=async(check,title)=>{for(let n=0;n<1000;n++){if(check())return;await new Promise(resolve=>setTimeout(resolve,10));}throw Error('Timed out: '+title+'; UI error: '+(document.querySelector('#utility-error')?.textContent||'')+'; DOM errors: '+errors.map(e=>e.message).join('; '));};
try {
  const kl='TEST-KL',pg='TEST-PG';
  const read=()=>store.read(operator);
  const send=(propertyId,command)=>store.command(operator,{key:randomUUID(),expectedRevision:read().revisions[propertyId],command:{propertyId,...command}});
  const blocking=send(kl,{type:'role_save',name:'TEST inventory only',actions:['bulk_block','bulk_unblock']});
  const cleaning=send(pg,{type:'role_save',name:'TEST cleaning only',actions:['bulk_clean']});
  send(kl,{type:'member_save',username,password,role:'viewer',propertyIds:[kl,pg]});
  send(kl,{type:'member_save',username,propertyRoles:{[kl]:blocking.id}});
  send(pg,{type:'member_save',username,propertyRoles:{[pg]:cleaning.id}});
  send(pg,{type:'display_preferences_save',preferences:{frontDeskRules:{cleaningNote:true}}});
  const initial=read();
  const login=await fetch('/api/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username,password})});
  assert.equal(login.status,200);
  await import(new URL('../web/app.js?bulk-parity='+randomUUID(),import.meta.url).href);
  $('[data-property="TEST-KL"]').click();
  const calendar=()=>$('#global-nav [data-view="calendar"]').click();
  const action=op=>$('[data-cal-tool="bulk"][data-bulk-mode="'+op+'"]');
  const open=op=>{
    const trigger=action(op),menu=trigger.closest('details');
    if(menu&&!menu.open)menu.querySelector('summary').click();
    trigger.click();
    assert($('#utility-dialog').open);
    assert.equal($('#utility-title').textContent,trigger.textContent.trim());
  };
  const check=room=>set('#bulk-form [name=resource][value="'+room+'"]',true);
  const next=()=>$('[data-bulk-next]').click();
  const apply=async()=>{
    const button=$('[data-bulk-apply]');
    assert(button.disabled);
    set('#bulk-form [name=confirmed]',true);
    assert(!button.disabled);
    button.click();
    await until(()=>!$('#utility-dialog').open,'submit batch');
  };
  calendar();
  assert(action('dirty').disabled&&action('clean').disabled);
  action('dirty').click();
  assert(!$('#utility-dialog').open);
  for(const [lang,nextLabel] of [['en','Next'],['ms','Seterusnya'],['zh','下一步']]){
    set('#language',lang);
    open('block');
    assert.equal($('[data-bulk-next]').textContent,nextLabel);
    assert($('#bulk-form [name=start]').value===$('#date').value);
    assert($('[data-bulk-next]').disabled);
    assert($('#bulk-form [data-bulk-review]').disabled);
    assert($('#bulk-form [data-bulk-review]').hidden);
    assert.equal($('[data-bulk-count]').textContent,'0/'+document.querySelectorAll('#bulk-form [name=resource]').length);
    if(lang==='zh')assert.equal($('[data-bulk-selected]').textContent,'已选0间房');
    const group=$('#bulk-form [value="TEST-KL-R1"]').closest('[data-bulk-group]');
    assert(group&&document.querySelectorAll('[data-bulk-group]').length>=2);
    assert(!/legacy-/.test($('#bulk-form .bulk-resources').textContent));
    const groupAll=group.querySelector('[data-bulk-group-all]'),inGroup=group.querySelectorAll('[name=resource]').length;
    groupAll.click();
    assert.equal(group.querySelector('[data-bulk-group-count]').textContent,inGroup+'/'+inGroup);
    assert($('#bulk-all').indeterminate);
    assert(!$('#bulk-form [value="TEST-KL-B1"]').checked);
    groupAll.click();
    set('#bulk-all',true);
    assert([...document.querySelectorAll('#bulk-form [name=resource]')].every(c=>c.checked));
    set('#bulk-all',false);
    check(kl+'-R1');
    assert($('#bulk-all').indeterminate&&groupAll.indeterminate);
    next();
    const dayBoxes=()=>[...document.querySelectorAll('#bulk-form [name=weekday]')];
    assert.equal(dayBoxes().length,7);
    assert(dayBoxes().every(c=>c.checked));
    set('#bulk-form [name=start]','2028-02-28');set('#bulk-form [name=end]','2028-03-03');
    set('#bulk-form [name=confirmed]',true);
    $('[data-add-block-range]').click();
    assert(!$('#bulk-form [name=confirmed]').checked);
    assert($('#bulk-form [name=confirmed]').disabled);
    set('#bulk-form [data-block-range]:last-child [name=start]','2028-03-01');
    set('#bulk-form [data-block-range]:last-child [name=end]','2028-03-07');
    assert.equal($('[data-block-nights]').textContent,'8');
    for(const c of dayBoxes())if(![1,2,4].includes(Number(c.value)))c.click();
    assert.equal($('[data-block-nights]').textContent,'4');
    assert.equal(document.querySelectorAll('[data-block-preview] li').length,3);
    $('[data-remove-block-range]').click();
    assert.equal($('[data-block-nights]').textContent,'3');
    for(const c of dayBoxes())if(c.checked)c.click();
    assert($('#bulk-form [name=confirmed]').disabled&&$('#utility-error').textContent);
    $('[data-all-block-days]').click();
    assert.equal($('[data-block-nights]').textContent,'4');
    assert($('#bulk-form [name=reason]').required);
    assert(!/blockType|blockPolicy|out_of_service|Cancellation reason|取消原因|Sebab pembatalan/.test($('#bulk-form').textContent),'localized closure labels');
    assert($('#bulk-form [name=reason]').validity.valueMissing);
    $('[data-bulk-back]').click();
    assert($('#bulk-form [name=resource][value="TEST-KL-R1"]').checked);
    $('[data-bulk-cancel]').click();
    assert(!$('#utility-dialog').open);
  }
  assert.deepEqual(read().revisions,initial.revisions);
  for(const mode of ['block','unblock']){
    open(mode);
    check(kl+'-R1'); next();
    set('#bulk-form [name=start]','2027-04-04');
    set('#bulk-form [name=end]','2027-04-06');
    if(mode==='block'){
      set('#bulk-form [name=reason]','TEST maintenance');
      set('#bulk-form [name=blockType]','maintenance');
      set('#bulk-form [name=confirmed]',true);
      set('#bulk-form [name=end]','2027-04-05');
      assert(!$('#bulk-form [name=confirmed]').checked);
    }
    await apply();
    const blocks=read().blocks.filter(b=>b.propertyId===kl);
    assert.equal(blocks.length,mode==='block'?1:0);
    if(mode==='block')assert.deepEqual([blocks[0].start,blocks[0].end,blocks[0].reason],['2027-04-04','2027-04-05','TEST maintenance']);
  }
  open('block');
  check(kl+'-R1');check(kl+'-R2');next();
  set('#bulk-form [name=start]','2028-02-28');set('#bulk-form [name=end]','2028-03-03');
  $('[data-add-block-range]').click();
  set('#bulk-form [data-block-range]:last-child [name=start]','2028-03-02');
  set('#bulk-form [data-block-range]:last-child [name=end]','2028-03-07');
  set('#bulk-form [name=reason]','TEST closure');
  for(const box of document.querySelectorAll('#bulk-form [name=weekday]'))if(![1,2,4].includes(Number(box.value)))box.click();
  set('#bulk-form [name=confirmed]',true);
  $('#bulk-form [name=end]').value='2028-03-04';
  $('[data-bulk-apply]').click();
  assert(!$('#bulk-form [name=confirmed]').checked&&$('#utility-dialog').open,'stale preview');
  await apply();
  const after=read();
  assert.deepEqual(after.blocks.filter(b=>b.propertyId===kl).map(b=>[b.start,b.end]),[
    ['2028-02-28','2028-03-01'],['2028-03-02','2028-03-03'],['2028-03-06','2028-03-07']
  ]);
  assert.equal(after.audit.find(a=>a.type==='bulk_block'&&a.roomStatusRows.length===6).actor,username);
  set('#property',pg);
  calendar();
  assert(action('block').disabled&&action('unblock').disabled);
  action('block').click();
  assert(!$('#utility-dialog').open);
  for(const mode of ['dirty','clean']){
    open(mode);check(pg+'-R1');next();
    assert.equal(document.querySelector('#bulk-form [name=start]'),null);
    assert($('#bulk-form [name=reason]').required);
    set('#bulk-form [name=reason]','TEST housekeeping');
    await apply();
    const unit=read().resources.find(r=>r.id===pg+'-R1');
    assert.equal(unit.cleaning,mode);
    assert.equal(unit.cleaningNote,'TEST housekeeping');
  }
  const final=read();
  assert.equal(final.revisions[kl],initial.revisions[kl]+3);
  assert.equal(final.revisions[pg],initial.revisions[pg]+2);
  assert.deepEqual(final.orders,initial.orders);
  assert.deepEqual(errors.map(e=>e.message),[]);
  console.log('Calendar bulk actions passed: languages, selection, scoped permissions, explicit review, release and cleaning notes.');
}finally{
  global.fetch=realFetch;server.closeAllConnections();await new Promise(resolve=>server.close(resolve));store.close();dom.window.close();
}
