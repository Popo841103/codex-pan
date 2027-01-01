import test from 'node:test';
import assert from 'node:assert/strict';
import {apply,directoryEntries,importLog,seed} from '../src/demo-store.js';
import {buildImport} from '../src/import-center.js';

const propertyId='TEST-KL',importId='IMP-TEST-PARTS';
const date='2029-06-01',at=date+'T02:00:00Z';
const send=(state,type,options={})=>apply(state,{type,propertyId,id:'TEST-'+type+'-'+(options.part||1),
  at,date,actor:'test-admin',...options});
const start=()=>send(seed(),'business_date_init');
const rows=buildImport(start(),propertyId,'customers',[['name'],['TEST A'],['TEST B'],['TEST C']],importId).items;
const part=(state,n,extra={})=>send(state,'import_batch',{importId,kind:'customers',fileName:'test.csv',
  part:n,parts:2,rows:[rows[n-1]],...extra});
const undo=state=>send(state,'import_rollback',{importId,reason:'TEST undo'});
const release=state=>send(state,'external_release',{provider:'smartorder',confirm:'RELEASE'});
function withMirror(){
  const state=start();
  state.orders.push({id:'TEST-EXISTING',propertyId,guest:'TEST',productId:'room',resourceId:'TEST-KL-R1',
    roomTypeId:'TEST-KL-legacy-room-any',status:'confirmed',start:date,end:'2029-06-02',gender:'any',
    nightly:12000,transactions:[],external:{provider:'smartorder',id:'TEST:1',orderNum:'TEST'}});
  return state;
}

test('a completed import cannot be reopened by increasing its part count',()=>{
  const first=part(start(),1,{parts:1});
  assert.throws(()=>part(first,2),/import_sequence/);
  assert.equal(importLog(first,propertyId)[0].partsDone,1);
  assert.equal(directoryEntries(undo(first),propertyId,'customer').length,0);
});

test('each continuation is bound to the original file, kind, operator, property and part count',()=>{
  const first=part(start(),1),saved=structuredClone(first);
  for(const change of [{actor:'test-other'},{actor:undefined},{fileName:'other.csv'},{kind:'corporates'},
    {parts:3},{propertyId:'TEST-PG'}]){
    assert.throws(()=>part(first,2,change),/import_sequence/);
  }
  assert.deepEqual(first,saved);
  const finished=part(first,2);
  assert.equal(directoryEntries(finished,propertyId,'customer').length,2);
  assert.equal(importLog(finished,propertyId)[0].partsDone,2);
  assert.equal(directoryEntries(undo(finished),propertyId,'customer').length,0);
});

test('a missing, rolled-back or inconsistent history entry cannot continue an import',()=>{
  const first=part(start(),1);
  for(const change of [{partsDone:0},{rolledBack:{reason:'TEST'}},{propertyId:'TEST-PG'}]){
    const copy=structuredClone(first);
    Object.assign(copy.imports.at(-1),change);
    assert.throws(()=>part(copy,2),/import_sequence/);
  }
  assert.throws(()=>part({...first,imports:[]},2),/import_sequence/);
  assert.throws(()=>part(undo(first),2),/import_sequence/);
});

test('legacy local batches and previously saved named actors may continue normally after reload',()=>{
  for(const actor of [undefined,'test-admin']){
    const first=JSON.parse(JSON.stringify(part(start(),1,{actor})));
    if(!actor)delete first.imports.at(-1).actor;
    const next=part(first,2,{actor:actor||'local'});
    assert.equal(importLog(next,propertyId)[0].partsDone,2);
    assert.equal(directoryEntries(undo(next),propertyId,'customer').length,0);
  }
});

test('an in-memory mirror release invalidates the import snapshot and cannot be undone with the CSV',()=>{
  const first=part(withMirror(),1);
  assert.equal(importLog(first,propertyId)[0].undoable,true);
  const local=release(first);
  assert.equal(importLog(local,propertyId)[0].undoable,false);
  assert.throws(()=>undo(local),/import_undo_unavailable/);
  assert.throws(()=>part(local,2),/import_sequence/);
  assert.equal(local.orders[0].external.released,true);
  assert.equal(local.externalSyncs[0].released,1);
  assert.equal(local.audit[0].type,'external_release');
  assert.equal(directoryEntries(local,propertyId,'customer').length,1);
});

test('an older persisted pre-release undo marker cannot reinstate a mirror, even when its import still exists',()=>{
  const first=part(withMirror(),1),local=release(first);
  const old=JSON.parse(JSON.stringify({...local,importUndo:first.importUndo}));
  const before=structuredClone(old);
  assert.throws(()=>undo(old),/import_undo_unavailable/);
  assert.deepEqual(old,before);
  // An import started later includes the already released order in its original snapshot.
  const after=release(withMirror());
  const restored=undo(part(after,1));
  assert.deepEqual(restored.orders,after.orders);
  assert.deepEqual(restored.externalSyncs,after.externalSyncs);
});

test('rollback requires a matching property, progress and valid original snapshot',()=>{
  const first=part(start(),1);
  for(const change of [{propertyId:'TEST-PG'},{partsDone:0},{rolledBack:{reason:'TEST'}}]){
    const copy=structuredClone(first);
    Object.assign(copy.imports.at(-1),change);
    assert.throws(()=>undo(copy),/import_undo_unavailable/);
  }
  for(const snapshot of ['{','null','{}',JSON.stringify({properties:[{id:'TEST-PG'}],orders:[]})]){
    const copy=structuredClone(first);
    copy.importUndo.snapshot=snapshot;
    assert.throws(()=>undo(copy),/import_undo_unavailable/);
  }
});

test('an unsuccessful release leaves the original undo window intact',()=>{
  const first=part(start(),1);
  assert.throws(()=>release(first),/external_unchanged/);
  assert.equal(importLog(first,propertyId)[0].undoable,true);
  assert.equal(directoryEntries(undo(first),propertyId,'customer').length,0);
});
