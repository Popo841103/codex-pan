// Synthetic, local rendering. The page and management dialog may be open at the same time.
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {rateCalendar,handleRateCalendarChange} from '../web/rate-calendar.js';
if(!process.argv[2])throw Error('Supply the jsdom module path.');
const {JSDOM}=await import(pathToFileURL(resolve(process.argv[2])).href);
const state={
 roomTypes:[{propertyId:'P',id:'QB',names:{zh:'双床',en:'Twin',ms:'Berkembar'}}],
 ratePlans:[
  {propertyId:'P',code:'R',name:'Base',kind:'independent',roomTypeIds:['QB'],defaultAmount:700},
  {propertyId:'P',code:'D',name:'Reduced',kind:'derived',parentCode:'R',roomTypeIds:['QB']}
 ],
 rateCells:[{propertyId:'P',roomTypeId:'QB',planCode:'R',date:'2028-02-29',amount:1200,sale:'closed',cta:true,ctd:false,minStay:2,maxStay:4}]
};
const before=structuredClone(state);
for(const [lang,priceOnly,defaultLabel,derivedLabel] of [
 ['zh','仅价格','默认价','派生'],['en','Prices only','Default rate','Derived'],['ms','Harga sahaja','Kadar lalai','Terbitan']
]){
 const calendar=rateCalendar(state,{propertyId:'P',start:'2028-02-28',days:3,lang,availability:(_,date)=>date==='2028-03-01'?0:2});
 const dom=new JSDOM('<main>'+calendar+'</main><dialog open>'+calendar+'</dialog>');
 const doc=dom.window.document;
 doc.addEventListener('change',handleRateCalendarChange);
 const find=s=>doc.querySelector('main '+s);
 const all=s=>Array.from(doc.querySelectorAll('main '+s));
 const mode=find('[data-rate-view]');
 const legend=find('[data-rate-legend]');
 assert.match(legend.textContent,({zh:/停售.*售罄/,en:/Closed.*sold out/i,ms:/Jualan ditutup.*habis/i})[lang]);
 assert.equal(find('[data-rate-limits-key]').hidden,true);
 assert.equal(mode.selectedOptions[0].textContent,priceOnly);
 assert.equal(find('[data-rate-default]').textContent,defaultLabel);
 assert.ok(find('[data-rate-plan="D"] th').textContent.includes(derivedLabel));
 const middle=find('[data-rate-plan="R"] [data-rate-cell="2028-02-29"]');
 assert.equal(middle.querySelector('[data-rate-sale]').hidden,false);
 assert.equal(middle.querySelector('[data-rate-sold-out]'),null);
 assert.ok(find('[data-rate-cell="2028-03-01"] [data-rate-sold-out]'));
 assert.ok(all('[data-rate-restrictions]').every(n=>n.hidden));
 mode.value='restrictions';
 mode.dispatchEvent(new dom.window.Event('change',{bubbles:true}));
 const restrictions=middle.querySelector('[data-rate-restrictions]');
 assert.equal(restrictions.hidden,false);
 assert.equal(find('[data-rate-limits-key]').hidden,false);
 assert.match(find('[data-rate-limits-key]').textContent,/0.*CTA.*CTD.*×.*✓/);
 assert.equal(doc.querySelector('dialog [data-rate-limits-key]').hidden,true);
 assert.match(restrictions.textContent,/2.*4.*CTA ×.*CTD ✓/);
 assert.equal(doc.querySelector('dialog [data-rate-restrictions]').hidden,true);
 const toggle=find('[data-rate-multi]');
 assert.ok(all('[data-rate-choice]').every(n=>n.hidden));
 toggle.click();
 assert.ok(all('[data-rate-choice]').every(n=>!n.hidden));
 assert.equal(doc.querySelector('dialog [data-rate-choice]').hidden,true);
 const choices=all('[data-rate-select]');
 assert.equal(choices.length,6);
 choices[0].click();choices[2].click();
 assert.equal(all('td[data-selected]').length,2);
 mode.value='price';
 mode.dispatchEvent(new dom.window.Event('change',{bubbles:true}));
 assert.equal(restrictions.hidden,true);
 assert.equal(find('[data-rate-limits-key]').hidden,true);
 assert.equal(all('td[data-selected]').length,2);
 choices[0].click();
 assert.equal(all('td[data-selected]').length,1);
 toggle.click();
 assert.equal(all('td[data-selected]').length,0);
 assert.ok(choices.every(n=>!n.checked));
 assert.equal(doc.querySelector('form,button'),null);
 assert.deepEqual(state,before);
 dom.window.close();
}
for(const [lang,label,allTypes,empty] of [
 ['zh','双床','全部房型','没有符合条件的价格计划'],
 ['en','Twin','All room types','No matching rate plans'],
 ['ms','Berkembar','Semua jenis bilik','Tiada pelan kadar yang sepadan']
]){
 const sample=structuredClone(state);
 sample.roomTypes.push({propertyId:'P',id:'DB',names:{en:'Double <&>'}},
  {propertyId:'Q',id:'OTHER',names:{en:'PRIVATE-TYPE'}},
  {propertyId:'P',id:'OLD',archived:true,names:{en:'PRIVATE-OLD'}});
 sample.ratePlans[0].roomTypeIds.push('DB','OTHER','OLD');
 sample.ratePlans.push({propertyId:'P',code:'WK',name:'Weekend "<Plan>"',roomTypeIds:['DB']},
  {propertyId:'Q',code:'Q',name:'PRIVATE-PLAN',roomTypeIds:['QB']});
 sample.rateCells.push({...sample.rateCells[0],amount:3010});
 const baseline=structuredClone(sample),availability=[];
 const calendar=rateCalendar(sample,{propertyId:'P',lang,start:'2028-02-29',days:1,availability:(id,date)=>{
  availability.push([id,date]);return 0;
 }});
 const dom=new JSDOM('<main>'+calendar+'</main><dialog open>'+calendar+'</dialog>');
 const doc=dom.window.document;
 doc.addEventListener('change',handleRateCalendarChange);
 doc.addEventListener('input',e=>{if(e.target.matches('[data-rate-plan-search]'))handleRateCalendarChange(e);});
 const root=doc.querySelector('main'),dialog=doc.querySelector('dialog');
 const find=(selector,parent=root)=>parent.querySelector(selector);
 const visible=(parent=root)=>Array.from(parent.querySelectorAll('tr[data-rate-plan]:not([hidden])'),r=>r.dataset.rateType+'/'+r.dataset.ratePlan);
 const filter=(input,value,event='change')=>{
  input.value=value;
  input.dispatchEvent(new dom.window.Event(event,{bubbles:true}));
 };
 assert.doesNotMatch(calendar,/PRIVATE-PLAN|PRIVATE-OLD|PRIVATE-TYPE/);
 assert.equal(doc.querySelector('plan,form,button'),null);
 const types=find('[data-rate-type-filter]'),search=find('[data-rate-plan-search]');
 const noMatch=find('[data-rate-no-match]');
 assert.deepEqual(Array.from(types.options,o=>o.textContent),[allTypes,label,'Double <&>']);
 assert.equal(search.type,'search');
 assert(noMatch.hidden);
 assert.deepEqual(visible(),['QB/R','DB/R','QB/D','DB/WK']);
 assert(find('[data-rate-cell-conflict]').closest('td').querySelector('[data-rate-sold-out]'));
 find('[data-rate-multi]').click();
 const marked=find('[data-rate-select]');
 marked.click();
 filter(types,'DB');
 assert.deepEqual(visible(),['DB/R','DB/WK']);
 filter(search,' wK ','input');
 assert.deepEqual(visible(),['DB/WK']);
 assert.equal(find('[data-rate-match-count]').textContent,'1 / 4');
 filter(search,'  weekEND "<Plan>" ');
 assert.deepEqual(visible(),['DB/WK']);
 filter(types,'QB');
 assert.deepEqual(visible(),[]);
 assert.equal(noMatch.hidden,false);
 assert.equal(noMatch.textContent,empty);
 assert.equal(find('[data-rate-match-count]').textContent,'0 / 4');
 assert.equal(marked.checked,true);
 assert.equal(visible(dialog).length,4);
 filter(find('[data-rate-plan-search]',dialog),'reduced','input');
 assert.deepEqual(visible(dialog),['QB/D']);
 assert.equal(find('[data-rate-multi]',dialog).checked,false);
 filter(search,'','input');
 filter(types,'');
 assert.equal(visible().length,4);
 assert.deepEqual(visible(dialog),['QB/D']);
 assert(marked.closest('td').hasAttribute('data-selected'));
 assert(noMatch.hidden);
 assert.deepEqual(availability,[['QB','2028-02-29'],['DB','2028-02-29']]);
 assert.deepEqual(sample,baseline);
 dom.window.close();
}
console.log('Rate calendar DOM verified in zh, en and ms. Independent filtering, duplicate rates, display modes and local highlights are read only.');
