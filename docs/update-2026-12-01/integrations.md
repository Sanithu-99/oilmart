# Integration configuration and scheduled jobs

No real integration is reported operational by this update. Automated tests use simulated provider responses; browser verification disables live providers. Configure and perform approved end-to-end provider tests before launch.

## Environment

Use Node 22, pnpm 10 and PostgreSQL. Keep real secrets in deployment environment settings. `.env.example` contains placeholders and approved public sender/place identifiers. Set `APP_URL` and `NEXTAUTH_URL` to the canonical HTTPS site and generate a unique `AUTH_SECRET`. Do not use the QA runtime, database, accounts or credentials in production.

The existing architecture uses `StoreSetting` private namespaces for business configuration, imports, receipt payloads, vehicles and refund-reference uniqueness; `Order.pricingSnapshot` retains approved financial plans, supplier stages, collection and refund details. These reuse existing JSON persistence and audit infrastructure. Include these private namespaces in database backups and the approved retention/deletion procedure. They are never marked public or passed to storefront catalogue queries.

## Resend

Set `EMAIL_PROVIDER=resend`, `RESEND_API_KEY`, `EMAIL_FROM=orders@saranankaraoilmart.com` and `EMAIL_REPLY_TO=info@saranankaraoilmart.com`. Verify ownership of the sender domain in Resend and publish its exact SPF/DKIM records. Choose an appropriate DMARC policy after checking all legitimate senders; do not invent DNS values. Use noreply only after management configures and approves it.

Current official pricing checked December 1, 2026 lists **3,000 transactional emails/month and 100/day** on Free: [Resend pricing](https://resend.com/pricing.md). Monitor quotas and failures; retries do not bypass provider limits. The outbox uses conservative rolling budgets (90 messages/24 hours and 2,900/31 days by default, configurable through EMAIL_DAILY_LIMIT and EMAIL_MONTHLY_LIMIT). Authentication messages are included in sent-message monitoring; provider quotas remain the final authority. Account-verification/recovery links remain one-time tokens, are never stored in the outbox, and require a fresh request if delivery fails. They now use branded HTML. Commerce notifications use a persisted outbox, stable provider idempotency keys, conditional worker claims and backoff, with at most five attempts. Uncertain attempts outside the 23-hour retry window require provider-log reconciliation; automatic retries do not outlive Resend's idempotency protection. `SENT` means provider acceptance, not final delivery. Open `/admin/notifications` for logs. Set `RESEND_WEBHOOK_SECRET` and register `/api/notifications/resend` for delivered/bounced/complained/failed/suppressed/delayed events. The endpoint verifies the raw-body Svix signature, deduplicates event IDs and ignores older delivery state. Permanent failures require reconciliation and are not automatically retried. Test the webhook with the configured sender account before claiming real delivery confirmation.

Commerce templates cover order, receipt, payment/deposit, supplier, arrival, balance, collection, quotation, refund and completion events. Quotation emails link to the authenticated dashboard; PDFs remain protected downloads rather than public attachments. Test a real approved recipient, spam placement, Reply-To, provider failures and quota handling after domain verification. No live email was sent during this implementation.

## Android SMS

The existing SMSGate private-device adapter is retained behind a provider-independent `sendTransactionalSms(phone,message,id)` entry point; OTPs use the same adapter. It normalizes Sri Lankan mobile numbers, bounds message size, uses authenticated HTTPS, stable message IDs, timeouts and provider acknowledgements. Configure only after provider approval:

```dotenv
SMS_PROVIDER=sms-gate
SMS_GATE_URL=https://your-private-gateway.example/3rdparty/v1
SMS_GATE_TOKEN=
SMS_GATE_DEVICE_ID=
SMS_GATE_SIM_NUMBER=1
```

These names preserve the existing integration; do not assume the alternative `SMS_GATEWAY_*` names automatically configure it. Restrict access through a private network/VPN or authenticated TLS proxy. Do not expose the Android listener directly to the public internet. Confirm SIM balance, carrier rules, Wi-Fi/device uptime and consent obligations. Final delivery reports require the chosen gateway's tested delivery-status mechanism; acceptance alone is never represented as confirmed delivery. Scheduled monitoring records configuration and the last notification result, not a fabricated live connectivity check.

Provider evaluation: [Traccar's Android gateway](https://www.traccar.org/sms-gateway/) and [official HTTP API](https://www.traccar.org/http-sms-api/) document token/API-key authentication and `to`/`message` requests. A direct phone endpoint still needs secure private reachability and reliable duplicate handling. No hosted service/SIM pricing or device acceptance has been verified for this shop. SMSGateway.me could not be reached through the research tool, so current maintenance, compatibility and pricing are unconfirmed. No new provider was selected. Switching to either requires implementing/testing its adapter and acknowledgement/idempotency semantics after management selection; the existing business callers and queue do not need redesign.

## Google reviews

Google review text is not persisted or cached for 24 hours. Google's current [Places policies](https://developers.google.com/maps/documentation/places/web-service/policies) restrict content storage except expressly permitted cases; no permission for a 24-hour review cache was established. The homepage defaults to Google Maps/read-review links. The optional live display is **user initiated**, not fetched on ordinary page visits.

After billing, API-key restrictions, quotas, policy and attribution review, set `GOOGLE_PLACES_API_KEY`, `SARANANKARA_PLACE_ID=ChIJhQQyO7Fb4joR7aBSkOjG7d0`, `GOOGLE_REVIEWS_DAILY_LIMIT=20`, then enable `googleReviewsEnabled` in business settings. The server requests `rating,userRatingCount,reviews,googleMapsUri,attributions` from the official Places API (New), applies per-requester/global limits and a timeout, and displays author/source attribution. Failures leave the rest of the homepage usable.

[Google's field/SKU documentation](https://developers.google.com/maps/documentation/places/web-service/place-details#fieldmask) classifies rating/count as Enterprise and reviews as Enterprise + Atmosphere; requesting both bills at the highest applicable SKU. Configure billing alerts and conservative quotas before enabling. Check the applicable account/region terms and current price list. No Google API key was used or live ratings fabricated during this update.

## Scheduler

Generate `CRON_SECRET` with at least 32 characters and configure a trusted scheduler to POST `/api/jobs` with `Authorization: Bearer <secret>`, typically every 5–15 minutes. The route fails closed if the secret is missing or invalid. Use HTTPS in production. There is no public GET job endpoint. Ensure the deployment's timeout accommodates the bounded worker; monitor execution failures and database capacity.

The job scans active orders with a persisted cursor (up to 500 orders per invocation); sends configured collection reminders (default three/one/zero working days before the deadline); flags overdue collections and estimated arrivals for staff; reminds customers of outstanding confirmed payments; expires issued quotations and sends expiration reminders; records low-stock alerts; records SMS configuration/last-result health; and drains up to three notification attempts per invocation. Enable `staffAlertsEnabled` only after approving staff email alerts to the configured business email. Notification idempotency keys prevent duplicate events. Overdue status never moves funds, forfeits a deposit or releases inventory. Google refresh is intentionally omitted because the approved alternative is on-demand display without persistent review caching.

## Deployment sequence

1. Back up the production database and verify restore access.
2. Review the additive migration `20261201000000_business_workflows`, including widened quantities and nullable product links for unlisted pre-order requests. No existing products, prices, stock or customer records are overwritten by this migration.
3. Apply it first to a normal staging PostgreSQL database; re-run transaction/concurrency and provider checks there. The isolated PGlite tests exercise real PostgreSQL SQL and Prisma transactions, but its single-engine connection model is not a substitute for multi-process production load testing.
4. Review business settings, account holder, holiday calendar, legal wording, image rights, retention and every import row. Deploying code does not approve or apply inventory.
5. Configure credentials/domain verification, perform authorized real integration tests, then enable each integration deliberately.
6. Deploy only after management authorizes production deployment. Apply migrations using the existing deployment process, then run smoke tests and configure the scheduler. No production migration/import/deployment was performed in this task.
