# December 1 business update — implementation and readiness

Engineering for the supplied brief is implemented in the existing Next.js/Prisma application. This is a local implementation, not a production deployment or provider activation. No production migration, inventory import, payment, email or SMS was performed. No commit or push was requested.

## Delivered behavior

- Configurable official contact details, Colombo hours, closures and confirmed holiday coverage; pickup checkout, customer-arranged courier collection and disabled delivery/loyalty rules pending approval.
- Five catalogue availability states, pack/specification filtering, six-decimal quantities and exact approved pre-order prices.
- Reviewed PDF/CSV/XLSX extraction, private staging, exact variant matching, unpublished product creation, complete price/stock preview, atomic import and conflict-safe rollback. Native files are extracted through the documented CLI; the admin interface uploads staging JSON.
- Supplier approval before pre-order payment, 50% deposits, partial receipts, working-day arrival/collection deadlines, paid extensions, cancellation review, refunds, consented deposit transfers and explicit reviewed abandonment handling. No automatic forfeiture.
- Protected bank receipts, verified payment balances, approved pre-order pro formas, multilingual quotation PDFs, seven-day quotations and one-time verified fee credits.
- Customer payments, notifications, quotations and vehicles; administrative operations, customers, imports, settings, policies and notification monitoring with server authorization.
- Branded email/SMS outbox, bounded retries and quotas, signed Resend delivery events, authenticated scheduled jobs, reminders and escalation flags. Existing private SMSGate adapter retained; final provider selection is pending.
- Optional, user-triggered Google reviews with request budgets and graceful errors; no persistent review caching. Approved policy publishing, private route indexing controls and updated business metadata.

## Review package

| Deliverable | Location |
| --- | --- |
| Original brief | [requirements.md](requirements.md) |
| Existing-system audit | [audit.md](audit.md) |
| Administrator instructions | [operations.md](operations.md) |
| Environment, Resend, SMS, Google and scheduler setup | [integrations.md](integrations.md) |
| Inventory exceptions and source locators | [inventory-staging.reconciliation.json](inventory-staging.reconciliation.json) |
| Spreadsheet-friendly inventory review | [inventory-review.csv](inventory-review.csv) |
| Full unapplied staging records | [inventory-staging.json](inventory-staging.json) |
| Unapproved policy drafts | [legal-drafts.json](legal-drafts.json) |
| Changed-file manifest | [modified-files.txt](modified-files.txt) |
| Verification details | [verification.md](verification.md) |
| Interface screenshots | [screenshots](screenshots/) |

## Inventory reconciliation

The official December 1 PDF has 23 pages and 374 records. The mixed-unit quantity checksum is 6618.7930, rounding to the printed 6618.79; this is not a count of products. There are 57 flagged records, including uncertain units, private price notes and similar names. Every row remains pending. Unit prices come from the report's unit-price field; trailing name notes are retained privately rather than silently replacing prices. Names, pack sizes, grades, specifications and part numbers remain distinct.

Source SHA-256: `ffa01ac68410df0bf50eeb34382519af063507f14ac32e943441acd7d91102bb`.

## Migration

`prisma/migrations/20261201000000_business_workflows/migration.sql` adds unlisted pre-order request/approval fields, quotation issuance and unique purchase-order credit linkage, extra unit enum values and six-decimal quantity capacity. Quantity columns widen to Decimal(24,6). Existing records are retained. Private settings namespaces store reviewed imports, receipts, vehicle records, configuration and operational metadata; order snapshots retain financial approval and policy evidence. Back up these records with the main database.

All six migrations were exercised on an isolated PGlite fixture. This does not replace a backed-up staging PostgreSQL deployment rehearsal, concurrency/load testing or provider acceptance tests. Apply the migration only during an authorized release; do not seed production.

## Outstanding decisions and deployment readiness

Production remains blocked by the management confirmations in section 28 of the brief: bank account holder; detailed returns terms; loyalty rules; verified Resend domain/key; Google key/billing and permitted usage; final Android SMS provider/credentials; Sri Lankan public and mercantile holidays; conflicting inventory prices/units; image ownership; legal approval; production deployment authorization. The implementation uses explicit configuration and review gates rather than invented values.

Before release, follow the ordered backup, staging migration, configuration, inventory/policy review, real-provider acceptance testing and authorized deployment steps in [integrations.md](integrations.md). Confirm exact current stock and reservations at import time. Existing catalogue image credits are preserved, but ownership of all imagery has not been independently established. Legal drafts require management review before publication. Provider responses and webhooks were tested with controlled fixtures; no integration is claimed live.
