import { test } from 'node:test';
import assert from 'node:assert/strict';
import { assembleFeed, checkedUrl, collect, extractObservation, robotsPolicy } from '../../scripts/market-prices/collector.mjs';

const now = '2026-12-04T21:00:00.000Z';
const mapping = { sku: 'EXACT-4L', adapter: 'jsonld', url: 'https://oilmart.lk/shop/exact', expectedName: 'Castrol GTX 20W50 4L' };
function page(changes = {}) { return `<script type="application/ld+json">${JSON.stringify({ '@graph': [{ '@type': 'Product', name: mapping.expectedName, offers: { '@type': 'Offer', price: '15350', priceCurrency: 'LKR', availability: 'https://schema.org/InStock', ...changes } }] })}</script>`; }

test('extracts only an exact, in-stock fixed LKR offer and records its actual check', () => {
  assert.deepEqual(extractObservation(mapping, page(), now), { priceLkr: '15350.00', checkedAt: now, sourceUrl: mapping.url });
  for (const change of [{ priceCurrency: 'USD' }, { availability: 'https://schema.org/OutOfStock' }, { '@type': 'AggregateOffer', lowPrice: 100 }, { price: 0 }, { price: '15,350' }, { priceValidUntil: '2026-01-01' }]) assert.throws(() => extractObservation(mapping, page(change), now));
  assert.throws(() => extractObservation(mapping, page().replace('20W50 4L', '20W50 1L'), now));
});

test('never treats a variable parent minimum as the price of a selected pack', () => {
  const source = { adapter: 'woocommerce', url: 'https://lubricant.lk/wp-json/wc/store/v1/products/160', sourceUrl: 'https://lubricant.lk/product/castrol/?attribute_pa_liter=4l', expectedName: 'Castrol GTX 20w-50', expectedVariation: 'Liter: 4L', id: 160, parent: 158 };
  const item = { id: 160, parent: 158, name: source.expectedName, variation: source.expectedVariation, type: 'variation', permalink: source.sourceUrl, is_in_stock: true, is_purchasable: true, prices: { price: '1530000', price_range: null, currency_code: 'LKR', currency_minor_unit: 2 } };
  assert.equal(extractObservation(source, JSON.stringify(item), now).priceLkr, '15300.00');
  for (const change of [{ id: 158, type: 'variable' }, { variation: 'Liter: 1L' }, { is_on_backorder: true }, { prices: { ...item.prices, price_range: { min_amount: '100' } } }]) assert.throws(() => extractObservation(source, JSON.stringify({ ...item, ...change }), now));
});

test('respects robots restrictions, exceptions and crawl delay', () => {
  const robots = 'User-agent: *\nDisallow: /api/\nAllow: /api/merchant-feed\nCrawl-delay: 10\n';
  assert.equal(robotsPolicy(robots, '/api/private').allowed, false);
  assert.equal(robotsPolicy(robots, '/api/merchant-feed').allowed, true);
  assert.equal(robotsPolicy(robots, '/shop/product').delayMs, 10000);
  assert.equal(robotsPolicy('User-agent: *\nAllow: /\nUser-agent: OilmartPriceMonitor\nDisallow: /', '/shop').allowed, false);
  assert.equal(robotsPolicy('User-agent: *\nCrawl-delay: 120', '/shop').delayMs, 120000);
  for (const url of ['https://127.0.0.1/a', 'http://oilmart.lk/a', 'https://oilmart.lk.evil.test/a', 'https://user:pass@oilmart.lk/a']) assert.throws(() => checkedUrl(url));
});

test('Shopify requires explicit LKR currency and the mapped available variant', () => {
  const source = { adapter: 'shopify', url: 'https://cartek.lk/products/exact', id: 42, expectedName: 'Castrol GTX 20W50 4L' };
  const body = { currency: 'LKR', product: { title: source.expectedName, variants: [{ id: 42, available: true, price: 1569900 }] } };
  assert.equal(extractObservation(source, JSON.stringify(body), now).priceLkr, '15699.00');
  assert.throws(() => extractObservation(source, JSON.stringify({ ...body, currency: 'USD' }), now));
  assert.throws(() => extractObservation({ ...source, id: 99 }, JSON.stringify(body), now));
});

test('requires three independent retailers and quarantines suspicious price changes', () => {
  const rows = ['oilmart.lk', 'lubricant.lk', 'cartek.lk'].map(host => ({ sku: 'EXACT-4L', priceLkr: '15000.00', checkedAt: now, sourceUrl: `https://${host}/product` }));
  assert.equal(assembleFeed(rows).feed.length, 1);
  assert.equal(assembleFeed(rows.slice(0, 1)).comparisons.length, 1);
  assert.equal(assembleFeed(rows.slice(0, 1)).feed.length, 0);
  assert.equal(assembleFeed([rows[0], rows[0], rows[1]]).feed.length, 0);
  assert.equal(assembleFeed(rows.map((r, i) => i === 2 ? { ...r, priceLkr: '40000' } : r)).feed.length, 0);
  const old = [{ ...rows[0], priceLkr: '1000' }];
  assert.equal(assembleFeed(rows, old).feed.length, 0);
  assert.equal(assembleFeed(rows, old).issues.length, 1);
  const first = assembleFeed(rows, old);
  assert.equal(assembleFeed(rows, first.baselines).issues.length, 1);
});

test('source failures are isolated and are never re-dated into successful observations', async () => {
  const result = await collect({ mappings: [mapping, { ...mapping, sku: 'OTHER', url: 'https://oilmart.lk/shop/broken' }], now: () => now, request: async url => { if (url.endsWith('broken')) throw new Error('HTTP 503'); return page(); } });
  assert.equal(result.observations.length, 1);
  assert.equal(result.feed.length, 0);
  assert.equal(result.status.state, 'PARTIAL');
  assert.equal(result.status.errors.length, 1);
});
