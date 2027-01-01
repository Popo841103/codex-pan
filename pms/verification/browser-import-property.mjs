// The sole database is an in-memory test store. No live PMS URLs or OTA access.
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {mkdirSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {Store} from '../server/store.js';
import {makeServer} from '../server/http.js';
import {folio} from '../src/demo-store.js';
import {syncCommand} from '../src/smartorder-sync.js';

const {chromium}=await import(pathToFileURL(resolve(process.argv[2])).href);
const output=resolve(process.argv[3]);
mkdirSync(output,{recursive:true});
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH});
async function scenario(lang){
  const store=new Store(':memory:'),errors=[],requests=[],checks=[],propertyId='TEST-KL';
  let server,ctx;
  try{
    store.seedTestProperties();
    const auth={username:'TEST-'+randomUUID().slice(0,8),password:randomUUID(),propertyIds:[propertyId,'TEST-PG']};
    const admin=store.createUser({...auth,role:'admin'});
    const read=()=>store.read(admin),other=()=>read().revisions['TEST-PG'];
    const baseline=other();
    server=makeServer(store);
    await new Promise(r=>server.listen(0,'127.0.0.1',r));
    const base='http://127.0.0.1:'+server.address().port;
    ctx=await browser.newContext({viewport:{width:lang==='ms'?412:1380,height:946},serviceWorkers:'block'});
    let breakSecond=false;
    await ctx.route('**/*',async r=>{
      const req=r.request();
      if(new URL(req.url()).origin!==base)return r.abort();
      if(req.url()===base+'/api/import/booking-references')checks.push(req.postDataJSON());
      if(req.url()===base+'/api/commands'){
        const {command}=req.postDataJSON();
        requests.push({type:command.type,propertyId:command.propertyId,part:command.part,bytes:req.postDataBuffer().length});
        if(breakSecond&&command.part===2){
          breakSecond=false;
          return r.fulfill({status:409,contentType:'application/json',body:JSON.stringify({error:'stale_revision'})});
        }
      }
      return r.continue();
    });
    const page=await ctx.newPage();
    page.setDefaultTimeout(12000);
    page.on('pageerror',e=>errors.push(e.message));
    page.on('dialog',async d=>{if(d.type()==='prompt')await d.accept('Synthetic undo');else await d.dismiss();});
    const el=selector=>page.locator(selector);
    const upload=async(kind,file,csv)=>{
      await page.selectOption('#import-kind',kind);
      await page.setInputFiles('#import-file',{name:file,mimeType:'text/csv',buffer:Buffer.from(csv)});
      await el('#import-preview h3').filter({hasText:file}).waitFor();
    };
    const preview=()=>el('#import-preview').innerText();
    const log=file=>el('[data-import-log] tbody tr').filter({hasText:file});
    const run=async file=>{await page.click('#import-run');await log(file).waitFor();};
    await page.goto(base+'/web/');
    await page.fill('#login-form [name=username]',auth.username);
    await page.fill('#login-form [name=password]',auth.password);
    await page.click('#login-form button');
    await page.click('[data-property="'+propertyId+'"]');
    await page.selectOption('#language',lang);
    await page.click('#global-nav [data-view=resourcesSettings]');
    await page.click('#nav [data-view=importCenter]');
    await upload('roomTypes','wrong.csv','Room type,Rate\nSynthetic,"180,50"');
    assert(await el('#import-run').isDisabled());
    await upload('roomTypes','types.csv','Nama jenis bilik,Nama Inggeris,Nama Melayu,Tetamu maksimum,Kadar lalai,Sabtu,Ahad\n测试双床,Test Twin,Ujian Kembar,2,180.50,208.10,220.00');
    for(const part of ['180.50','208.10','220.00','Ujian Kembar'])assert((await preview()).includes(part));
    assert.equal(requests.length,0);
    for(const selector of ['#import-file','#import-kind','#import-template','#import-run']){
      const rect=await el(selector).boundingBox();
      assert(rect&&rect.x>=0&&rect.x+rect.width<=page.viewportSize().width+1,selector+' within viewport');
    }
    await page.screenshot({path:join(output,lang+'-rates.png')});
    await run('types.csv');
    await upload('rooms','rooms.csv','Nombor bilik,Jenis bilik,Tingkat\nTEST A,Ujian Kembar,2\nTEST B,Test Twin,2');
    assert.equal(await el('[data-import-room-target]').count(),2);
    await run('rooms.csv');
    const ids=read().resources.filter(o=>o.label==='TEST A'||o.label==='TEST B').map(o=>o.roomTypeId);
    assert.equal(ids.length,2);assert.equal(new Set(ids).size,1);
    // Reuse the actual template fields in a second local booking preview.
    // A row with a channel ID but no channel must stop before any preflight.
    const stock=read(),priorCommands=requests.length,priorChecks=checks.length;
    await upload('rooms','duplicate-name.csv','Room,Room type,Floor\nTest   A,Test Twin,3');
    assert(await el('#import-run').isDisabled());
    assert.match(await preview(),{zh:/同名|重名|重复/,en:/already|duplicate/i,ms:/sama|berulang/i}[lang]);
    const localHeader=lang==='ms'
      ?'Nama tetamu,Nombor bilik,Tarikh daftar masuk,Tarikh daftar keluar,Jumlah harga bilik,Saluran,Nombor tempahan saluran,Telah dibayar,Kaedah bayaran,Status'
      :lang==='zh'?'客人姓名,房号,入住日期,退房日期,总房费,渠道,渠道订单号,已付,付款方式,状态'
      :'Guest name,Room,Arrival,Departure,Room total,Source,Channel order ID,Paid,Payment method,Status';
    const localRow=localHeader+'\nTEST,TEST A,2029-02-01,2029-02-02,180,,TEST-002,50,'+
      {zh:'渠道代收,预订',en:'ota,Reserved',ms:'Dikutip OTA,Ditempah'}[lang];
    await upload('bookings','check-source.csv',localRow);
    assert(await el('#import-run').isDisabled());
    assert.match(await preview(),{zh:/请填写渠道/,en:/provide the channel/i,ms:/nyatakan saluran/i}[lang]);
    const originalSize=page.viewportSize();
    for(const width of [360,412]){
      await page.setViewportSize({width,height:946});
      const fits=await el('#import-preview tbody tr td:last-child').evaluate(e=>{
        const b=e.getBoundingClientRect(),p=e.closest('#import-preview');
        return b.left>=0&&b.right<=innerWidth&&p.scrollWidth<=p.clientWidth+1&&e.scrollWidth<=e.clientWidth+1;
      });
      assert(fits,lang+' channel guidance must be readable without horizontal scrolling at '+width);
    }
    await page.setViewportSize(originalSize);
    await page.screenshot({path:join(output,lang+'-missing-source.png')});
    const refHeading=localHeader.split(',')[6];
    await upload('bookings','check-header.csv',localRow.replace('180,,','180,Agoda,').replace(refHeading,'Reservation number'));
    assert(await el('#import-run').isDisabled());
    assert.match(await preview(),{zh:/无法判断/,en:/cannot tell/i,ms:/tidak dapat/i}[lang]);
    await page.screenshot({path:join(output,lang+'-ambiguous.png')});
    await upload('bookings','checked.csv',localRow.replace('180,,','180,Agoda,').replace(refHeading,'OTA order ID'));
    assert.match(await el('[data-import-reference]').innerText(),/TEST-002/);
    assert(!(await el('#import-run').isDisabled()));
    assert.match(await el('[data-import-source]').innerText(),/Agoda/i);
    assert.match(await el('[data-import-method]').innerText(),{zh:/OTA代收/,en:/Collected by OTA/,ms:/Dikutip OTA/}[lang]);
    await el('[data-import-method]').scrollIntoViewIfNeeded();
    await page.screenshot({path:join(output,lang+'-method.png')});
    assert.equal(checks.length,priorChecks);
    assert.equal(requests.length,priorCommands);
    assert.deepEqual(read(),stock);
    // The two test properties share room labels. A foreign site designation,
    // unsupported status, critical heading or conflict must not even preflight.
    const splitHeader='Property ID,Guest,Room,Arrival,Arrival time,Departure,Departure time,Total,Paid amount,Source,OTA Reference,Booking status';
    const baseLine='TEST-KL,TEST ALPHA,TEST A,2029-06-01,15:15,2029-06-03,20:30,120.25,60.25,Hotels.com,0005,';
    const nextLine='TEST-KL,TEST BETA,TEST A,2029-06-03,20:30,2029-06-04,11:00,100,0,Trip.com,0006,';
    const extraLine=',TEST GAMMA,TEST B,2029-06-01,15:15,2029-06-03,20:30,50.50,,Agoda,0007,';
    const putRows=(file,lines,heading=splitHeader)=>upload('bookings',file,[heading,...lines].join('\n'));
    for(const [file,issue,line,head] of [
      ['property','property_mismatch',baseLine.replace('TEST-KL','TEST-PG')],
      ['state','status',baseLine+'Cancelled'],
      ['clock','time_conflict',baseLine.replace('06-01,','06-01 14:30,')],
      ['currency','currency',baseLine,splitHeader.replace('Paid amount','Paid amount (US$)')],
      ['currency-room','currency',baseLine,splitHeader.replace('Total','Total (SGD/night)')],
      ['method-note','method',baseLine+',(Cash)',splitHeader+',Method'],
      ['paid','critical_heading',baseLine,splitHeader.replace('Paid amount','Payment status')]
    ]){
      await putRows(file+'.csv',[line],head);
      assert(await el('#import-run').isDisabled(),file);
      assert.equal(await el('[data-import-issue]').getAttribute('data-import-issue'),issue);
      if(file==='currency')await el('#import-preview').screenshot({path:join(output,lang+'-currency.png')});
      if(file==='property')await el('#import-preview').screenshot({path:join(output,lang+'-foreign.png')});
    }
    await putRows('split-overlap.csv',[baseLine,nextLine.replace('20:30','20:29')]);
    assert(await el('#import-run').isDisabled());
    await putRows('split.csv',[baseLine,nextLine,extraLine]);
    assert.equal(await el('[data-import-sum=charges]').getAttribute('data-amount'),'27075');
    assert.equal(await el('[data-import-sum=paid]').getAttribute('data-amount'),'6025');
    assert.equal(await el('[data-import-property-matches]').innerText(),'2 / 3');
    assert.equal(stock.businessDates[propertyId],null);
    const dayNote=el('[data-import-business-day]');
    assert.equal(await dayNote.getAttribute('data-import-business-day'),'unset');
    assert.match(await dayNote.innerText(),{zh:/未初始化营业日/,en:/no business date/i,ms:/belum ditetapkan/i}[lang]);
    assert.equal(await el('[data-import-unreported]').innerText(),'1');
    assert.deepEqual(await el('[data-import-paid]').evaluateAll(ns=>ns.map(n=>n.dataset.importPaid)),['6025','0','unknown']);
    assert.match(await el('[data-import-source]').first().innerText(),/Hotels\.com/);
    assert(!(await el('#import-run').isDisabled()));
    for(const w of [320,390,originalSize.width]){
      await page.setViewportSize({width:w,height:1450});
      assert(await el('#import-preview').evaluate(n=>n.scrollWidth<=n.clientWidth+1&&n.getBoundingClientRect().right<=innerWidth+1));
    }
    assert.equal(await el('[data-import-default-method]').count(),1);
    // The mobile header is sticky. Verify that the first line can be read
    // with the real header present, not just in a clipped element shot.
    const importPanel=el('#import-preview');
    await importPanel.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
    assert(await importPanel.locator('h3').evaluate(el=>{
      const box=el.getBoundingClientRect();
      return el.contains(document.elementFromPoint(box.x+10,box.y+box.height/2));
    }));
    await importPanel.screenshot({path:join(output,lang+'-scoped.png')});
    await page.setViewportSize(originalSize);
    assert.equal(requests.length,priorCommands);
    assert.equal(checks.length,priorChecks);
    assert.deepEqual(read(),stock);
    const header='Guest,Room,Arrival,Departure,Total,Paid,Source,Channel order id\n';
    const first='Test,TEST A,2029-01-03 15:00,2029-01-06 20:30,100.01,25,Agoda,SYN-1';
    const second='Test,TEST A,2029-01-06 20:30,2029-01-07 12:00,0,0,Booking.com,SYN-2';
    for(const source of ['Booking.com','Trip.com','Agoda','Hotels.com']){
      const line=first.replace('Agoda',source);
      await upload('bookings','duplicate-'+source+'.csv',header.replace('Channel order id','OTA order number')+line+'\n'+line.replace('TEST A','TEST B'));
      assert(await el('#import-run').isDisabled());
      assert.match(await preview(),{zh:/同一/,en:/reference/,ms:/rujukan/}[lang]);
    }
    assert.equal(requests.length,priorCommands);
    assert.deepEqual(read(),stock);
    await upload('bookings','duplicate.csv',header+first+'\n'+first.replace('TEST A','TEST B'));
    assert(await el('#import-run').isDisabled());assert((await preview()).includes({zh:'同一',en:'reference',ms:'rujukan'}[lang]));
    await upload('bookings','overlap.csv',header+first+'\n'+second.replace('20:30','20:29'));
    assert(await el('#import-run').isDisabled());
    assert.equal(read().orders.length,0);
    await upload('bookings','valid.csv',header+first+'\n'+second);
    for(const part of ['100.01','25.00','20:30'])assert((await preview()).includes(part));
    await page.screenshot({path:join(output,lang+'-handoff.png')});
    await run('valid.csv');
    assert.equal(read().orders[0].transactions[0].businessDate,null);
    assert.deepEqual(read().orders.map(o=>[o.arrivalTime,o.departureTime,folio(o).charge,folio(o).paid]),[['15:00','20:30',10001,2500],['20:30','12:00',0,0]]);
    assert.equal(requests.length,3);
    await log('valid.csv').locator('[data-import-undo]').click();
    await log('valid.csv').locator('[data-import-undo]').waitFor({state:'detached'});
    assert.equal(read().orders.length,0);
    if(lang==='ms'){
      const csv='Room,Room type,Floor\n'+Array.from({length:115},(_,n)=>'SYN-'+n+'-'+('林'.repeat(25))+',Test Twin,3').join('\n');
      await upload('rooms','parts.csv',csv);
      breakSecond=true;
      await run('parts.csv');
      await el('#import-error').filter({hasText:'1 / '}).waitFor();
      assert.equal(await el('#import-file').isDisabled(),false);
      assert.match(await log('parts.csv').innerText(),/1\s*\/\s*2/);
      const done=read().resources.filter(o=>o.label.startsWith('SYN-')).length;
      assert(done>0&&done<115);
      await page.screenshot({path:join(output,lang+'-interrupted.png')});
      await log('parts.csv').locator('[data-import-undo]').click();
      await log('parts.csv').locator('[data-import-undo]').waitFor({state:'detached'});
      assert(!read().resources.some(o=>o.label.startsWith('SYN-')));
      await upload('rooms','retry.csv',csv);await run('retry.csv');
      await log('retry.csv').filter({hasText:'115'}).waitFor();
      assert.equal(read().resources.filter(o=>o.label.startsWith('SYN-')).length,115);
    }
    // A different source supplied two identifiers for one booking. The second
    // one stays server-side, so only the preflight can detect this collision.
    const alt='TEST-EXTRA-007';
    const fixture=syncCommand(read(),propertyId,{orderNum:'SIM-7',channelName:'Booking.com',
      channelOrderNums:['TEST-PRIMARY',alt],reserveStatus:2,currency:'MYR',totalPaidAmount:80,
      accomOrderInfos:[{roomOrderNum:1,roomSerialNum:'R01',status:40,checkInTime:'2029-04-05',
        checkOutTime:'2029-04-06',roomTotalAmount:150}]},'synthetic');
    store.command(admin,{key:randomUUID(),expectedRevision:read().revisions[propertyId],command:fixture.command});
    const original=read();
    assert(!JSON.stringify(original).includes(alt));
    await page.reload();
    await page.click('[data-property="'+propertyId+'"]');
    await page.selectOption('#language',lang);
    await page.click('#global-nav [data-view=resourcesSettings]');
    await page.click('#nav [data-view=importCenter]');
    const attempts=checks.length,commands=requests.length;
    const csv='Guest,Room,Arrival,Departure,Total,Paid,Source,Channel order id,Notes\n'+Array.from({length:16},(_,n)=>{
      const day=v=>'2029-05-'+String(v).padStart(2,'0');
      return ['TEST GUEST','R02',day(n+1),day(n+2),'180','80','Booking.com',
        n===15?alt:'LOCAL-'+n,'x'.repeat(1700)].join(',');
    }).join('\n');
    await upload('bookings','collision.csv',csv);
    assert.equal(checks.length,attempts);
    await page.click('#import-run');
    await el('#import-error').filter({hasText:'17'}).waitFor();
    assert(!(await el('#import-error').innerText()).includes(alt));
    assert.equal(requests.length,commands);
    assert.equal(checks.length-attempts,2);
    const rows=checks.slice(attempts).flatMap(c=>c.rows);
    assert.equal(rows.length,16);
    assert(rows.every(r=>Object.keys(r).sort().join(',')==='channelOrderId,row,source'));
    assert(!JSON.stringify(checks).includes('TEST GUEST'));
    assert.deepEqual(read(),original);
    await el('#import-error').scrollIntoViewIfNeeded();
    await page.screenshot({path:join(output,lang+'-reference.png')});
    await upload('bookings','clear.csv',csv.replace(alt,'UNIQUE-016'));
    await run('clear.csv');
    await log('clear.csv').filter({hasText:/2\s*\/\s*2/}).waitFor();
    assert.equal(requests.length-commands,2);
    assert.equal(read().orders.length,17);
    const added=read().orders.filter(o=>o.id!==original.orders[0].id);
    assert.equal(added.length,16);
    assert(added.every(o=>folio(o).paid===8000&&folio(o).charge===18000));
    await log('clear.csv').locator('[data-import-undo]').click();
    await log('clear.csv').locator('[data-import-undo]').waitFor({state:'detached'});
    assert.deepEqual(read().orders,original.orders);
    const verified=read(),previousChecks=checks.length;
    await putRows('saved-split.csv',[baseLine,nextLine,extraLine]);await run('saved-split.csv');
    const saved=read().orders.filter(o=>!verified.orders.some(v=>v.id===o.id));
    assert.equal(saved.length,3);
    const hot=saved.find(o=>o.channelOrderId==='0005');
    assert.equal(hot.importedChannel,'Hotels.com');assert.equal(hot.source,'other');
    assert.equal(hot.departureTime,'20:30');
    assert.equal(folio(hot).paid,6025);assert.equal(folio(hot).charge,12025);
    assert.equal(checks.length,previousChecks+1);
    assert(checks.at(-1).rows.every(r=>Object.keys(r).sort().join(',')==='channelOrderId,row,source'));
    await page.reload();
    await page.click('[data-property="'+propertyId+'"]');
    await page.selectOption('#language',lang);
    await page.click('#global-nav [data-view=orders]');
    await page.selectOption('#order-source','recorded:Hotels.com');
    assert.equal(await el('#content tbody tr').count(),1);
    assert.match(await el('#content tbody').innerText(),/TEST ALPHA/);
    await page.click('#content [data-open-stay]');
    await page.click('#detail-tab-channel');
    const info=el('#detail-body .order-meta');
    assert.match(await info.innerText(),/Hotels\.com/);assert.match(await info.innerText(),/0005/);
    await info.screenshot({path:join(output,lang+'-tag.png')});
    assert.deepEqual(read().orders.filter(o=>!saved.some(v=>v.id===o.id)),verified.orders);
    console.log('PASS',lang,'foreign site, cancelled, foreign currency, annotated method, conflicting times and ambiguous paid rejected, explicit 0 and unknown distinct, original Hotels.com retained, filtered in shared store, no live channels');
    assert(requests.every(r=>r.propertyId===propertyId&&r.bytes<=32768));
    assert.equal(other(),baseline);
    assert.deepEqual(errors,[]);
    console.log('PASS',lang,'room-type prices, rooms, missing source blocked, payment preview, rejected duplicates, timed handoff, receipt, row 17 blocked before writes, 16 bookings in two parts, rollback, isolation;',requests.length,'local commands, largest',Math.max(...requests.map(r=>r.bytes)),'bytes');
  }finally{
    await ctx?.close();
    if(server?.listening){server.closeAllConnections();await new Promise(r=>server.close(r));}
    store.close();
  }
}
try{for(const lang of ['ms','zh','en'])await scenario(lang);}finally{await browser.close();}
