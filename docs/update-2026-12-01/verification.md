# Verification evidence

All database and browser checks used isolated local fixture data, not the configured shop database. Node 22.23.5 was used because the system package-manager runtime resolves Node 20. No real customer messages, provider charges or bank transactions were generated.

## Automated checks

- TypeScript: `tsc --noEmit` passed.
- ESLint: `eslint . --max-warnings=0` passed.
- Vitest: 39 test files, 275 tests passed. Includes real Prisma transactions through a disposable PGlite PostgreSQL-protocol fixture, all six migrations, six-decimal quantities, approval/receipt/payment workflows, stock protection, refunds/transfers, quotation credits, import rollback conflicts, courier and abandonment review, private document access, provider failures and signed delivery events.
- Next production build passed: optimized compilation, TypeScript and 128 generated pages; protected pre-order/quotation/invoice PDF routes included.
- Playwright: `tests/e2e/order-workflows.spec.ts`, 12 desktop/mobile cases passed. The fixture now includes all compiled stylesheets, matching the application.

The final real-browser checkout check found that layout revalidation could replace the converted cart before the client confirmation link rendered. Checkout now redirects from the server action to the saved order after revalidation. A database-backed regression test verifies that redirect and retained converted-cart history. The full 275-test suite passed before this correction; all 10 commerce integration cases passed after it, as did targeted lint and the final production build.

The complete historical catalogue-dependent E2E suite was not run: it assumes a different seeded catalogue. PGlite transaction tests do not establish multi-process PostgreSQL production throughput. Real provider acceptance, production DNS/domain configuration, staging migration rehearsal and final business approvals remain required.

The PGlite/Prisma integration run emits a pg client-query deprecation warning; all assertions pass. `git diff --check` passes with only Git's existing LF-to-CRLF conversion notices.

## Browser evidence

[browser-results.json](browser-results.json) records actual page status, viewport and horizontal-overflow checks. `scripts/qa-isolated.mjs` applies the migrations to a loopback in-memory database and seeds clearly marked QA products/accounts. `scripts/qa-browser.mjs` checks public English/Sinhala/Tamil pages, customer dashboards and staff interfaces with live providers disabled. Screenshots contain invented QA information, never real account credentials.

Final browser run passed **27 desktop/mobile page views**, with no runtime errors or horizontal overflow. It also created a fixture bank order, followed the checkout redirect, confirmed stock as QA staff, displayed customer bank instructions, checked anonymous receipt denial and the configured WhatsApp destination, and staged the complete source inventory without applying it. There are 18 saved interface screenshots, including `admin-order-review.png` and `customer-bank-payment.png`.

Major interfaces are in [screenshots/](screenshots/): desktop/mobile catalogue and checkout, contact, customer payments/vehicles/quotations/pre-order requests, and staff operations/settings/policies/import preview. The full 374-row source was staged only in this QA database, without import approval or application.

Generated multilingual PDF samples were rendered and visually inspected for English, Sinhala and Tamil text, wrapping, pagination and clipping. Protected PDF endpoints were also exercised for owner access and customer isolation. Fonts include their OFL license. Temporary sample documents and runtime downloads remain ignored under `tmp/`.

## Practical limits

Resend, SMS and Google failure handling is verified with controlled responses. These providers are not configured or claimed operational. Returns and pre-order policies are drafts until explicitly approved; forfeiture requires accepted approved policy evidence, confirmed holiday coverage and a separate staff review. Inventory exception resolution and management-confirmed account details are not inferred from software tests.
