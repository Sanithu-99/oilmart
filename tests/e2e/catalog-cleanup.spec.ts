import { expect, test } from "@playwright/test";

test("homepage shows one brand set and canonical catalogue filters", async ({ page }) => {
  await page.goto("/en");
  const brands = page.locator(".brand-filter-grid");
  await expect(brands).toBeVisible();
  const names = await brands.getByRole("button").evaluateAll(buttons => buttons.map(button => button.getAttribute("aria-label")));
  expect(names.length).toBeGreaterThan(0);
  expect(new Set(names).size).toBe(names.length);
  expect(await page.locator(".brand-marquee-group[aria-hidden=true]").count()).toBe(0);
  const grades = await page.getByRole("combobox", { name: "Preferred Viscosity / Grade" }).locator("option").allTextContents();
  expect(grades).not.toContain("DOT3"); expect(grades).not.toContain("DOT4");
  expect(new Set(grades).size).toBe(grades.length);
  const types = await page.getByRole("combobox", { name: "Catalogue section" }).first().locator("option").allTextContents();
  expect(types.some(type => /caltex|mobil|sakura|vic\s*[·-]/i.test(type))).toBe(false);
  await expect(page.locator("#reviews")).not.toContainText("2017");
  await expect(page.locator("footer").getByRole("link", { name: "Terms & Conditions" })).toHaveAttribute("href", "/en/terms");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
});

test("public policy pages contain the supplied preorder and privacy terms", async ({ page }) => {
  await page.goto("/en/terms");
  await expect(page.getByRole("heading", { level: 1, name: "Terms & Conditions" })).toBeVisible();
  await expect(page.locator("article.legal-page")).toContainText("50% deposit");
  await expect(page.locator("article.legal-page")).toContainText("10 working days");
  await page.goto("/en/privacy");
  await expect(page.getByRole("heading", { level: 1, name: "Privacy Policy" })).toBeVisible();
  await expect(page.locator("article.legal-page")).toContainText("November 2026");
  await expect(page.locator("article.legal-page")).toContainText("Statutory rights apply as the relevant provisions come into force");
});

test("a complete VIC part number finds its exact filter and dated retail price", async ({ page }) => {
  await page.goto("/en/products?brand=vic&q=C-110");
  const cards = page.locator(".discovery-product-card");
  await expect(cards).toHaveCount(1);
  await expect(cards.first().getByRole("heading")).toHaveText(/C[ -]?110\b/i);
  await expect(cards.first().locator(".discovery-price-row")).toContainText("1,870.00");
  await expect(cards.first().locator('time[datetime="2024-04-25"]')).toBeVisible();
});
