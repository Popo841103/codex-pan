// Run locally after any catalogue change. Only the JSON snapshot goes to PHP.
const fs = require('node:fs');
const path = require('node:path');
global.window = {};
require('../../beer-products.js');
require('../../coffee-products.js');
const prices = {};
function add(id, format, price, multiplier = 1) {
  if (!Number.isFinite(price) || price <= 0) return;
  const cents = Math.round(price * multiplier * 100);
  if (!Number.isSafeInteger(cents) || cents <= 0) throw Error(id);
  (prices[id] ??= {})[format] = cents;
}
for (const {id, pricing} of window.COHUB_BEER_PRODUCTS) {
  if (!pricing) continue;
  const {multiplier} = window.COHUB_BEER_PRICE_CONFIG;
  if (pricing.unitsPerCase) add(id, 'case', pricing.caseSourcePrice, multiplier);
  add(id, 'single', pricing.singleSourcePrice, multiplier);
}
for (const product of window.COHUB_COFFEE_PRODUCTS) {
  for (const [size, price] of Object.entries(product.prices)) add(product.id, size, price);
}
// Staff messages show these names instead of bare product ids.
const names = {};
for (const {id, name, originalName} of window.COHUB_BEER_PRODUCTS) if (prices[id]) names[id] = [originalName, name].filter(Boolean).join(' ');
for (const {id, names: [en, zh]} of window.COHUB_COFFEE_PRODUCTS) if (prices[id]) names[id] = `${zh} (${en})`;
for (const [name, data] of [['catalogue.json', prices], ['catalogue-names.json', names]]) {
  const file = path.join(__dirname, name);
  const snapshot = JSON.stringify(data, null, 2) + '\n';
  if (process.argv.includes('--check')) {
    require('node:assert/strict').equal(fs.readFileSync(file, 'utf8'), snapshot);
    console.log(name, 'matches source:', Object.keys(data).length, 'products');
  } else fs.writeFileSync(file, snapshot);
}
