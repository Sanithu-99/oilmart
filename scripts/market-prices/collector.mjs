import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { setTimeout as delay } from 'node:timers/promises';

export const USER_AGENT = 'OilmartPriceMonitor/1.0 (+https://www.saranankaraoilmart.com)';
const hosts = new Set(['oilmart.lk', 'lubricant.lk', 'greasemonkey.lk', 'cartek.lk', 'oil.lk']);
export const normalize = value => String(value ?? '').toLowerCase().replace(/&(?:amp|#38);/g, '&').replace(/[^a-z0-9]/g, '');
export function price(value) {
  const text = String(value);
  if (!/^\d{1,9}(?:\.\d{1,2})?$/.test(text) || Number(text) <= 0) throw new Error('Invalid current price');
  return Number(text).toFixed(2);
}
export function checkedUrl(value) {
  const url = new URL(value);
  if (url.protocol !== 'https:' || url.port || url.username || url.password || !hosts.has(url.hostname)) throw new Error('Unapproved source URL');
  return url;
}

/** Longest matching rule wins. Unknown/unreadable robots files fail closed in the requester. */
export function robotsPolicy(text, path, agent = USER_AGENT) {
  const groups = []; let group; let rulesStarted = false;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.split('#')[0].trim();
    const match = /^(user-agent|allow|disallow|crawl-delay)\s*:\s*(.*)$/i.exec(line);
    if (!match) continue;
    const key = match[1].toLowerCase(); const value = match[2].trim();
    if (key === 'user-agent') {
      if (!group || rulesStarted) { group = { agents: [], rules: [], delay: 2 }; groups.push(group); rulesStarted = false; }
      group.agents.push(value.toLowerCase());
    } else if (group) {
      rulesStarted = true;
      if (key === 'crawl-delay' && Number.isFinite(Number(value))) group.delay = Math.max(2, Number(value));
      else if (value) group.rules.push({ allow: key === 'allow', value });
    }
  }
  const specific = groups.filter(g => g.agents.some(a => a !== '*' && agent.toLowerCase().includes(a)));
  const selected = specific.length ? specific : groups.filter(g => g.agents.includes('*'));
  const matches = selected.flatMap(g => g.rules).filter(r => new RegExp('^' + r.value.split('*').map(s => s.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*').replace(/\\\$$/, '$')).test(path));
  matches.sort((a, b) => b.value.length - a.value.length || Number(b.allow) - Number(a.allow));
  return { allowed: matches[0]?.allow ?? true, delayMs: Math.max(2, ...selected.map(g => g.delay)) * 1000 };
}

export function jsonLdProducts(html) {
  const products = [];
  const visit = value => {
    if (Array.isArray(value)) { value.forEach(visit); return; }
    if (!value || typeof value !== 'object') return;
    if ([value['@type']].flat().some(t => t === 'Product')) products.push(value);
    if (value['@graph']) visit(value['@graph']);
  };
  for (const match of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi)) {
    if (!/\btype\s*=\s*["']?application\/ld\+json\b/i.test(match[1])) continue;
    try { visit(JSON.parse(match[2])); } catch { /* Other malformed metadata is not a price. */ }
  }
  return products;
}

export function extractObservation(mapping, body, checkedAt) {
  checkedUrl(mapping.url); checkedUrl(mapping.sourceUrl ?? mapping.url);
  let current;
  if (mapping.adapter === 'woocommerce') {
    const item = JSON.parse(body);
    if (item.id !== mapping.id || item.parent !== mapping.parent || normalize(item.name) !== normalize(mapping.expectedName) || normalize(item.variation) !== normalize(mapping.expectedVariation)) throw new Error('Exact variant identity changed');
    if (item.type !== 'variation' || item.is_in_stock !== true || item.is_purchasable !== true || item.is_on_backorder || item.prices?.price_range || item.prices?.currency_code !== 'LKR' || item.prices.currency_minor_unit !== 2 || !/^\d+$/.test(item.prices.price)) throw new Error('No in-stock fixed LKR variant price');
    current = price((Number(item.prices.price) / 100).toFixed(2));
    if (new URL(item.permalink).href !== new URL(mapping.sourceUrl).href) throw new Error('Variant pack URL changed');
  } else if (mapping.adapter === 'jsonld') {
    const products = jsonLdProducts(body).filter(p => normalize(p.name) === normalize(mapping.expectedName));
    if (products.length !== 1) throw new Error('Exact product name missing or ambiguous');
    const offers = [products[0].offers].flat().filter(Boolean);
    if (offers.length !== 1 || offers[0]['@type'] !== 'Offer' || offers[0].priceCurrency !== 'LKR' || !/^https?:\/\/schema.org\/InStock$/.test(offers[0].availability ?? '')) throw new Error('No in-stock fixed LKR offer');
    const offer = offers[0];
    if (offer.priceValidUntil && Date.parse(offer.priceValidUntil + (offer.priceValidUntil.length === 10 ? 'T23:59:59+05:30' : '')) < Date.parse(checkedAt)) throw new Error('Expired offer');
    if (offer.url && new URL(offer.url).origin !== new URL(mapping.url).origin) throw new Error('Offer points at another retailer');
    current = price(offer.price);
  } else if (mapping.adapter === 'shopify') {
    // The paired product HTML explicitly declares the active LKR currency.
    const { product, currency } = JSON.parse(body);
    if (currency !== 'LKR' || normalize(product.title) !== normalize(mapping.expectedName)) throw new Error('Shopify currency or exact identity changed');
    const variants = product.variants?.filter(v => v.id === mapping.id && v.available === true);
    if (variants?.length !== 1 || !Number.isSafeInteger(variants[0].price)) throw new Error('Exact Shopify variant unavailable');
    current = price((variants[0].price / 100).toFixed(2));
  } else throw new Error('Unsupported source adapter');
  return { priceLkr: current, checkedAt, sourceUrl: mapping.sourceUrl ?? mapping.url };
}

export function assembleFeed(observations, previous = []) {
  const feed = []; const comparisons = []; const issues = []; const grouped = new Map();
  const prior = new Map(previous.map(row => [row.sku + '|' + new URL(row.sourceUrl).hostname, row]));
  const baselines = new Map(prior);
  for (const row of observations) {
    const old = prior.get(row.sku + '|' + new URL(row.sourceUrl).hostname);
    if (old && Math.abs(Number(row.priceLkr) / Number(old.priceLkr) - 1) > 0.35) { issues.push({ sku: row.sku, sourceUrl: row.sourceUrl, error: 'Price changed more than 35%; mapping needs review' }); continue; }
    baselines.set(row.sku + '|' + new URL(row.sourceUrl).hostname, row);
    if (!grouped.has(row.sku)) grouped.set(row.sku, new Map());
    grouped.get(row.sku).set(new URL(row.sourceUrl).hostname, row);
  }
  for (const [sku, retailers] of grouped) {
    const rows = [...retailers.values()];
    const values = rows.map(r => Number(r.priceLkr));
    if (Math.max(...values) / Math.min(...values) > 2) { issues.push({ sku, error: 'Retailer prices differ more than 2x; mapping needs review' }); continue; }
    const row = { sku, currency: 'LKR', observations: rows.map(({ priceLkr, checkedAt, sourceUrl }) => ({ priceLkr, checkedAt, sourceUrl })) };
    comparisons.push(row);
    if (rows.length >= 3) feed.push(row);
  }
  return { feed, comparisons, issues, baselines: [...baselines.values()] };
}

function requester() {
  const policies = new Map(); const last = new Map(); const responses = new Map();
  async function raw(url) {
    const response = await fetch(url, { headers: { 'User-Agent': USER_AGENT, Accept: 'text/html,application/json;q=0.9,text/plain;q=0.8' }, redirect: 'manual', signal: AbortSignal.timeout(20000) });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const chunks = []; let bytes = 0;
    for await (const chunk of response.body) { bytes += chunk.length; if (bytes > 8_000_000) throw new Error('Source exceeds size limit'); chunks.push(chunk); }
    return Buffer.concat(chunks).toString('utf8');
  }
  return async function request(value) {
    const url = checkedUrl(value);
    if (responses.has(url.href)) return responses.get(url.href);
    if (!policies.has(url.origin)) policies.set(url.origin, await raw(url.origin + '/robots.txt'));
    const policy = robotsPolicy(policies.get(url.origin), url.pathname + url.search);
    if (!policy.allowed) throw new Error('Source disallows automated collection');
    if (policy.delayMs > 60000) throw new Error('Source requires a crawl delay beyond this collector budget');
    await delay(Math.max(0, (last.get(url.origin) ?? 0) + policy.delayMs - Date.now()));
    last.set(url.origin, Date.now());
    const body = await raw(url.href); responses.set(url.href, body); return body;
  };
}

export async function collect({ mappings, previous = [], request = requester(), now = () => new Date().toISOString() }) {
  const observations = []; const errors = [];
  for (const mapping of mappings) {
    try {
      let body = await request(mapping.url);
      if (mapping.adapter === 'shopify') {
        const currency = /<meta\s+property=["']og:price:currency["']\s+content=["'](LKR)["']/i.exec(body)?.[1];
        body = JSON.stringify({ currency, product: JSON.parse(await request(mapping.url + '.js')) });
      }
      observations.push({ sku: mapping.sku, ...extractObservation(mapping, body, now()) });
    } catch (error) { errors.push({ sku: mapping.sku, sourceUrl: mapping.sourceUrl ?? mapping.url, error: error.message }); }
  }
  const result = assembleFeed(observations, previous);
  return { observations, baselines: result.baselines, comparisons: result.comparisons, feed: result.feed, status: { checkedAt: now(), mappedSources: mappings.length, monitoredProducts: new Set(mappings.map(m => m.sku)).size, observedSources: observations.length, publishedProducts: result.feed.length, comparisonProducts: result.comparisons.length, state: observations.length ? (errors.length || result.issues.length ? 'PARTIAL' : 'HEALTHY') : 'UNAVAILABLE', errors: [...errors, ...result.issues] } };
}

async function main() {
  const mappings = JSON.parse(await readFile('scripts/market-prices/sources.json', 'utf8'));
  let previous = [];
  try { previous = JSON.parse(await readFile('tmp/market-previous.json', 'utf8')); }
  catch (error) { if (error.code !== 'ENOENT') throw error; /* Standalone first run has no baseline. */ }
  if (!Array.isArray(previous)) throw new Error('Invalid previous price baselines');
  const result = await collect({ mappings, previous });
  await mkdir('tmp/market-collected', { recursive: true });
  for (const [file, value] of [['prices.json', result.feed], ['comparisons.json', result.comparisons], ['observations.json', result.observations], ['baselines.json', result.baselines], ['status.json', result.status]]) await writeFile('tmp/market-collected/' + file, JSON.stringify(value, null, 2) + '\n');
  console.log(JSON.stringify(result.status, null, 2));
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main().catch(error => { console.error(error.message); process.exitCode = 1; });
