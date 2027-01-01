// No HTTP listener or real session. Route the desk's in-process requests to
// an isolated SQLite Store. A second operator commits between DOM actions.
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {Store} from '../server/store.js';
import {folio} from '../src/demo-store.js';

if(!process.argv[2])throw Error('Supply the jsdom module path.');
const {JSDOM,VirtualConsole}=await import(pathToFileURL(resolve(process.argv[2])).href);
const propertyId='TEST-KL',date='2028-02-29';
const store=new Store(':memory:');
store.seedTestProperties();
const user=name=>store.createUser({username:'TEST-'+name,password:randomUUID(),role:'admin',propertyIds:[propertyId]});
const clerk=user('desk'),peer=user('peer');
const read=()=>store.read(clerk);
const post=command=>store.command(peer,{key:randomUUID(),expectedRevision:read().revisions[propertyId],command:{date,propertyId,...command}});
const row={productId:'room',roomTypeId:'TEST-KL-legacy-room-any',gender:'any',start:date,end:'2028-03-01',
  occupants:[{name:'TEST',gender:'any'}],nightly:10000};
const create=()=>post({type:'create_reservation',guest:'TEST',mode:'reserve',bookingKind:'individual',autoAssign:false,stays:[row,row]}).id;
const stays=id=>read().orders.filter(o=>o.reservationId===id);
const collect=id=>post({type:'payment_reservation',reservationId:id,method:'cash',amount:4000,
  allocations:stays(id).map(o=>({orderId:o.id,amount:2000}))});
const sent=[],errors=[],original=globalThis.fetch;
const {window}=new JSDOM(readFileSync(new URL('../web/index.html',import.meta.url),'utf8'),{url:'https://desk.invalid/web/',
  runScripts:'outside-only',virtualConsole:new VirtualConsole().on('jsdomError',e=>errors.push(e.message))});
window.HTMLDialogElement.prototype.showModal=function(){this.open=true;};
window.HTMLDialogElement.prototype.close=function(){this.open=false;};
Object.assign(globalThis,{window,document:window.document,FormData:window.FormData,localStorage:window.localStorage});
globalThis.fetch=async (path,options={})=>{
  if(path==='/api/mode')return Response.json({mode:'shared-development'});
  if(path==='/api/session')return Response.json({user:{...clerk,...read().deskAccess}});
  if(path==='/api/state')return Response.json(read());
  if(path==='/api/commands'){
    const request=JSON.parse(options.body);
    sent.push(request);
    try{return Response.json(store.command(clerk,request));}
    catch(e){return Response.json({error:e.message},{status:e.status||500});}
  }
  return Response.json({},{status:404});
};
const get=selector=>{const node=document.querySelector(selector);assert(node,'Missing '+selector);return node;};
function open(id){
  const button=[...document.querySelectorAll('#content [data-open-reservation]')].find(el=>el.dataset.openReservation===id);
  assert(button,'Group should be visible');
  button.click();
}
function draft(id){
  open(id);
  const form=get('#reservation-payment');
  form.closest('details').open=true;
  form.elements.amount.value='40';
  form.elements.method.value='cash';
  for(const field of form.querySelectorAll('[data-payment-stay]'))field.value='20';
  assert(form.checkValidity());
  return form;
}
const submit=form=>form.onsubmit({currentTarget:form,preventDefault(){}});
const visible=form=>form.isConnected&&get('#utility-dialog').open&&!form.querySelector('button').disabled;

const close=()=>{if(get('#utility-dialog').open)get('#utility-close').click();};
const paid=id=>stays(id).map(o=>folio(o).paid);
try{
  post({type:'business_date_init'});
  const fresh=create(),passive=create(),conflict=create(),transfer=create();
  const [from,to]=stays(transfer);
  post({type:'payment',orderId:from.id,method:'cash',kind:'payment',amount:15000});
  await import('../web/app.js?stale='+randomUUID());
  get('[data-property=TEST-KL]').click();
  get('#global-nav [data-view=orders]').click();

  await submit(draft(fresh));
  assert.deepEqual(paid(fresh),[2000,2000]);
  close();

  // A partial amount still fits the updated due. The server's balance limit
  // alone cannot distinguish a duplicate submission from another receipt.
  const old=draft(passive);
  collect(passive);
  await get('#refresh').onclick();
  if(visible(old))await submit(old);
  close();

  // A stale version gets one 409. The refresh in that handler must not
  // make the same draft usable against the peer's newer version.
  const retry=draft(conflict);
  collect(conflict);
  await submit(retry);
  assert.deepEqual(paid(conflict),[2000,2000]);
  if(visible(retry))await submit(retry);
  close();

  // The same parent dialog also offers transfers of overpayment credit.
  open(transfer);
  const shift=get('#folio-credit-transfer');
  shift.closest('details').open=true;
  shift.elements.amount.value='20';
  shift.elements.reason.value='TEST split';
  assert(shift.checkValidity());
  post({type:'transfer_folio_credit',reservationId:transfer,fromId:from.id,toId:to.id,amount:2000,reason:'TEST split'});
  await get('#refresh').onclick();
  if(visible(shift))await submit(shift);

  assert.deepEqual(errors,[]);
  assert.deepEqual({
    afterRefresh:paid(passive),
    afterConflict:paid(conflict),
    transferred:stays(transfer).map(o=>folio(o).folioCredit),
    browserCommands:sent.map(r=>r.command.type)
  },{
    afterRefresh:[2000,2000],
    afterConflict:[2000,2000],
    transferred:[-2000,2000],
    browserCommands:['payment_reservation','payment_reservation']
  });
  console.log('PASS group payment and credit transfer reject stale drafts after a refresh or revision conflict');
}finally{
  globalThis.fetch=original;
  window.close();
  store.close();
}
