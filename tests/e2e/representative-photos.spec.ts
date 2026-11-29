import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";

const inventory = JSON.parse(readFileSync("prisma/data/inventory-products.json", "utf8")) as Array<{ sku: string; slug: string }>;

test("representative photos are labelled on product pages and excluded from exact-product structured images", async ({ page }) => {
  for (const sku of ["INV-566B4AD5A8", "INV-0E93287FF4", "INV-B0F1EC4BF2", "INV-152A5E6E48"]) {
    const product = inventory.find(product => product.sku === sku)!;
    await page.goto(`/en/products/${product.slug}`, { waitUntil: "domcontentloaded" });
    const photo = page.locator(".product-gallery-active-image");
    await expect(photo).toHaveAttribute("src", /\/images\/products\/representative\//);
    await expect.poll(() => photo.evaluate(image => (image as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
    const note = page.locator(".representative-photo-note");
    await expect(note).toContainText("Representative photo");
    await expect(note).toContainText("exact item may differ");
    await expect(note.getByRole("link", { name: "Photo credits" })).toHaveAttribute("href", "/en/photo-credits");
    const json = await page.locator('script[type="application/ld+json"]').allTextContents();
    const productData = json.map(text => JSON.parse(text)).find(data => data["@type"] === "Product");
    expect(productData.image).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
  }
});

test("catalogue cards label representative photos and the credit page supplies source and licence links", async ({ page }) => {
  await page.goto("/en/products?brand=fuji&q=C-206");
  const cards = page.locator(".discovery-product-card");
  await expect(cards).toHaveCount(1);
  await expect(cards.locator(".representative-photo-badge")).toHaveText("Representative photo");
  await page.goto("/en/photo-credits");
  await expect(page.getByRole("heading", { level: 1, name: "Photo credits" })).toBeVisible();
  expect(await page.getByRole("link", { name: "Original photograph and attribution" }).count()).toBeGreaterThan(10);
  expect(await page.getByRole("link", { name: /CC BY/ }).count()).toBeGreaterThan(0);
});

test("new exact retailer matches remain distinct from representative photos", async ({ page }) => {
  for (const sku of ["INV-B1E1348722", "INV-E4089C6636"]) {
    const product = inventory.find(product => product.sku === sku)!;
    await page.goto(`/en/products/${product.slug}`);
    const photo = page.locator(".product-gallery-active-image");
    await expect(photo).toHaveAttribute("src", /\/verified-retail\//);
    await expect.poll(() => photo.evaluate(image => (image as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
    await expect(page.locator(".representative-photo-note")).toHaveCount(0);
  }
});
