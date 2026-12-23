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
const file = path.join(__dirname, 'catalogue.json');
const snapshot = JSON.stringify(prices, null, 2) + '\n';
if (process.argv.includes('--check')) {
  require('node:assert/strict').equal(fs.readFileSync(file, 'utf8'), snapshot);
  console.log('Catalogue matches source prices:', Object.values(prices).flatMap(Object.keys).length, 'formats');
} else fs.writeFileSync(file, snapshot);
