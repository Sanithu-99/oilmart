# Homepage and admin price updates

Implemented locally on 1 January 2027. No production release or production database writes were performed.

- Removed numeric inventory quantities from product details and variant selections. Availability labels and purchase quantity limits remain functional.
- Removed the two homepage hero buttons in all three languages and removed the homepage catalogue count.
- Added a sticky glass navigation bar with theme-aware translucency, backdrop blur and an opaque fallback.
- Adjusted the main image crop and mobile frame to fit the fleet scene without the previous oversized image panel.
- Replaced all six category images. Petrol, diesel, motorcycle, transmission and gear categories use existing product photographs; loose oil uses the new drum-and-pump image below.
- Product editor price saves now synchronize an existing override for a single active variant, with price history, audit details, a required reason and loyalty-price validation. Multiple active variants retain their individual prices.
- Corrected quick-price history when the base price was already correct but the variant override was outdated.
- Bulk retail imports invalidate each localized storefront layout, covering the stock list and other nested price views.
- Added an editor notice explaining when the brand's Show prices setting hides saved retail prices.
- Excluded ignored temporary project copies from TypeScript checking so historical files in tmp and .tmp do not block current builds.

## Image asset

Saved file: `public/images/storefront/categories/loose-oil-dispensing.webp` (800 x 800).

Created with the built-in image generation tool, then resized and encoded to WebP. This is an illustrative category image, not a photograph of shop inventory.

Final generation prompt:

> Use case: product-mockup. Create one square photographic category image for an automotive lubricant shop website, representing loose oil sold by volume. A clean unbranded charcoal steel oil drum with a realistic hand-operated oil dispensing pump and a small translucent graduated measuring jug containing amber lubricant, on a light neutral seamless studio background. Centered complete objects with generous margins, restrained commercial product photography, crisp realistic materials, no people, no logos, no words or lettering, no collage, no frame. Save as a standalone asset.

The other category images are existing assets under `public/images/products/verified-2026-11-27`, `verified-2026-11-28` and `inventory`; product/pack mappings were not changed.

## Verification

- All 50 targeted price, source-pricing and cart tests passed across five test files (the final additional quick-price test was run with the catalogue suite); includes regression coverage for single-variant updates, multiple-pack preservation, loyalty validation and quick-price audit history.
- TypeScript and lint checks passed after regenerating the Prisma client from the existing schema. No database migration was executed.
- Browser checks used an isolated in-memory PostgreSQL database. An admin edit from LKR 1,000 base / LKR 900 override to LKR 1,234 updated both stored prices and rendered on the homepage, catalogue, product details and stock list.
- Desktop and mobile checks covered English, Sinhala and Tamil, light/dark appearance, all category assets, mobile menu dismissal and horizontal overflow down to 320px. No page errors were recorded.
- Screenshots and browser results: `tmp/homepage-requests/`.
- The optimized Next.js production build completed successfully, including TypeScript checking and all 138 static-generation tasks.

Brand price visibility settings remain unchanged. Live deployment and production price-edit verification require access to the production hosting account.
