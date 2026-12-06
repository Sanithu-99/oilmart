import { expect, test } from "@playwright/test";

test("Shop clears category filters during client navigation", async ({ page }) => {
  await page.goto("/en/products?category=diesel-engine-oils");
  const results = page.locator("#catalog-grid strong");
  await expect(results).not.toHaveText("0");
  const filteredCount = Number(await results.innerText());
  await page.locator(".om-header-shop").click();
  await expect(page).toHaveURL(/\/en\/products$/);
  await expect(page.locator("#catalog-grid").getByRole("button", { name: "Clear all" })).toHaveCount(0);
  await expect.poll(async () => Number(await results.innerText())).toBeGreaterThan(filteredCount);
});

test("homepage category links lead to products and Shop restores the full range", async ({ page }) => {
  await page.goto("/en");
  const links = await page.locator(".om-range-card").evaluateAll(elements => elements.map(element => element.getAttribute("href")!));
  expect(links).toHaveLength(6);
  for (const href of links) {
    await page.goto(href);
    await expect(page.locator(".discovery-product-card").first()).toBeVisible();
    await page.locator(".om-header-shop").click();
    await expect(page).toHaveURL(/\/en\/products$/);
    await expect(page.locator("#catalog-grid").getByRole("button", { name: "Clear all" })).toHaveCount(0);
  }
});
