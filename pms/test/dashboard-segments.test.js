import test from 'node:test';
import assert from 'node:assert/strict';
import {apply,seed} from '../src/demo-store.js';
import {dashboard} from '../src/dashboard.js';

const propertyId='TEST-KL',start='2028-02-27',move='2028-02-28',end='2028-03-01';
const r1=propertyId+'-R1',r2=propertyId+'-R2';
const act=(state,type,data={},date=start)=>apply(state,{propertyId,type,date,at:date+'T02:00:00Z',orderId:'A',...data});
const book=(state,id,resourceId,until=end,extra={})=>act(state,'create',{
  id,guest:'TEST '+id,productId:'room',resourceId,start,end:until,nightly:10000,gender:'any',...extra
});
const pair=()=>book(book(seed(),'A',r1),'B',r2,move);
const change={resourceId:r2,fromDate:move,reason:'TEST move'};

test('a planned move keeps two distinct rooms on the first night, including comparison periods',()=>{
  const before=pair(),after=act(before,'assign',change);
  const first=dashboard(after,propertyId,start).today;
  assert.deepEqual(first.room,{available:10,sold:2,fee:20000,occ:0.2,adr:10000,revpar:2000});
  assert.deepEqual(first,dashboard(before,propertyId,start).today);
  assert.deepEqual(dashboard(after,propertyId,'2028-03-27').lastMonth,first);
  assert.deepEqual(dashboard(after,propertyId,'2029-02-27').lastYear,first);
  assert.equal(dashboard(after,propertyId,move).today.room.sold,1);
  assert.equal(dashboard(after,'TEST-PG',start).today.room.sold,0);
});

test('early departure on the move day retains the billed room even after the planner releases the stay',()=>{
  let s=act(act(pair(),'checkin'),'assign',change,move);
  s=act(s,'payment',{id:'cash',kind:'payment',amount:30000,method:'cash'},move);
  s=act(s,'checkout',{earlyChoice:'keep',confirmed:true},move);
  assert.equal(s.orders.find(o=>o.id==='A').resourceId,r2);
  assert.deepEqual(dashboard(s,propertyId,start).today.room,
    {available:10,sold:2,fee:40000,occ:0.2,adr:20000,revpar:4000});
  const departure=dashboard(s,propertyId,move);
  assert.equal(departure.today.room.sold,0);
  assert.equal(departure.today.roomFee,0);
  assert.equal(departure.cashflow.payments,30000);
});

test('suite moves count the rooms or beds and attribute the fee to the same dated segment',()=>{
  let s=act(seed(),'room_type_save',{id:'suite-type',names:{zh:'测试套房',en:'TEST suite',ms:'UJIAN suite'},
    productId:'suite',gender:'any',maxGuests:6});
  for(const [id,roomIds] of [['S1',[r1,r2]],['S2',[propertyId+'-D5']]]){
    s=act(s,'suite_save',{id,roomTypeId:'suite-type',roomIds,label:id});
  }
  s=book(s,'A','S1',end,{productId:'suite',roomTypeId:'suite-type',nightly:12000});
  s=act(s,'assign',{...change,resourceId:'S2'});
  const split=day=>{
    const {room,bed,roomFee}=dashboard(s,propertyId,day).today;
    return [room.sold,room.fee,bed.sold,bed.fee,roomFee];
  };
  assert.deepEqual(split(start),[2,12000,0,0,12000]);
  assert.deepEqual(split(move),[0,0,6,12000,12000]);
});

test('unassigned stays use provisional inventory without recording a real room',()=>{
  const s=book(act(pair(),'assign',change),'C',null);
  assert.equal(dashboard(s,propertyId,start).today.room.sold,3);
  assert.equal(dashboard(s,propertyId,move).today.room.sold,2);
  assert.equal(s.orders.find(o=>o.id==='C').resourceId,null);
});
