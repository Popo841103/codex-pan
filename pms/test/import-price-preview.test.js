import test from 'node:test';
import assert from 'node:assert/strict';
import {buildImport,parseCsv,splitImport,toCsv} from '../src/import-center.js';

const propertyId='TEST-KL',state={resources:[{id:'u',label:'A1',propertyId,productId:'room',roomTypeId:'r'}]};
const preview=(kind,csv)=>buildImport(state,propertyId,kind,parseCsv(csv),'IMP-TEST-2029',{requireBookingPrice:true});
const bookings=row=>preview('bookings','Guest,Room,Arrival,Departure,Rate,Total,Paid\nTest,A1,2029-01-01,2029-01-04,'+row);
const error=(r,code)=>{assert.equal(r.items.length,0);assert.equal(r.errors[0]?.code,code);};
test('a blank stay price differs from explicit zero, and contradictory totals cannot be silently discarded',()=>{
  error(bookings(',,'),'amount_missing');
  error(bookings('0,200,0'),'amount_conflict');
  error(bookings('100,-100,0'),'amount');
  assert.equal(bookings('0,,0').items[0].commands[0].nightly,0);
  assert.equal(bookings('100,300,50').items[0].commands[1].amount,5000);
  assert.deepEqual(bookings(',100,').items[0].commands[0].nightlyRates.map(r=>r.amount),[3334,3333,3333]);
});
test('MYR accepts grouped thousands without swallowing decimal commas, whitespace or invalid currency markers',()=>{
  const one=price=>preview('roomTypes',toCsv([['Room type','Rate (MYR)'],['Synthetic',price]]));
  for(const [v,n] of [['MYR 1,250.10',125010],['0',0],['RM0.10',10],['180 MYR',18000]])assert.equal(one(v).items[0].commands[0].defaultRate,n);
  for(const v of ['1 80','180,50','18RM0','RM','1,,000','0.001','-0.01','99999999999999999'])error(one(v),'amount');
  error(preview('roomTypes','Room type,Rate (USD)\nTest,100'),'currency');
  error(preview('roomTypes','Room type,Currency,Rate\nTest,SGD,150'),'currency');
  error(preview('roomTypes','房型,币种,房价\n测试,CNY,90'),'currency');
});
test('a single weekend rate cannot populate the rest of the week by accident',()=>{
  error(preview('roomTypes','Jenis bilik,Sabtu\nContoh,300'),'week_missing');
  const partial=preview('roomTypes','Jenis bilik,Kadar lalai,Sabtu\nContoh,0,300');
  assert.deepEqual(partial.items[0].commands[0].weekdayRates,[0,0,0,0,0,30000,0]);
  assert.equal(preview('roomTypes','Room type,Rate\nTest,').items[0].commands[0].defaultRate,undefined);
});
test('duplicate headings, extra data, room lists selected as room types and broken quotes are rejected',()=>{
  error(preview('roomTypes','Room type,Rate,Kadar lalai\nTest,80,120'),'duplicate_column');
  error(preview('roomTypes','Room type,Rate\nTest,180,50'),'extra_columns');
  error(preview('roomTypes','Nombor bilik,Jenis bilik\n101,Contoh'),'file_kind');
  error(preview('rooms','Room,Room Type,Check-in,Check-out\n101,Test,2029-01-01,2029-01-03'),'file_kind');
  for(const s of ['a,b\n"unfinished,1','a,b\n"East"xyz,120','a,b\nWest",100'])assert.throws(()=>parseCsv(s),/csv_quotes/);
  const ok=preview('roomTypes','Room type,Default rate,Sun\n"East ""A"", Valley",120');
  assert.equal(ok.items[0].commands[0].names.en,'East "A", Valley');
});
test('the encoded request including row metadata fits the batch budget for multibyte files',()=>{
  const items=Array.from({length:300},(_,i)=>({row:i+2,label:'山'.repeat(70),commands:[{id:'i'+i,guest:'林'.repeat(65)}]}));
  const parts=splitImport(items);
  assert.deepEqual(parts.flat(),items);
  assert(parts.every(p=>Buffer.byteLength(JSON.stringify(p))<=24000&&p.length<=500));
  assert.throws(()=>splitImport([{row:34,label:'物'.repeat(9000),commands:[]}]),/import_row:34:import_size/);
});
