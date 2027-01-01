# Search and AI-search visibility

Scope: technical SEO and public machine-readable information for `https://www.saranankaraoilmart.com`. Page layout, branding, stock-count display, payments and inventory are unchanged.

## Findings and fixes

- About, Contact, Collection, Payment Information and policy pages inherited the localized homepage canonical. Each now has its own canonical URL. Homepage alternates are no longer inherited by unrelated routes.
- Added English, Sinhala and Tamil page-specific titles, descriptions, Open Graph and Twitter previews, with an English `x-default`. Removed repeated store-name suffixes on About and Stock & prices.
- Product metadata uses saved SEO fields when supplied, otherwise published product details and a factual fallback for sparse records. Exact product photographs are used for previews when available. No prices, specifications, reviews or stock claims are invented.
- Each public storefront page contains connected AutoPartsStore/LocalBusiness and WebSite structured data. The store schedule and contact details come from the same business settings as the contact page. Product markup distinguishes preorders and avoids asserting stock when confirmation is required; unpublished prices remain absent from offers.
- The XML sitemap has reciprocal language alternates and actual product modification timestamps. Static pages no longer claim that every sitemap generation was a content update. Only approved policies with supported public routes enter the sitemap.
- Account/admin sign-in and account-recovery pages are explicitly noindex. Faceted/search catalogue views are noindex with a clean catalogue canonical; tracking parameters alone do not disable indexing. Existing private-route crawl exclusions remain in place.
- The root homepage and moved product slugs use permanent redirects.
- `robots.txt` explicitly supports OAI-SearchBot, ChatGPT-User, PerplexityBot/Perplexity-User and Claude-SearchBot/Claude-User while applying the same private-route exclusions to them. This does not change the previous wildcard permission for training crawlers.
- Next.js retains its installed HTML-limited bot patterns and includes these search assistants so page metadata is available in the initial HTML.
- `/llms.txt` is an optional plain-text summary of public business facts and primary links. It includes no internal settings, customer records or stock quantities and makes no promises about crawler adoption.

## Verification

- The pre-change live sitemap returned 200 and contained 5,773 public URLs on the correct `www` hostname, but lacked language alternates. Sampled static pages confirmed incorrect homepage canonicals, and sampled sparse products lacked descriptions.
- Twenty-one focused metadata, sitemap, crawler, app-URL and structured-data tests passed, as did TypeScript and lint checks.
- Local crawler requests verified self-canonicals, language links, previews, schema, noindex on sign-in/search views, and 200 responses from robots, sitemap and llms endpoints. Local data was an isolated test fixture, not production inventory.
- The isolated release copy passed all 21 focused SEO tests plus five source-priced cart tests. A broader catalogue-data run had one existing failure: `catalog-source-data.test.ts` expects 30 Caltex application groups, but the committed JSON has 28 (205 rows). The test and data are unchanged by this release; inventory was not edited to satisfy the assertion.
- Reproducible audit script: `tmp/audit-seo.mjs`. Before/after evidence is saved under `tmp/seo/`; these files are ignored and are not deployed.

## Owner-side measurement

No Search Console or Bing Webmaster Tools account for this domain was available through the connected services during this audit. Indexing, rankings and inclusion in AI answers therefore cannot be verified from account reports here.

1. In the domain owner's Google Search Console property, submit `https://www.saranankaraoilmart.com/sitemap.xml` and inspect the homepage, About, Contact and representative product URLs. Check the selected canonical and indexing reports after recrawling.
2. Verify the site in Bing Webmaster Tools and submit the same sitemap. Check crawl/indexing reports and maintain the real business information consistently in Google Business Profile.
3. Use hosting request logs to verify genuine provider crawler IP ranges; a successful user-agent simulation confirms the application's response, not that a provider has crawled or indexed it.
4. Monitor actual search impressions, clicks and referrals from AI services. Improve thin product descriptions using confirmed manufacturer/owner information. Do not bulk-generate unsupported specifications or fake reviews.

These are crawlability and content-understanding improvements, not a guarantee of indexing, ranking, rich results, traffic or AI citations. `llms.txt` is supplemental and does not replace indexable HTML, accurate metadata, structured data or a sitemap.

## Official references

- [Google: optimizing for generative AI search](https://developers.google.com/search/docs/fundamentals/ai-optimization-guide)
- [OpenAI crawler controls](https://developers.openai.com/api/docs/bots)
- [Perplexity crawler guidance](https://docs.perplexity.ai/docs/resources/perplexity-crawlers)
- [Anthropic search and retrieval crawler guidance](https://support.claude.com/en/articles/8896518-does-anthropic-crawl-data-from-the-web-and-how-can-site-owners-block-the-crawler)
