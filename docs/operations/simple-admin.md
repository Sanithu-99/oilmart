# Simple shop administration

The main menu has six sections. Staff see only the sections their role permits.

| Section | Everyday work | More tools |
| --- | --- | --- |
| Home | Orders to finish, verified payments, products, low stock and quick actions | None |
| Orders | Orders, quotations and pre-orders | Sales summary, messages |
| Products | Products, product imports, categories, brands and discounts | Price imports, photo checks, supplier documents and product setup |
| Stock | Search stock, receive stock and record corrections | Confirm stock and units, import stock |
| Customers | Customer details and saved vehicles | Member applications |
| Settings | Shop details, payment methods, website text and admin logins | Shop policies, activity log |

Existing admin URLs remain available. The loose-oil shortcut is on Add product.

## Everyday settings

Shop details use ordinary fields for contact details, weekly opening hours and temporary closure messages. Courier collection times are optional to expand. Saving this form preserves holidays, special hours, calendar coverage, reminder rules and integration settings. Version checking prevents saving over another staff member's changes.

Advanced calendar and integration configuration is kept in a closed section for technical maintenance. Payment connection details are also kept out of the ordinary payment form.

## Admin logins

Any owner or admin can add another admin under Settings > Admin logins with a name, email and password of at least 14 characters. Turning a login off signs that person out. The owner login and your own login cannot be turned off here, and an email that already has a customer account is refused. Each change is recorded in the activity log.

## Phones

The product list becomes cards on small screens, so staff can edit prices and open products without swiping across a large table. Menus remain scrollable on short screens.

## Verification

- `tests/e2e/admin-menu.spec.ts` visits every menu destination, saves ordinary shop details, checks calendar preservation and rejects unauthorized settings access.
- `tests/e2e/admin.spec.ts` covers product creation, photos, stock, publication, cart prices, archiving, duplicate recovery and responsive navigation.
- `tests/unit/admin-navigation.test.ts` verifies grouping and role restrictions.
- `tests/unit/shop-details-form.test.ts` verifies form validation and preservation of existing business configuration.
- `tests/unit/commerce-integration.test.ts` checks the underlying order, payment, quotation and inventory workflows against an isolated database.

The menu tests require a disposable local database. They do not test live provider delivery or deploy the site.
