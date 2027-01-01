import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({
  admin: vi.fn(), audit: vi.fn(), rate: vi.fn(), products: vi.fn(), transaction: vi.fn(),
  tx: { product: { findMany: vi.fn(), updateMany: vi.fn() }, productVariant: { updateMany: vi.fn() }, priceHistory: { createMany: vi.fn() } },
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/features/admin/auth/authorization", () => ({ requireAdmin: mocks.admin }));
vi.mock("@/features/admin/audit", () => ({ writeAudit: mocks.audit }));
vi.mock("@/lib/security/admin-rate-limit", () => ({ assertPersistentRateLimit: mocks.rate }));
vi.mock("@/lib/env", () => ({ getEnv: () => ({ AUTH_SECRET: "test-only-secret-for-signed-price-preview" }) }));
vi.mock("@/lib/db/client", () => ({ db: { product: { findMany: mocks.products }, $transaction: mocks.transaction } }));
import { confirmRetailImportAction, previewRetailImportAction } from "@/features/admin/price-import-actions";
import { revalidatePath } from "next/cache";

const csv = "sku,retail_price_lkr\nOIL-1,1200";
const product = { id: "p1", sku: "OIL-1", slug: "oil", name: "Oil", standardPriceMinor: 100000n, loyaltyPriceMinor: null, updatedAt: new Date("2026-11-28T00:00:00Z"), variants: [] };
function form(token?: string, content = csv) {
  const value = new FormData(); value.set("csv", content);
  if (token) { value.set("token", token); value.set("reason", "Reviewed retail revision"); value.set("confirmed", "on"); }
  return value;
}
beforeEach(() => {
  vi.resetAllMocks(); mocks.admin.mockResolvedValue({ id: "owner1" });
  mocks.products.mockResolvedValue([product]); mocks.tx.product.findMany.mockResolvedValue([product]);
  mocks.tx.product.updateMany.mockResolvedValue({ count: 1 });
  mocks.transaction.mockImplementation(async (callback) => callback(mocks.tx));
});

describe("authorized and signed retail batch confirmation", () => {
  it("previews without writes, then applies the reviewed batch with price history and an audit", async () => {
    const preview = await previewRetailImportAction({}, form());
    expect(preview.rows).toHaveLength(1); expect(mocks.tx.product.updateMany).not.toHaveBeenCalled();
    const result = await confirmRetailImportAction({}, form(preview.token));
    expect(result.message).toMatch(/1 retail/);
    expect(mocks.admin).toHaveBeenCalledWith("catalog.write");
    expect(mocks.tx.product.updateMany).toHaveBeenCalledWith(expect.objectContaining({ data: { standardPriceMinor: 120000n } }));
    expect(mocks.tx.priceHistory.createMany).toHaveBeenCalledOnce(); expect(mocks.audit).toHaveBeenCalledOnce();
    expect(mocks.transaction).toHaveBeenCalledWith(expect.any(Function), expect.objectContaining({ isolationLevel: "Serializable" }));
    for (const locale of ["en", "si", "ta"]) expect(revalidatePath).toHaveBeenCalledWith(`/${locale}`, "layout");
  });
  it("blocks unauthorized administrators before reading or modifying catalogue data", async () => {
    mocks.admin.mockRejectedValue(new Error("Forbidden"));
    expect((await previewRetailImportAction({}, form())).error).toBeTruthy();
    expect(mocks.products).not.toHaveBeenCalled(); expect(mocks.transaction).not.toHaveBeenCalled();
  });
  it("rejects changed CSV and product versions without writes", async () => {
    const preview = await previewRetailImportAction({}, form());
    expect((await confirmRetailImportAction({}, form(preview.token, csv.replace("1200", "1")))).error).toMatch(/changed/);
    mocks.tx.product.findMany.mockResolvedValue([{ ...product, updatedAt: new Date("2026-11-28T00:01:00Z") }]);
    expect((await confirmRetailImportAction({}, form(preview.token))).error).toMatch(/changed/);
    expect(mocks.tx.product.updateMany).not.toHaveBeenCalled();
  });
  it("rejects forged previews and previews created by another administrator", async () => {
    const preview = await previewRetailImportAction({}, form());
    expect((await confirmRetailImportAction({}, form(`${preview.token}x`))).error).toMatch(/invalid/);
    mocks.admin.mockResolvedValue({ id: "owner2" });
    expect((await confirmRetailImportAction({}, form(preview.token))).error).toMatch(/administrator/);
    expect(mocks.tx.product.updateMany).not.toHaveBeenCalled();
  });
});
