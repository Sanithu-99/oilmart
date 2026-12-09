# Customer stock and price list

Share `/stock-list` (redirects to `/en/stock-list`). Sinhala and Tamil views are at `/si/stock-list` and `/ta/stock-list`.

The page reads active products and active variants directly from the database on each request. Available quantity is physical stock minus reserved stock, with a lower bound of zero. Variant price overrides take precedence over product prices; the existing exact-SKU retail-price resolver supplies the same fallback used in the shop. Unknown or zero prices say "Please confirm".

Customers can search product names, grades and exact filter identifiers, filter categories, brands and availability, sort prices, copy/share filtered URLs, refresh stock, print all filtered rows, and enquire through the store's configured WhatsApp endpoint. Open pages refresh every minute and when the customer returns to the tab.

## Owner changes

- Review unclear quantities and selling units through `/admin/stock-review`; confirmed values are audited and published immediately.
- Change physical stock through `/admin/inventory`; reservations remain separate.
- Change prices through `/admin/products/prices` or the product editor.
- Change product status, pack variants and specifications through `/admin/products`.
- The list is refreshed by the same catalogue actions and reads the updated records on reload.

## Initial stock reconciliation

The owner confirmed the supplied December inventory summary represents current stock. The controlled import matched 305 existing products and created 64 separate products, including a second Toyota transmission-fluid entry whose source price differs. Five non-retail/accounting rows were excluded. All 369 source rows have distinct product mappings. Eight other existing active catalogue products were retained.

Thirteen source rows have ambiguous quantities or units. Their public quantities remain unconfirmed until an inventory adjustment or explicit review. Three prices are held at zero with an explicit variant override to prevent a supplier fallback from replacing an unresolved source price: two anomalous loose-product prices and the Mobil 1 0W20 5L pack/unit mismatch. The source quantities and prices remain available in the private operator reconciliation.

`scripts/inventory/sync-current-stock.cjs` previews by default. Its `--apply` mode saves pre-change records under ignored `tmp/stock-list/`, uses one serializable transaction, preserves reservations, checks concurrent changes, writes inventory adjustments, price history and an audit record, and refuses to reapply the source once committed. It does not delete or archive existing products. The source report is retained in the catalogue-source records; the public page contains no dated-report notice or internal source notes.
