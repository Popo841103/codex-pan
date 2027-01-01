import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { Store } from '../server/store.js';
import { makeServer } from '../server/http.js';

const propertyId='TEST-PG',slug='synthetic-rates',from='2028-02-29',middle='2028-03-01',to='2028-03-02';
async function setup(t){
  const db=new Store(':memory:');
  t.after(()=>db.close());
  db.seedTestProperties();
  const user=db.createUser({username:'synthetic-rates',password:randomUUID(),role:'admin',propertyIds:[propertyId]});
  const read=()=>db.read(user);
  const send=(type,fields={})=>db.command(user,{key:randomUUID(),expectedRevision:read().revisions[propertyId],
    command:{type,propertyId,...fields}});
  const room=read().resources.find(r=>r.id===propertyId+'-R1').roomTypeId;
  const bed=send('room_type_save',{names:{en:'Test Bed'},productId:'bed',gender:'any',maxGuests:1}).id;
  const suite=send('room_type_save',{names:{en:'Test Suite'},productId:'suite',gender:'any',maxGuests:4}).id;
  const dorm=send('physical_room_save',{roomTypeId:bed,kind:'dorm',label:'Test Dorm',floor:'1',bedLabels:['A','B']}).id+'-space';
  send('suite_save',{roomTypeId:suite,roomIds:[propertyId+'-R1',dorm],label:'Test Whole'});
  const roomTypeIds=[room,bed,suite];
  send('rate_plan_save',{code:'SELL',name:'Test',roomTypeIds});
  for(const [i,id] of roomTypeIds.entries())send('rates_bulk_update',{planCode:'SELL',weekdays:[1,2,3,4,5,6,7],
    roomTypeIds:[id],ranges:[{from,to:middle}],amount:[9000,4300,23000][i]});
  send('site_save',{enabled:true,slug,roomTypeIds,title:{en:'Test only'},planCodes:['SELL']});
  const server=makeServer(db);
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  t.after(()=>new Promise(resolve=>server.close(resolve)));
  const origin='http://127.0.0.1:'+server.address().port,site='/sites/'+slug;
  const get=async path=>{
    const response=await fetch(origin+path,{headers:{connection:'close'}});
    assert.equal(response.status,200);
    assert.match(response.headers.get('content-type'),/^text\/html/);
    assert.equal(response.headers.get('cache-control'),'no-store');
    return response.text();
  };
  const search=(lang,start=from)=>get(site+'?'+new URLSearchParams({lang,from:start,to,guests:'1'}));
  const post=async (lang,changes={})=>{
    const body=new URLSearchParams({lang,from,to,guests:'1',rooms:'1',roomType:room,name:'TestPersonOnly',
      contact:'synthetic@example.invalid',...changes});
    const res=await fetch(origin+site+'/request',{method:'POST',body,headers:{origin,connection:'close'},redirect:'manual'});
    assert.equal(res.status,303);
    const location=res.headers.get('location');
    assert.doesNotMatch(location,/TestPersonOnly|synthetic%40/);
    const html=await get(location);
    assert.doesNotMatch(html,/TestPersonOnly|synthetic@example\.invalid/);
    return {params:new URL(location,origin).searchParams,html};
  };
  const writes=()=>db.db.prepare('SELECT total_changes() n').get().n;
  return {search,post,writes,send,room,bed,suite,db,origin,site};
}

test('published site closes the audited arrival in all languages, including stale single and combined forms',async t=>{
  const {search,post,send,writes,room,bed}=await setup(t);
  send('business_date_init',{date:from});
  assert.match(await search('en'),/data-multi-room-request/);
  send('night_audit');
  const before=writes();
  for(const [lang,message] of Object.entries({zh:'该入住日已停止接受预订',en:'This check-in date is closed',ms:'Tempahan untuk tarikh daftar masuk ini telah ditutup'})){
    const closed=html=>{
      assert.equal(html.split(message).length,2,lang);
      assert.doesNotMatch(html,/class="request"|data-multi-room-request/);
    };
    closed(await search(lang));
    for(const fields of [{},{multi:'1',['select_'+room]:1,['select_'+bed]:1}]){
      const {params,html}=await post(lang,fields);
      assert.equal(params.get('requestError'),'audited');
      assert.equal(params.has('sent'),false);
      closed(html);
    }
    assert.match(await search(lang,middle),/data-multi-room-request/);
  }
  assert.equal(writes(),before);
  assert.match((await post('en',{from:middle})).params.get('sent'),/^[A-F0-9]{8}$/);
});

test('combined requests explain shared capacity and do not count a bed inside the same suite twice',async t=>{
  const {search,post,writes,room,bed,suite,db}=await setup(t);
  const before=writes();
  for(const [lang,warning] of Object.entries({zh:'共用',en:'share',ms:'berkongsi'})){
    const forms=(await search(lang)).match(/<form class="request"[\s\S]*?<\/form>/g);
    assert.equal(forms.length,3);
    for(const form of forms){
      assert.match(form,/data-shared-inventory/);
      assert.ok(form.includes(warning));
    }
    const {params,html}=await post(lang,{multi:'1',['select_'+bed]:1,['select_'+suite]:1});
    assert.equal(params.get('requestError'),'room_count');
    assert.ok(html.match(/<p class="notice[^"]*">([^<]+)/)?.[1].includes(warning));
  }
  assert.equal(writes(),before);
  // The second independent room is still available outside the suite.
  const {params}=await post('en',{multi:'1',['select_'+room]:1,['select_'+suite]:1});
  assert.match(params.get('sent'),/^[A-F0-9]{8}$/);
  const result=db.lookupBookingRequest({slug,reference:params.get('sent'),contact:'synthetic@example.invalid'});
  assert.equal(result.quotedTotal,64000);
  assert.equal(result.status,'pending');
});

test('quote metadata has a separate bounded form allowance, without raising the guest input limit',async t=>{
  const {origin,site,search,post,writes,room}=await setup(t);
  const before=writes();
  const html=await search('en');
  const value=html.match(new RegExp('name="quote_'+room+'" value="([0-9a-f]{64})"'))[1];
  const markers={quoteVersion:1,['quote_'+room]:value};
  for(let i=0;i<120;i++)markers['quote_TEST-'+i]=value;
  assert.ok(new URLSearchParams(markers).toString().length>8192);
  for(const extra of [{note:'x'.repeat(8200)},{['quote_X']:'a'.repeat(66000)}]){
    const res=await fetch(origin+site+'/request',{method:'POST',headers:{origin,connection:'close'},redirect:'manual',
      body:new URLSearchParams({...markers,...extra})});
    assert.equal(res.status,413);
  }
  assert.equal(writes(),before);
  assert.match((await post('en',markers)).params.get('sent'),/^[A-F0-9]{8}$/);
});

test('recheck only selected public rates and show the new quote before taking a changed request',async t=>{
  const {search,post,writes,send,room,bed,suite,db}=await setup(t);
  const change=(id,start,end,amount,extra={})=>send('rates_bulk_update',{planCode:'SELL',weekdays:[1,2,3,4,5,6,7],
    roomTypeIds:[id],ranges:[{from:start,to:end}],amount,...extra});
  const tags=async lang=>{
    const html=await search(lang);
    const forms=html.match(/<form class="request"[\s\S]*?<\/form>/g);
    assert.equal(forms.length,3);
    const extract=form=>Object.fromEntries(Array.from(form.matchAll(/<input type="hidden" name="(quote[^"]+)" value="([^"]+)"/g),m=>[m[1],m[2]]));
    const first=extract(forms[0]);
    assert.equal(first.quoteVersion,'1');
    for(const id of [room,bed,suite])assert.match(first['quote_'+id],/^[0-9a-f]{64}$/);
    for(const other of forms.slice(1))assert.deepEqual(extract(other),first);
    return first;
  };
  const old=await tags('zh');
  change(room,from,middle,19000);
  const checkChanged=async (lang,fields,words)=>{
    const before=writes();
    const {params,html}=await post(lang,fields);
    assert.equal(params.get('requestError'),'quote_changed');
    assert.equal(params.has('sent'),false);
    assert.ok(html.includes(words),lang);
    assert.match(html,/class="request"/);
    assert.equal(writes(),before);
  };
  await checkChanged('zh',old,'报价已更新');
  await checkChanged('en',{...old,multi:'1',['select_'+room]:1,['select_'+bed]:1},'quote has changed');
  await checkChanged('ms',old,'Sebut harga telah berubah');
  const fresh=await tags('en');
  await checkChanged('en',{...fresh,['quote_'+room]:''},'quote has changed');
  await checkChanged('en',{...fresh,quoteVersion:'2'},'quote has changed');
  // Another type changed. A valid single-room request is unaffected.
  change(bed,from,middle,8000);
  const accepted=await post('en',fresh);
  const lookup=()=>db.lookupBookingRequest({slug,reference:accepted.params.get('sent'),contact:'synthetic@example.invalid'});
  assert.equal(lookup().quotedTotal,38000);
  change(room,from,from,17000);
  change(room,middle,middle,21000);
  await checkChanged('en',fresh,'quote has changed');
  const sameTotal=await tags('ms');
  change(room,from,from,17000,{sale:'closed'});
  await checkChanged('ms',sameTotal,'Sebut harga telah berubah');
  assert.equal(lookup().quotedTotal,38000);
});
