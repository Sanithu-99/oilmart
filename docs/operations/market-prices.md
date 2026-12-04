# Daily market comparison

The compact comparison sits below catalogue/card actions and below the selected pack's purchase control. It only renders for a positive LKR price lower than a fresh average. No feed is configured by default and there are no invented reference prices. Supplier retail lists remain separate.

## Recommended first backend: reviewed Google Sheet

Maintain one row per retailer observation with columns `sku`, `priceLkr`, `checkedAt`, `sourceUrl`. Use exact catalogue/variant SKUs, identical brand, grade, pack size, tax-inclusive pricing and comparable offers. Exclude delivery charges, out-of-stock listings and unrelated promotions. Use at least three independent Sri Lankan retailers per SKU. The displayed average is a sample of these retailers, not an exhaustive national statistic.

Update observations daily after actually checking the listings. Never reset `checkedAt` just because a sync ran. Dates must be ISO timestamps with timezone. A CMS or licensed feed can emit the same contract later.

## Workbook and export script

The review workbook is https://docs.google.com/spreadsheets/d/1CyBhNXlaZs0zbXTj4OJozI_2zOF5IdKThAXNtf39PDs/edit. It contains 18 blank observation slots and 62 reviewed SKU references. Starter rows contain identifiers only, with no invented prices or verification times.

The complete exporter is `scripts/market-prices/Code.gs`; its manifest is `scripts/market-prices/appsscript.json`. It reads only columns A:D of the named workbook's `Market prices` tab. It exports only complete, fresh observations from at least three distinct retailer hostnames per SKU. Extra columns and the reference tab never enter the JSON feed. It uses the explicit workbook ID because a web-app execution must not depend on an active spreadsheet UI.

One-time installation:

1. Open the workbook, then Extensions > Apps Script.
2. Replace Code.gs with `scripts/market-prices/Code.gs`. Name the project `Oilmart market prices` and save it.
3. In Project Settings, enable the appsscript.json manifest. Replace it with the supplied manifest. Its spreadsheet access allows the review menu to write checked timestamps. Review and authorize Google's permission screen yourself when prompted.
4. Deploy > New deployment > Web app. Execute as the owner and allow Anyone to read the public market-price observations. Keep supplier costs and customer data out of this workbook. Copy the `/exec` deployment URL.
5. The approved public `/exec` URL is the built-in server default in `src/lib/config/market-prices.ts`. No new hosting secret is required. An optional server-only `MARKET_PRICE_FEED_URL` overrides it; an explicitly empty value disables comparisons. Redeploy Oilmart to release the integration. No database migration is needed.
6. Open the URL without being signed in and confirm JSON rather than a Google login page. With the starter workbook, `[]` is the correct result. Add three real matching observations to enable the first comparison.

Daily review:

- Enter the exact SKU, current positive tax-inclusive LKR price and HTTPS retailer product URL on three separate rows.
- After actually checking the listings, select those rows and choose Oilmart > Mark selected rows checked now. The script validates all selected rows before writing any timestamps.
- Use Oilmart > Check publishable products to see how many have valid fresh samples. A publishable sample may still be hidden when Oilmart's own price is equal or higher.
- Run a new check daily. Nothing automatically re-dates an old observation. The website's hourly feed reads pick up edits; a separate collection adapter is still needed for automatic retailer research.

The script does not install a trigger, send messages, fetch retailer sites or write customer data. Its only write operation is the explicitly selected review timestamp action. Publishing and Google authorization require the owner account; creating the workbook alone does not activate the feed.

Google documentation: [web apps](https://developers.google.com/apps-script/guides/web), [JSON content service](https://developers.google.com/apps-script/guides/content).

## Refresh and validity

- Run `pnpm exec tsx scripts/market-prices/check-feed.ts` to check reachability and validation without printing endpoint parameters. `CONNECTED_NO_OBSERVATIONS` means connected, but no price samples are available.
- The storefront reads the feed on the server and caches it for one hour. Revalidation is traffic-driven, not a scheduled job. This picks up a daily Sheet update without another full day's cache delay; it does not independently research prices.
- Every observation must be less than 24 hours old. Future timestamps, duplicate retailer hostnames, duplicate SKUs, non-LKR rows, invalid/nonpositive prices and fewer than three sources suppress that SKU. Missing/stale/broken feeds hide comparisons without blocking purchases. The oldest observation supplies the displayed checked date (Sri Lanka time).
- Match a variant SKU first. A product SKU fallback is allowed only for a single-variant product. Changing packs changes the comparison with the purchase price.
- The freshness note includes the actual checked date. Its tooltip explains the sample size. A daily workflow must keep observations current or the comparison disappears.

## Later automation

Prefer a licensed retailer API/feed when available. Otherwise build an adapter per approved retailer, scheduled daily, with exact SKU/pack matching, tax normalization, stock checks and a review queue for suspicious changes. Emit the same JSON contract, retaining the actual observation times. Google Apps Script supports [daily time-driven triggers](https://developers.google.com/apps-script/guides/triggers/installable); the trigger must call a real collection function, not just re-date yesterday's values.

## Published feed and deployment target

- Google Sheet created: https://docs.google.com/spreadsheets/d/1CyBhNXlaZs0zbXTj4OJozI_2zOF5IdKThAXNtf39PDs/edit
- Bound Apps Script project: https://script.google.com/home/projects/165Puu0B3lj4NzaW0cBEeWiHsAo5SNBCfL7wqAT_ALdG6kY3WxN0asVAW/edit
- The owner approved spreadsheet/menu scopes, Asia/Colombo timezone and public JSON access, completed Google authorization, and deployed version 1.
- Public feed: https://script.google.com/macros/s/AKfycbzwtZVIFCFXBr4oWs2Mlnh_DUFbFlnhyj014eLGtRIdQG0HIoN7g3SagA3pmxOgt7Fy/exec
- An anonymous HTTP request verified status 200, application/json, and body `[]`. This is expected while the workbook has no completed retailer observations.
- Local connection: `.env.local` contains the feed URL. Restart an already running development server to load a changed environment.
- Verified production target in the owner browser: https://vercel.com/sanithu-hulathduwages-projects/oilmart , linked to `Sanithu-99/oilmart` and serving `www.saranankaraoilmart.com`. The connected Vercel API account is different; do not change its similarly named projects.
- The comparison feature does not change the database schema. Release it independently from unrelated business-workflow or inventory changes.
- The public feed is configured in source to avoid reading or changing unrelated hosting secrets. No Vercel environment-variable page values were used.
- No automatic retailer research job is installed. Fresh reviewed entries are still required daily; the public exporter and hourly storefront reads do not collect prices by themselves.
