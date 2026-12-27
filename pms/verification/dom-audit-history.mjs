// Local HTTP + in-memory SQLite only. Audit fixtures contain no production records.
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {Store} from '../server/store.js';
import {makeServer} from '../server/http.js';

if(!process.argv[2])throw Error('Supply the jsdom module path.');
const {JSDOM,VirtualConsole}=await import(pathToFileURL(resolve(process.argv[2])).href);
const store=new Store(':memory:');
store.seedTestProperties();
const propertyId='TEST-KL';
const login=username=>({username,password:randomUUID()});
const manager=login('test-history-admin'),limited=login('test-history-desk');
const user=(account,role='admin')=>store.createUser({...account,role,propertyIds:[propertyId]});
const admin=user(manager),night=user(login('test-history-night')),peer=user(login('test-history-peer'));
const revision=()=>store.read(admin).revisions[propertyId];
const send=command=>store.command(admin,{key:randomUUID(),expectedRevision:revision(),command:{propertyId,...command}});
const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Kuala_Lumpur'}).format(new Date());
const offset=days=>new Date(Date.parse(today+'T00:00:00Z')+days*86400000).toISOString().slice(0,10);
const old=offset(-2),previous=offset(-3);
const dayStart=Date.parse(old+'T00:00:00+08:00');
const html=readFileSync(new URL('../web/index.html',import.meta.url),'utf8');
const server=makeServer(store);
const originalFetch=global.fetch;

function seedHistory(){
  const resources=store.read(admin).resources;
  const resource=key=>resources.find(r=>r.id===propertyId+'-'+key);
  send({type:'business_date_init',date:today});
  const role=send({type:'role_save',name:'TEST room access',actions:['create','assign'],roomTypeIds:[resource('R1').roomTypeId]});
  send({type:'member_save',...limited,role:'viewer',propertyIds:[propertyId]});
  send({type:'member_save',username:limited.username,propertyRoles:{[propertyId]:role.id}});
  const stays=['R2','R4','B2'].map(key=>{
    const r=resource(key);
    return {productId:r.productId,roomTypeId:r.roomTypeId,gender:r.gender,resourceId:r.id,
      start:today,end:offset(1),nightly:8000,occupants:[{name:'TEST '+key,gender:r.gender}]};
  });
  const parent=send({type:'create_reservation',guest:'TEST audit history',stays,bookingKind:'individual',
    source:'direct',mode:'reserve',autoAssign:false,reminders:[],date:today});
  const [first,sibling,hidden]=store.read(admin).reservations.find(r=>r.id===parent.id).stayIds;
  const create=key=>{
    const r=resource(key);
    return send({type:'create',guest:'TEST account '+key,productId:r.productId,roomTypeId:r.roomTypeId,
      resourceId:r.id,gender:r.gender,start:today,end:offset(1),nightly:12345,source:r.productId==='bed'?'walkin':'direct'}).id;
  };
  const visibleAccount=create('R6'),hiddenAccount=create('B4');
  // Inject only synthetic audit rows, separately from the durable current stay snapshot.
  const insert=store.db.prepare('INSERT INTO audit VALUES(?,?,?,?,?,?,?)');
  let sequence=0;
  const rev=revision();
  const add=(actor,type,ms,summary,property=propertyId)=>insert.run('test-history-'+(++sequence),property,actor.id,type,
    new Date(dayStart+ms).toISOString(),rev,JSON.stringify({postingBusinessDate:today,...summary}));
  const change=(orderId,a,b,reason)=>({
    orderId,resourceId:propertyId+'-'+b,
    stayChange:{before:{resourceId:propertyId+'-'+a,status:'confirmed'},after:{resourceId:propertyId+'-'+b,status:'confirmed'},reason}
  });
  add(night,'assign',-1,change(first,'R5','R1','TEST before midnight'));
  add(night,'assign',0,change(first,'R1','R2','TEST first move'));
  add(peer,'assign',100,change(sibling,'R3','R4','TEST sibling move'));
  add(peer,'assign',200,change(hidden,'B1','B2','TEST private move'));
  // Test ordering on identical operation times. The older move must remain available.
  for(let i=0;i<104;i++)add(night,'edit',500,{orderId:first,stayChange:{before:{nightly:8000},after:{nightly:8000},reason:'TEST history '+i}});
  const status=(room,action,note,ms,actor=night)=>{
    const r=resource(room);
    add(actor,action==='clean'?'clean':'block',ms,{resourceId:r.id,roomStatusRows:[{
      resourceId:r.id,roomLabel:r.label,roomTypeId:r.roomTypeId,action,note,start:today,end:offset(1)
    }]});
  };
  status('R1','blocked','TEST prior operation',-1);
  status('R1','out_of_service','TEST old service',0);
  status('B1','out_of_service','TEST private service',1,peer);
  for(let i=0;i<104;i++)status('R3','clean','TEST cleaning '+i,1000+i);
  // History only, separate from current ledger and orders. Explicit business
  // date overrides posting date, which overrides the Malaysian operation date.
  const reversal=(actor,ms,reason,dates,orderId=visibleAccount)=>add(actor,'reopen_folio',ms,{orderId,reason,...dates});
  for(let i=0;i<100;i++)reversal(admin,8000+i,'TEST first page '+i,{postingBusinessDate:old});
  reversal(night,-1000,'TEST explicit business',{businessDate:old,postingBusinessDate:previous});
  reversal(peer,-2000,'TEST posting business',{postingBusinessDate:old});
  reversal(night,0,'TEST operation midnight',{postingBusinessDate:null});
  reversal(night,-1,'TEST previous operation',{postingBusinessDate:null});
  reversal(peer,3000,'TEST previous explicit',{businessDate:previous,postingBusinessDate:old});
  reversal(peer,4000,'TEST previous posting',{postingBusinessDate:previous});
  reversal(peer,2000,'TEST private reversal',{postingBusinessDate:old},hiddenAccount);
  // A legacy undo without a known stay can appear in all entries only.
  add(admin,'reopen_folio',1000,{postingBusinessDate:old,reason:'TEST unknown stay'});
  const invoice=(orderId,reference,i)=>add(peer,'commission_save',5000+i,
    {orderId,commissionChange:{before:null,after:{amount:100+i,reference}}});
  for(let i=0;i<51;i++)invoice(visibleAccount,'TEST invoice '+String(i).padStart(3,'0'),i);
  invoice(hiddenAccount,'TEST private invoice',51);
  // Legacy reception audit without a matching receptionHistory row.
  add(night,'checkin',-1,{orderId:visibleAccount,postingBusinessDate:today});
  // A different property with a matching actor and dates must never be returned.
  add(night,'clean',2500,{resourceId:'TEST-PG-R1',roomStatusRows:[{resourceId:'TEST-PG-R1',action:'clean',note:'TEST wrong property'}]},'TEST-PG');
  for(let i=0;i<510;i++)add(admin,'memo_save',86400000+i,{});
  return {first,sibling,hidden,hiddenAccount,rev};
}

async function run(base,account,restricted,{first,sibling,hidden,hiddenAccount,rev}){
  const errors=[],pages=[];
  const dom=new JSDOM(html,{url:base+'/web/',runScripts:'outside-only',
    virtualConsole:new VirtualConsole().on('jsdomError',error=>errors.push(error))});
  const {window}=dom;
  window.HTMLDialogElement.prototype.showModal=function(){this.setAttribute('open','');};
  window.HTMLDialogElement.prototype.close=function(){this.removeAttribute('open');};
  Object.assign(global,{window,document:window.document,FormData:window.FormData,localStorage:window.localStorage});
  let cookie='',failedCursor;
  global.fetch=async(path,options={})=>{
    const url=new URL(path,base);
    assert.equal(url.origin,base);
    // Interrupt one page request before transport. Every successful response,
    // including the retry, must still come from this local SQLite-backed server.
    if(url.pathname==='/api/audit-history'&&url.searchParams.get('kind')==='finance'&&url.searchParams.has('cursor')&&!failedCursor){
      failedCursor=url.searchParams.get('cursor');
      throw new TypeError('Synthetic offline interruption');
    }
    const limit=AbortSignal.timeout(8000);
    const response=await originalFetch(url,{...options,redirect:'error',signal:options.signal?AbortSignal.any([options.signal,limit]):limit,
      headers:{Origin:base,Cookie:cookie,...options.headers}});
    if(response.headers.has('set-cookie'))cookie=response.headers.get('set-cookie').split(';')[0];
    if(url.pathname==='/api/audit-history'){
      const data=await response.clone().json();
      const query=Object.fromEntries(url.searchParams);
      pages.push({query,status:response.status});
      try{
        assert.equal(options.method||'GET','GET');
        assert.equal(query.propertyId,propertyId);
        assert.equal(Number(query.revision),rev);
        assert.equal(response.status,200,'history '+query.kind);
        assert.equal(data.revision,rev);
        assert(data.items.every(r=>r.propertyId===propertyId));
        const raw=JSON.stringify(data);
        assert(!raw.includes('TEST wrong property'));
        if(restricted)for(const key of [hidden,hiddenAccount,'TEST private move','TEST private service','TEST private reversal','TEST private invoice'])
          assert(!raw.includes(key),'restricted response leaked '+key);
      }catch(error){errors.push(error);}
    }
    return response;
  };
  const $=selector=>{const node=document.querySelector(selector);assert(node,'Missing '+selector);return node;};
  const count=selector=>document.querySelectorAll(selector).length;
  const has=(selector,needle)=>document.querySelector(selector)?.textContent.includes(needle);
  const set=(selector,value)=>{
    const node=$(selector);
    node.value=value;
    assert.equal(node.value,value,'filter value '+selector);
    node.dispatchEvent(new window.Event('change',{bubbles:true}));
  };
  const until=async(check,label)=>{
    const limit=Date.now()+12000;
    do{
      if(errors.length)throw errors[0];
      if(check())return;
      await new Promise(done=>setTimeout(done,15));
    }while(Date.now()<limit);
    assert.fail('Missing '+label+' after '+pages.map(p=>p.query.kind+'/'+p.status).join(', '));
  };
  const financial=name=>'[data-finance-filter="'+name+'"]';
  const moves='[data-movement-kind="room_change"]';
  const logs='[data-room-status-logs]',field=name=>logs+' [name="'+name+'"]';
  try{
    const signedIn=await fetch('/api/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(account)});
    assert.equal(signedIn.status,200);
    const data=await (await fetch('/api/state')).json();
    assert.equal(data.audit.length,500);
    assert.equal(data.auditTruncated,true);
    assert(!data.audit.some(a=>a.type==='assign'||a.type==='block'));
    await import(new URL('../web/app.js?audit-history='+randomUUID(),import.meta.url).href);
    $('[data-property="'+propertyId+'"]').click();
    $('#global-nav [data-view="dataCenter"]').click();
    $('#nav [data-view="roomMovement"]').click();
    await until(()=>document.querySelector(financial('from')),'movement filters');
    set(financial('from'),old);
    await until(()=>has('#content','TEST first move')&&count('[data-movement-kind="edit"]')===104,'full movement results');
    assert.equal(count(moves),restricted?2:3);
    assert.equal(has('#content','TEST private move'),!restricted);
    assert(!has('#content','TEST before midnight'));
    set(financial('to'),old);
    await until(()=>has('#content','TEST first move')&&count(moves)===(restricted?2:3),'single-day movements');
    set(financial('movement'),'room_change');
    await until(()=>count('[data-movement-kind]')===(restricted?2:3),'movement filter');
    set(financial('operator'),night.username);
    await until(()=>count(moves)===1&&has('#content','TEST first move'),'operator filter');
    assert(!has('#content','TEST sibling move'));
    set(financial('from'),previous);
    await until(()=>count(moves)===2&&has('#content','TEST before midnight'),'previous Malaysia operation day');
    set(financial('to'),previous);
    await until(()=>count(moves)===1&&has('#content','TEST before midnight')&&!has('#content','TEST first move'),'midnight cut-off');

    $('#content [data-open-stay="'+first+'"]').click();
    $('#detail-tab-audit').click();
    await until(()=>has('#detail-panel',night.username),'single stay history');
    assert.equal(count('[data-stay-audit] tr'),107,'one creation, two assignments and 104 edits');
    assert(!has('#detail-panel',peer.username),'a stay must not include activity on its sibling');
    $('#detail-tab-details').click();
    $('[data-reservation-history]').click();
    const parent='[data-reservation-history-query]';
    await until(()=>has(parent,sibling)&&has(parent,first)&&has(parent,peer.username),'whole reservation history');
    assert.equal(count(parent+' tbody tr'),restricted?108:109,'include only visible siblings');
    assert.equal(has(parent,hidden),!restricted);
    $('#utility-close').click();
    $('#detail-close').click();

    $('#global-nav [data-view="calendar"]').click();
    $('[data-cal-tool="room-logs"]').click();
    const logRows=()=>count(logs+' tbody tr');
    await until(()=>logRows()===100&&document.querySelector(logs+' [data-history-next]'),'first status page');
    assert.equal(count(logs+' thead th'),8);
    assert(!has(logs,'TEST old service'));
    $(logs+' [data-history-next]').click();
    await until(()=>has(logs,'TEST old service')&&has(logs,'TEST prior operation'),'earlier room status');
    assert.equal(has(logs,'TEST private service'),!restricted);
    assert(!has(logs,'TEST wrong property'));
    set(field('date'),previous);
    await until(()=>logRows()===1&&has(logs,'TEST prior operation'),'last millisecond before local midnight');
    set(field('date'),old);
    await until(()=>logRows()===(restricted?105:106)&&has(logs,'TEST old service'),'complete dated status results');
    assert(!has(logs,'TEST prior operation'));
    assert.equal(has(logs,'TEST private service'),!restricted);
    set(field('action'),'out_of_service');
    await until(()=>logRows()===(restricted?1:2)&&has(logs,'TEST old service'),'operation filter');
    set(field('room'),'R01');
    await until(()=>logRows()===1&&has(logs,'TEST old service'),'room filter');
    set(field('operator'),night.username);
    await until(()=>logRows()===1&&has(logs,'TEST old service'),'status operator');
    assert(!has(logs,'TEST private service'));
    assert(pages.some(p=>p.query.kind==='roomStatus'&&!p.query.from&&p.query.cursor),'manual next page must query older history');
    assert(pages.some(p=>p.query.kind==='roomStatus'&&p.query.from===old&&p.query.to===old&&p.query.cursor),'automatic paging for one operation date');
    for(const kind of ['movement','stay','reservation'])assert(pages.some(p=>p.query.kind===kind&&p.query.cursor),'expected additional '+kind+' page');

    $('#utility-close').click();
    $('#global-nav [data-view="dataCenter"]').click();
    $('#nav [data-view="commission"]').click();
    await until(()=>has('#content','TEST invoice 050'),'latest available commission history');
    assert.equal(has('#content','TEST private invoice'),!restricted);
    assert.equal(has('#content','TEST invoice 001'),restricted,'take the latest 50 after applying room scope');
    assert(!has('#content','TEST invoice 000'));
    assert.equal(($('#content').textContent.match(/TEST (?:private invoice|invoice \d{3})/g)||[]).length,50);

    $('#nav [data-view="parityWorkspace"]').click();
    const form=$('[data-parity-query]'),f=form.elements,csv=$('[data-parity-csv]');
    const results='[data-parity-results]',rows=()=>count(results+' tbody tr');
    const query=(kind,date,section='')=>{
      f.from.value=f.to.value=date;
      if(section)f.section.value=section;
      set('[data-parity-query] [name="kind"]',kind);
    };
    const ready=async(n,tag)=>until(()=>!csv.disabled&&rows()===n,tag);
    const originalCreate=URL.createObjectURL,originalClick=window.HTMLAnchorElement.prototype.click;
    try{
      const saved=[];
      let blob;
      URL.createObjectURL=value=>{blob=value;return originalCreate(value);};
      window.HTMLAnchorElement.prototype.click=function(){saved.push({blob,name:this.download});};
      const capture=async(kind,date)=>{
        const index=saved.length;
        csv.click();
        assert.equal(saved.length,index+1);
        assert.equal(saved[index].name,'jovian-'+kind+'-'+date+'-'+date+'.csv');
        const text=await saved[index].blob.text();
        assert.equal(text.split('\r\n').length,rows()+1,'complete data and one CSV header');
        return text;
      };

      query('financeChanges',old);
      assert(csv.disabled,'the query starts with exports disabled');
      await until(()=>document.querySelector(results+' [data-history-retry]'),'recoverable interruption on the second finance page');
      assert(failedCursor);
      assert.equal(rows(),0,'an incomplete report must not show a partial table');
      assert.equal(pages.filter(p=>p.query.kind==='finance').length,1);
      assert(csv.disabled);
      csv.click();
      assert.equal(saved.length,0);
      $(results+' [data-history-retry]').click();
      await ready(restricted?104:105,'full finance result after retry');
      assert.deepEqual(pages.filter(p=>p.query.kind==='finance').map(p=>p.query.cursor),[undefined,failedCursor]);
      const text=await capture('financeChanges',old);
      assert.equal(new Set(text.split('\r\n').slice(1)).size,rows(),'no duplicate of the retried page');
      for(const value of ['TEST explicit business','TEST posting business','TEST operation midnight']){
        assert(has(results,value)&&text.includes(value),value);
      }
      assert(!text.includes('TEST previous '));
      assert(text.includes('TEST unknown stay'));
      assert.equal(text.includes('TEST private reversal'),!restricted);
      assert.equal(has(results,'TEST private reversal'),!restricted);
      f.actor.value=night.username;
      f.actor.dispatchEvent(new window.Event('input',{bubbles:true}));
      assert(csv.disabled,'changing filters invalidates the last export');
      f.actor.dispatchEvent(new window.Event('change',{bubbles:true}));
      await ready(2,'operator filter');
      const filtered=await capture('financeChanges',old);
      assert(filtered.includes('TEST explicit business')&&filtered.includes('TEST operation midnight'));
      assert(!filtered.includes('TEST posting business'));
      f.actor.value='';
      const roomType=key=>data.orders.find(o=>o.id===key)?.roomTypeId;
      const reportFilter=name=>'[data-parity-query] [name="'+name+'"]';
      set(reportFilter('roomTypeId'),roomType(first));
      await ready(103,'room-only financial reversals');
      const rooms=await capture('financeChanges',old);
      assert(rooms.includes('TEST explicit business'));
      assert(!rooms.includes('TEST unknown stay')&&!rooms.includes('TEST private reversal'));
      if(!restricted){
        set(reportFilter('roomTypeId'),roomType(hiddenAccount));
        await ready(1,'bed-only financial reversals');
        assert((await capture('financeChanges',old)).includes('TEST private reversal'));
        set(reportFilter('source'),'direct');
        await ready(0,'no direct reversals on this bed');
        assert.equal((await capture('financeChanges',old)).split('\r\n').length,1);
      }
      f.roomTypeId.value='';
      set(reportFilter('source'),'direct');
      await ready(103,'direct-channel financial reversals');
      const direct=await capture('financeChanges',old);
      assert.equal(direct,rooms,'synthetic direct bookings exactly match the rooms');
      f.source.value='all';
      query('financeChanges',previous);
      await ready(3,'previous finance day');
      const earlier=await capture('financeChanges',previous);
      for(const value of ['TEST previous explicit','TEST previous posting','TEST previous operation'])assert(earlier.includes(value));
      assert(!earlier.includes('TEST operation midnight'));

      // The parent and two standalone bookings occur in both sources. The
      // parent's three child stays have distinct reception IDs of their own.
      // The older check-in exists only in audit and must survive deduplication.
      for(const kind of ['shiftAccrual','managerBusiness']){
        query(kind,today,'reception');
        await ready(restricted?5:7,kind+' reception rows');
        const reception=await capture(kind,today);
        assert.equal((reception.match(/test-history-night/g)||[]).length,1);
        assert.equal((reception.match(/test-history-admin/g)||[]).length,restricted?4:6);
        assert.equal(reception.includes('TEST account B4'),!restricted);
      }
      assert(pages.some(p=>p.query.kind==='commission'));
      assert(pages.some(p=>p.query.kind==='reception'));
    }finally{
      URL.createObjectURL=originalCreate;
      window.HTMLAnchorElement.prototype.click=originalClick;
    }
    assert.deepEqual(errors,[]);
  }finally{
    global.fetch=originalFetch;
    window.close();
  }
}

try{
  const fixture=seedHistory();
  const snapshot=store.read(admin);
  const countAudit=()=>store.db.prepare('SELECT count(*) AS n FROM audit').get().n;
  const before=countAudit();
  await new Promise(done=>server.listen(0,'127.0.0.1',done));
  const base='http://127.0.0.1:'+server.address().port;
  await run(base,manager,false,fixture);
  await run(base,limited,true,fixture);
  assert.equal(revision(),fixture.rev);
  assert.equal(countAudit(),before);
  assert.deepEqual(store.read(admin).orders,snapshot.orders);
  console.log('PASS historical audit: scoped movement, stay and reservation, status paging, finance retry/CSV, commission, reception and no writes');
}finally{
  server.closeAllConnections();
  await new Promise(done=>server.close(done));
  store.close();
}
