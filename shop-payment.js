// Buy one selected format directly. Enquiry carts and their saved quantities are independent.
(() => {
  const local = (...copy) => window.COHUB_I18N.local(...copy);
  const beer = window.COHUB_BEER_PRODUCTS;
  const products = new Map((beer || window.COHUB_COFFEE_PRODUCTS).map(p => [p.id, p]));
  function price(product, unit) {
    if (!beer) return product.prices[unit];
    const field = unit === 'case' ? 'caseSourcePrice' : 'singleSourcePrice';
    const source = product.pricing?.[field];
    return Math.round(source * window.COHUB_BEER_PRICE_CONFIG.multiplier * 100) / 100;
  }
  const unavailable = () => local('Payment unavailable. Please use the enquiry cart.',
    '暂时无法付款，请使用询价购物车。','Pembayaran tidak tersedia. Sila gunakan troli pertanyaan.');
  for (const card of document.querySelectorAll('.beer-purchase, .coffee-card')) {
    const id = card.dataset.product;
    const product = products.get(id);
    const unit = card.querySelector('.add-unit, .coffee-unit');
    const qty = card.querySelector('.add-qty, .coffee-qty');
    if (!product || !unit || !qty || (beer && !product.pricing)) continue;
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'button shop-pay';
    const error = document.createElement('div');
    error.className = 'shop-error';
    error.setAttribute('role', 'status');
    const pickup = document.createElement('a');
    pickup.href = '#pickup';
    pickup.className = 'shop-pickup';
    // Everything containing alcohol needs the shopper's own age confirmation. payment.php checks it again.
    const adult = beer && Number(product.abv) !== 0;
    const age = document.createElement('label');
    const agreed = document.createElement('input');
    const ageText = document.createElement('span');
    age.className = 'shop-age';
    agreed.type = 'checkbox';
    agreed.required = true;
    agreed.autocomplete = 'off';
    if (adult) {
      age.append(agreed, ageText);
      card.append(age);
    }
    card.append(button, error, pickup);
    function render() {
      const amount = price(product, unit.value);
      button.hidden = !(Number.isFinite(amount) && amount > 0);
      const total = qty.value && qty.validity.valid ? ' · RM ' + (amount * qty.valueAsNumber).toFixed(2) : '';
      button.textContent = local('Pay with Airwallex','使用 Airwallex 付款','Bayar dengan Airwallex') + total;
      pickup.hidden = age.hidden = button.hidden;
      ageText.textContent = local('I am 21 or older. This is required to buy alcohol.',
        '我已年满 21 岁（购买酒类须确认）','Saya berumur 21 tahun ke atas. Pengesahan ini diperlukan untuk membeli alkohol.');
      pickup.textContent = beer ? local('Self-pickup, every day 8:45 am – 10:00 pm. See details',
        '到店自取，每天 8:45–22:00，查看说明','Ambil sendiri, setiap hari 8:45 pagi – 10:00 malam. Lihat butiran')
        : local('Self-pickup or Lalamove delivery. See details','可自取或用 Lalamove 配送，查看说明',
          'Ambil sendiri atau penghantaran Lalamove. Lihat butiran');
      if (error.textContent) error.textContent = unavailable();
    }
    qty.required = true;
    unit.addEventListener('change', render);
    qty.addEventListener('input', render);
    document.querySelector('#language').addEventListener('change', render);
    render();
    button.addEventListener('click', async () => {
      if (button.hidden || !qty.reportValidity() || (adult && !agreed.reportValidity())) return;
      button.disabled = true;
      error.textContent = '';
      try {
        const response = await fetch('booking/pay.php', {
          method: 'POST', redirect: 'error',
          body: new URLSearchParams({product_id: id, format: unit.value, qty: qty.value,
            ...(adult && {age_confirmed: '1'})})
        });
        if (!response.ok) throw Error();
        const {url} = await response.json();
        if (new URL(url).protocol !== 'https:') throw Error();
        location.assign(url);
      } catch {
        button.disabled = false;
        error.textContent = unavailable();
      }
    });
    window.addEventListener('pageshow', () => { button.disabled = false; render(); });
  }
})();
