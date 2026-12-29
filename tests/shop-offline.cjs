// Exercise the production checkout script with a small DOM double and no network.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const catalogue = require('../server/booking-payment/catalogue.json');
const read = file => fs.readFileSync(require('node:path').join(__dirname,'..',file),'utf8');
class Element {
  textContent = '';
  listeners = {};
  addEventListener(name,fn) { (this.listeners[name] ??= []).push(fn); }
  setAttribute() {}
  append(...children) { this.children = children; }
  reportValidity() { return !!this.checked; }
  async emit(name) { for (const fn of this.listeners[name] || []) await fn(); }
}
async function test(kind) {
  const window = new Element();
  const language = new Element();
  let lang = 0;
  window.COHUB_I18N = {local:(...copy)=>copy[lang]};
  vm.runInNewContext(read(kind+'-products.js'),{window});
  const products = window.COHUB_BEER_PRODUCTS || window.COHUB_COFFEE_PRODUCTS;
  const cards = products.map(product=>{
    const unit = new Element(), qty = new Element();
    unit.value = Object.keys(catalogue[product.id] || {single:0})[0];
    Object.assign(qty,{value:'3',valueAsNumber:3,validity:{valid:true},reportValidity:()=>qty.validity.valid});
    return {dataset:{product:product.id},unit,qty,querySelector:q=>q.includes('unit')?unit:qty,
      append(...nodes){if(nodes.length===1)[this.agreed]=nodes[0].children;else [this.button,this.error]=nodes;}};
  });
  const document = {querySelectorAll:()=>cards,createElement:()=>new Element(),querySelector:()=>language};
  const requests = [];
  let redirect, success = false;
  const location = {assign(url){ redirect = url; }};
  const fetch = async (url,options)=>{
    assert.equal(url,'booking/pay.php');
    assert.equal(options.method,'POST');
    requests.push(Object.fromEntries(options.body));
    return success ? {ok:true,json:async()=>({url:'https://checkout.invalid/demo'})} : {ok:false};
  };
  vm.runInNewContext(read('shop-payment.js'),{window,document,fetch,URL,URLSearchParams,location});
  for (const card of cards) {
    const id = card.dataset.product;
    if (!catalogue[id]) {assert.equal(card.button,undefined);continue;}
    const adult = kind === 'beer' && Number(products.find(p=>p.id===id).abv) !== 0;
    assert.equal(!!card.agreed,adult,id);
    if (adult) {
      const before = requests.length;
      await card.button.emit('click');
      assert.equal(requests.length,before,'Unconfirmed age must not reach payment');
      card.agreed.checked = true;
    }
    for (const [format,cents] of Object.entries(catalogue[id])) {
      card.unit.value = format;
      await card.unit.emit('change');
      assert.equal(card.button.hidden,false);
      assert.ok(card.button.textContent.endsWith('RM '+(3*cents/100).toFixed(2)));
      await card.button.emit('click');
      assert.deepEqual(requests.at(-1),{product_id:id,format,qty:'3',...(adult && {age_confirmed:'1'})});
      assert.equal(card.button.disabled,false);
      assert.match(card.error.textContent,/enquiry cart/);
    }
  }
  lang = 1;
  await language.emit('change');
  assert.match(cards[0].button.textContent,/付款/);
  assert.match(cards[0].error.textContent,/询价/);
  assert.equal(requests.length,kind==='beer'?67:9);
  success = true;
  await cards[0].button.emit('click');
  assert.equal(redirect,'https://checkout.invalid/demo');
}
(async()=>{
  const stay = read('booking/booking.html').split('<form')[1].split('</form>')[0];
  assert.equal(stay.match(/type="date"[^>]*disabled/g).length,2);
  assert.match(stay,/type="submit" disabled/);
  assert.equal(stay.match(/<option /g).length,7);
  assert.doesNotMatch(stay,/RM\s*\d/);
  for(const kind of ['beer','coffee']) {
    assert.match(read(kind+'.html'),/src="shop-payment.js/);
    await test(kind);
  }
  for(const file of fs.readdirSync(require('node:path').join(__dirname,'..')).filter(name=>/^locale-.*json$/.test(name))) {
    const messages = JSON.parse(read(file));
    for (const key of ['Pay with Airwallex','Payment unavailable. Please use the enquiry cart.',
                       'Payment received','Awaiting payment confirmation','I am 21 or older. This is required to buy alcohol.']) assert.ok(messages[key],file);
  }
  console.log('PASS closed stay markup, 76 checkout formats and payloads, error handling and translations');
})().catch(error=>{console.error(error);process.exitCode=1;});
