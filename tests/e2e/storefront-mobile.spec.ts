import { expect, test } from "@playwright/test";

test.setTimeout(120_000);

test("storefront menu dismisses for navigation, anchors, outside taps and Escape", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/en");
  await expect(page.locator('.site-header [data-theme-control="navigation"]')).toBeEnabled();
  const menu = page.locator(".site-header .mobile-menu");
  const toggle = menu.locator("summary");
  const open = async () => {
    await toggle.click();
    await expect(menu).toHaveAttribute("open", "");
  };
  const closed = async () => { await expect(menu).not.toHaveAttribute("open"); };

  await open();
  await menu.getByRole("link", { name: "Shop", exact: true }).click();
  await expect(page).toHaveURL(/\/en\/products$/);
  await closed();
  await open();
  await menu.getByRole("link", { name: "Shop", exact: true }).click();
  await closed();
  await open();
  await menu.getByRole("link", { name: "Categories", exact: true }).click();
  await expect(page).toHaveURL(/#catalog-filters$/);
  await closed();
  await open();
  await page.keyboard.press("Escape");
  await closed();
  await expect(toggle).toBeFocused();
  await open();
  await page.locator(".brand-lockup").click();
  await expect(page).toHaveURL(/\/en$/);
  await closed();
  await open();
  await menu.locator('input[name="q"]').fill("engine");
  await menu.locator('input[name="q"]').press("Enter");
  await expect(page).toHaveURL(/\/en\/products\?q=engine/);
  await closed();
});

test("menu remains reachable on short screens and closes when desktop navigation takes over", async ({ page }) => {
  await page.setViewportSize({ width: 667, height: 375 });
  await page.goto("/en");
  await expect(page.locator('.site-header [data-theme-control="navigation"]')).toBeEnabled();
  const menu = page.locator(".site-header .mobile-menu");
  await menu.locator("summary").click();
  const panel = menu.locator(".mobile-menu-panel");
  const bounds = await panel.boundingBox();
  expect(bounds).not.toBeNull();
  expect(bounds!.y).toBeGreaterThanOrEqual((await page.locator(".site-header").boundingBox())!.height);
  expect(bounds!.y + bounds!.height).toBeLessThanOrEqual(375);
  await menu.locator(".mobile-language-links a").last().click();
  await expect(page).toHaveURL(/\/ta$/);
  await expect(menu).not.toHaveAttribute("open");
  await menu.locator("summary").click();
  await page.setViewportSize({ width: 1700, height: 900 });
  await expect(menu).toBeHidden();
  await expect(menu).not.toHaveAttribute("open");
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(menu).not.toHaveAttribute("open");
});

for (const width of [320, 390, 768, 1024, 1440]) {
  test(`storefront pages fit a ${width}px screen`, async ({ page }) => {
    test.setTimeout(180_000);
    await page.setViewportSize({ width, height: 844 });
    for (const path of ["/en", "/en/products", "/en/stock-list", "/en/about", "/en/contact", "/en/checkout", "/en/login", "/si", "/ta"]) {
      const response = await page.goto(path, { waitUntil: "networkidle" });
      expect(response?.status(), path).toBeLessThan(400);
      await expect(page.locator(".site-header")).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), path).toBe(true);
      const header = await page.locator(".header-main-row").boundingBox();
      expect(header!.x + header!.width, path).toBeLessThanOrEqual(width);
    }
  });
}
