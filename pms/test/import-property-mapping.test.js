import test from 'node:test';
import assert from 'node:assert/strict';
import {apply,seed} from '../src/demo-store.js';
import {buildImport,parseCsv,importTemplates} from '../src/import-center.js';

const kl='TEST-KL',pg='TEST-PG',third='TEST-THIRD';
const type=(id,name,propertyId=kl)=>({id,propertyId,productId:'room',names:{zh:name,en:name,ms:name}});
const unit=(id,label,propertyId=kl,productId='room')=>({id,label,propertyId,productId,roomTypeId:'TEST-TYPE'});
const rooms=(state,labels,ctx={})=>buildImport(state,kl,'rooms',[
  ['room','room type'], ...labels.map((name,i)=>['TEST-'+i,name])
],'IMP-ROOM-MAP',ctx);
const reservations=resources=>labels=>buildImport({resources},kl,'bookings',[
  ['guest','room','check-in','check-out'], ...labels.map(label=>['TEST',label,'2029-01-01','2029-01-03'])
],'IMP-BOOK-MAP');
const selected=(result,field)=>result.items.map(row=>[row.row,row.commands[0][field]]);
const errors=result=>result.errors.map(({row,code})=>[row,code]);

test('a declared property belongs to the active desk across all CSV kinds, even with identical room numbers',()=>{
  const state=seed();
  state.properties.push({id:third,name:'TEST · Third'});
  const active=state.properties.find(p=>p.id===kl),other=state.properties.find(p=>p.id===pg);
  state.roomTypes.find(t=>t.propertyId===kl).names.en='Twin';
  assert.deepEqual(state.resources.filter(r=>r.label==='R01').map(r=>r.propertyId).sort(),[kl,pg]);
  const files={
    bookings:[['Guest','Room','Arrival','Departure','Total','Paid'],['TEST','R01','2029-01-03','2029-01-05','180','75']],
    roomTypes:[['Room type'],['Twin']],rooms:[['Room','Room type'],['301','Twin']],
    customers:[['Guest'],['TEST']],corporates:[['Company'],['TEST']]
  };
  for(const [kind,[header,line]] of Object.entries(files)){
    const parse=(fields,values,ctx={})=>buildImport(state,kl,kind,[[...header,...fields],[...line,...values]],'IMP-STORE',ctx);
    for(const [field,value] of [['Property ID',pg],['propertyId',third],['propertyid',third],['门店编号',pg],['门店 ID',pg],['ID penginapan',third],
      ['Property',other.name],['Hotel name',other.name],['门店名称',other.name],['Nama penginapan',other.name]]){
      const ctx={},result=parse([field],[value],ctx);
      assert.deepEqual(errors(result),[[2,'property_mismatch']],kind+' '+field);
      assert.deepEqual(result.items,[]);assert.deepEqual(ctx,{});
    }
    assert.deepEqual(errors(parse(['Property ID','门店名称'],[kl,other.name])),[[2,'property_mismatch']]);
    assert.deepEqual(errors(parse(['Property code'],['UNMAPPED'])),[[2,'critical_heading']]);
    for(const [field,value] of [['Property ID',kl],['Property',kl],['门店',active.name],['Nama hotel',active.name.toLowerCase()]]){
      const ok=parse([field],[value]);
      assert.deepEqual(ok.errors,[]);assert.deepEqual(ok.unknown,[]);assert.equal(ok.items.length,1);
    }
    assert.deepEqual(parse([],[]).errors,[]); // old single-property files
  }
  const [head,row]=files.bookings;
  const preview=()=>buildImport(state,kl,'bookings',[[...head,'Property'],[...row,active.name],[...row,other.name]],'IMP-STORE');
  assert.deepEqual(errors(preview()),[[3,'property_mismatch']]);
  state.properties.at(-1).name=active.name;
  assert.deepEqual(errors(preview()),[[2,'property_mismatch'],[3,'property_mismatch']]);
  active.name=pg; // a generic identifier matches another property's ID
  assert.deepEqual(errors(preview()),[[2,'property_mismatch'],[3,'property_mismatch']]);
  active.name=kl;
  state.properties.at(-1).name=kl; // even the active ID can be an ambiguous label
  assert.deepEqual(errors(preview()),[[2,'property_mismatch'],[3,'property_mismatch']]);
});

test('an optional room type in a booking file must identify the actual assigned room in this property',()=>{
  const state={resources:[unit('local','101'),unit('foreign','101',pg)],
    roomTypes:[type('TEST-TYPE','Twin (East)'),type('WEST','Twin (West)'),type('OTHER','Twin (East)',pg)]};
  for(const header of ['Room type','房型','Jenis bilik']){
    const rows=[['Guest','Room','Check-in','Check-out',header],
      ...['Twin (West)',' twin   (EAST) ','Twin',''].map(name=>['TEST','101','2029-01-03','2029-01-04',name])];
    const result=buildImport(state,kl,'bookings',rows,'IMP-TYPE');
    assert.deepEqual(result.unknown,[]);assert.deepEqual(errors(result),[[2,'room_type'],[4,'room_type']]);
    assert.deepEqual(selected(result,'resourceId'),[[3,'local'],[5,'local']]);
  }
});

test('room types from a shared preview context are local, active and cannot revive archived records',()=>{
  const old=type('old','Retired');
  const state={roomTypes:[{...old,archived:true},type('third','Twin',third)]};
  const ctx={roomTypes:[type('pg','Twin',pg),type('pg-only','Other',pg),type('kl','Twin'),old,
    {...type('no-scope','Unknown'),propertyId:undefined},{...type('hidden','Hidden'),archived:true}]};
  const result=rooms(state,['Twin','Other','Unknown','Hidden','Retired'],ctx);
  assert.deepEqual(selected(result,'roomTypeId'),[[2,'kl']]);
  assert.deepEqual(errors(result),[[3,'room_type'],[4,'room_type'],[5,'room_type'],[6,'room_type']]);
});

test('match full type qualifiers across languages and reject ambiguous aliases, not repeated aliases of one ID',()=>{
  const east=type('east','Twin (East)');
  const west={...type('west','Twin (West)'),names:{zh:'双床（西）',en:'Twin (West)',ms:'Kembar'}};
  const other={...type('other','Kembar'),names:{en:'Kembar',zh:'双床（东）'}};
  for(const roomTypes of [[east,west,other],[other,west,east]]){
    const result=rooms({roomTypes},[' twin   (WEST) ','Twin','Kembar','双床（东）','Twin (North)','Twin (East)'],
      {roomTypes:[east,type('extra','Twin (West)',third)]});
    assert.deepEqual(selected(result,'roomTypeId'),[[2,'west'],[5,'other'],[7,'east']]);
    assert.deepEqual(errors(result),[[3,'room_type'],[4,'room_type'],[6,'room_type']]);
  }
});

test('bookings use full room and bed labels within the property and reject ambiguous or missing qualifiers',()=>{
  const resources=[unit('other','101 (B)',pg),unit('third','101 (B)',third),unit('a','101 (A)'),unit('b','101 (B)'),
    unit('d1','D1 · 1（上）',kl,'bed'),unit('d2','D1 · 1（下）',kl,'bed'),unit('dup1','202'),unit('dup2','202'),
    {...unit('hidden','101 (B)'),archived:true},unit('foreign','404',third)];
  for(const sequence of [resources,resources.slice().reverse()]){
    const result=reservations(sequence)(['101 (B)','101','101 (C)','D1 · 1（下）','D1','D1 · 1','202','404']);
    assert.deepEqual(selected(result,'resourceId'),[[2,'b'],[5,'d2']]);
    assert.deepEqual(errors(result),[3,4,6,7,8,9].map(n=>[n,'room']));
  }
});

test('legacy non-bed short room labels may be used only when they identify one resource',()=>{
  const result=reservations([unit('a','A · East'),unit('b','A · West'),unit('c','C · King'),
    unit('pg','C · Queen',pg),unit('d','D'),unit('d2','D · Twin')])(['A','A · West','c','D','D · Twin']);
  assert.deepEqual(selected(result,'resourceId'),[[3,'b'],[4,'c'],[6,'d2']]);
  assert.deepEqual(errors(result),[[2,'room'],[5,'room']]);
});

test('Malay room types and rooms import with localized names, weekly prices and bed genders',()=>{
  const ctx={},date='2029-01-01';
  let state=apply(seed(),{type:'business_date_init',propertyId:kl,date,id:'init',at:date+'T05:00:00Z'});
  function load(kind,csv,importId){
    const built=buildImport(state,kl,kind,parseCsv(csv),importId,ctx);
    assert.deepEqual(built.unknown,[]);
    assert.deepEqual(built.errors,[]);
    state=apply(state,{type:'import_batch',propertyId:kl,date,id:importId+'-save',at:date+'T05:00:00Z',
      importId,kind,fileName:kind+'.csv',part:1,parts:1,rows:built.items});
  }
  load('roomTypes',[
    'Nama jenis bilik,Nama Inggeris,Nama Melayu,Jenis jualan,Jantina,Tetamu maksimum,Kadar lalai,Isnin,Selasa,Rabu,Khamis,Jumaat,Sabtu,Ahad',
    '标准间,Standard,Bilik Standard,Bilik,Semua,2,RM 100,110,,,,,125.50,130',
    '女生床,Women bed,Katil Wanita,Katil,Wanita,1,30',
    '男生床,Men bed,,Katil,Lelaki,1,30',
    '整套,Whole suite,Suite Penuh,Seluruh unit,Semua,6,300'
  ].join('\n'),'IMP-MY-RT-01');
  load('rooms',[
    'Nombor bilik,Jenis bilik,Tingkat,Katil',
    '401,Bilik Standard,4,',
    '501,Katil Wanita,5,A|B',
    '502,Men bed,5,C|D'
  ].join('\n'),'IMP-MY-RM-01');
  const find=label=>state.resources.find(r=>r.propertyId===kl&&r.label===label);
  const standard=state.roomTypes.find(t=>t.id===find('401').roomTypeId);
  assert.deepEqual(standard.names,{zh:'标准间',en:'Standard',ms:'Bilik Standard'});
  assert.deepEqual(state.ratePlans.find(p=>p.propertyId===kl&&p.code===standard.defaultRatePlanCode).weekdayAmounts,
    [11000,10000,10000,10000,10000,12550,13000]);
  assert.equal(find('501 · B').gender,'female');
  assert.equal(find('502 · C').gender,'male');
  assert.equal(state.roomTypes.find(t=>t.id===find('502 · C').roomTypeId).names.ms,'Men bed');
  assert.equal(state.roomTypes.find(t=>t.names.ms==='Suite Penuh').productId,'suite');
  assert.equal(state.physicalRooms.find(r=>r.id===find('401').roomId).floor,'4');
});

test('English and Chinese name headings preserve an independent Malay name with an English fallback',()=>{
  for(const header of [['房型名称','英文名称','马来文名称'],['room type','English name','Malay name'],['name','name en','nameMs']]){
    const result=buildImport({},kl,'roomTypes',[header,['双床','Twin','Kembar'],['单人','Single',' ']],'IMP-MY-RT-02');
    assert.deepEqual(result.unknown,[]);
    assert.deepEqual(result.items.map(r=>r.commands[0].names.ms),['Kembar','Single']);
  }
  const example=buildImport({},kl,'roomTypes',importTemplates.roomTypes,'IMP-MY-RT-03');
  assert.deepEqual(example.unknown,[]);
  assert.equal(example.items[0].commands[0].names.ms,'Bilik Deluxe King');
});
