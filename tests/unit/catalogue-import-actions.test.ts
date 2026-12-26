import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({
  admin: vi.fn(), audit: vi.fn(), rate: vi.fn(), products: vi.fn(), transaction: vi.fn(),
  tx: { product: { findMany: vi.fn(), create: vi.fn(), update: vi.fn() }, brand: { upsert: vi.fn() }, category: { upsert: vi.fn() }, catalogueSource: { upsert: vi.fn() }, sourceCatalogueItem: { upsert: vi.fn() }, priceHistory: { create: vi.fn() } },
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/features/admin/auth/authorization", () => ({ requireAdmin: mocks.admin }));
vi.mock("@/features/admin/audit", () => ({ writeAudit: mocks.audit }));
vi.mock("@/lib/security/admin-rate-limit", () => ({ assertPersistentRateLimit: mocks.rate }));
vi.mock("@/lib/env", () => ({ getEnv: () => ({ AUTH_SECRET: "test-only-catalogue-import-secret" }) }));
vi.mock("@/lib/db/client", () => ({ db: { product: { findMany: mocks.products }, $transaction: mocks.transaction } }));
import { confirmCatalogueImport, previewCatalogueImport } from "@/features/admin/catalogue-import-actions";
import { catalogueHeader } from "@/features/admin/catalogue-import-rules";
const csv = `${catalogueHeader}\nTEST-4L,Test Oil,API SP,4 L,Caltex Engine Oils,1000,2026-10-26,true`;
function form(token?: string, input = csv) {
  const value = new FormData(); value.set("csv", input);
  if (token) { value.set("token", token); value.set("confirmed", "on"); }
  return value;
}
const product = { id: "p", sku: "CALTEX-TEST-4L", name: "Owner name", standardPriceMinor: 90000n, updatedAt: new Date("2026-12-26T12:00:00Z"), technicalSpecs: { "Stock unit": "bottles" }, sourceCatalogueItems: [] };
beforeEach(() => {
  vi.resetAllMocks(); mocks.admin.mockResolvedValue({ id: "owner" });
  mocks.products.mockResolvedValue([]); mocks.tx.product.findMany.mockResolvedValue([]);
  mocks.transaction.mockImplementation(async callback => callback(mocks.tx));
  for (const method of [mocks.tx.brand.upsert, mocks.tx.category.upsert, mocks.tx.catalogueSource.upsert]) method.mockResolvedValue({ id: "record" });
  mocks.tx.product.create.mockResolvedValue({ id: "new", slug: "test-oil" });
  mocks.tx.product.update.mockResolvedValue({ id: "p", slug: "owner-oil" });
});
describe("reviewed catalogue batch", () => {
  it("previews without writes then creates a pack without inventing stock", async () => {
    const preview = await previewCatalogueImport({}, form());
    expect(preview.rows?.[0].productId).toBeNull();
    expect(mocks.transaction).not.toHaveBeenCalled();
    const result = await confirmCatalogueImport({}, form(preview.token));
    expect(result.message).toContain("1 products added");
    expect(mocks.tx.product.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ standardPriceMinor: 100000n, status: "ACTIVE", variants: { create: { sku: "CALTEX-TEST-4L-PACK", name: "4 L", attributes: { "Pack size": "4 L" }, inventory: { create: {} } } } }) }));
    expect(JSON.stringify(mocks.tx.product.create.mock.calls, (_, value) => typeof value === "bigint" ? value.toString() : value)).not.toContain("quantityOnHand");
    expect(mocks.audit).toHaveBeenCalledOnce();
    expect(mocks.transaction).toHaveBeenCalledWith(expect.any(Function), expect.objectContaining({ isolationLevel: "Serializable" }));
  });
  it("enriches an exact match while preserving owner prices, stock and names", async () => {
    mocks.products.mockResolvedValue([product]); mocks.tx.product.findMany.mockResolvedValue([product]);
    const preview = await previewCatalogueImport({}, form());
    expect((await confirmCatalogueImport({}, form(preview.token))).message).toContain("1 existing");
    const update = mocks.tx.product.update.mock.calls[0][0].data;
    expect(Object.keys(update)).toEqual(["technicalSpecs"]);
    expect(update.technicalSpecs).toMatchObject({ "Stock unit": "bottles", "Material code": "TEST-4L", "Product specification": "API SP" });
    expect(mocks.tx.product.create).not.toHaveBeenCalled();
  });
  it("rejects changed input or stale matches before any mutation", async () => {
    const preview = await previewCatalogueImport({}, form());
    expect((await confirmCatalogueImport({}, form(preview.token, csv.replace("1000,", "2000,")))).error).toContain("changed");
    mocks.tx.product.findMany.mockResolvedValue([product]);
    expect((await confirmCatalogueImport({}, form(preview.token))).error).toContain("changed");
    expect(mocks.tx.brand.upsert).not.toHaveBeenCalled();
  });
  it("rejects forged, expired, unconfirmed and different-owner previews", async () => {
    const preview = await previewCatalogueImport({}, form());
    expect((await confirmCatalogueImport({}, form(`${preview.token}x`))).error).toContain("Invalid");
    const unconfirmed = form(preview.token); unconfirmed.delete("confirmed");
    expect((await confirmCatalogueImport({}, unconfirmed)).error).toContain("confirm");
    mocks.admin.mockResolvedValue({ id: "another-owner" });
    expect((await confirmCatalogueImport({}, form(preview.token))).error).toContain("another");
    mocks.admin.mockResolvedValue({ id: "owner" });
    vi.spyOn(Date, "now").mockReturnValue(Date.now() + 16 * 60_000);
    expect((await confirmCatalogueImport({}, form(preview.token))).error).toContain("expired");
    vi.restoreAllMocks();
    expect(mocks.transaction).not.toHaveBeenCalled();
  });
  it("checks write authorization before reading products", async () => {
    mocks.admin.mockRejectedValue(new Error("Forbidden"));
    expect((await previewCatalogueImport({}, form())).error).toBeTruthy();
    expect(mocks.products).not.toHaveBeenCalled();
  });
});
