import { describe, expect, it } from "vitest";
import { activeAdminItem, adminMenu, visibleAdminMenu } from "@/lib/admin/navigation";

const owner = new Set(adminMenu.flatMap((group) => group.items.flatMap((item) => item.permissions)));

describe("familiar admin navigation", () => {
  it("keeps six main sections and groups specialist tasks where people expect them", () => {
    expect(visibleAdminMenu(owner).map((group) => group.label)).toEqual(["Home", "Orders", "Products", "Stock", "Customers", "Settings"]);
    expect(activeAdminItem("/admin/requests", adminMenu)?.group.label).toBe("Orders");
    expect(activeAdminItem("/admin/products/images", adminMenu)?.item.label).toBe("Check product photos");
    expect(activeAdminItem("/admin/imports", adminMenu)?.group.label).toBe("Stock");
    expect(activeAdminItem("/admin/loyalty", adminMenu)?.group.label).toBe("Customers");
    expect(activeAdminItem("/admin/audit", adminMenu)?.group.label).toBe("Settings");
    expect(activeAdminItem("/admin/products/new", adminMenu)?.group.label).toBe("Products");
  });
  it("hides inaccessible tasks and makes the first accessible page the section destination", () => {
    const menu = visibleAdminMenu(new Set(["admin.dashboard.read", "orders.read", "audit.read"]));
    expect(menu.map((group) => group.label)).toEqual(["Home", "Orders", "Settings"]);
    expect(menu.find((group) => group.id === "settings")?.items[0].href).toBe("/admin/audit");
    expect(menu.flatMap((group) => group.items).some((item) => item.href === "/admin/settings")).toBe(false);
  });
  it("requires both permissions before showing the stock confirmation tool", () => {
    const menu = visibleAdminMenu(new Set(["inventory.read", "inventory.adjust"]));
    expect(menu[0].items.map((item) => item.href)).not.toContain("/admin/stock-review");
    expect(visibleAdminMenu(owner).find((group) => group.id === "stock")?.items.map((item) => item.href)).toContain("/admin/stock-review");
  });
  it("keeps every existing admin destination reachable without duplicate links", () => {
    const links = adminMenu.flatMap((group) => group.items.map((item) => item.href));
    expect(new Set(links).size).toBe(links.length);
    expect(links).toEqual(expect.arrayContaining([
      "/admin", "/admin/orders", "/admin/requests", "/admin/operations", "/admin/notifications",
      "/admin/products", "/admin/categories", "/admin/brands", "/admin/promotions", "/admin/products/prices",
      "/admin/products/images", "/admin/source-data", "/admin/launch", "/admin/inventory", "/admin/stock-review",
      "/admin/imports", "/admin/customers", "/admin/loyalty", "/admin/settings", "/admin/payments",
      "/admin/content", "/admin/policies", "/admin/audit", "/admin/admins",
    ]));
    expect(activeAdminItem("/administer", adminMenu)).toBeUndefined();
  });
});
