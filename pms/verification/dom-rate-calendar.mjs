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
console.log('Rate calendar DOM verified in zh, en and ms. Display modes and local highlights are independent and read only.');
