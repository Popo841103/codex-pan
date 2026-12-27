// In-memory only. Timings are diagnostics for a local before/after check,
// never machine-dependent assertions in CI.
import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {Store} from '../server/store.js';

const kl='TEST-KL',pg='TEST-PG',day='2027-02-01';
const midnight='2027-01-31T16:00:00.000Z',later='2027-05-01T08:30:00.000Z';

function fixture(t){
  const store=new Store(':memory:');
  t.after(()=>store.close());
  store.seedTestProperties();
  const create=(username,role,propertyIds)=>store.createUser({username,password:randomUUID(),role,propertyIds});
  const admin=create('volume-admin','admin',[kl,pg]),staff=create('volume-staff','viewer',[kl]);
  const rev=()=>store.db.prepare('SELECT revision FROM properties WHERE id=?').get(kl).revision;
  const cmd=command=>store.command(admin,{command:{propertyId:kl,...command},key:randomUUID(),expectedRevision:rev()});
  const role=cmd({type:'role_save',name:'Only rooms',actions:['edit'],roomTypeIds:['TEST-KL-legacy-room-any']});
  cmd({type:'member_save',username:staff.username,propertyRoles:{[kl]:role.id}});
  const revision=rev();
  const insert=store.db.prepare('INSERT INTO audit VALUES(?,?,?,?,?,?,?)');
  const add=(id,kind,at,fields,propertyId=kl)=>insert.run(id,propertyId,admin.id,kind,at,revision,JSON.stringify(fields));
  const read=(actor,kind,from=day,to=from)=>{
    const ids=[],times=[];
    let cursor;
    do{
      const start=performance.now();
      const page=store.auditHistory(actor,{propertyId:kl,kind,from,to,revision,cursor});
      times.push((performance.now()-start).toFixed(1));
      assert.equal(page.revision,revision);
      assert(page.items.every(r=>r.propertyId===kl));
      assert(page.items.length<=100);
      if(page.nextCursor){
        assert.equal(page.items.length,100);
        assert.equal(page.nextCursor,page.items.at(-1).id);
        assert(!ids.includes(page.nextCursor));
      }
      ids.push(...page.items.map(r=>r.id));
      cursor=page.nextCursor;
    }while(cursor);
    assert.equal(new Set(ids).size,ids.length);
    return {ids,times};
  };
  return {store,admin,staff,add,read};
}

test('24,420 movements retain every authorized row across properties, tied timestamps and page boundaries',t=>{
  const {store,admin,staff,add,read}=fixture(t);
  const staffIds=[],adminIds=[];
  store.db.exec('BEGIN');
  for(let i=0;i<24420;i++){
    const propertyId=i%4===3?pg:kl,room=i%4!==2;
    const at=i<24000?new Date(Date.parse('2027-02-04T01:00:00.000Z')+i*60000).toISOString():midnight;
    const id='a-'+i;
    add(id,'edit',at,{resourceId:propertyId+(room?'-R1':'-B1'),
      stayChange:{before:{nightly:12500},after:{nightly:13000},reason:'TEST '+i}},propertyId);
    if(i>=24000&&propertyId===kl){
      adminIds.push(id);
      if(room)staffIds.push(id);
    }
  }
  store.db.exec('COMMIT');
  const changes=store.db.prepare('SELECT total_changes() n');
  const before=changes.get().n;
  const limited=read(staff,'movement'),full=read(admin,'movement'),empty=read(staff,'movement','2027-02-03');
  assert.deepEqual(limited.ids,staffIds.reverse());
  assert.deepEqual(full.ids,adminIds.reverse());
  assert.deepEqual(empty.ids,[]);
  assert.equal(changes.get().n,before);
  for(const [name,page] of Object.entries({limited,full,empty}))
    t.diagnostic(name+' '+page.ids.length+' rows, milliseconds per page '+page.times.join(', '));
});

test('history date pruning preserves local midnight, offset timestamps and unrelated posting days',t=>{
  const {staff,add,read}=fixture(t);
  const record={resourceId:kl+'-R1'};
  add('previous','clean','2027-01-31T15:59:59.999Z',record);
  add('first','clean',midnight,record);
  add('last','clean','2027-02-01T15:59:59.999Z',record);
  add('next','clean','2027-02-01T16:00:00.000Z',record);
  add('offset','clean','2027-01-31T11:00:00-05:00',record);
  add('no-ms','clean','2027-01-31T16:00:00Z',record);
  add('older-format','clean','Mon, 01 Feb 2027 10:00:00 GMT',record);
  assert.deepEqual(read(staff,'roomStatus').ids.sort(),['first','last','no-ms','offset','older-format']);
  add('reception','checkin',later,{...record,postingBusinessDate:day});
  add('no-posting','checkin',midnight,record);
  add('business','reopen_folio',later,{...record,businessDate:day,postingBusinessDate:'2027-05-01'});
  add('posting','reopen_folio',later,{...record,postingBusinessDate:day});
  add('operation','reopen_folio',midnight,record);
  add('different','reopen_folio',midnight,{...record,businessDate:'2027-05-01',postingBusinessDate:day});
  assert.deepEqual(read(staff,'reception').ids,['reception']);
  assert.deepEqual(read(staff,'finance').ids.sort(),['business','operation','posting']);
});
