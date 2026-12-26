# Saranankara Oil Mart — Full Website & Web Application Update

## 1. Project Objective

Update the existing Saranankara Oil Mart website and web application according to the following business requirements provided by the shop management on December 1, 2026.

Website: https://saranankaraoilmart.com

You are responsible for implementing these requirements across the entire application, including:

- Customer-facing website
- Customer dashboard
- Admin dashboard
- Product catalogue
- Inventory management
- Database architecture
- Order management
- Payment verification
- Pre-order management
- Custom quotations
- Automated email notifications
- SMS integration
- Google Reviews integration
- Legal and policy pages
- Mobile responsiveness
- Security and access controls

Before implementation, inspect the existing repository, database schema, authentication system, deployment configuration and existing functionality.

Reuse the existing architecture wherever practical. Do not unnecessarily rebuild working features, introduce duplicate functionality or break existing customer data.

Do not simply create mockups. Implement functional, production-ready features.

---

# 2. Official Business Information

Update the business information consistently throughout the website, application, invoices, receipts, quotations, notifications, metadata and structured data.

**Business Name:** Saranankara Oil Mart

**Website:** https://saranankaraoilmart.com

**Address:**
70/5B, Dhammalankara Mawatha, Hill Street, Dehiwala-Mount Lavinia 10350, Sri Lanka

**Phone:** +94 71 571 6717

**WhatsApp:** +94 71 571 6717

**Customer Support Email:** info@saranankaraoilmart.com

**Automated Transactional Email:** orders@saranankaraoilmart.com

**Alternative Automated Email:** noreply@saranankaraoilmart.com

**Email Reply-To:** info@saranankaraoilmart.com

**Currency:** Sri Lankan Rupees (LKR)

**Timezone:** Asia/Colombo

**Google Place ID:** ChIJhQQyO7Fb4joR7aBSkOjG7d0

Centralize these values in a business settings configuration so authorized administrators can update them without modifying source code.

---

# 3. Business Hours

| Day | Opening | Closing |
|---|---|---|
| Monday | 8:30 AM | 7:30 PM |
| Tuesday | 8:30 AM | 7:30 PM |
| Wednesday | 8:30 AM | 7:30 PM |
| Thursday | 8:30 AM | 7:30 PM |
| Friday | 8:30 AM | 7:30 PM |
| Saturday | 9:00 AM | 7:30 PM |
| Sunday | 9:00 AM | 7:30 PM |

Display the following notice:

"Opening hours may occasionally vary on regular days, Poya days, and public holidays. Please call or WhatsApp +94 71 571 6717 to confirm before visiting."

Implement:

- Open/closed indicator using Sri Lankan local time.
- Configurable holiday closures.
- Special opening hours.
- Temporary closure notices.
- Separate third-party courier collection hours.
- Business hours displayed on the contact page and footer.

Do not hardcode holiday dates throughout the application.

---

# 4. Bank Transfer Payment Information

**Bank:** Hatton National Bank (HNB)

**Branch:** Pamankada

**Branch Code:** 221

**Account Number:** 2210 2007 2253

**Account Holder Name:** Pending confirmation from management.

Do not invent the account holder name.

Implement a bank transfer payment workflow.

Customers should be able to:

1. Review their order and total payable amount.
2. Select bank transfer.
3. View the official bank details.
4. Copy the account number.
5. Upload a payment receipt.
6. Enter the bank transaction reference.
7. Submit payment for verification.
8. Track payment verification status.

Administrators should be able to:

- View pending payments.
- Inspect uploaded receipts.
- Approve or reject payments.
- Request a replacement receipt.
- Record payment references.
- Record partial payments.
- Record full payments.
- Process and record refunds.
- View payment history and outstanding balances.

Payment statuses:

- Unpaid
- Awaiting Verification
- Partially Paid
- Paid in Full
- Rejected
- Refund Pending
- Refunded

Uploading a bank receipt must not automatically mark an order as paid.

Store payment receipts securely and restrict access to the customer and authorized staff.

Maintain an audit trail of all payment verification activities.

---

# 5. Delivery and Store Pickup

Saranankara Oil Mart does not currently offer direct delivery services.

Remove or disable unsupported delivery methods, shipping calculations and delivery promises.

Display:

"Store Pickup Only — Collect in person at Hill Street, Dehiwala, or arrange your own Uber/PickMe courier after payment confirmation."

## Collection Methods

### A. In-Store Collection

Customers can collect their orders directly from the store during business hours.

### B. Customer-Arranged Uber or PickMe Flash Collection

Customers may arrange their own third-party courier after their order has been fully paid and payment has been verified.

**Third-party courier collection hours:** 10:00 AM – 5:00 PM.

Requirements:

- Full payment must be verified before handing over an order.
- Customer arranges the courier independently.
- Customer pays the courier directly.
- Customer shares rider details or trip link through WhatsApp or the application.
- Store staff confirm that the order is ready before collection.
- Staff record the handover time and relevant courier details.

Allow customers to enter:

- Courier provider
- Rider name
- Rider phone number
- Vehicle registration number, if available
- Trip or tracking link
- Expected collection time

Do not implement an Uber or PickMe booking API unless separately authorized.

Display the approved third-party courier disclaimer, subject to applicable consumer protection obligations.

---

# 6. Inventory Import and Product Catalogue

Use the attached file:

**Inventory Summary 01-12-2026.pdf**

This is the official inventory snapshot dated December 1, 2026.

Process all 23 pages.

Extract every individual inventory record, including:

- Original product name
- Source category
- Available quantity
- Unit of measurement
- Unit selling price
- Brand, where identifiable
- Pack size
- Viscosity grade
- Product specification
- Filter part number
- Vehicle compatibility notes
- Source page number
- Original source text

## Inventory Import Requirements

Create a reusable inventory import system rather than manually hardcoding products into the frontend.

Support future imports through:

- PDF
- CSV
- Excel

Implement a staging and preview process before committing inventory changes.

The administrator must be able to:

- Review extracted products.
- Identify duplicate records.
- Correct extraction errors.
- Match existing products.
- Preview stock changes.
- Preview price changes.
- Approve or reject individual records.
- Approve the complete import.
- View historical imports.
- Roll back an incorrect import safely.

Do not delete existing products simply because they are absent from the latest PDF.

## Data Cleaning Rules

The PDF contains internal supplier notes, old prices, sourcing costs, abbreviations and vehicle compatibility information.

Separate these from public product information.

For example:

- Supplier costs must remain private.
- Internal purchasing notes must remain private.
- Old price references must not be displayed publicly.
- The UNIT PRICE column is the initial selling-price reference, subject to administrator review.
- Notes such as "Low profit. Don't order this item" must never appear on the public website.
- Do not interpret numeric source category codes as public-facing category names.
- Do not invent product specifications or vehicle compatibility.
- Do not merge products solely because their names appear similar.

Preserve the original imported record for auditing.

## Important Inventory Exceptions

Flag the following records for manual review:

- Mobil Super 4T 20W50 Loose — listed at LKR 2.60 with quantity measured in litres.
- Smash Air Freshener Loose — listed at LKR 0.70 with quantity measured in millilitres.
- Mobil 1 0W20 5Lt — quantity is recorded in litres despite the 5-litre pack description.
- Royal Super Ultra 15W40 CI4 5Lt — fractional quantity of 1.4 cans.
- Toyota MTF 75W90 GL-4 1Lt — similar records with different prices.
- Valvoline products where internal "New Price" notes conflict with the UNIT PRICE column.
- Products with missing units of measurement.
- Internal or non-retail items such as Paybel.

Do not automatically correct questionable values or publish them without review.

## Product Categories

Create customer-friendly categories, using the actual inventory to establish appropriate mappings:

- Petrol Engine Oils
- Diesel Engine Oils
- Motorcycle Oils
- Transmission Fluids
- Automatic Transmission Fluids
- CVT Fluids
- Gear Oils
- Hydraulic Oils
- Industrial Lubricants
- Brake and Clutch Fluids
- Coolants and Antifreeze
- Greases
- Oil Filters
- Air Filters
- Fuel Filters
- Automotive Additives
- Car Care Products
- Battery Maintenance Products
- Automotive Accessories
- Other Products

Only display categories containing approved products.

## Product Brands

Support all brands found in the inventory, including:

Caltex, Havoline, Delo, Mobil, Valvoline, Castrol, Laugfs, Toyota, Sakura, VIC, Fuji, Royal Super, ABRO, Wurth, Delphi, Smash, Waxpol, Pure Fast, Prestone, Petromin, Sinopec, Suzuki, Totachi, Eurol, Honda, MAG, Mitsubishi, Petronas, Prime, Servo and Berner.

Do not create fictional inventory for brands that do not have matching records.

## Stock Management

Support:

- Whole-number packaged stock.
- Decimal quantities for loose products.
- Litres.
- Millilitres.
- Kilograms.
- Grams.
- Bottles.
- Cans.
- Tins.
- Tubes.
- Packs.
- Buckets.
- Pieces.
- Drums.

Use decimal-safe database types for stock quantities and financial amounts.

Do not treat the report's grand total of 6,618.79 as the number of individual products because it combines different units of measurement.

## Public Availability Status

- In Stock
- Low Stock
- Out of Stock
- Pre-Order Available
- Availability Confirmation Required

Zero-stock products should not be available for normal immediate purchase.

They may display a pre-order request option, subject to management approval.

## Product Search and Filtering

Support searching and filtering by:

- Brand
- Product category
- Product name
- Viscosity
- Pack size
- Price range
- Availability
- Filter part number
- Vehicle make
- Vehicle model
- Product specification

Preserve exact part numbers and support common spacing and hyphen variations in search.

---

# 7. Pre-Order Management System

Implement a complete pre-order workflow.

Customers must not be able to pay a pre-order deposit before the shop has approved supplier availability and current pricing.

## Customer Pre-Order Request

Allow customers to submit:

- Product name
- Brand
- Required quantity
- Viscosity or grade
- Pack size
- Vehicle details, if applicable
- Additional requirements
- Contact information

## Pre-Order Lifecycle

Requested → Under Review → Approved → Awaiting Deposit → Deposit Verification → Deposit Confirmed → Supplier Order Placed → Awaiting Arrival → Arrived at Store → Awaiting Final Payment → Ready for Collection → Collected → Completed

Additional exception statuses:

- Rejected
- Supplier Delayed
- Supplier Unable to Fulfil
- Customer Cancelled
- Collection Extension Granted
- Abandoned
- Refund Pending
- Refunded
- Transferred to Alternative Product

## Approval Process

Administrators must confirm:

- Supplier availability
- Exact product specification
- Final selling price
- Expected arrival date
- Required deposit
- Remaining balance

Once approved, notify the customer and issue a pre-order invoice.

## Deposit Calculation

Deposit = 50% of approved total.

Remaining balance = 50% of approved total.

Example:

- Total product price: LKR 20,000
- Required deposit: LKR 10,000
- Remaining balance: LKR 10,000

The approved price becomes locked when the deposit is verified.

Subsequent catalogue price changes must not modify confirmed pre-order prices.

## Lead Time

Approved pre-orders typically arrive within 10 working days from the date the 50% deposit is cleared.

Working days exclude:

- Saturdays
- Sundays
- Sri Lankan public holidays
- Sri Lankan mercantile holidays

Implement a configurable business-day calculator and holiday calendar.

The expected arrival date is an estimate, not an unconditional guarantee.

## Arrival and Collection

When the product arrives:

1. Administrator marks the product as arrived.
2. Customer receives an arrival notification.
3. Remaining balance becomes payable.
4. A seven-working-day collection deadline is calculated.
5. Customer pays the balance.
6. Customer collects the order in person or through an approved third-party courier.
7. Staff confirm collection.

## Collection Extensions

Customers must request an extension before the original seven-working-day period expires.

Extensions may only be granted once the remaining 50% balance is fully paid and verified.

Administrators must approve the extension and set a new collection deadline.

## Uncollected Orders

If an order remains uncollected after seven working days without an approved arrangement:

- Flag the order as overdue.
- Notify the customer.
- Allow management to review the order.
- Allow management to classify the order as abandoned.
- Record deposit forfeiture where permitted by the approved policy and applicable law.
- Release the item into general inventory for resale when authorized.

Do not automatically confiscate deposits or release reserved stock without an administrator review.

## Supplier Non-Fulfilment

If the supplier cannot fulfil an order or the item is discontinued:

- Notify the customer promptly.
- Offer a full refund of the deposit.
- Alternatively, allow the customer to transfer the full deposit toward another product.
- Target refund processing within three to five working days.
- Record refund method, amount, reference and completion date.

## Customer Cancellation

Customer-initiated cancellations after payment of the 50% deposit are subject to deposit forfeiture under the approved terms and applicable law.

Product grade, viscosity and pack-size changes cannot be guaranteed after the supplier order is placed.

Maintain a record of the terms accepted by the customer.

---

# 8. Custom Quotation Management

Implement a dedicated quotation module.

Administrators must be able to set quotation fees individually for each customer or vehicle.

## Quotation Fee Guidelines

| Inquiry Type | Recommended Fee |
|---|---|
| Standard retail inquiry | Free |
| Custom vehicle or filter matching | LKR 500–1,000 |
| Rare product sourcing | LKR 1,500–2,500 |
| Fleet or workshop quotations | LKR 1,500–2,500 |

These are recommended ranges, not mandatory fixed fees.

Administrators must retain full control over the final quotation fee.

## Customer Information

Collect relevant details:

- Customer name
- Phone number
- Email
- Vehicle make
- Vehicle model
- Manufacturing year
- Engine model
- Chassis number, where necessary
- Fuel type
- Transmission type
- Requested products
- Additional requirements

Do not require unnecessary personal information.

## Quotation Workflow

Requested → Under Review → Fee Assigned → Awaiting Fee Payment → Fee Verified → Preparing Quotation → Quotation Issued → Accepted → Converted to Order

Additional statuses:

- Expired
- Declined
- Cancelled
- Revised

## Quotation Validity

All custom quotations are valid for seven days from the date of issue.

Display the issue date and expiration date clearly.

If the customer proceeds with the quoted purchase within the seven-day validity period, deduct 100% of the paid quotation fee from the final order total.

Example:

- Quoted product total: LKR 25,000
- Quotation fee already paid: LKR 1,000
- Remaining payable amount: LKR 24,000

If the customer does not proceed within seven days, the quotation fee is non-refundable under the approved terms.

The quotation fee must only be credited once.

Prevent duplicate fee deductions and duplicate order conversion.

## Quotation Documents

Generate professional branded PDF quotations containing:

- Unique quotation number
- Business details
- Customer details
- Vehicle details
- Itemized products
- Quantities
- Unit prices
- Total price
- Quotation fee
- Fee credit
- Final payable amount
- Issue date
- Expiration date
- Payment information
- Applicable terms

Customers should be able to download quotations from their dashboard and receive them through email.

---

# 9. Loyalty Pricing

Management has confirmed that loyalty pricing will be updated later.

Do not implement unapproved discount percentages, membership tiers or reward calculations.

If appropriate, prepare a feature-flagged foundation for future support of:

- Customer-specific pricing
- Loyalty discounts
- Fleet pricing
- Workshop pricing
- Customer groups
- Promotional pricing

Keep loyalty pricing disabled until management provides the final rules.

---

# 10. Automated Email System

Use Resend for transactional emails, subject to account setup and domain verification.

Sender:

orders@saranankaraoilmart.com

Reply-To:

info@saranankaraoilmart.com

Use noreply@saranankaraoilmart.com only if configured and approved.

Implement branded responsive email templates for:

- Account verification
- Password reset
- Order confirmation
- Payment receipt submitted
- Payment approved
- Payment rejected
- Pre-order request received
- Pre-order approved
- Deposit confirmation
- Supplier delay
- Product arrival
- Final balance reminder
- Collection reminder
- Collection deadline warning
- Order completed
- Quotation fee request
- Quotation fee confirmation
- Quotation issued
- Quotation expiration reminder
- Refund initiated
- Refund completed

Support PDF attachments or secure download links for quotations, receipts and invoices.

## Email Infrastructure

Environment variables:

RESEND_API_KEY=

EMAIL_FROM=orders@saranankaraoilmart.com

EMAIL_REPLY_TO=info@saranankaraoilmart.com

Requirements:

- Server-side email sending.
- Domain verification.
- SPF, DKIM and appropriate DMARC configuration.
- Email delivery logs.
- Retry handling.
- Duplicate-send prevention.
- Rate limiting.
- Failure reporting.
- Administrator visibility into failed notifications.

Management expects to use the Resend free tier, historically advertised as 3,000 emails per month and 100 per day. Verify the actual current limits before implementation.

Do not expose API keys in client-side code.

---

# 11. Android SMS Gateway

Management intends to use a dedicated Android phone connected to the shop Wi-Fi network as an SMS gateway.

Potential providers:

- Traccar SMS Gateway
- SMSGateway.me

Evaluate compatibility, maintenance status, security and pricing before selecting a provider.

Do not assume either provider is already configured.

Create a provider-independent SMS service so the provider can be changed later.

Use SMS for:

- Verification codes, if required
- Payment confirmations
- Product arrival notifications
- Collection reminders
- Important order updates

Implement:

- Secure server-to-gateway authentication.
- Sri Lankan phone-number normalization.
- Message queue.
- Delivery status.
- Retry handling.
- Gateway connectivity monitoring.
- Rate limiting.
- OTP expiration and attempt limits.
- Duplicate message prevention.
- Administrator SMS logs.

Potential environment variables:

SMS_PROVIDER=

SMS_GATEWAY_URL=

SMS_GATEWAY_API_KEY=

SMS_DEVICE_ID=

Do not expose the shop's Android gateway directly to the public internet without appropriate security.

Account for phone connectivity, SIM balance, carrier restrictions and gateway downtime.

---

# 12. WhatsApp Integration

Official WhatsApp number:

+94 71 571 6717

Use:

https://wa.me/94715716717

Display WhatsApp access in:

- Website header
- Website footer
- Contact page
- Floating contact button
- Product pages
- Order details
- Pre-order details
- Quotation details

Generate context-specific prefilled messages containing relevant product or order references.

Example:

"Hello Saranankara Oil Mart, I would like to inquire about [Product Name]. Please confirm availability and pricing."

Do not claim automated WhatsApp messaging is operational unless an authorized WhatsApp Business integration has been configured.

---

# 13. Google Reviews Integration

Business: Saranankara Oil Mart

Place ID:

ChIJhQQyO7Fb4joR7aBSkOjG7d0

Environment variables:

GOOGLE_PLACES_API_KEY=

SARANANKARA_PLACE_ID=ChIJhQQyO7Fb4joR7aBSkOjG7d0

Implement Google Reviews integration using the official Google Places API.

The correct Places API (New) Place Details endpoint is:

https://places.googleapis.com/v1/places/{placeId}

Do not use the malformed URL provided in the original WhatsApp message.

Request only the fields needed for the approved display.

Potential field mask:

rating,userRatingCount,reviews,googleMapsUri,attributions

## Cost and Compliance Requirements

Management wants to minimize Google API charges.

- Do not call Google Places on every page visit.
- Keep all API requests server-side.
- Restrict the API key appropriately.
- Configure usage quotas and billing alerts.
- Verify which requested fields trigger higher pricing tiers.
- Review Google's current content caching and storage policies before implementing caching.
- Management requested a 24-hour cache, but only implement it if the applicable Google Maps Platform terms permit caching those specific fields.
- Display required Google attribution and review author attribution.
- Do not modify review content.
- Do not fabricate reviews, ratings or review counts.

If persistent caching is not permitted, implement a compliant alternative or use an approved Google Maps integration.

Display:

- Current Google rating
- Total review count
- Available reviews, where permitted
- Review author information
- Link to Google Maps
- Link for customers to leave a Google review

Gracefully handle API failures without breaking the homepage.

---

# 14. Terms and Conditions

Create a dedicated Terms and Conditions page.

Include the following approved business policies.

## Pre-Order Eligibility and Approval

Items not currently in live stock at our Dehiwala store may be available for pre-order upon request.

All pre-order requests are subject to review and approval by the Saranankara Oil Mart team to verify supplier stock availability and current pricing.

Customers will receive official approval through WhatsApp, phone, email or the application.

## Deposit and Payment Terms

Once a pre-order is approved, a 50% deposit is required to secure the product allocation with the supplier.

The remaining 50% balance is due when the product arrives at the store and is ready for collection.

Customers must settle the balance and collect their order within seven working days of receiving the arrival notification.

## Estimated Lead Time

Approved pre-orders typically arrive within 10 working days from the date the deposit is cleared.

Working days exclude weekends and Sri Lankan public and mercantile holidays.

Customers will be notified when their products arrive.

## Store Pickup and Third-Party Courier Collection

Saranankara Oil Mart currently operates on a store pickup basis only.

Customers may collect products at:

70/5B, Dhammalankara Mawatha, Hill Street, Dehiwala-Mount Lavinia 10350.

Customers arranging Uber or PickMe collection must settle the remaining balance in full and receive payment confirmation before dispatching a rider.

Rider details or trip links must be shared with the shop before collection.

Saranankara Oil Mart is not responsible for third-party transit delays, spills or damage after the sealed order has been handed over to the customer's appointed courier, except where applicable law provides otherwise.

## Delays and Unfulfilled Orders

Occasional delays may occur due to supplier inventory or distributor logistics.

Customers will be informed of delays.

If the supplier cannot fulfil an order, customers will receive a full refund of their deposit within three to five working days or may transfer the full deposit toward an alternative product.

## Customer Cancellations and Changes

Customer-initiated cancellations after payment of the deposit are subject to deposit forfeiture under the applicable terms and law.

Changes to grade, viscosity or pack size cannot be guaranteed after the supplier order has been placed.

## Pricing and Genuine Product Assurance

Prices quoted during pre-order approval are locked upon verification of the 50% deposit.

Pre-ordered lubricants, filters and automotive fluids carry the store's standard genuine product assurance and are sourced through established Sri Lankan distributors.

## Uncollected Orders

Customers must settle the remaining balance and collect their orders within seven working days of notification.

Customers requiring additional time must contact the shop before the collection period expires.

Extensions are only granted once the remaining balance has been paid in full.

Uncollected orders without prior arrangement may be classified as abandoned following management review.

The deposit may be forfeited to cover sourcing and handling costs, subject to applicable law, and the item may be released into general stock for resale.

## Custom Quotations

Saranankara Oil Mart may charge a separate fee for tailored vehicle oil matching, filter cross-referencing or specialized multi-item quotations.

Quotation fees are determined individually for each customer or vehicle.

Custom quotations are valid for seven days from the date of issue.

If the customer proceeds with the quoted purchase within the validity period, 100% of the paid quotation fee will be deducted from the final order total.

If the customer does not proceed within seven days, the quotation fee is non-refundable under the approved terms.

---

# 15. Returns Policy

Create a dedicated Returns Policy page.

Management has indicated a seven-day return window.

However, the following conditions have not yet been confirmed:

- Whether opened products are eligible.
- Whether loose lubricants are eligible.
- Whether filters can be returned after installation.
- Whether original packaging is mandatory.
- Whether proof of purchase is mandatory.
- Whether refunds or exchanges are offered.
- Treatment of defective or incorrectly supplied products.
- Whether pre-ordered products have separate return conditions.
- When the seven-day return period begins.

Prepare the policy management structure but do not invent these conditions.

Flag the final Returns Policy for management approval before publication.

Preserve all applicable statutory consumer rights.

---

# 16. Photo Credits and Image Disclaimer

Create a dedicated Photo Credits & Image Disclaimer page.

Last Updated: December 2026

This notice governs photographs, product illustrations, logos and visual media displayed on https://saranankaraoilmart.com, operated by Saranankara Oil Mart.

## Category Illustrations and Representative Photos

Category headers and general catalogue banners are for category illustration only.

Brand, size, colour, packaging and the exact item may differ.

Customers should confirm the exact product specification before payment or collection.

Listings marked "Representative photo" show a product-category example only. They are not photographs of the exact stocked brand, part number, condition, viscosity grade or pack size.

Where an exact photograph taken by Saranankara Oil Mart of physical store inventory is uploaded, that photograph takes priority over representative or distributor images.

## Image Processing and Creative Commons Attribution

Reference photographs may be resized and encoded as WebP, with orientation corrected where necessary for website performance.

Original product labels, manufacturer markings and source watermarks must not be removed or altered to misrepresent products.

Creative Commons photographs must retain their original source licence and required attribution.

Only publish Creative Commons attribution statements when actual licensed assets and source links exist.

Do not publish placeholder attribution text.

## Sri Lankan Consumer and E-Commerce Compliance

Representative images must be clearly labelled to avoid misleading customers regarding packaging or appearance.

Products supplied by Saranankara Oil Mart must match the exact brand, grade, part number and volume confirmed on the customer's invoice or order confirmation.

Website visuals serve as a browsing guide. The confirmed written product specification identifies the goods being purchased.

Relevant legislation referenced by management:

- Consumer Affairs Authority Act No. 9 of 2003
- Electronic Transactions Act No. 19 of 2006
- Intellectual Property Act No. 36 of 2003

Have management review the final legal wording before publication.

## Copyright and Trademarks

Original photographs owned by Saranankara Oil Mart may not be copied or reused without appropriate permission.

Manufacturer logos, brand names and trade dress remain the intellectual property of their respective owners.

Third-party branding is used for identification of genuine products, subject to applicable intellectual property rights.

Do not imply official manufacturer affiliation or authorization without evidence.

## Rights Holder and Image Inquiries

Copyright owners, manufacturers and authorized distributors may request an image update, credit adjustment or removal by contacting:

Phone / WhatsApp: +94 71 571 6717

Email: info@saranankaraoilmart.com

Address: 70/5B, Dhammalankara Mawatha, Hill Street, Dehiwala-Mount Lavinia 10350, Sri Lanka.

---

# 17. Product Image Management

Update the admin product editor to support:

- Exact product photographs
- Representative photographs
- Distributor-provided photographs
- Category illustrations
- Image source URLs
- Copyright owner
- Licence information
- Attribution text
- Alternative text
- Primary image selection
- Multiple product images

Display "Representative photo" clearly on relevant product cards and product detail pages.

Exact shop-uploaded images must take priority.

Optimize images using appropriate WebP or AVIF formats while preserving accurate product labels and markings.

Do not use unlicensed third-party images simply because they are publicly accessible.

---

# 18. Customer Dashboard

Provide a unified customer dashboard with:

- Overview
- My Orders
- My Pre-Orders
- My Quotations
- Payments
- Outstanding Balances
- Collection Information
- Invoices and Receipts
- Saved Vehicles
- Notifications
- Account Settings

Customers should be able to view:

- Current order status
- Payment verification status
- Deposit amount
- Remaining balance
- Estimated arrival date
- Collection deadline
- Quotation expiration date
- Refund status
- Downloadable documents
- Relevant order history

Use clear status indicators and contextual actions.

Customers must only have access to their own records.

---

# 19. Admin Dashboard

Implement or update the admin dashboard to include:

## Overview

- Total orders
- Pending orders
- Pending payment verifications
- Active pre-orders
- Outstanding deposits
- Outstanding balances
- Products awaiting arrival
- Orders ready for collection
- Overdue collections
- Pending quotations
- Expiring quotations
- Low-stock products
- Out-of-stock products
- Pending refunds
- Notification failures

## Management Modules

- Products
- Categories
- Brands
- Inventory
- Inventory Imports
- Orders
- Pre-Orders
- Quotations
- Customers
- Vehicles
- Payments
- Refunds
- Collections
- Notifications
- Business Settings
- Holiday Calendar
- Legal Policies
- Image Management
- Audit Logs

Use role-based access control.

Suggested roles:

- Owner
- Administrator
- Sales Staff
- Inventory Staff
- Finance Staff

Adapt these roles to the existing authentication architecture.

Restrict sensitive financial and configuration actions to authorized roles.

---

# 20. Database Architecture

Review existing tables before creating new ones.

Extend the current schema where possible.

Potential entities:

- business_settings
- business_hours
- business_holidays
- brands
- categories
- products
- product_variants
- product_images
- product_compatibility
- inventory
- inventory_movements
- inventory_imports
- inventory_import_rows
- customers
- customer_vehicles
- orders
- order_items
- preorders
- preorder_events
- quotations
- quotation_items
- quotation_payments
- payments
- payment_receipts
- refunds
- collection_details
- notifications
- notification_templates
- notification_logs
- legal_documents
- legal_acceptances
- audit_logs

Do not blindly create duplicate tables if equivalent structures already exist.

Implement:

- Foreign key constraints.
- Appropriate indexes.
- Transactional inventory updates.
- Decimal-safe financial calculations.
- Unique order and quotation references.
- Idempotent payment processing.
- Secure file storage.
- Data validation.
- Row-level security where supported.
- Historical price snapshots.
- Audit timestamps.
- Protection against duplicate payments and refunds.
- Safe database migrations.

Prevent overselling through transactional stock reservation and inventory updates.

Release reservations appropriately when orders expire or are cancelled.

---

# 21. Automated Scheduled Jobs

Implement reliable background jobs for:

- Quotation expiration.
- Quotation expiration reminders.
- Pre-order arrival reminders for staff.
- Outstanding payment reminders.
- Upcoming collection deadlines.
- Overdue collection alerts.
- Notification retries.
- Low-stock alerts.
- SMS gateway health monitoring.
- Google Reviews refresh, where permitted.

Suggested reminder schedule:

- Three working days before collection deadline.
- One working day before collection deadline.
- On the collection deadline.
- After the deadline, notify management for review.

These reminder intervals are proposed defaults and should be configurable.

Use the Asia/Colombo timezone.

Ensure scheduled jobs are idempotent and cannot send duplicate notifications.

Do not automatically perform irreversible financial actions through scheduled jobs.

---

# 22. Website UI/UX Requirements

Maintain a professional, modern automotive retail identity.

The website should feel like an established automotive lubricant specialist, not a generic online marketplace.

Design priorities:

- Clean and consistent typography.
- Professional product cards.
- Strong search functionality.
- Clear product availability.
- Easy navigation.
- Mobile-first responsiveness.
- Fast page loading.
- Accessible forms.
- Clear payment instructions.
- Visible store pickup information.
- Consistent WhatsApp access.
- Minimal unnecessary animations.
- Clear empty, loading and error states.

The homepage should include:

- Main product search.
- Popular categories.
- Available products.
- Supported brands.
- Store pickup information.
- Custom quotation service.
- Pre-order service.
- Google Reviews, when configured.
- Store location.
- Business hours.
- Contact information.

Do not redesign the entire brand unnecessarily. Improve the existing visual system while maintaining consistency.

---

# 23. Website Footer

Include:

**Business**

- About Us
- Contact Us
- Store Location
- Opening Hours

**Customer Services**

- Browse Products
- Request a Quotation
- Request a Pre-Order
- Track Orders
- Payment Information
- Collection Information

**Legal**

- Terms and Conditions
- Pre-Order Policy
- Returns Policy
- Privacy Policy
- Photo Credits & Image Disclaimer

**Contact**

- +94 71 571 6717
- info@saranankaraoilmart.com
- Official store address
- WhatsApp link

Prepare the Privacy Policy based on the application's actual data collection, storage and third-party services. Obtain management approval before publishing it.

---

# 24. SEO and Website Performance

Implement or verify:

- Page-specific metadata.
- Product metadata.
- Canonical URLs.
- XML sitemap.
- Robots.txt.
- Open Graph metadata.
- Social sharing previews.
- LocalBusiness structured data.
- Product structured data.
- Breadcrumb structured data.
- Accurate business hours.
- Consistent business contact information.
- Mobile performance.
- Image optimization.
- Lazy loading.
- Appropriate server-side caching.
- Search engine indexing controls.

Do not publish fabricated ratings or misleading structured data.

Prevent private dashboards, payment records, internal quotations and customer information from being indexed.

---

# 25. Security Requirements

- Never expose API keys in frontend code.
- Never commit actual secrets to Git.
- Validate all customer-submitted data.
- Enforce authorization server-side.
- Protect uploaded bank receipts.
- Restrict file types and upload sizes.
- Rate-limit authentication and public forms.
- Prevent unauthorized order modifications.
- Prevent duplicate payment submissions.
- Prevent negative stock quantities.
- Prevent price manipulation through client-side requests.
- Calculate order totals on the server.
- Maintain financial audit logs.
- Protect customer and vehicle information.
- Avoid exposing supplier costs.
- Validate third-party URLs.
- Use secure authentication and session management.

Create or update .env.example with placeholder values only.

---

# 26. Implementation Strategy

Execute the work in the following order.

**Phase 1 — Repository Audit**

Inspect the existing website, web application, database, authentication, integrations and deployment configuration.

Identify existing functionality, missing functionality and potential conflicts.

**Phase 2 — Business Configuration**

Update official business information, opening hours, bank details, collection methods and contact links.

**Phase 3 — Inventory**

Implement inventory extraction, data cleaning, staging, import preview, category mapping and product catalogue updates.

**Phase 4 — Transactions**

Implement bank payment verification, orders, inventory reservations and collection management.

**Phase 5 — Pre-Orders**

Implement the complete approval, deposit, supplier ordering, arrival, balance payment, collection and refund workflow.

**Phase 6 — Quotations**

Implement custom fees, seven-day validity, fee credits, PDF generation and order conversion.

**Phase 7 — Communication**

Implement Resend, SMS gateway abstraction, WhatsApp links, notification templates and scheduled jobs.

**Phase 8 — Public Website**

Update homepage, catalogue, product pages, customer dashboard, contact page, footer and approved legal pages.

**Phase 9 — Administration**

Complete admin management interfaces, reporting, permissions, audit logs and configurable settings.

**Phase 10 — Testing**

Test all workflows, database migrations, calculations, authorization rules, responsive layouts and error handling.

**Phase 11 — Deployment**

Prepare the production deployment.

Do not overwrite production data, run destructive migrations or deploy unreviewed inventory changes without authorization.

---

# 27. Required Testing

At minimum, verify:

- Normal in-stock product purchase.
- Zero-stock product purchase prevention.
- Pre-order request submission.
- Pre-order approval before payment.
- Correct 50% deposit calculation.
- Price locking after deposit verification.
- Correct 10-working-day arrival estimate.
- Correct seven-working-day collection deadline.
- Collection extension eligibility.
- Supplier non-fulfilment refund.
- Customer cancellation review.
- Abandoned order review.
- Quotation fee assignment.
- Seven-day quotation validity.
- Full quotation fee deduction.
- Prevention of duplicate fee credits.
- Bank receipt verification.
- Full payment requirement for courier collection.
- Courier collection hours.
- Fractional inventory quantities.
- Inventory import duplicate detection.
- Inventory import rollback.
- Protection against overselling.
- Customer record isolation.
- Administrator permissions.
- Email delivery and failure handling.
- SMS gateway downtime.
- Google API failure.
- Mobile responsiveness.
- Existing functionality regression tests.

Run the project's available linting, type checking, unit tests, integration tests and production build.

---

# 28. Outstanding Management Confirmations

Continue implementing all non-blocked functionality while clearly flagging the following items:

1. Official bank account holder name.
2. Final detailed Returns Policy.
3. Loyalty pricing and discount rules.
4. Resend API key and verified sender domain.
5. Google Places API key and billing configuration.
6. Permitted Google review caching approach.
7. Final Android SMS gateway provider and credentials.
8. Sri Lankan public and mercantile holiday calendar.
9. Inventory records containing conflicting prices or units.
10. Image ownership and licensing information.
11. Final approval of legal policies.
12. Production deployment authorization.

Do not invent missing information.

Use feature flags or configuration placeholders where necessary.

---

# 29. Final Deliverables

After implementation, provide:

- Summary of all completed features.
- List of modified files.
- Database migration summary.
- Inventory import reconciliation report.
- List of questionable inventory records.
- Environment variable setup guide.
- Resend configuration guide.
- Android SMS gateway setup guide.
- Google Places configuration guide.
- Scheduled jobs configuration.
- Administrator operating instructions.
- Test results.
- Screenshots of major updated interfaces.
- Outstanding management decisions.
- Deployment readiness report.

Do not claim an integration is fully operational unless it has been configured and tested successfully.

The final objective is to deliver a secure, reliable and professional retail management platform that accurately reflects Saranankara Oil Mart's real business operations.

Start by auditing the existing codebase, then proceed with implementation. Do not stop after providing a roadmap. Complete all non-blocked engineering work.