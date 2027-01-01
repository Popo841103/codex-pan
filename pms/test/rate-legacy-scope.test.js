import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {Store} from '../server/store.js';
import {parityReport,parityCsv} from '../src/financial-reports.js';
import {rateHistoryPage,reportCell,reportScope} from '../web/workspace-ui.js';

const kl='TEST-KL',pg='TEST-PG',room=p=>p+'-legacy-room-any',bed=p=>p+'-legacy-bed-female';
const from='2028-02-28',to='2028-02-29',planCode='BASE';
const update=targets=>({type:'rates_bulk_update',targets,weekdays:[1,2],ranges:[{from,to},{from:to,to}],cta:true});

function fixture(t){
  const store=new Store(':memory:');
  t.after(()=>store.close());
  store.seedTestProperties();
  const user=role=>store.createUser({username:'TEST-'+role,password:randomUUID(),role,propertyIds:[kl,pg]});
  const admin=user('admin'),desk=user('viewer');
  const raw=()=>store.db.prepare('SELECT revision,body FROM properties WHERE id=?').get(kl);
  const send=(actor,propertyId,cmd)=>store.command(actor,{key:randomUUID(),
    expectedRevision:store.read(admin).revisions[propertyId],command:{...cmd,propertyId}});
  const roles={};
  for(const p of [kl,pg]){
    send(admin,p,{type:'rate_plan_save',code:planCode,name:planCode,roomTypeIds:[room(p),bed(p)]});
    send(admin,p,update([{roomTypeId:room(p),planCode,amount:p===kl?12345:56789},
      {roomTypeId:bed(p),planCode,amount:p===kl?2789:3378}]));
    roles[p]=send(admin,p,{type:'role_save',name:'TEST rates',actions:['rates_bulk_update'],
      roomTypeIds:[p===kl?room(p):bed(p)]}).id;
  }
  send(admin,kl,{type:'member_save',username:desk.username,propertyRoles:roles});
  const setScope=value=>store.db.prepare('UPDATE role_definitions SET room_types=? WHERE property_id=? AND id=?')
    .run(value,kl,roles[kl]);
  const setBody=body=>store.db.prepare('UPDATE properties SET body=? WHERE id=?').run(JSON.stringify(body),kl);
  return {raw,setScope,setBody,read:()=>store.read(desk),all:()=>store.read(admin),
    adminAction:cmd=>send(admin,kl,cmd),roleId:roles[kl],username:desk.username,
    change:()=>send(desk,kl,update([{roomTypeId:bed(kl),planCode,amount:4900}]))};
}

const history=(state,propertyId)=>parityReport(state,{kind:'rateHistory',propertyId,from,to,planCode});

test('malformed room scope cannot expose or update hidden prices in a mixed-property desk',t=>{
  const {read,setScope,change,raw}=fixture(t);
  const original=raw();
  assert.equal(history(read(),kl).rows.length,2);
  for(const bad of ['invalid JSON','{}','null',JSON.stringify([room(kl),null]),JSON.stringify([room(kl),room(kl)])]){
    setScope(bad);
    const state=read();
    assert.equal(state.roles.find(r=>r.propertyId===kl).invalidRoomScope,true);
    assert(!state.roles.find(r=>r.propertyId===pg).invalidRoomScope);
    for(const field of ['roomTypes','ratePlans','rateCells','rateChanges']){
      assert(!state[field].some(r=>r.propertyId===kl),field);
    }
    assert.equal(history(state,kl).rows.length,0);
    assert.deepEqual(history(state,pg).rows.map(r=>JSON.parse(r.after).amount),[3378,3378]);
    assert.throws(change,e=>e.status===403);
    assert.deepEqual(raw(),original);
  }
});

test('a broken role cannot be silently assigned, deleted or saved as unrestricted by a prefilled form',t=>{
  const {read,setScope,adminAction,roleId,username}=fixture(t);
  setScope('null');
  const initial=read();
  for(const command of [
    {type:'member_save',username,propertyRoles:{[kl]:roleId}},
    {type:'role_save',roleId,name:'TEST rates',actions:['rates_bulk_update'],roomTypeIds:[]},
    {type:'role_delete',roleId}
  ])assert.throws(()=>adminAction(command),e=>e.status===403&&e.message==='room_type_scope');
  assert.deepEqual(read().roles,initial.roles);
  assert.deepEqual(read().revisions,initial.revisions);
});

test('the existing empty scope encodings still allow every room type within that property only',t=>{
  const {read,setScope,change}=fixture(t);
  for(const empty of ['', '[]']){
    setScope(empty);
    const state=read();
    assert.deepEqual(history(state,kl).rows.map(r=>JSON.parse(r.after).amount),[12345,12345,2789,2789]);
    assert.deepEqual(history(state,pg).rows.map(r=>JSON.parse(r.after).amount),[3378,3378]);
  }
  change();
  assert.deepEqual(history(read(),kl).rows.slice(-2).map(r=>JSON.parse(r.after).amount),[4900,4900]);
});

test('cross-property snapshots stay out of desk history and CSV while legacy local snapshots remain intact',t=>{
  const {raw,setBody,read,all}=fixture(t);
  const body=JSON.parse(raw().body);
  const [first,second]=body.rateChanges;
  first.before={...first.after,propertyId:pg,amount:65123};
  second.after={...second.after,propertyId:pg,amount:62987};
  const legacy={...first,batchId:'TEST-legacy',before:{...first.before,amount:9100},after:{...first.after}};
  delete legacy.before.propertyId;
  delete legacy.after.propertyId;
  body.rateChanges.push(legacy);
  setBody(body);
  const original=raw();
  for(const state of [read(),all()]){
    const changes=state.rateChanges.filter(r=>r.propertyId===kl&&r.after.roomTypeId===room(kl));
    assert.deepEqual(changes,[legacy]);
    const report=parityReport(state,{kind:'rateHistory',propertyId:kl,from,to,planCode,roomTypeId:room(kl)});
    assert.equal(report.rows.length,1);
    const scope=reportScope(state,kl);
    const rows=report.rows.map(row=>Object.fromEntries(report.columns.map(k=>[k,reportCell(report,k,row[k],scope,'en')])));
    const csv=parityCsv({...report,rows});
    const html=rateHistoryPage({state,propertyId:kl,lang:'en',t:String,escape:String,currency:v=>(v/100).toFixed(2),
      filter:{roomTypeId:room(kl),item:'amount'}});
    for(const result of [csv,html]){
      assert.match(result,/91\.00/);
      assert.match(result,/123\.45/);
      assert.doesNotMatch(result,/651\.23|629\.87|567\.89|33\.78|27\.89/);
    }
  }
  assert.deepEqual(raw(),original);
});
