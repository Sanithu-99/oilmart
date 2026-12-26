# Operating the December update

## Business settings

Open `/admin/settings` with `settings.manage`. The JSON editor validates contact information, Sunday-through-Saturday hours, courier hours, holiday dates, special hours, closures and calendar coverage. Times are Asia/Colombo. Holiday `closed` controls the store; `nonWorking` controls lead-time and collection calculations independently. Special hours override a holiday closure; temporary closure overrides all hours. Confirm `calendarConfirmedThrough` only after reviewing both Sri Lankan public and mercantile calendars. Estimates and deadlines show a calendar warning when coverage is unconfirmed. Loyalty pricing is disabled.

## Inventory

Install Python dependencies from `scripts/inventory/requirements.txt`. Run:

```powershell
python scripts/inventory/extract.py 'C:\Users\livei\Downloads\Inventory Summary 01-12-2026.pdf' docs/update-2026-12-01/inventory-staging.json
```

For CSV/Excel, use the columns `originalName,sourceCategory,quantity,unit,unitPrice`; optional `originalText,sourcePage,sourceRow` preserve external references. The extractor produces staging JSON plus a reconciliation report and never writes the database. Import only controlled, reviewed files. Excel uses stored cell results and does not execute macros.

Upload staging JSON (maximum 3 MB) at `/admin/imports` with `inventory.adjust`. Review every record and its original source. Similar names are flagged, not merged. Match an exact variant; unmatched products can be created as distinct unpublished drafts with `catalog.write` and `inventory.adjust`. Select their actual brand, category, unit and pack label. Internal notes remain private. Approve/reject each row with a review note. Review the complete before/after stock and price preview, then approve the batch. Existing reservations are preserved; imported stock cannot fall below them. Prices are variant overrides in integer cents. Absent products are retained. New products stay drafts until staff independently publish them in the product editor after checking specifications, image rights and unit semantics.

Rollback restores stock and variant prices atomically only while every recorded inventory/variant/product version remains unchanged. Subsequent sales, reservations or edits stop the whole rollback; reconcile through reviewed inventory adjustments instead. Rollback leaves newly created drafts in place and does not delete products or audit history. Import records and original source text are private database records.

The supplied snapshot contains **374 records on 23 pages**. The mixed-unit quantity checksum is **6618.7930**, which rounds to the report's **6618.79**. It is not a product count. **57 records** are flagged after retaining six-decimal precision. All 374 are pending review; none has been applied to the shop database. See `inventory-staging.reconciliation.json` for each questionable record and source locator.

## Orders, payments and collection

Only store pickup is supported. Legacy delivery configuration cannot enable checkout delivery. A customer submits a request; staff confirm physical stock before releasing payment instructions. A bank receipt requires a transaction reference and a PDF/JPEG/PNG/WebP file up to 3 MB. Images are decoded and normalized. PDFs are served only as forced downloads. Files are stored in private database records and are available only to the owning customer or staff with `orders.read`. Receipt upload never marks a payment paid.

Staff with `orders.manage` verify actual bank/provider funds in `/admin/orders`. Record full installments or partial bank/cash payments with unique references. Partial receipts reduce only the current installment and never complete a pre-order deposit or commit stock early. Hosted provider amounts settle through their signed provider flow. Receipt rejection returns the installment to pending so a replacement can be submitted. All reviews are audited. Bank payments remain disabled until the account holder name and receiving details are verified.

Use the management action form for handover. Verified full payment and ready status are required; courier handover additionally checks store and courier hours. Customers share Uber/PickMe provider, rider, phone, optional registration/trip link and expected time after readiness confirmation. Only official HTTPS Uber/PickMe trip links are accepted. No booking API is used. Staff record the actual handover time and note.

## Pre-orders

Requests may reference a catalogue item or describe an unlisted product. Approval requires matching an active exact variant, supplier confirmation, specification and approved unit price. Legacy approvals without these details require a fresh review. Checkout retains the approved price even if catalogue prices change. The customer accepts the deposit terms before conversion, including the version and text of an approved policy when available. Approved requests provide a protected pre-order approval/pro-forma PDF with the exact total, 50% deposit and remaining balance.

Staff confirm the deposit request, verify the 50% deposit, then record supplier stages. The arrival estimate is ten working days after cleared deposit. Record the physical stock receipt before marking arrival; arrival reserves actual stock, requests the remaining balance and sets a seven-working-day collection deadline. Pay the balance before readiness/handover. Customers request extensions before the original deadline; staff can approve a later deadline only after verified full payment.

Supplier non-fulfilment records the refund/alternative offer. Start refund review, then record actual completed refunds with amount, method, reference, completion date and explicit verification. Duplicate normalized method/reference combinations cannot be recorded twice. The full verified deposit may instead transfer once to an unpaid draft merchandise order for the same customer, with recorded customer consent. The alternative total must cover the full deposit. A transferred deposit cannot also be refunded.

Customer cancellations and overdue/abandoned orders require management review. No job or status transition automatically forfeits a deposit or releases stock. Use the separate release-abandoned action only after a management review of applicable law, actual arrival-notification receipt, physical stock and an approved policy actually accepted by that customer. A confirmed holiday calendar is mandatory; provisional deadlines cannot authorize forfeiture. It requires orders.manage and inventory.adjust, refuses unresolved payment reports, records the deposit classification, and releases reserved stock or returns committed stock once. If more than the deposit was paid, the excess is flagged for refund review. Old orders without accepted approved terms cannot use this action. Do not use a status change as evidence that cash moved.

## Quotations

Assign the individual fee at `/admin/requests`; no percentage/range is enforced. Management guidance is free standard retail inquiries, LKR 500?1,000 for custom matching, and LKR 1,500?2,500 for rare sourcing or fleet/workshop quotations. Staff retain control over the individual fee. Collect and verify the fee through its separate fee invoice. Free inquiries may proceed without a fee. Use “Issue / revise itemized quotation” to enter exact variant IDs, quantities, unit selling prices in cents and confirmed specifications/terms. Issue sets seven calendar days of validity. A paid fee must be verified before issue. Requested vehicle information is retained in the request notes.

Customers use `/en/account/quotations` (or the matching locale) to download a protected branded PDF and accept the issued quote. Conversion creates one draft merchandise order, applies the full verified fee once, and requires normal stock confirmation before additional payment. Duplicate conversion is prevented transactionally. If the fee exceeds the merchandise total, staff must resolve the excess rather than silently discard it. Refunded fees are not eligible for credit. Revised quotes restart validity and retain an audit history; converted quotes cannot be revised.

Invoices/payment statements are protected downloads under `/api/invoices/{orderId}`. Unverified orders produce a pro forma statement, not a paid receipt. The customer dashboard includes orders, quotations, pre-orders, payment history/balances, invoices, saved vehicles and notifications.

## Policies and staff access

`/admin/policies` shows private English drafts. `content.manage` is required. Publish only after management approves the exact wording; approval and actor are audited. Public pages show a review notice until approved and remain excluded from the sitemap/indexing. Use the English/Sinhala/Tamil selector to prepare and separately approve each locale; English approval does not imply translation approval. Returns conditions, retention rules and image rights must not be invented. Existing role permissions are reused, and every new action/download enforces permissions or customer ownership on the server.

`/admin/operations` summarizes financial and collection queues for `orders.read`; `/admin/customers` requires `customers.read`; `/admin/notifications` shows provider acceptance/failure and overdue reviews. Saved vehicles are optional; chassis numbers are not collected by the vehicle form. Customer deletion requests continue through the existing review workflow; include private vehicle/receipt records in any approved retention/deletion procedure.
