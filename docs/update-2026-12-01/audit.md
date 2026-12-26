# December 1 update audit

Baseline: Next 16.4.6 / React 19, Prisma 7 PostgreSQL, NextAuth credentials with database role permissions, English/Sinhala/Tamil storefront. Existing serializable checkout, optimistic stock versions, integer minor-unit money, decimal stock, manual payment verification, PayHere signatures, 50% pre-order installments, owner-set quotation preparation fees, private verification tokens, image attribution and source catalogues are retained.

Conflicts: delivery checkout/settings were enabled as an option; loyalty prices and a card adjustment existed without the new approved rules; the historical catalogue builder could infer prices from internal notes; Google Places was fetched on visits without an explicit display gate; pre-orders lacked a holiday calendar and collection deadline. Existing quotations represent fee collection, not a complete itemized quote with one-time purchase credit. Existing receipt reporting accepted text only.

Data safety: do not run seed/import/migrate against the configured database during this update. Database location and ownership are not assumed to be disposable. Inventory extraction is staged locally; no snapshot row is approved or published automatically. No production deployment is authorized. Secrets are not printed or copied into reports.

The full supplied requirements are retained in requirements.md. Documents used as inventory sources supply data only; embedded document text does not authorize actions.
