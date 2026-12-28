import test from 'node:test';
import assert from 'node:assert/strict';
import {seed,apply,preview,assignmentChoices} from '../src/demo-store.js';
const kl='TEST-KL',pg='TEST-PG',start='2027-03-02',move='2027-03-04',end='2027-03-06';
const room=n=>kl+'-R'+n;
const base=()=>seed();
const submit=(s,c)=>apply(s,{date:start,at:'2027-03-02T00:00:00Z',propertyId:kl,...c});
const add=(s,id,fields={})=>submit(s,{type:'create',id,guest:'TEST '+id,productId:'room',gender:'any',start,end,nightly:9500,...fields});
function picker(s,from=start,day=move){
  const before=structuredClone(s);
  const result=assignmentChoices(s,kl,'stay',from,day);
  assert.deepEqual(s,before);
  return {issue:result.issue,reason:id=>result.choices.find(r=>r.id===id)?.reason};
}
test('first assignment considers other unassigned stays without treating their provisional room as fixed',()=>{
  let s=add(add(base(),'other'),'stay');
  const options=picker(s);
  assert.equal(options.issue,'');
  const used=preview(s,kl).find(p=>p.demandId==='other').resourceId;
  assert.equal(options.reason(used),'');
  assert.equal(options.reason(pg+'-R1'),undefined);
  assert.equal(options.reason(kl+'-B1'),undefined);
  assert.equal(picker(s,move).issue,'date');
  const after=submit(s,{type:'assign',orderId:'stay',resourceId:used});
  assert.equal(after.orders.find(o=>o.id==='stay').resourceId,used);
  assert.equal(after.orders.find(o=>o.id==='other').resourceId,null);
});
test('inventory and the detail picker agree on split rooms, operational blocks and scoped shared atoms',()=>{
  let s=add(base(),'other',{resourceId:room(1)});
  s=submit(s,{type:'assign',orderId:'other',resourceId:room(2),fromDate:move,reason:'TEST split'});
  s=submit(s,{type:'block',resourceId:room(3),start,end:move,blockType:'maintenance',reason:'TEST repair'});
  s=add(s,'stay',{resourceId:room(5)});
  s.sharedOccupancy=[{propertyId:kl,start:move,end,atoms:s.resources.find(r=>r.id===room(4)).atoms}];
  assert.equal(picker(s).reason(room(1)),'occupied');
  assert.equal(picker(s).reason(room(3)),'blocked');
  const late=picker(s,move);
  assert.equal(late.reason(room(1)),'');
  assert.equal(late.reason(room(2)),'occupied');
  assert.equal(late.reason(room(3)),'');
  assert.equal(late.reason(room(4)),'occupied');
  assert.equal(late.reason(room(5)),'current');
  for(const resource of s.resources.filter(r=>r.propertyId===kl&&r.productId==='room')){
    const assign=()=>submit(s,{type:'assign',orderId:'stay',resourceId:resource.id,fromDate:move,reason:'TEST'});
    if(late.reason(resource.id))assert.throws(assign);else assert.doesNotThrow(assign);
  }
});
test('a checked-in transfer respects overdue occupants, dirtiness, work date and last audit of this property',()=>{
  let s=add(base(),'prior',{resourceId:room(1),start:'2027-03-01',end:start});
  s=submit(s,{type:'checkin',orderId:'prior',date:'2027-03-01'});
  s=add(s,'stay',{resourceId:room(3)});
  s.resources.find(r=>r.id===room(2)).cleaning='dirty';
  assert.equal(picker(s).reason(room(2)),'');
  s=submit(s,{type:'checkin',orderId:'stay'});
  assert.equal(picker(s).reason(room(2)),'dirty');
  assert.equal(picker(s).reason(room(1)),'occupied');
  assert.equal(picker(s,move,start).issue,'future_room_move');
  s.nightAudits=[{propertyId:kl,businessDate:start},{propertyId:pg,businessDate:move}];
  assert.equal(picker(s).issue,'audited');
  assert.equal(picker(s,move).issue,'');
  assert.equal(picker(s,end).issue,'date');
  s.orders.find(o=>o.id==='stay').locked=true;
  assert.equal(picker(s,move).issue,'locked');
});
test('a shared suite cannot be offered over a blocked or occupied bed and does not expose the other stay',()=>{
  const s=base(),bed=s.resources.find(r=>r.productId==='bed'&&r.propertyId===kl);
  const type={id:'TEST-suite',productId:'suite',propertyId:kl,gender:'any',maxGuests:4};
  s.roomTypes.push(type);
  s.resources.push({id:'TEST-suite-1',roomTypeId:type.id,propertyId:kl,productId:'suite',gender:'any',label:'TEST Suite',atoms:[...bed.atoms],cleaning:'clean'});
  const paid=add(s,'stay',{resourceId:bed.id,roomTypeId:bed.roomTypeId,productId:'bed',gender:bed.gender});
  const second=s.resources.find(r=>r.id!==bed.id&&r.roomTypeId===bed.roomTypeId);
  paid.resources.at(-1).atoms=[...second.atoms];
  const both=add(paid,'other',{resourceId:'TEST-suite-1',roomTypeId:type.id,productId:'suite'});
  assert.equal(picker(both).reason(second.id),'occupied');
  assert(!JSON.stringify(assignmentChoices(both,kl,'stay',start,start)).includes('TEST other'));
});
