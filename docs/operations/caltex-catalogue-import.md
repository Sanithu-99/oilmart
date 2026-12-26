# Caltex product catalogue and bulk import

Open **Products → Import products** (`/admin/products/import`). The prepared batch contains all **205** exact material codes/packs from the six-page price revision effective **26 October 2026**. The supplied CSV contains only **191** products; it omits the last page's 13 hydraulic-fluid packs and shock absorber oil. The downloadable complete CSV is `/templates/caltex-catalogue-2026-10-26.csv`.

The public product list, product specifications and stock list retain material code, material description, product specification, pack size, source category, gross retail price per pack, effective date and VAT treatment. The PDF states that its gross retail prices include VAT. Wholesale amounts are discarded. Vertically merged specification cells are resolved by their actual PDF cell boundaries; unrelated empty cells remain unspecified.

The supplied files correct two identifiers in the older application reference: `500676XGE/20` (40 ml Super 2T) and `510880RRF` (1 kg Marfak EP 3). Retail amounts for all shared rows agree. `scripts/content/prepare-caltex-catalogue.py <pdf-path> <csv-path>` regenerates the complete reference and normalized CSV; it verifies counts, codes and retail prices and never connects to a database.

## Applying a batch

1. Use the prepared complete batch, upload the original supplier CSV, or upload an edited normalized template. Uploading the original CSV imports its 191 rows only; choose the prepared batch to include the entire PDF.
2. Preview every exact code, specification, pack and retail amount. Matches use existing source links, exact SKUs and the reviewed exact Caltex SKU mapping. Ambiguous matches and multiple packs targeting one product block the batch.
3. Confirm to publish missing products and enrich existing matches. The preview expires after 15 minutes, is bound to the administrator and parsed input, and rejects product/source changes. All writes run in one serializable transaction with an audit record.

Existing product names, selling prices, loyalty prices, variant overrides, stock and publication statuses are preserved. The dated supplier gross retail amount appears separately from the shop's current selling price. Use the existing retail-price importer to deliberately change owner prices.

New products are active and sell by the exact listed pack. Stock tools receive a zero placeholder marked as unconfirmed; the public quantity remains unknown and availability requires confirmation until stock is reviewed or adjusted. Reimporting the same exact codes links existing products instead of creating duplicates.

Catalogue imports do not replace stock imports. The latter still require actual quantity/unit data; a supplier price list supplies neither stock levels nor reservations.

## Verification

The isolated PostgreSQL integration test imports all 205 packs, checks the public stock-list output and source prices, preserves a pre-existing product's price/variant override/reservations, checks new inventory remains unknown, and reapplies the batch without duplicates. Unit tests cover raw/normalized CSVs, quoted specifications, invalid dates, duplicate material codes, wholesale exclusion, authorization, expired/forged previews and concurrent changes.

This local implementation and its tests do not deploy the app or modify the configured live database.
