# Storefront copy and search metadata

- Category card text now has explicit spaces between the eyebrow, title, description and product count. The existing carousel and homepage layout remain unchanged.
- Store names, addresses and footer wordmarks have explicit text boundaries. The street address is `70/5B, Dhammalankara Mawatha, Hill St`.
- The historical `Petrons` import name displays as `Petronas`, including its wordmark. Existing `petrons` filter URLs and inventory IDs remain intact. PETRONAS's MR 3 data sheet confirms the brand and grease consistency: https://epliportal.pli-petronas.com/ePliAPI/api/publicApi/DownloadDocumentById?documentId=33dbcfb5-c993-4042-e1a7-08da23f554cb
- Removed campaign/review notes from product image alt text. Manufacturer provenance remains internal. The active database description audit found no matching campaign, photograph or file-import notes in product descriptions. A plain-language, source-backed description now covers MR 3 loose grease.
- Expanded the existing homepage schema to LocalBusiness/AutoPartsStore with a stable store ID, canonical URL, Dehiwala address and international phone number.
- Product schema includes SKU, brand, canonical URL, absolute exact-product image URLs and the displayed LKR price/availability. Minor-unit prices retain exact decimal precision. Representative photos are excluded, and price-on-request products do not publish a zero-price offer.

## Opening hours pending owner confirmation

The live `DeliverySettings.openingHours` field is currently null. Old public directories use a different address, so their hours were not copied. The homepage schema and footer now read the same validated schedule from this field. Once the owner supplies the current hours, store an array of objects containing `dayOfWeek` (day names), `opens` and `closes` (24-hour HH:mm). Unknown or malformed rows are excluded; no schedule is invented.

## Validation

Typecheck, ESLint and production build passed. Targeted catalogue/manufacturer/schema tests passed. Real-browser desktop/mobile checks verified category and address boundaries, corrected branding, no horizontal overflow and a Castrol product whose visible LKR 17,800.00 exactly matches its JSON-LD offer.

Google controls rich-result eligibility and appearance after crawling. Implementation references:
https://developers.google.com/search/docs/appearance/structured-data/local-business
https://developers.google.com/search/docs/appearance/structured-data/product-snippet
