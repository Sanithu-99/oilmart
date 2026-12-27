export type AdminMenuItem = { label: string; href: string; permissions: string[]; requireAll?: boolean; advanced?: boolean };
export type AdminMenuGroup = { id: string; label: string; items: AdminMenuItem[] };

export const adminMenu: AdminMenuGroup[] = [
  { id: "home", label: "Home", items: [{ label: "Home", href: "/admin", permissions: ["admin.dashboard.read"] }] },
  { id: "orders", label: "Orders", items: [
    { label: "Orders", href: "/admin/orders", permissions: ["orders.read"] },
    { label: "Quotes & pre-orders", href: "/admin/requests", permissions: ["quotations.manage", "preorders.manage"] },
    { label: "Sales & expenses", href: "/admin/accounts", permissions: ["orders.manage"] },
    { label: "Sales summary", href: "/admin/operations", permissions: ["orders.read"], advanced: true },
    { label: "Messages", href: "/admin/notifications", permissions: ["orders.read"], advanced: true },
  ] },
  { id: "products", label: "Products", items: [
    { label: "All products", href: "/admin/products", permissions: ["catalog.read"] },
    { label: "Import price list", href: "/admin/products/import", permissions: ["catalog.write"] },
    { label: "Categories", href: "/admin/categories", permissions: ["catalog.write"] },
    { label: "Brands", href: "/admin/brands", permissions: ["catalog.write"] },
    { label: "Discounts", href: "/admin/promotions", permissions: ["promotions.manage"] },
    { label: "Import prices", href: "/admin/products/prices", permissions: ["catalog.write"], advanced: true },
    { label: "Check product photos", href: "/admin/products/images", permissions: ["catalog.read"], advanced: true },
    { label: "Supplier documents", href: "/admin/source-data", permissions: ["catalog.read"], advanced: true },
    { label: "Product setup", href: "/admin/launch", permissions: ["catalog.read"], advanced: true },
  ] },
  { id: "stock", label: "Stock", items: [
    { label: "Stock levels", href: "/admin/inventory", permissions: ["inventory.read"] },
    { label: "Confirm stock & units", href: "/admin/stock-review", permissions: ["inventory.adjust", "catalog.write"], requireAll: true, advanced: true },
    { label: "Import stock", href: "/admin/imports", permissions: ["inventory.adjust"], advanced: true },
  ] },
  { id: "customers", label: "Customers", items: [
    { label: "Customers", href: "/admin/customers", permissions: ["customers.read"] },
    { label: "Member applications", href: "/admin/loyalty", permissions: ["loyalty.manage"], advanced: true },
  ] },
  { id: "settings", label: "Settings", items: [
    { label: "Shop details", href: "/admin/settings", permissions: ["settings.manage"] },
    { label: "Payment methods", href: "/admin/payments", permissions: ["settings.manage"] },
    { label: "Website text", href: "/admin/content", permissions: ["content.manage"] },
    { label: "Shop policies", href: "/admin/policies", permissions: ["content.manage"], advanced: true },
    { label: "Activity log", href: "/admin/audit", permissions: ["audit.read"], advanced: true },
    // Only owners and admins hold audit.read; the page itself also checks the role.
    { label: "Admin logins", href: "/admin/admins", permissions: ["audit.read"] },
  ] },
];

export function visibleAdminMenu(permissions: ReadonlySet<string>): AdminMenuGroup[] {
  return adminMenu.map((group) => ({ ...group, items: group.items.filter((item) =>
    item.requireAll ? item.permissions.every((key) => permissions.has(key)) : item.permissions.some((key) => permissions.has(key)),
  ) })).filter((group) => group.items.length > 0);
}

export function activeAdminItem(pathname: string, groups: AdminMenuGroup[]) {
  return groups.flatMap((group) => group.items.map((item) => ({ group, item })))
    .filter(({ item }) => pathname === item.href || item.href !== "/admin" && pathname.startsWith(`${item.href}/`))
    .sort((a, b) => b.item.href.length - a.item.href.length)[0];
}
