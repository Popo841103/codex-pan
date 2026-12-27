import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {Store} from '../server/store.js';
import {apply,directoryEntries,seed} from '../src/demo-store.js';
import {roomBoardCsv,roomBoardReport} from '../web/workspace-ui.js';

const propertyId='TEST-KL', roomTypeId='TEST-KL-legacy-room-any';
const r1='TEST-KL-R1',r2='TEST-KL-R2',r3='TEST-KL-R3';
const prev='2027-03-01',day='2027-03-02',next='2027-03-03',later='2027-03-04';
function fixture(){
  let state=seed(),seq=0;
  function send(type,fields={}){
    state=apply(state,{type,id:'fixture-'+(++seq),date:day,at:day+'T03:00:00Z',propertyId,...fields});
  }
  function stay(id,resourceId,start=day,end=next,fields={}){
    send('create',{id,resourceId,start,end,productId:'room',gender:'any',guest:'TEST '+id,source:'direct',nightly:10000,...fields});
  }
  return {get state(){return state;},send,stay};
}
const board=(state,filters={})=>roomBoardReport({state,propertyId,lang:'zh',t:k=>k,from:day,to:day,...filters});
const ids=rows=>rows.map(r=>r.resourceId);
const assigned=rows=>rows.filter(r=>r.orderId);
function anonymous(row){
  for(const key of ['orderId','guest','status','notes','start','end','arrivalTime','departureTime','source','stayType'])assert.equal(row[key],'',key);
}

test('room board accepts 31 inclusive dates and rejects impossible, reversed or overlong ranges without partial results',()=>{
  const s=seed();
  assert.equal(board(s,{from:prev,to:'2027-03-31'}).rows.length,31*40);
  for(const filters of [{from:'2027-02-29',to:day},{from:next,to:day},{from:prev,to:'2027-04-01'}]){
    const report=board(s,filters);
    assert.equal(report.invalid,true);
    assert.deepEqual(report.rows,[]);
    assert.equal(roomBoardCsv(report),'');
  }
});

test('room board projects only the property’s active units, filters notes, cleaning and blocks without changing state',()=>{
  const f=fixture();
  f.stay('arrival',r1,day,next,{notes:'@TEST stay note, "A"'});
  f.send('bulk_clean',{resourceIds:[r1],cleaning:'dirty',note:'TEST room note'});
  f.send('block',{resourceId:r2,start:day,end:next,blockType:'out_of_service',reason:'TEST service only'});
  const s=f.state;
  s.resources.find(r=>r.id===r3).archived=true;
  s.orders.push({...s.orders[0],id:'foreign',propertyId:'TEST-PG',guest:'TEST other property'});
  const before=structuredClone(s);
  const {rows,columns,headers}=board(s,{from:prev,to:next});
  assert.equal(rows.length,39*3);
  assert.equal(new Set(rows.map(r=>r.date+'/'+r.resourceId)).size,rows.length);
  assert.ok(rows.every(r=>r.resourceId.startsWith('TEST-KL-')&&r.resourceId!==r3));
  assert.ok(columns.length>0);assert.deepEqual(columns,Object.keys(headers));
  assert.deepEqual(assigned(rows).map(r=>[r.date,r.orderId]),[[day,'arrival'],[next,'arrival']]);
  const [a]=board(s,{query:'TEST arrival',roomTypeId,cleaning:'dirty',occupancy:'vacant',status:'confirmed',source:'direct',stayType:'normal'}).rows;
  assert.deepEqual([a.room,a.roomTypeId,a.guest,a.notes,a.roomNote,a.start,a.end],['R01',roomTypeId,'TEST arrival','@TEST stay note, "A"','TEST room note',day,next]);
  assert.ok(a.flags.includes('confirmed')&&a.flags.includes('dirty'));
  assert.deepEqual(ids(board(s,{query:'R01'}).rows),[r1]);
  assert.deepEqual(ids(board(s,{query:'STAY NOTE'}).rows),[r1]);
  assert.deepEqual(ids(board(s,{query:'Room Note'}).rows),[r1]);
  assert.deepEqual(board(s,{query:'TEST service only'}).rows,[]);
  for(const [lang,label] of [['zh','已预订'],['en','Reserved'],['ms','Ditempah']]){
    const csv=roomBoardCsv(board(s,{lang,query:'R01'}));
    assert.ok(csv.includes(label));
    assert.ok(csv.includes(`"'@TEST stay note, ""A"""`));
    assert.doesNotMatch(csv,/TEST other property|TEST service only|TEST-KL-R1/);
  }
  assert.deepEqual(board(s,{query:'TEST arrival',cleaning:'clean'}).rows,[]);
  assert.deepEqual(board(s,{source:'not-a-source'}).rows,[]);
  const blocked=board(s,{roomState:'out_of_service',occupancy:'blocked'}).rows;
  assert.deepEqual(ids(blocked),[r2]);assert.equal(blocked[0].roomNote,'');anonymous(blocked[0]);
  assert.equal(board(s,{from:next,to:next,occupancy:'blocked'}).rows.length,0);
  assert.deepEqual(s,before);
});

test('room board separates check-out history and same-day arrival, including arrival and departure filters',()=>{
  const f=fixture();
  f.stay('past',r1,prev,day);
  f.send('checkin',{orderId:'past',date:prev});
  f.send('payment',{orderId:'past',kind:'payment',method:'cash',amount:10000});
  f.send('checkout',{orderId:'past',date:day});
  f.stay('future',r1,day,later);
  const s=f.state;
  assert.equal(board(s).rows.length,41);
  const pair=board(s,{query:'R01'}).rows;
  assert.deepEqual(pair.map(r=>r.orderId).sort(),['future','past']);
  assert.ok(pair.every(r=>r.occupancy==='vacant'));
  assert.deepEqual(board(s,{status:'checked_out',from:prev,to:later}).rows.map(r=>r.date),[prev,day]);
  assert.deepEqual(board(s,{status:'confirmed'}).rows.map(r=>r.orderId),['future']);
  assert.deepEqual(board(s,{dateType:'start'}).rows.map(r=>r.orderId),['future']);
  assert.deepEqual(board(s,{dateType:'end'}).rows.map(r=>r.orderId),['past']);
  assert.deepEqual(board(s,{dateType:'end',from:next,to:later}).rows.map(r=>[r.date,r.orderId]),[[later,'future']]);
});

test('room board uses each dated room segment once and retains the last room for due and overdue occupants',()=>{
  const f=fixture();
  f.stay('moved',r1,prev,next);
  f.send('checkin',{orderId:'moved',date:prev});
  f.send('assign',{orderId:'moved',resourceId:r2,fromDate:day,reason:'TEST move'});
  const s=f.state;
  const span={from:prev,to:later};
  const rows=board(s,{...span,occupancy:'occupied',status:'checked_in'}).rows;
  assert.deepEqual(rows.map(r=>[r.date,r.resourceId]),[[prev,r1],[day,r2],[next,r2],[later,r2]]);
  assert.ok(rows.every(r=>r.orderId==='moved'&&r.start===prev&&r.end===next));
  assert.deepEqual(board(s,{...span,roomState:'dueOut'}).rows.map(r=>r.date),[next]);
  assert.deepEqual(board(s,{...span,roomState:'overdue'}).rows.map(r=>r.date),[later]);
  assert.deepEqual(ids(board(s,{...span,dateType:'start'}).rows),[r1]);
  assert.deepEqual(ids(board(s,{...span,dateType:'end'}).rows),[r2]);
});

test('room board lists each hourly stay once on its usage date even when also due out',()=>{
  const f=fixture();
  f.send('business_date_init',{date:day});
  f.send('directory_entry_save',{kind:'hourly',name:'TEST hourly',roomTypeId,minHours:1,maxHours:8,unitHours:1,baseAmount:1000,unitAmount:500});
  const hourlyId=directoryEntries(f.state,propertyId,'hourly')[0].entryId;
  for(const startTime of ['10:00','12:00']){
    f.send('create_hourly',{id:'h'+startTime.slice(0,2),guest:'TEST hourly',hourlyId,resourceId:r1,usageDate:day,startTime,hours:2});
  }
  f.send('checkin',{orderId:'h10',date:day});
  const s=f.state;
  const rows=board(s,{stayType:'hourly'}).rows;
  assert.deepEqual(rows.map(r=>r.orderId).sort(),['h10','h12']);
  assert.deepEqual(rows.map(r=>[r.arrivalTime,r.departureTime]).sort(),[['10:00','12:00'],['12:00','14:00']]);
  assert.ok(rows.every(r=>r.resourceId===r1&&r.start===day&&r.end===day&&r.flags.includes('hourly')));
  assert.deepEqual(board(s,{dateType:'end',to:next}).rows.map(r=>r.orderId).sort(),['h10','h12']);
  assert.deepEqual(board(s,{from:next,to:next,stayType:'hourly'}).rows.map(r=>r.orderId),['h10']);
  assert.equal(board(s,{stayType:'normal'}).rows.length,0);
});

test('room board hides cancelled, boxed and unassigned identities even after restoring a segmented reservation',()=>{
  const f=fixture();
  f.stay('cancelled',r3);
  f.send('cancel',{orderId:'cancelled',reason:'TEST cancel',finalCharge:0});
  f.stay('unassigned',r1,prev,next);
  f.send('assign',{orderId:'unassigned',resourceId:r2,fromDate:day,reason:'TEST move'});
  f.send('box_stays',{orderIds:['unassigned'],reason:'TEST hold'});
  assert.deepEqual(assigned(board(f.state,{from:prev,to:next}).rows),[]);
  assert.equal(board(f.state,{occupancy:'provisional'}).rows.length,0);
  f.send('restore_stays',{orderIds:['unassigned'],reason:'TEST release',autoAssign:false});
  assert.equal(f.state.orders.find(o=>o.id==='unassigned').resourceId,null);
  const {rows}=board(f.state,{from:prev,to:day});
  assert.deepEqual(assigned(rows),[]);
  const holds=rows.filter(r=>r.occupancy==='provisional');
  assert.equal(holds.length,2);
  for(const r of holds){anonymous(r);assert.ok(r.flags.includes('provisional'));}
  assert.deepEqual(board(f.state,{query:'TEST unassigned'}).rows,[]);
});

test('room board groups dorm beds by parent room and honors the three independent display orders',()=>{
  const s=seed(),bedType='TEST-KL-legacy-bed-female';
  s.properties.find(p=>p.id===propertyId).displayPreferences={
    roomTypeOrder:[bedType,roomTypeId],roomOrder:[r2,r1],
    groups:[{id:'east',name:'TEST East',roomIds:[r1,'TEST-KL-D1']},{id:'west',name:'TEST West',roomIds:[r2]}],
    groupOrder:['east','west']
  };
  assert.deepEqual(ids(board(s,{sort:'room'}).rows.slice(0,2)),[r2,r1]);
  assert.equal(board(s,{sort:'type'}).rows[0].roomTypeId,bedType);
  const groups=board(s,{sort:'group'}).rows;
  assert.ok(groups.slice(0,7).every(r=>r.groupId==='east'&&r.group==='TEST East'));
  assert.equal(groups[7].resourceId,r2);
  const beds=board(s,{groupId:'east',roomTypeId:bedType}).rows;
  assert.deepEqual(ids(beds).sort(),Array.from({length:6},(_,i)=>'TEST-KL-B'+(i+1)));
});

test('room board counts a suite once and keeps its occupied components anonymous across room-type scope and late check-out',t=>{
  const db=new Store(':memory:');t.after(()=>db.close());db.seedTestProperties();
  const user=(username,role)=>db.createUser({username,password:randomUUID(),role,propertyIds:[propertyId]});
  const admin=user('board-admin','admin'),staff=user('board-viewer','viewer');
  const send=command=>db.command(admin,{key:randomUUID(),expectedRevision:db.read(admin).revisions[propertyId],command:{propertyId,...command}});
  const role=send({type:'role_save',name:'Rooms',actions:['create','edit'],roomTypeIds:[roomTypeId]});
  send({type:'member_save',username:staff.username,propertyRoles:{[propertyId]:role.id}});
  const kind=send({type:'room_type_save',names:{en:'TEST SUITE'},productId:'suite',gender:'any',maxGuests:4});
  const suite=send({type:'suite_save',roomTypeId:kind.id,roomIds:[r1,r2],label:'TEST paired suite'});
  const order=send({type:'create',productId:'suite',roomTypeId:kind.id,resourceId:suite.id,guest:'TEST hidden paired',gender:'any',start:prev,end:day,nightly:25000});
  send({type:'checkin',orderId:order.id,date:prev});
  const before=db.read(admin),scoped=db.read(staff);
  const span={from:prev,to:next};
  const full=board(before,span).rows,limited=board(scoped,span).rows;
  assert.deepEqual(ids(assigned(full)),[suite.id,suite.id,suite.id]);
  assert.equal(limited.length,30);
  assert.ok(limited.every(r=>r.roomTypeId===roomTypeId));
  for(const rows of [full,limited]){
    const components=rows.filter(r=>r.occupancy==='shared');
    assert.deepEqual(ids(components).sort(),[r1,r1,r1,r2,r2,r2]);
    for(const r of components){anonymous(r);assert.ok(r.flags.includes('shared'));}
  }
  assert.ok(!JSON.stringify(limited).includes(order.id));
  assert.ok(!JSON.stringify(limited).includes('TEST hidden paired'));
  assert.deepEqual(db.read(admin),before);
});
