import test from 'node:test';
import assert from 'node:assert/strict';
import {seed,apply,channelSources} from '../src/demo-store.js';
const propertyId='TEST-KL';let seq=0;
const send=(s,type,extra={})=>apply(s,{propertyId,id:'cc-'+(++seq),at:'2027-04-02T03:00:00Z',date:'2027-04-02',type,...extra});
const book=(s,source)=>send(s,'create',{id:'o'+seq,guest:'G',productId:'room',gender:'any',resourceId:'TEST-KL-R1',start:'2027-04-10',end:'2027-04-11',nightly:100,source});
test('自定义渠道：新增后可用于订单，停用后新单不能再用，未定义的自定义编号拒绝',()=>{
 let s=send(seed(),'business_date_init',{date:'2027-04-02'});
 assert.throws(()=>book(s,'c-wechatgroup'),/source_disabled/);
 s=send(s,'channel_source_save',{sourceId:'c-wechatgroup',name:'微信群',note:'',active:true,reason:'新增自定义渠道'});
 assert.equal(channelSources(s,propertyId).find(r=>r.sourceId==='c-wechatgroup').name,'微信群');
 s=book(s,'c-wechatgroup');assert.equal(s.orders.at(-1).source,'c-wechatgroup');
 s=send(s,'channel_source_save',{sourceId:'c-wechatgroup',name:'微信群',note:'',active:false,reason:'停用'});
 assert.throws(()=>book(s,'c-wechatgroup'),/source_disabled/);
 assert.throws(()=>send(s,'channel_source_save',{sourceId:'c-X!',name:'bad',active:true,reason:'x'}),/input/);
});
