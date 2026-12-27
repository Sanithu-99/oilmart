import { beforeEach, describe, expect, it, vi } from "vitest";

const { findMany } = vi.hoisted(() => ({ findMany: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/db/client", () => ({ db: { product: { findMany } } }));
import { getPublicStockList } from "@/features/catalog/stock-list-query";
import { normalizeGradeSpecifications } from "@/lib/catalog/grades";

const importedAt = new Date("2026-12-08T12:00:00Z");
function product(overrides: Record<string, unknown> = {}) {
  return {
    id: "p1", sku: "TEST-OIL", name: "Engine Oil 1L", standardPriceMinor: 240000n, unitOfSale: "BOTTLE",
    technicalSpecs: { "Stock unit": "Botls" }, translations: [], brand: { name: "Mobil", showPrices: true },
    category: { name: "Engine Oils", translations: [] },
    variants: [{ sku: "TEST-1L", name: "Default", priceOverrideMinor: null, minQuantity: "1", inventory: { quantityOnHand: "10.5", quantityReserved: "2", updatedAt: importedAt } }],
    ...overrides,
  };
}
beforeEach(() => findMany.mockReset());

describe("live customer inventory query", () => {
  it("excludes legacy accounting and empty-container entries from the customer list", async () => {
    findMany.mockResolvedValue([product(), product({ name: "Paybel" }), product({ name: "Empty Bottle 1Lt" })]);
    expect(await getPublicStockList("en")).toHaveLength(1);
  });
  it("keeps review metadata out of public product specifications", () => {
    expect(normalizeGradeSpecifications({ Grade: "DOT4", "Stock unit": "L", "Stock confirmation required": true, "Stock review timestamp": importedAt.toISOString() })).toEqual({ Grade: "DOT 4", "Stock unit": "L" });
  });
  it("reads active products and variants and subtracts reserved stock", async () => {
    findMany.mockResolvedValue([product()]);
    const rows = await getPublicStockList("en");
    expect(findMany.mock.calls[0][0]).toMatchObject({ where: { status: "ACTIVE" }, include: { variants: { where: { active: true } } } });
    expect(rows[0]).toMatchObject({ quantity: "8.5", priceMinor: "240000", availability: "available", unit: "bottles", brand: "Mobil" });
  });
  it("shows dashboard price and quantity changes on the next read", async () => {
    findMany.mockResolvedValueOnce([product()]).mockResolvedValueOnce([product({ standardPriceMinor: 310000n, variants: [{ sku: "TEST-1L", name: "Default", priceOverrideMinor: 320000n, minQuantity: "1", inventory: { quantityOnHand: "2", quantityReserved: "2", updatedAt: importedAt } }] })]);
    expect((await getPublicStockList("en"))[0].priceMinor).toBe("240000");
    expect((await getPublicStockList("en"))[0]).toMatchObject({ quantity: "0", priceMinor: "320000", availability: "unavailable" });
  });
  it("holds ambiguous stock until a dashboard adjustment and preserves an explicit unpriced variant", async () => {
    const specs = { "Stock confirmation required": true, "Stock review timestamp": importedAt.toISOString() };
    findMany.mockResolvedValue([product({ technicalSpecs: specs })]);
    expect((await getPublicStockList("en"))[0]).toMatchObject({ quantity: null, availability: "confirm" });
    findMany.mockResolvedValue([product({ technicalSpecs: specs, variants: [{ sku: "TEST-1L", name: "Default", minQuantity: "1", priceOverrideMinor: 0n, inventory: { quantityOnHand: "3", quantityReserved: "0", updatedAt: new Date(importedAt.getTime() + 1000) } }] })]);
    expect((await getPublicStockList("en"))[0]).toMatchObject({ quantity: "3", availability: "available", priceMinor: null });
  });
  it("keeps different packs separate and handles missing inventory without claiming availability", async () => {
    const base = product();
    findMany.mockResolvedValue([product({ variants: [{ ...base.variants[0], name: "1 L" }, { ...base.variants[0], sku: "TEST-4L", name: "4 L", priceOverrideMinor: 890000n, inventory: null }] })]);
    const rows = await getPublicStockList("en");
    expect(rows).toHaveLength(2);
    expect(rows[0].name).toContain("1 L");
    expect(rows[1]).toMatchObject({ id: "TEST-4L", priceMinor: "890000", availability: "confirm", quantity: null });
  });
});
