import test from 'node:test';
import assert from 'node:assert/strict';
import {seed,apply,directoryEntries} from '../src/demo-store.js';
const propertyId='TEST-KL';let seq=0;
const send=(s,type,extra={})=>apply(s,{propertyId,id:'pm-'+(++seq),at:'2027-04-02T03:00:00Z',date:'2027-04-02',type,...extra});
test('收款方式设置：新增具名收款方式，归入基本方式记账，停用后不能再用',()=>{
 let s=send(seed(),'business_date_init',{date:'2027-04-02'});
 s=send(s,'create',{id:'st',guest:'Synthetic',productId:'room',gender:'any',resourceId:'TEST-KL-R1',start:'2027-04-02',end:'2027-04-04',nightly:10000});
 assert.throws(()=>send(s,'directory_entry_save',{kind:'paymentMethod',name:'Bad',base:'crypto',active:true}),/input/);
 s=send(s,'directory_entry_save',{kind:'paymentMethod',name:'Airbnb代收',base:'ota',active:true});
 const m=directoryEntries(s,propertyId,'paymentMethod')[0];assert.equal(m.base,'ota');
 assert.throws(()=>send(s,'payment',{orderId:'st',kind:'payment',amount:5000,method:'cash',methodId:m.entryId}),/input/,'base method must match');
 s=send(s,'payment',{orderId:'st',kind:'payment',amount:5000,method:'ota',methodId:m.entryId});
 const tx=s.orders.find(o=>o.id==='st').transactions.at(-1);
 assert.equal(tx.method,'ota');assert.equal(tx.methodName,'Airbnb代收');
 s=send(s,'directory_entry_save',{kind:'paymentMethod',entryId:m.entryId,name:'Airbnb代收',base:'ota',active:false});
 assert.throws(()=>send(s,'payment',{orderId:'st',kind:'payment',amount:1000,method:'ota',methodId:m.entryId}),/input/);
 assert.equal(s.orders.find(o=>o.id==='st').transactions.at(-1).methodName,'Airbnb代收','history keeps the name');
});
