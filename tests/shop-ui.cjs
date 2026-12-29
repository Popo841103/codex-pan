// Offline browser test. Serve only local files, intercept every checkout and block external traffic.
const {chromium} = require('playwright-core');
const assert = require('node:assert/strict');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const origin = 'https://draft.invalid';
(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROME || '/usr/bin/google-chrome', headless:true,args:['--disable-crashpad-for-testing']});
  try {
    const page = await browser.newPage({viewport:{width:375,height:860},serviceWorkers:'block'});
    page.setDefaultTimeout(5000);
    const requests = [];
    const errors = [];
    page.on('pageerror', e=>errors.push(e.message));
    await page.route('**/*', route=>{
      const req = route.request();
      const url = new URL(req.url());
      if (url.origin !== origin) return route.abort();
      if (url.pathname === '/booking/pay.php') {
        requests.push(Object.fromEntries(new URLSearchParams(req.postData())));
        return route.fulfill({status:403,json:{error:'unavailable'}});
      }
      if (!/^\/(?:booking\/booking\.html|[\w.-]+\.(html|css|js|json)|assets\/[\w./-]+)$/.test(url.pathname)) return route.abort();
      return route.fulfill({path:path.join(root,url.pathname)});
    });
    await page.goto(origin+'/booking/booking.html');
    assert.equal(await page.locator('.stay-payment option').count(),7);
    assert.equal(await page.locator('input[type=date]:disabled').count(),2);
    assert.equal(await page.locator('.stay-payment button:disabled').count(),1);
    assert.doesNotMatch(await page.locator('.stay-payment').innerText(),/RM\s*\d/);
    await page.selectOption('#language','zh');
    assert.match(await page.locator('.secure-panel').innerText(),/安全支付/);
    for (const kind of ['beer','coffee']) {
      const beer = kind === 'beer';
      await page.goto(origin+'/'+kind+'.html');
      const pay = page.locator('.shop-pay').first();
      assert.equal(await page.locator('.shop-pay').count(),beer?34:5);
      assert.match(await pay.innerText(),/付款/);
      if (beer) {
        for (const id of [17,26,35]) assert.equal(await page.locator('[data-product="beer-'+id+'"] .shop-pay').count(),0);
        assert.equal(await page.locator('[data-product="beer-34"] option[value=case]').count(),0);
      }
      const format = beer?'single':'1kg';
      await page.locator(beer?'.add-unit':'.coffee-unit').first().selectOption(format);
      await page.locator(beer?'.add-qty':'.coffee-qty').first().fill('2');
      assert.ok((await pay.innerText()).includes(beer?'RM 48.00':'RM 312.00'));
      assert.equal(await page.locator('.shop-age:visible').count(),beer?33:0);
      if (beer) {
        const before = requests.length;
        await pay.click();
        await page.waitForTimeout(200);
        assert.equal(requests.length,before);
        await page.locator('.shop-age input').first().check();
      }
      await pay.click();
      await page.locator('.shop-error').first().waitFor({state:'visible'});
      assert.deepEqual(requests.at(-1),{product_id:kind+'-01',format,qty:'2',...(beer && {age_confirmed:'1'})});
      await page.selectOption('#language','fr');
      await page.waitForFunction(()=>document.querySelector('.shop-pay').textContent.includes('Payer avec'));
      await page.selectOption('#language','zh');
      await page.locator(beer?'.add-to-cart':'.coffee-add').first().click();
      await page.locator(beer?'.open-cart':'.coffee-open-cart').last().click();
      const prefix = beer?'#cart-':'#coffee-';
      assert.match(await page.locator(prefix+'whatsapp').getAttribute('href'),/wa.me/);
      assert.match(await page.locator(prefix+'email').getAttribute('href'),/^mailto:/);
    }
    assert.equal(requests.length,2);
    assert.deepEqual(errors,[]);
    console.log('PASS closed stay, product options, totals, POST fields, error fallback, languages and enquiries');
  } finally { await browser.close(); }
})().catch(error=>{console.error(error);process.exitCode=1;});
