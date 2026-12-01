import test from 'node:test';
import assert from 'node:assert/strict';
import {seed,apply,importLog,directoryEntries} from '../src/demo-store.js';
import {parseCsv,toCsv,buildImport,splitImport,mapHeaders,importTemplates} from '../src/import-center.js';
const propertyId='TEST-KL';let seq=0;
const send=(s,type,extra={})=>apply(s,{propertyId,id:'im-'+(++seq),at:'2027-04-02T03:00:00Z',date:'2027-04-02',type,...extra});
const run=(s,kind,csv,importId,ctx)=>{const b=buildImport(s,propertyId,kind,parseCsv(csv),importId,ctx);assert.deepEqual(b.errors,[]);const parts=splitImport(b.items);parts.forEach((rows,i)=>{s=send(s,'import_batch',{importId,kind,fileName:kind+'.csv',part:i+1,parts:parts.length,rows});});return s;};
test('CSV 解析：引号、逗号、换行、BOM；模板可原样解析',()=>{
 assert.deepEqual(parseCsv('﻿a,"b,c","d ""x"""\r\n1,2,"3\n4"\n\n'),[['a','b,c','d "x"'],['1','2','3\n4']]);
 for(const [kind,rows] of Object.entries(importTemplates)){assert.deepEqual(parseCsv(toCsv(rows)),rows);assert.deepEqual(mapHeaders(kind,rows[0]).missing,[]);}
});
test('导入房型 → 房间 → 客户 → 企业 → 订单（含已付、在住），全部走原有校验',()=>{
 let s=send(seed(),'business_date_init',{date:'2027-04-02'});
 s=run(s,'roomTypes','房型名称,英文名称,销售类型,性别,最多入住人数,默认房价\n豪华大床房,Deluxe King,房间,不限,2,180.00\n女生六人间,Female 6-bed,床位,女,1,\n','IMP-ROOMTYPES-1');
 const deluxe=s.roomTypes.find(t=>t.names.zh==='豪华大床房');assert.ok(deluxe);assert.equal(deluxe.maxGuests,2);
 s=run(s,'rooms','房号,房型,楼层,床位\n1201,豪华大床房,12,\n1202,豪华大床房,12,\nF1,女生六人间,3,B1|B2\n','IMP-ROOMS-0001');
 assert.ok(s.resources.some(r=>r.label==='1201'));assert.ok(s.resources.some(r=>r.label==='F1 · B2'&&r.gender==='female'));
 s=run(s,'customers','姓名,电话,邮箱,国籍,生日\nSynthetic One,+60 12-000 0001,one@example.com,MY,31/01/1990\n','IMP-CUST-00001');
 assert.equal(directoryEntries(s,propertyId,'customer').find(r=>r.name==='Synthetic One').birthday,'1990-01-31');
 s=run(s,'corporates','名称,类型,联系人\nSynthetic Travel,旅行社,Ali\n','IMP-CORP-00001');
 assert.equal(directoryEntries(s,propertyId,'corporate').find(r=>r.name==='Synthetic Travel').corpType,'agency');
 s=run(s,'bookings','客人姓名,房号,入住日期,退房日期,每晚房费,总房费,渠道,渠道订单号,已付,付款方式,状态\nFuture Guest,1201,2027-04-10,2027-04-12,180.00,,Booking.com,BK-1,360,,预订\nIn House,1202,2027-04-01,2027-04-04,,450.00,直接预订,,100.00,现金,在住\n','IMP-BOOK-00001');
 const f=s.orders.find(o=>o.guest==='Future Guest'),h=s.orders.find(o=>o.guest==='In House');
 assert.equal(f.source,'booking');assert.equal(f.channelOrderId,'BK-1');assert.equal(f.nightly,18000);assert.equal(f.status,'confirmed');
 assert.equal(h.nightly,15000);assert.equal(h.status,'checked_in');
 assert.equal(importLog(s,propertyId).length,5);
});
test('预检：缺列、房型不存在、日期错误、在住日期不含营业日都按行报出，不写入',()=>{
 let s=send(seed(),'business_date_init',{date:'2027-04-02'});
 assert.equal(buildImport(s,propertyId,'bookings',parseCsv('客人姓名,房号\nA,R01\n'),'IMP-X-000001').errors[0].code,'missing_columns');
 const b=buildImport(s,propertyId,'bookings',parseCsv('客人姓名,房号,入住日期,退房日期,总房费,状态\nA,NOPE,2027-04-10,2027-04-12,,\nB,R01,2027-04-12,2027-04-10,,\nD,R01,2027-04-10,2027-04-12,,在住\nE,R01,2027-04-10,2027-04-12,,\n'),'IMP-X-000002');
 assert.deepEqual(b.errors.map(e=>[e.row,e.code]),[[2,'room'],[3,'dates'],[4,'in_house_date']]);
 assert.equal(b.items.length,1);
 assert.equal(buildImport(s,propertyId,'rooms',parseCsv('房号,房型\n9,不存在\n'),'IMP-X-000003').errors[0].code,'room_type');
});
test('整批原子：任一行被原有校验拒绝，整部分不写入并指出行号；可撤销整个导入，其他操作后不可撤销',()=>{
 let s=send(seed(),'business_date_init',{date:'2027-04-02'});
 const before=s.orders.length;
 const b=buildImport(s,propertyId,'bookings',parseCsv('客人姓名,房号,入住日期,退房日期\nA,R01,2027-04-10,2027-04-12\nB,R01,2027-04-11,2027-04-13\n'),'IMP-ATOM-00001');
 assert.throws(()=>send(s,'import_batch',{importId:'IMP-ATOM-00001',kind:'bookings',fileName:'x.csv',part:1,parts:1,rows:b.items}),/import_row:3:/);
 assert.equal(s.orders.length,before);
 assert.throws(()=>send(s,'import_batch',{importId:'IMP-BAD-000001',kind:'bookings',fileName:'x.csv',part:1,parts:1,rows:[{row:2,commands:[{type:'cancel',id:'IMP-BAD-000001-1',orderId:'x'}]}]}),/input/);
 s=run(s,'bookings','客人姓名,房号,入住日期,退房日期\nA,R01,2027-04-10,2027-04-12\nB,R02,2027-04-11,2027-04-13\n','IMP-UNDO-00001');
 assert.equal(s.orders.length,before+2);assert.equal(importLog(s,propertyId)[0].undoable,true);
 assert.throws(()=>send(s,'import_rollback',{importId:'IMP-UNDO-00001',reason:''}),/reason/);
 const undone=send(s,'import_rollback',{importId:'IMP-UNDO-00001',reason:'文件选错'});
 assert.equal(undone.orders.length,before);assert.equal(importLog(undone,propertyId)[0].rolledBack.reason,'文件选错');
 s=send(s,'clean',{resourceId:'TEST-KL-R5'});
 assert.equal(importLog(s,propertyId)[0].undoable,false);
 assert.throws(()=>send(s,'import_rollback',{importId:'IMP-UNDO-00001',reason:'晚了'}),/import_undo_unavailable/);
});
test('分批：大文件按请求大小拆成多部分，必须按顺序连续提交',()=>{
 let s=send(seed(),'business_date_init',{date:'2027-04-02'});
 const lines=['姓名,电话'];for(let i=0;i<400;i++)lines.push(`Synthetic Customer ${i},+60 12-000 ${String(i).padStart(4,'0')}`);
 const b=buildImport(s,propertyId,'customers',parseCsv(lines.join('\n')),'IMP-BIG-000001');
 const parts=splitImport(b.items);assert.ok(parts.length>1);
 assert.throws(()=>send(s,'import_batch',{importId:'IMP-BIG-000001',kind:'customers',fileName:'c.csv',part:2,parts:parts.length,rows:parts[1]}),/import_sequence/);
 parts.forEach((rows,i)=>{s=send(s,'import_batch',{importId:'IMP-BIG-000001',kind:'customers',fileName:'c.csv',part:i+1,parts:parts.length,rows});});
 assert.equal(directoryEntries(s,propertyId,'customer').length,400);
 const back=send(s,'import_rollback',{importId:'IMP-BIG-000001',reason:'测试'});
 assert.equal(directoryEntries(back,propertyId,'customer').length,0);
});
test('总房费按晚数除不尽：多出的分摊到第一晚，订单总额准确',()=>{
 let s=send(seed(),'business_date_init',{date:'2027-04-02'});
 s=run(s,'bookings','客人姓名,房号,入住日期,退房日期,总房费\nUneven,R03,2027-04-10,2027-04-13,100.00\n','IMP-UNEVEN-0001');
 const o=s.orders.find(x=>x.guest==='Uneven');
 assert.deepEqual(o.nightlyRates.map(r=>r.amount),[3334,3333,3333]);
});
test('房型按周一…周日导入每日默认价',()=>{
 let s=send(seed(),'business_date_init',{date:'2027-04-02'});
 s=run(s,'roomTypes','房型名称,销售类型,最多入住人数,默认房价,周一,周二,周三,周四,周五,周六,周日\n两室城景,房间,4,400,,,,,450,450,\n','IMP-WEEK-00001');
 const t=s.roomTypes.find(x=>x.names.zh==='两室城景'),plan=s.ratePlans.find(p=>p.code===t.defaultRatePlanCode);
 assert.equal(plan.defaultAmount,40000);assert.deepEqual(plan.weekdayAmounts,[40000,40000,40000,40000,45000,45000,40000]);
});
