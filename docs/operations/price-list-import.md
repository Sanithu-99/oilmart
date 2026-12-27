# Importing a brand price list

Open **Products → Import price list** (`/admin/products/import`). Upload `.xlsx` or `.csv`, or paste cells copied from a spreadsheet.

- The only required column is a product name (Product, Name, Item or Description). Brand, code, pack size, price, category and any other column are optional. Unknown columns are kept as product details.
- Columns whose heading mentions wholesale, cost, dealer, trade, margin, discount or stock are dropped before anything is saved.
- A row holding only a title, such as "FULLY SYNTHETIC", names the group for the rows below it.
- Exact codes and names match existing products. Similar products are suggested and staff choose: add as new, link to an existing product, or skip.
- Linked products keep their own name, price, stock and status. New products are priced from the list and ask customers to confirm stock until stock is entered. Products without a price are saved hidden.
- Everything is saved in one transaction with an activity log entry. Importing the same list again links the products instead of adding them twice.
