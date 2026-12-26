import { randomBytes, randomUUID } from "node:crypto";
import "dotenv/config";
import { unlink } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

import { PrismaPg } from "@prisma/adapter-pg";
import { expect as baseExpect, test } from "@playwright/test";
import { hash } from "bcryptjs";

import { PrismaClient } from "../../src/generated/prisma/client";

const expect = baseExpect.configure({ timeout: 15_000 });
const connectionString = process.env.DATABASE_URL!;
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
const suffix = randomUUID().slice(0, 8);
const email = `e2e-admin-${suffix}@local.invalid`;
const password = randomBytes(24).toString("base64url");
let sku = "";
const slug = `managed-test-oil-${suffix}`;
let userId: string;
let categoryId: string;

test.beforeAll(async () => {
  const owner = await db.role.findUniqueOrThrow({ where: { key: "owner" } });
  const user = await db.user.create({ data: { name: "E2E Owner", email, passwordHash: await hash(password, 4), roles: { create: { roleId: owner.id } } } });
  userId = user.id;
});

test.afterAll(async () => {
  const products = await db.product.findMany({ where: { slug: { startsWith: slug } }, include: { images: true, variants: { include: { inventory: true } } } });
  for (const product of products) {
    const inventoryIds = product.variants.flatMap((variant) => variant.inventory?.id ? [variant.inventory.id] : []);
    await db.cartItem.deleteMany({ where: { productId: product.id } });
    await db.inventoryAdjustment.deleteMany({ where: { inventoryId: { in: inventoryIds } } });
    for (const image of product.images) {
      if (image.storageKey.startsWith(`local/products/${product.id}/`)) await unlink(path.join(process.cwd(), "public/uploads", image.storageKey.slice(6))).catch(() => undefined);
    }
    await db.product.delete({ where: { id: product.id } });
  }
  if (categoryId) await db.category.delete({ where: { id: categoryId } });
  if (userId) await db.auditLog.deleteMany({ where: { actorId: userId } });
  if (userId) await db.user.delete({ where: { id: userId } }).catch(() => undefined);
  await db.$disconnect();
});

test("admin authentication and product-to-storefront workflow", async ({ page }) => {
  test.setTimeout(180_000);
  page.setDefaultTimeout(15_000);
  const productName = `Managed Test Oil ${suffix}`;
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/admin\/login/);
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in securely" }).click();
  await expect(page).toHaveURL(/\/admin$/);

  await test.step("Create a category through the admin form", async () => {
    await page.goto("/admin/categories");
    const create = page.locator(".admin-management-grid > .admin-form-card");
    await create.locator('input[name="name"]').fill(`QA Category ${suffix}`);
    await create.getByLabel("Status").selectOption("ACTIVE");
    await create.getByRole("button", { name: "Create category" }).click();
    await expect(page).toHaveURL(/saved=1/);
    const category = await db.category.findUniqueOrThrow({ where: { slug: `qa-category-${suffix}` } });
    categoryId = category.id;
  });

  await test.step("Create a draft using only the three required fields", async () => {
    await page.goto("/admin/products/new");
    await page.getByRole("button", { name: "Create draft product" }).click();
    expect(await page.locator('input[name="name"]').evaluate((input) => (input as HTMLInputElement).validity.valueMissing)).toBe(true);
    expect(await db.product.count({ where: { slug } })).toBe(0);
    await page.getByLabel("Product name").fill(productName);
    await page.getByLabel("Category", { exact: false }).selectOption(categoryId);
    await page.getByLabel("Retail price (LKR)").fill("1250.50");
    await page.getByRole("button", { name: "Create draft product" }).click();
    await expect(page).toHaveURL(/\/admin\/products\/(?!new)[^?]+\?saved=1/);
    const created = await db.product.findUniqueOrThrow({ where: { slug }, include: { variants: { include: { inventory: true } } } });
    sku = created.sku;
    expect(sku).toMatch(/^OM-/);
    expect(created.status).toBe("DRAFT");
    expect(created.variants[0].sku).toBe(`${sku}-DEFAULT`);
    expect(created.variants[0].inventory?.quantityOnHand.toString()).toBe("0");
    expect(await db.priceHistory.count({ where: { productId: created.id } })).toBe(1);
    const preview = await page.context().newPage();
    await preview.goto(`/en/products/${slug}`);
    await expect(preview.getByRole("heading", { name: "Product not found" })).toBeVisible();
    await expect(preview.getByRole("button", { name: "Add to cart", exact: true })).toHaveCount(0);
    await preview.close();
  });

  await test.step("Upload exact product photos and save product content", async () => {
    const image = await sharp({ create: { width: 480, height: 480, channels: 3, background: "#ae3430" } }).png().toBuffer();
    await page.getByLabel("Choose photos").setInputFiles([{ name: "front.png", mimeType: "image/png", buffer: image }, { name: "back.png", mimeType: "image/png", buffer: image }]);
    await page.getByRole("button", { name: "Upload and optimize photos" }).click();
    await expect(page).toHaveURL(/images=uploaded&count=2/);
    const stored = await db.product.findUniqueOrThrow({ where: { slug }, include: { images: { orderBy: { sortOrder: "asc" } } } });
    expect(stored.images).toHaveLength(2);
    expect(stored.images[0].primary).toBe(true);
    await page.screenshot({ path: test.info().outputPath("product-photos-saved.png"), fullPage: true, caret: "initial" });
    expect((await page.request.get(stored.images[0].url)).status()).toBe(200);
    await page.getByText("Description & specifications (optional)", { exact: true }).click();
    await page.getByLabel("Short description", { exact: true }).fill("Verified QA product for the complete catalogue workflow.");
    await page.getByLabel("Full description").fill("Exact pack, selling price and stock are maintained in the admin catalogue.");
    await page.getByLabel("Volume / pack size").fill("1 L");
    await page.getByRole("button", { name: "Save product", exact: true }).click();
    await expect(page).toHaveURL(/saved=1/);
  });

  await test.step("Receive stock and publish the saved draft", async () => {
    await page.goto("/admin/inventory");
    const stockRecord = page.locator("details.admin-disclosure", { hasText: `${sku}-DEFAULT` });
    await stockRecord.locator("summary").click();
    await stockRecord.locator('input[name="quantityDelta"]').fill("5");
    await stockRecord.locator('select[name="type"]').selectOption("RECEIPT");
    await stockRecord.locator('input[name="reason"]').fill("Automated receiving verification");
    await stockRecord.getByRole("button", { name: "Save stock change" }).click();
    await expect(page).toHaveURL(/adjusted=1/);
    const record = await db.product.findUniqueOrThrow({ where: { slug }, include: { variants: { include: { inventory: true } } } });
    expect(record.variants[0].inventory?.quantityOnHand.toString()).toBe("5");
    await page.goto(`/admin/products/${record.id}`);
    await page.getByText("Product settings & identifiers (optional)", { exact: true }).click();
    await page.getByLabel("Publication").selectOption("ACTIVE");
    await page.getByRole("button", { name: "Save product", exact: true }).click();
    await expect(page).toHaveURL(/saved=1/);
  });

  await test.step("Find the new product on the storefront and add it to the cart", async () => {
    await page.goto(`/en/products/${slug}`);
    await expect(page.getByRole("heading", { name: productName, exact: true })).toBeVisible();
    await expect(page.getByText(/LKR\s*1,250\.50/).first()).toBeVisible();
    await expect(page.locator(".product-gallery-active-image")).toBeVisible();
    await page.screenshot({ path: test.info().outputPath("published-product.png"), fullPage: true, caret: "initial" });
    await page.getByRole("button", { name: "Add to cart", exact: true }).first().click();
    await expect(page.getByRole("dialog", { name: "Shopping cart" }).getByText(/LKR\s*1,250\.50/).first()).toBeVisible();
    expect(await db.cartItem.count({ where: { product: { slug } } })).toBe(1);
  });

  await test.step("Change the retail price and verify the existing cart updates", async () => {
    await page.goto(`/admin/products?q=${encodeURIComponent(sku)}`);
    const row = page.locator("tr", { hasText: sku });
    await row.locator("details.admin-price-editor summary").click();
    await row.getByLabel("Retail price (LKR)").fill("1450.50");
    await row.getByLabel("Reason").fill("E2E active-cart price propagation");
    await row.getByRole("button", { name: "Save price" }).click();
    await expect(row).toContainText("1,450.50");
    await page.goto(`/en/products/${slug}`);
    await expect(page.getByText(/LKR\s*1,450\.50/).first()).toBeVisible();
    await page.getByRole("button", { name: /Cart with 1 item/ }).click();
    await expect(page.getByRole("dialog", { name: "Shopping cart" }).getByText(/LKR\s*1,450\.50/).first()).toBeVisible();
  });

  await test.step("Archive the product and remove it from the storefront", async () => {
    await page.goto(`/admin/products?q=${encodeURIComponent(sku)}`);
    await page.locator("tr", { hasText: sku }).getByRole("button", { name: "Archive" }).click();
    await expect(page).toHaveURL(/updated=1/);
    await page.goto(`/en/products/${slug}`);
    await expect(page.getByRole("heading", { name: "Product not found" })).toBeVisible();
  });

  await test.step("Recover from a duplicate identifier without losing entered fields", async () => {
    await page.goto("/admin/products/new");
    await page.getByLabel("Product name").fill(productName);
    await page.getByLabel("Category", { exact: false }).selectOption(categoryId);
    await page.getByLabel("Retail price (LKR)").fill("1250.50");
    await page.getByText("Product settings & identifiers (optional)", { exact: true }).click();
    await page.getByLabel("SKU (optional)").fill(sku);
    await page.getByRole("button", { name: "Create draft product" }).click();
    await expect(page.locator(".admin-editor-form").getByRole("alert")).toContainText("already in use");
    await expect(page.getByLabel("Product name")).toHaveValue(productName);
    await expect(page.getByLabel("Retail price (LKR)")).toHaveValue("1250.50");
    await page.getByLabel("SKU (optional)").fill("");
    await page.getByRole("button", { name: "Create draft product" }).click();
    await expect(page).toHaveURL(/\/admin\/products\/(?!new)[^?]+\?saved=1/);
    const duplicate = await db.product.findFirstOrThrow({ where: { name: productName, status: "DRAFT" } });
    expect(duplicate.slug).toMatch(new RegExp(`^${slug}-[a-f0-9]{8}$`));
    expect(duplicate.sku).not.toBe(sku);
  });
});

test("admin workspace has no horizontal overflow at representative widths", async ({ page }, testInfo) => {
  test.setTimeout(90_000);
  page.setDefaultTimeout(15_000);
  await page.goto("/admin/login");
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in securely" }).click();
  await expect(page).toHaveURL(/\/admin$/);
  for (const width of [320, 390, 768, 1024, 1536]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/admin/products/new");
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow, `admin overflow at ${width}px`).toBeLessThanOrEqual(1);
    await page.setViewportSize({ width, height: 300 });
    if (width <= 760) {
      await page.locator(".admin-mobile-menu > summary").click();
      const menu = page.locator(".admin-mobile-menu > div");
      await menu.evaluate((element) => { element.scrollTop = element.scrollHeight; });
      expect(await menu.evaluate((element) => element.scrollTop)).toBeGreaterThan(0);
      await expect(page.getByRole("navigation", { name: "Mobile admin navigation" }).getByRole("link", { name: "Settings", exact: true })).toBeInViewport();
      await page.keyboard.press("Escape");
      await expect(menu).not.toBeVisible();
    } else {
      const nav = page.getByRole("navigation", { name: "Admin navigation", exact: true });
      await nav.evaluate((element) => { element.scrollTop = element.scrollHeight; });
      expect(await nav.evaluate((element) => element.scrollTop)).toBeGreaterThan(0);
      await expect(nav.getByRole("link", { name: "Settings", exact: true })).toBeInViewport();
    }
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/admin/categories");
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1);
  }
  if (testInfo.project.name === "chromium") {
    await page.setViewportSize({ width: 1536, height: 1024 });
    await page.goto("/admin");
    await page.screenshot({ path: testInfo.outputPath("admin-overview.png") });
    await page.goto("/admin/products");
    await page.screenshot({ path: testInfo.outputPath("admin-catalog.png") });
  }
});
