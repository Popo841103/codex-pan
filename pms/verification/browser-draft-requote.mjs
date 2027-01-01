// An isolated Chrome clerk and a second synthetic manager share a disposable
// in-memory database. Nothing outside this loopback server receives requests.
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {mkdirSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {Store} from '../server/store.js';
import {makeServer} from '../server/http.js';
import {folio,housekeepingTasks} from '../src/demo-store.js';

if(!process.argv[2]||!process.argv[3])throw Error('Provide Playwright and an output directory.');
const {chromium}=await import(pathToFileURL(resolve(process.argv[2])).href);
const output=resolve(process.argv[3]);
mkdirSync(output,{recursive:true});
const propertyId='TEST-KL',day='2028-02-28',second='2028-02-29',end='2028-03-01';
const warnings=new Set(),errors=[];
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||undefined});
async function review(language,arrival=false,termsTrial=false){
  const store=new Store(':memory:');
  let context,server;
  try{
    store.seedTestProperties();
    const identity=()=>({username:'TEST-'+randomUUID().slice(0,8),password:randomUUID(),propertyIds:[propertyId]});
    const staff=identity(),guest='TEST sample',phone='0000123';
    const manager=store.createUser({...identity(),role:'admin'});
    store.createUser({...staff,role:'operations'});
    const read=()=>store.read(manager);
    const revision=()=>read().revisions[propertyId];
    const save=command=>store.command(manager,{key:randomUUID(),expectedRevision:revision(),command:{propertyId,date:day,...command}});
    const roomTypeId=read().resources.find(r=>r.id===propertyId+'-R1').roomTypeId;
    const rate=(date,amount)=>save({type:'rates_bulk_update',planCode:'ALT',roomTypeIds:[roomTypeId],
      ranges:[{from:date,to:date}],weekdays:[1,2,3,4,5,6,7],amount,sale:'open'});
    save({type:'business_date_init'});
    save({type:'rate_plan_save',name:'TEST plan',code:'ALT',roomTypeIds:[roomTypeId]});
    rate(day,6000);rate(second,7025);
    const changeTax=amount=>save({type:'display_preferences_save',preferences:{taxes:{tourism:{
      enabled:true,amount,exemptCountries:['MY'],platformCollected:['agoda']
    }}}});
    if(arrival)changeTax(1025);
    const meal=(entryId,name,active)=>save({type:'directory_entry_save',kind:'meal',name,entryId,active,unitAmount:900});
    const breakfast=termsTrial?meal(undefined,'TEST breakfast',true).id:null;
    const amendTerms=quantity=>save({type:'rate_plan_update',planCode:'ALT',name:'TEST plan',roomTypeIds:[roomTypeId],
      inclusions:[{mealId:breakfast,quantity,per:'room'}],cancellationPolicy:{kind:'partial',percent:quantity*1000}});
    if(termsTrial)amendTerms(1);
    const initial=revision();
    server=makeServer(store);
    await new Promise(done=>server.listen(0,'127.0.0.1',done));
    assert.equal(server.address().address,'127.0.0.1');
    const base='http://127.0.0.1:'+server.address().port;
    context=await browser.newContext({viewport:{width:1440,height:960},serviceWorkers:'block'});
    await context.route('**/*',route=>new URL(route.request().url()).origin===base?route.continue():route.abort());
    const page=await context.newPage(),requests=[];
    page.setDefaultTimeout(12000);
    page.on('pageerror',e=>errors.push(e.message));
    page.on('request',req=>{
      if(req.method()!=='POST'||req.url()!==base+'/api/commands')return;
      const {expectedRevision,command}=req.postDataJSON();
      requests.push([command.type,expectedRevision,command.stays?.map(s=>s.nightlyRates.map(r=>r.amount))]);
    });
    const get=selector=>page.locator(selector);
    const click=selector=>get(selector).click();
    const row=(i,key)=>get('[data-row="'+i+'"] [data-field="'+key+'"]');
    const perNight=(i,d)=>get('[data-row="'+i+'"] [data-rate="'+d+'"]');
    async function snapshot(target,name){
      await target.waitFor();
      const content=await target.innerText();
      for(const value of [staff.username,staff.password,manager.username,phone,guest])assert(!content.includes(value));
      assert.equal(await target.locator('input,textarea,select').count(),0);
      await target.screenshot({path:join(output,language+'-'+name+'.png'),animations:'disabled'});
    }
    const total=get('#reservation-total');
    async function verifyPrices(quoted,sum){
      assert.equal(await get('[data-field=guestFirst]').inputValue(),guest);
      assert.equal(await get('[data-field=phone]').inputValue(),phone);
      assert.equal(await row(0,'ratePlanCode').inputValue(),'ALT');
      assert.equal(await row(1,'ratePlanCode').inputValue(),'');
      for(const [i,expected] of [[0,[6000,quoted]],[1,[8000,8501]]]){
        assert.equal(await row(i,'start').inputValue(),day);
        assert.equal(await row(i,'end').inputValue(),end);
        const prices=await Promise.all([day,second].map(d=>perNight(i,d).inputValue()));
        assert.deepEqual(prices.map(v=>Math.round(Number(v)*100)),expected);
      }
      assert((await total.innerText()).includes(sum));
    }
    async function submit(status){
      const [response]=await Promise.all([
        page.waitForResponse(r=>r.url()===base+'/api/commands'&&r.request().method()==='POST'),
        click('#reservation-form button[value=reserve]')
      ]);
      assert.equal(response.status(),status);
      if(status===409)assert.equal((await response.json()).error,'stale_revision');
    }

    if(arrival)await page.clock.setFixedTime(new Date(day+'T02:00:00Z'));
    await page.goto(base+'/web/');
    await page.fill('#login-form [name=username]',staff.username);
    await page.fill('#login-form [name=password]',staff.password);
    await click('#login-form button');
    await click('[data-property="'+propertyId+'"]');
    await page.selectOption('#language',language);
    if(termsTrial){
      await click('#new');
      await page.fill('[data-field=guestFirst]',guest);
      await row(0,'roomTypeId').selectOption(roomTypeId);
      await row(0,'start').fill(day);await row(0,'end').fill(end);
      await row(0,'ratePlanCode').selectOption('ALT');
      const terms=get('[data-plan-terms]');
      assert.match(await terms.innerText(),/TEST breakfast × 1.*10%/s);
      await snapshot(terms,'terms-original');
      amendTerms(3);
      await submit(409);
      await get('#reservation-error').waitFor();
      assert.match(await terms.innerText(),/TEST breakfast × 3.*30%/s);
      assert.equal(read().orders.length,0);
      assert.equal(revision(),initial+1);
      assert.match(await total.innerText(),/130\.25/);
      await snapshot(terms,'terms-changed');
      await snapshot(get('#reservation-error'),'terms-warning');
      await submit(200);
      await get('#reservation-dialog').waitFor({state:'hidden'});
      const order=read().orders[0];
      assert.equal(read().orders.length,1);
      assert.equal(order.planInclusions[0].quantity,3);
      assert.equal(order.cancellationPolicy.percent,3000);
      assert.equal(folio(order).due,13025);
      amendTerms(2);
      meal(breakfast,'TEST lunch',false);
      await page.reload();
      await click('#property-dialog[open] [data-property="'+propertyId+'"]');
      await page.selectOption('#language',language);
      await click('#global-nav [data-view=orders]');
      await click('#content [data-open-reservation="'+order.reservationId+'"]');
      await click('#utility-dialog [data-open-stay="'+order.id+'"]');
      const booked=get('#detail-dialog[open] [data-booked-terms]');
      await booked.locator('[data-meal-review]').waitFor();
      assert.match(await booked.innerText(),/TEST breakfast × 3.*30%/s);
      assert.doesNotMatch(await booked.innerText(),/TEST lunch|rate_meal_unavailable/);
      await snapshot(booked,'terms-booked');
      assert.equal(requests.length,2);
      assert.equal(read().orders[0].status,'confirmed');
      console.log('PASS '+language+' | same 130.25 | meal 1 -> 3 and policy 10 -> 30% | stale rejected | saved terms after rename and stop');
      return;
    }
    if(arrival){
      const direct=get('#reservation-form button[value=checkin]');
      const quote=get('#reservation-total [data-direct-quote]');
      const roomSelector='[data-row="0"] [data-field="roomTypeId"]';
      const openDraft=async()=>{
        await click('#new');
        await page.fill('[data-field=guestFirst]',guest);
        await page.selectOption(roomSelector,roomTypeId);
        await row(0,'start').fill(day);
        await row(0,'end').fill(end);
        await row(0,'ratePlanCode').selectOption('ALT');
        await page.fill('[data-person-field=name]','TEST arrival');
        assert(await direct.isDisabled());
        assert(await get('button[value=reserve]').isEnabled());
        await page.fill('[data-field=country]','SG');
        assert(await direct.isEnabled());
      };
      const checkin=async status=>{
        const [response]=await Promise.all([page.waitForResponse(r=>r.url()===base+'/api/commands'),direct.click()]);
        assert.equal(response.status(),status);
      };
      await openDraft();
      assert.match(await quote.innerText(),/20\.50.*150\.75/);
      await snapshot(total,'arrival-original');
      await page.fill('[data-field=country]','my');
      assert.match(await quote.innerText(),/130\.25/);
      await page.fill('[data-field=country]','SG');
      await page.selectOption('[data-field=source]','agoda');
      assert.match(await quote.innerText(),/130\.25/);
      await page.selectOption('[data-field=source]','direct');
      assert.match(await quote.innerText(),/20\.50.*150\.75/);
      changeTax(1250);
      await checkin(409);
      await get('#reservation-error').waitFor();
      assert.match(await quote.innerText(),/25\.00.*155\.25/);
      assert.equal(read().orders.length,0);
      assert.equal(await get('[data-person-field=name]').inputValue(),'TEST arrival');
      for(const width of [320,390,1440]){
        await page.setViewportSize({width,height:850});
        const layout=await total.evaluate(node=>{
          const form=node.closest('form'),button=form.querySelector('button[value=checkin]'),q=node.getBoundingClientRect(),b=button.getBoundingClientRect();
          return {fits:q.left>=0&&q.right<=innerWidth+1&&node.scrollWidth<=node.clientWidth+1,
            button:b.left>=0&&b.bottom<=innerHeight+1&&b.right<=innerWidth+1&&b.top>=0,
            overlap:b.top<q.bottom-1&&q.top<b.bottom-1&&b.left<q.right-1&&q.left<b.right-1};
        });
        assert.deepEqual(layout,{fits:true,button:true,overlap:false},language+' '+width+': '+JSON.stringify(layout));
        await snapshot(total,'arrival-'+width);
      }
      const afterArrival=()=>page.waitForResponse(r=>r.url()===base+'/api/commands'&&r.request().postDataJSON().command.type==='housekeeping_task');
      const cleaning=afterArrival();
      await checkin(200);
      assert.equal((await cleaning).status(),200);
      await get('#reservation-dialog').waitFor({state:'hidden'});
      const first=read().orders[0];
      assert.equal(first.status,'checked_in');
      assert.equal(folio(first).charge,15525);
      assert.equal(first.extraCharges.length,1);
      assert.equal(first.extraCharges[0].actor,staff.username);
      assert.equal(first.extraCharges[0].businessDate,day);
      assert.deepEqual(requests.map(r=>r[0]),['create_reservation','create_reservation','housekeeping_task']);
      assert.equal(revision(),initial+3);
      await page.reload();
      await click('#property-dialog[open] [data-property="'+propertyId+'"]');
      await page.selectOption('#language',language);
      await openDraft();
      await submit(200);
      await get('#reservation-dialog').waitFor({state:'hidden'});
      const secondStay=read().orders.find(o=>o.id!==first.id);
      assert.equal(secondStay.status,'confirmed');
      assert(!secondStay.resourceId);
      assert.equal(folio(secondStay).due,13025);
      await click('#global-nav [data-view=orders]');
      await click('#content [data-open-reservation="'+secondStay.reservationId+'"]');
      await click('#utility-dialog [data-open-stay="'+secondStay.id+'"]');
      const impact=get('#detail-dialog[open] [data-arrival-tax]');
      assert.match(await impact.innerText(),/25\.00.*155\.25/);
      await snapshot(impact,'arrival-detail');
      await click('[data-assign-first]');
      const unit=await get('#detail-resource option:not([disabled])').evaluateAll(options=>options.find(o=>o.value)?.value);
      assert(unit);
      await page.selectOption('#detail-resource',unit);
      await click('#detail-assign');
      const enter=get('#detail-dialog[open] [data-action=checkin]');
      await enter.waitFor();
      assert.equal(read().orders.find(o=>o.id===secondStay.id).status,'confirmed');
      const cleaning2=afterArrival();
      await enter.click();
      assert.equal((await cleaning2).status(),200);
      await enter.waitFor({state:'hidden'});
      const stored=read().orders.find(o=>o.id===secondStay.id);
      assert.equal(stored.status,'checked_in');
      assert.equal(folio(stored).charge,15525);
      assert.equal(read().orders.length,2);
      assert.equal(revision(),initial+7);
      assert.deepEqual(requests.map(r=>r[0]),['create_reservation','create_reservation','housekeeping_task','create_reservation','assign','checkin','housekeeping_task']);
      const tasks=()=>housekeepingTasks(read(),propertyId);
      const old=tasks().find(x=>x.resourceId===stored.resourceId);
      assert.equal(tasks().length,2);
      assert(tasks().every(x=>x.scheduleSource==='arrival'&&!x.scheduleReview));
      const free=read().resources.find(r=>r.roomTypeId===roomTypeId&&!read().orders.some(o=>o.resourceId===r.id));
      save({type:'assign',orderId:stored.id,resourceId:free.id,fromDate:day,reason:'TEST move'});
      assert.equal(tasks().filter(t=>t.scheduleReview).length,1);
      const check=read();
      if(await get('#detail-dialog[open]').count())await click('#detail-close');
      await click('#global-nav [data-view=calendar]');
      await click('#nav [data-view=hkCalendar]');
      await click('#refresh');
      const notice=get('[data-hk-review-notice]');
      await notice.waitFor();
      for(const width of [390,1440]){
        await page.setViewportSize({width,height:960});
        assert(await notice.evaluate(n=>n.scrollWidth<=n.clientWidth+1&&n.getBoundingClientRect().right<=innerWidth+1));
        await snapshot(notice,'cleaning-'+width);
      }
      await click('[data-hk-review-jump]');
      const rowRef='[data-hk-row="'+old.taskId+'"]';
      await get(rowRef).waitFor();
      assert.equal(await get(rowRef+' [data-hk-done]').count(),0);
      await snapshot(get('[data-hk-list]'),'old-cleaning');
      await click(rowRef+' [data-hk-set=cancelled]');
      await notice.waitFor({state:'hidden'});
      assert.equal(tasks().find(x=>x.taskId===old.taskId).status,'cancelled');
      await click('[data-hk-reset]');
      await click('[data-hk-generate]');
      await page.fill('#hk-gen [name=date]',old.date);
      await get('[data-hk-candidate]').first().waitFor();
      assert.equal(await get('[data-hk-candidate]').count(),1);
      assert((await get('[data-hk-candidate]').innerText()).includes(free.label));
      await snapshot(get('#hk-preview'),'new-cleaning');
      await click('#hk-gen button[type=submit]');
      await get('#utility-dialog').waitFor({state:'hidden'});
      const replacement=tasks().find(t=>t.resourceId===free.id);
      assert.equal(replacement.taskType,'checkout');
      assert.equal(replacement.date,old.date);
      assert.equal(replacement.scheduleSource,'calendar');
      assert.equal(tasks().length,3);
      assert.equal(revision(),initial+10);
      for(const key of ['orders','resources','blocks'])assert.deepEqual(read()[key],check[key]);
      assert.deepEqual(requests.slice(7).map(r=>r[0]),['housekeeping_task','housekeeping_task']);
      console.log('PASS '+language+' | direct check-in 409 then 200 | 130.25 + 25 = 155.25 | reserve, assign, check in | 2 stays');
      console.log('PASS '+language+' | moved stay | obsolete task cancelled | new departure confirmed | unchanged folios');
      return;
    }
    await click('#new');
    await page.fill('[data-field=guestFirst]',guest);
    await page.fill('[data-field=phone]',phone);
    await row(0,'roomTypeId').selectOption(roomTypeId);
    await row(0,'start').fill(day);
    await row(0,'end').fill(end);
    await row(0,'ratePlanCode').selectOption('ALT');
    await click('#reservation-form [data-command=add]');
    await row(1,'roomTypeId').selectOption(roomTypeId);
    await row(1,'ratePlanCode').selectOption('');
    await row(1,'nightly').fill('80');
    await click('[data-row="1"] details:has([data-rate]) > summary');
    await perNight(1,second).fill('85.01');
    await verifyPrices(7025,'295.26');
    await snapshot(total,'initial');
    assert.deepEqual(requests,[]);

    // The manager posts after the clerk's first quote, before the clerk saves.
    rate(second,9200);
    const afterRate=read();
    assert.equal(revision(),initial+1);
    await submit(409);
    const issue=get('#reservation-error');
    await issue.waitFor();
    const message=await issue.innerText();
    assert.match(message,({zh:/房价已变动/,en:/Rates changed/,ms:/Kadar berubah/})[language]);
    warnings.add(message);
    await verifyPrices(9200,'317.01');
    assert.deepEqual(requests,[['create_reservation',initial,[[6000,7025],[8000,8501]]]]);
    assert.equal(revision(),initial+1);
    assert.equal(read().orders.length,0);
    assert.equal(read().reservations.length,0);
    assert.deepEqual(read().audit,afterRate.audit);
    await snapshot(total,'updated');

    await submit(200);
    await get('#reservation-dialog').waitFor({state:'hidden'});
    const saved=read();
    assert.deepEqual(requests,[
      ['create_reservation',initial,[[6000,7025],[8000,8501]]],
      ['create_reservation',initial+1,[[6000,9200],[8000,8501]]]
    ]);
    assert.equal(revision(),initial+2);
    assert.equal(saved.reservations.length,1);
    assert.equal(saved.orders.length,2);
    assert.equal(saved.reservations[0].guest,guest);
    assert.deepEqual(saved.rateChanges,afterRate.rateChanges);
    const stays=saved.reservations[0].stayIds.map(id=>saved.orders.find(o=>o.id===id));
    assert.deepEqual(stays.map(o=>o.nightlyRates.map(r=>r.amount)),[[6000,9200],[8000,8501]]);
    assert.deepEqual(stays.map(o=>folio(o).due),[15200,16501]);
    for(const o of stays){
      assert.equal(o.phone,phone);assert.equal(o.status,'confirmed');
      assert.equal(folio(o).paid,0);assert.equal(folio(o).deposit,0);
    }
    await click('#global-nav [data-view=orders]');
    await click('#content [data-open-reservation="'+saved.reservations[0].id+'"]');
    const bill=get('#utility-dialog[open] .folio-grid').first();
    await bill.waitFor();
    assert.deepEqual((await bill.locator('strong').allTextContents()).map(s=>Number(s.replace(/[^0-9]/g,''))),
      [31701,0,31701,0]);
    await snapshot(bill,'saved');
    assert.equal(revision(),initial+2);
    assert.equal(requests.length,2);
    console.log('PASS '+language+' | 409, no reservation | reviewed 295.26 -> 317.01 | 200, 1 booking, 2 stays, 1 revision');
  }finally{
    await context?.close();
    if(server?.listening){
      const done=new Promise(resolve=>server.close(resolve));
      server.closeAllConnections();await done;
    }
    store.close();
  }
}
try{
  for(const language of ['zh','en','ms']){
    await review(language);
    await review(language,true);
    await review(language,false,true);
  }
  assert.equal(warnings.size,3);
  assert.deepEqual(errors,[]);
}finally{await browser.close();}
