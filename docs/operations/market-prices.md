# Automatic Sri Lankan market comparisons

No daily spreadsheet entry is required. GitHub Actions fetches the mapped Sri Lankan retailer listings at 00:23, 08:23 and 16:23 UTC (05:53, 13:53 and 21:53 in Sri Lanka). A manual run is available in Actions > Collect Sri Lankan market prices > Run workflow. Scheduled execution can be delayed; actual successful fetch times determine freshness.

## Central price database

The market-price-data branch of Sanithu-99/oilmart is a public, versioned database containing only public product observations, accepted price baselines, collection status and the validated feed. Price updates do not redeploy the store. Vercel deployments are disabled for this data branch.

- Feed: https://raw.githubusercontent.com/Sanithu-99/oilmart/market-price-data/prices.json
- Observations: https://raw.githubusercontent.com/Sanithu-99/oilmart/market-price-data/observations.json
- Health/errors: https://raw.githubusercontent.com/Sanithu-99/oilmart/market-price-data/status.json
- Workflow: https://github.com/Sanithu-99/oilmart/actions/workflows/collect-market-prices.yml

The storefront reads the feed with an hourly server cache. MARKET_PRICE_FEED_URL can override it; an explicitly empty override disables comparisons. The original Google Sheet exporter remains an optional manual override but is no longer the default source.

## Exact product matching

scripts/market-prices/sources.json maps catalogue SKUs to reviewed retailer product/variation IDs and exact expected names. Initial coverage is 25 listings across 15 products, from OILMART.LK (the separate Nawagamuwa retailer), Lubricant.lk, Greasemonkey.lk and CarTek. This is not coverage of every catalogue item. Unmapped products and products without three matching available sources stay hidden.

The collector reads public product JSON-LD, WooCommerce Store API variation prices and Shopify prices with an explicit LKR check. It respects robots.txt, crawl delays, two-second minimum spacing, a host allowlist, bounded response sizes and 20-second deadlines. Redirects, blocked requests and identity changes are skipped. No login, CAPTCHA bypass, paid AI service or owner-maintained API secret is required.

Mappings are a one-time setup per exact pack; daily amounts are collected automatically. Never map a variable parent minimum to a pack, a bundle to one bottle, a loose litre to a sealed pack or a different grade/service version. Inspect actual product, pack and tax basis before adding mappings. Adapters accept public current item prices including unconditional sales, excluding delivery and payment-plan charges. They require fixed LKR prices and available stock. Checkout-dependent taxes and conditional discounts are not inferred.

An average requires three distinct retailer hosts. Source price changes over 35% from the last accepted baseline and product samples with a maximum/minimum price ratio above 2 are quarantined. Quarantined prices do not become accepted baselines on the next run. Review the mapping and baseline for exceptional real changes. These are samples of listed retailer prices, not an exhaustive national average or an authenticity guarantee.

## Storefront and failures

The compact comparison appears below actions only for a fixed positive LKR price lower than a fresh sampled average. Exact variant SKU takes precedence; product SKU fallback is allowed only for a single-variant item. Missing/ambiguous sources, out-of-stock listings, fewer than three retailers and observations at least 24 hours old suppress that comparison. Actual fetch times are never reset just because publishing ran. Broken feeds never block shopping. Collection does not guarantee Oilmart is cheapest.

## Operations

The workflow tests the collector, fetches prices, then publishes an atomic snapshot using the short-lived repository-scoped GITHUB_TOKEN. It writes only the dedicated data branch. There are no customer records, production database migrations, long-lived secrets or automatic application-branch writes. Partial failures appear in status.json and the Actions summary. Total failure publishes an empty feed and fails the job. No custom notifications are sent.

Daily entry is unnecessary. Exceptional maintenance is needed when retailer sites or IDs change, or a large real price change needs review. Add exact mappings to expand coverage. Public GitHub schedules can be disabled after repository inactivity; inspect workflow health if prices expire. No scheduler or retailer guarantees 100% availability, so comparisons fail closed.

Commands:

    node --test tests/market-prices/collector.test.mjs
    node scripts/market-prices/collector.mjs
    pnpm exec tsx scripts/market-prices/check-feed.ts

Local outputs are under ignored tmp/market-collected/. Production is https://vercel.com/sanithu-hulathduwages-projects/oilmart serving https://www.saranankaraoilmart.com . Release independently of unrelated inventory and business-workflow changes.

References: [GitHub schedules](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule), [Vercel branch controls](https://vercel.com/docs/project-configuration/git-configuration#gitdeploymentenabled).

## Featured homepage comparison

The homepage now has an always-visible price-comparison feature immediately below the hero, with fixed LKR catalogue prices and individual named competitor prices. The homepage does not require three sources or claim that Oilmart is cheaper; the original product-card average still keeps those safeguards.

The owner selected same-city competitors only: Dehiwala-Mount Lavinia. Retailer addresses are independently recorded in src/lib/catalog/market-retailers.json. Unknown locations and shops outside that city are excluded. Current mapped shops are outside the city or unverified, so the homepage explicitly shows that no verified local competitor prices are available yet, alongside actual catalogue prices. Never assign an online national retailer to the city merely because it delivers there. Local shop names, locations and exact product listings must be verified before adding an adapter.

The collector also publishes comparisons.json containing accepted individual observations, including products with fewer than three sources. It excludes quarantined and unusually divergent samples. This is the feed for named homepage comparisons; prices.json remains the three-retailer average feed for product badges. The homepage validates each observation's age, currency and verified city before display. Missing sources never hide the entire homepage feature.

The Google Sheet remains the earlier manual-review workbook. The automatic database does not write to it. Inspect the live database's observations.json, comparisons.json and status.json instead; no daily spreadsheet entry is needed. No workbook cells or authorization scopes were changed for this homepage release.
