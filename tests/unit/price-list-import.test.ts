// @vitest-environment node
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { readFile, readdir } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";

const state = vi.hoisted(() => ({ client: null as unknown as PrismaClient, admin: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/db/client", () => ({ get db() { return state.client; } }));
vi.mock("@/features/admin/auth/authorization", () => ({ requireAdmin: state.admin }));
vi.mock("@/lib/security/admin-rate-limit", () => ({ assertPersistentRateLimit: vi.fn(), RateLimitError: class extends Error {} }));
vi.mock("@/lib/env", () => ({ getEnv: () => ({ AUTH_SECRET: "isolated-price-list-test-only-secret" }) }));
import { importPriceList, previewPriceList } from "@/features/admin/price-list-actions";
import { getPublicStockList } from "@/features/catalog/stock-list-query";

let engine: PGlite, server: PGLiteSocketServer;
beforeAll(async () => {
  engine = await PGlite.create();
  for (const name of (await readdir("prisma/migrations", { withFileTypes: true })).filter((item) => item.isDirectory()).map((item) => item.name).sort()) await engine.exec(await readFile(`prisma/migrations/${name}/migration.sql`, "utf8"));
  server = new PGLiteSocketServer({ db: engine, host: "127.0.0.1", port: 55459 });
  await server.start();
  state.client = new PrismaClient({ adapter: new PrismaPg({ connectionString: "postgresql://qa:qa@127.0.0.1:55459/qa", max: 1 }) });
  state.admin.mockResolvedValue({ id: "importer" });
  await state.client.user.create({ data: { id: "importer", email: "importer@example.test" } });
  for (const slug of ["engine-oils", "diesel-engine-oils", "motorcycle-oils", "transmission-fluids", "gear-oils", "brake-fluids", "greases-lubricants"]) await state.client.category.create({ data: { slug, name: slug, status: "ACTIVE" } });
}, 30000);
afterAll(async () => { await state.client?.$disconnect(); await server?.stop(); await engine?.close(); });

const form = (list: string, brand: string, extra: Record<string, string> = {}) => { const data = new FormData(); for (const [key, value] of Object.entries({ list, brand, date: "2026-05-08", vat: "on", ...extra })) data.set(key, value); return data; };
async function run(list: string, brand: string, change: Record<number, string> = {}) {
  const preview = await previewPriceList({}, form(list, brand));
  expect(preview.error).toBeUndefined();
  const choices = JSON.stringify(preview.rows!.map((row, index) => [change[index] ?? row.match ?? "new", row.category]));
  return { preview, result: await importPriceList({}, form(list, brand, { token: preview.token!, choices })) };
}

it("imports a whole brand, keeps the shop's own products as they are and never doubles up", async () => {
  const mobil = await readFile("tests/fixtures/mobil-price-list-2026-05-08.csv", "utf8");
  const category = await state.client.category.findUniqueOrThrow({ where: { slug: "motorcycle-oils" } });
  const brand = await state.client.brand.create({ data: { slug: "mobil", name: "Mobil", status: "ACTIVE", showPrices: true } });
  const own = await state.client.product.create({ data: { sku: "INV-1", slug: "own", name: "Mobil Super 4T 20W50 1 L", brandId: brand.id, categoryId: category.id, standardPriceMinor: 250000n, status: "ACTIVE", technicalSpecs: { "Stock unit": "can" }, variants: { create: { sku: "INV-1-V", name: "Default", inventory: { create: { quantityOnHand: 4 } } } } } });
  const { preview, result } = await run(mobil, "Mobil");
  expect(preview.rows).toHaveLength(83);
  expect(result.message).toContain("82 products added. 1 product already");
  expect(await state.client.product.count()).toBe(83);
  expect(await state.client.product.findUniqueOrThrow({ where: { id: own.id }, include: { variants: { include: { inventory: true } } } })).toMatchObject({ name: "Mobil Super 4T 20W50 1 L", standardPriceMinor: 250000n, technicalSpecs: { "Stock unit": "can", "API grade": "SN/JASO MA2" } });
  const shown = await getPublicStockList("en");
  expect(shown).toHaveLength(83);
  expect(shown.find((row) => row.name === "Mobil 1 0W-40 (4 L)")).toMatchObject({ priceMinor: "4514000", quantity: null, availability: "confirm" });
  const again = await run(mobil, "mobil");
  expect(again.result.message).toContain("0 products added. 83 products already");
  expect(await state.client.product.count()).toBe(83);
  expect(await state.client.sourceCatalogueItem.count()).toBe(83);
}, 60000);

it("creates a new brand, hides products without a price and honours skip", async () => {
  const { preview, result } = await run("Product,Pack,Price\nGEAR OILS,,\nGear oil 90,1 L,1200\nGear oil 140,1 L,\nGear oil 250,1 L,900", "New Brand", { 2: "skip" });
  expect(preview.sections).toEqual(["GEAR OILS"]);
  expect(preview.newBrands).toEqual(["New Brand"]);
  expect(result.message).toContain("2 products added. 1 product skipped. 1 product without a price");
  expect((await state.client.product.findMany({ where: { brand: { slug: "new-brand" } }, orderBy: { name: "asc" } })).map((item) => [item.name, item.status])).toEqual([["New Brand Gear oil 140 (1 L)", "INACTIVE"], ["New Brand Gear oil 90 (1 L)", "ACTIVE"]]);
});

it("saves nothing when the check is forged, changed, incomplete or not allowed", async () => {
  const list = "Product,Price\nMystery thing,100", preview = await previewPriceList({}, form(list, "Other")), before = await state.client.product.count();
  const attempt = (extra: Record<string, string>, text = list, choice = ["new", "gear-oils"]) => importPriceList({}, form(text, "Other", { token: preview.token!, choices: JSON.stringify([choice]), ...extra }));
  expect((await attempt({ token: `${preview.token}x` })).error).toContain("Check the list again");
  expect((await attempt({}, "Product,Price\nMystery thing,1")).error).toContain("changed");
  expect((await attempt({}, list, ["new", ""])).error).toContain("Choose a category");
  expect((await attempt({}, list, ["someone-elses-product", ""])).error).toContain("Choose what to do");
  expect((await attempt({ choices: "[]" })).error).toContain("Check the list again");
  state.admin.mockRejectedValueOnce(new Error("denied"));
  expect((await attempt({})).error).toBeTruthy();
  expect(await state.client.product.count()).toBe(before);
});
