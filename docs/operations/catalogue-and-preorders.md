# Catalogue and checkout update — November 2026

## Shop administration

- **Bulk prices:** `/admin/products/prices` (requires `catalog.write`). Download the editable CSV or prepare an exact-match source list. Edit `retail_price_lkr` using LKR amounts, preview the batch, review source dates and variant handling, then confirm. Unknown SKUs, duplicate targets, invalid prices, stale previews, and inconsistent loyalty prices are rejected. The complete batch is saved in one transaction with price history and an audit entry.
- A blank `variant_sku` changes only the product base price. Existing variant overrides remain unchanged unless a variant row targets them explicitly. A blank loyalty amount preserves it; `CLEAR` removes it. The import does not accept costs or wholesale columns.
- **Image audit:** `/admin/products/images` (requires `catalog.read`). Filter logo fallbacks, missing photographs, low-detail or shared imported images; export CSV and open each product editor. Automated image dimensions do not prove correct packaging or sharpness. Remote owner images are not fetched by the audit.
- **Delivery:** `/admin/payments` (requires `settings.manage`). Add the shop's actual zones/towns, flat LKR fees, minimum/maximum merchandise values and customer instructions, then enable delivery. No zones or rates are invented. Product weights are not stored, so the shop must review package weight and destination before requesting payment. Use a manual quotation for shipments the configured fee does not cover.

## Retail prices and search

The supplied VIC and Sakura Price columns are retained as dated 25 April 2024 references. The exact matched Castrol GTX 20W-50 4L entry uses the 13 August 2026 RSP WV column. Retail source matching does not import vehicle-compatibility claims or supplier costs.

Only reviewed exact inventory SKUs receive a reference price when their saved base price is zero. Owner-entered nonzero prices take priority; any explicit variant override, including zero, takes priority. An unverified alternative pack never inherits a source price for a different size. The same resolver is used by the product pages, cart and trusted order calculation. Source dates appear under source-backed catalogue prices. Unmatched and ambiguous products remain Price on Request until the team supplies a current amount.

Review files are in `docs/assets/retail-source-review-2026-11-27.csv` and `retail-source-import-preview-2026-11-27.csv`. These are source/reference reports, not proof that all historical amounts are current. No production prices or inventory were overwritten to generate them.

Search preserves complete part-number suffixes, ranks exact identifiers first and supports the supplied Sakura supplier/manufacturer aliases for stocked items. For example, C-110 does not match C-1100. Catalogue dropdowns use product types; original document headings remain available in source data.

## Approved preorder payment stages

1. The customer requests a preorder; the shop approves it and confirms a positive price.
2. At checkout the customer accepts the full total, the 50% deposit, the remaining balance, and arrival at the store within ten working days after verified deposit receipt.
3. The shop confirms the deposit request. No nonexistent stock is reserved. The payment request is for the deposit only (rounded up by one minor unit where needed).
4. Actual receipt must be verified manually or by a valid signed PayHere notification. The order becomes Processing, with a verified deposit timestamp. It is not fully paid and stock is not deducted. Supplier ordering can now proceed.
5. When goods physically arrive, record the received stock in Inventory, then use **Stock arrived at store / reserve stock and request balance** on the order. This reserves the actual received stock and requests the exact remaining balance.
6. Only verified receipt of the balance marks the order Paid and commits stock. Pickup or dispatch follows the normal fulfillment stages. A zero balance can settle only after stock arrival.

The ten-working-day promise is recorded as a policy and shown to the customer and shop. No calendar arrival date is guessed from an incomplete Sri Lankan public-holiday calendar. A deposit-paid preorder cannot be discarded through ordinary cancellation; refunds require shop reconciliation.

## Provider activation

PayHere checkout is implemented, including separate deposit/balance attempts, exact amount checks, signed server notifications and duplicate-callback handling. Live collection still needs the owner's merchant credentials and enabled payment settings. Use the existing `docs/operations/payments-and-sms.md` setup procedure and sandbox checks before live collection. Browser returns and customer transfer references do not mark orders paid.

Google review activation is documented in `docs/google-reviews-setup.md`. The owner will supply the API key and Place ID later. Until then, no paid Google request is made and the homepage shows real listing links instead of fabricated testimonials.
