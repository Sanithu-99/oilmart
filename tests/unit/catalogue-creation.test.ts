import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  admin: vi.fn(), audit: vi.fn(), transaction: vi.fn(),
  tx: {
    product: { findUnique: vi.fn(), findUniqueOrThrow: vi.fn(), updateMany: vi.fn(), create: vi.fn(), update: vi.fn() },
    category: { findUnique: vi.fn(), create: vi.fn(), update: vi.fn() },
    slugRedirect: { findUnique: vi.fn(), upsert: vi.fn() },
    productVariant: { create: vi.fn(), findFirst: vi.fn(), findMany: vi.fn(), update: vi.fn() },
    inventory: { create: vi.fn() }, looseOilConfig: { deleteMany: vi.fn() },
    priceHistory: { create: vi.fn() },
  },
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn(), refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: (path: string) => { throw new Error(`Redirect: ${path}`); }, unstable_rethrow: (error: unknown) => { if (error instanceof Error && error.message.startsWith("Redirect:")) throw error; } }));
vi.mock("@/features/admin/auth/authorization", () => ({ requireAdmin: mocks.admin }));
vi.mock("@/features/admin/audit", () => ({ writeAudit: mocks.audit }));
vi.mock("@/lib/db/client", () => ({ db: { $transaction: mocks.transaction } }));
vi.mock("@/features/admin/product-photos", () => ({ addProductPhoto: vi.fn() }));
import { saveCategoryAction, saveProductAction, saveProductFormAction, updateProductPriceAction } from "@/features/admin/catalog-actions";

const form = (values: Record<string, string>) => {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) data.set(key, value);
  return data;
};
const productFields = { name: "Mobil Super 1 L", categoryId: "oils", standardPrice: "100", status: "DRAFT", type: "STANDARD", unitOfSale: "BOTTLE" };

beforeEach(() => {
  vi.resetAllMocks();
  mocks.admin.mockResolvedValue({ id: "owner" });
  mocks.transaction.mockImplementation(async (callback) => callback(mocks.tx));
  mocks.tx.product.create.mockImplementation(async ({ data }) => ({ id: "product", ...data }));
  mocks.tx.product.update.mockImplementation(async ({ data }) => ({ id: "product", ...data }));
  mocks.tx.category.create.mockImplementation(async ({ data }) => ({ id: "category", ...data }));
  mocks.tx.category.update.mockImplementation(async ({ data }) => ({ id: "category", ...data }));
  mocks.tx.productVariant.create.mockResolvedValue({ id: "variant" });
  mocks.tx.productVariant.findMany.mockResolvedValue([]);
});

describe("simplified catalogue creation", () => {
  it("creates a product and default variant without asking for a SKU or slug", async () => {
    await expect(saveProductAction(form(productFields))).rejects.toThrow("Redirect: /admin/products/product?saved=1");
    const data = mocks.tx.product.create.mock.calls[0][0].data;
    expect(data).toMatchObject({ slug: "mobil-super-1-l", standardPriceMinor: 10000n, status: "DRAFT" });
    expect(data.sku).toMatch(/^OM-/);
    expect(mocks.tx.productVariant.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ sku: `${data.sku}-DEFAULT` }) }));
    expect(mocks.admin).toHaveBeenCalledWith("catalog.write");
  });

  it("keeps existing identifiers when editing a name with blank automatic fields", async () => {
    mocks.tx.product.findUnique.mockResolvedValue({ id: "product", slug: "original-url", sku: "ORIGINAL-SKU", standardPriceMinor: 10000n, loyaltyPriceMinor: null });
    await expect(saveProductAction(form({ ...productFields, id: "product", name: "Updated product" }))).rejects.toThrow("Redirect:");
    expect(mocks.tx.product.update).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ slug: "original-url", sku: "ORIGINAL-SKU", name: "Updated product" }) }));
    expect(mocks.tx.priceHistory.create).not.toHaveBeenCalled();
  });

  it("saves retail to the single active pack so its old override cannot mask an admin update", async () => {
    mocks.tx.product.findUnique.mockResolvedValue({ id: "product", slug: "oil", sku: "OIL", standardPriceMinor: 10000n, loyaltyPriceMinor: null });
    mocks.tx.productVariant.findMany.mockResolvedValue([{ id: "pack", priceOverrideMinor: 9000n, loyaltyPriceMinor: null }]);
    await expect(saveProductAction(form({ ...productFields, id: "product", standardPrice: "120", priceReason: "Owner price revision" }))).rejects.toThrow("Redirect:");
    expect(mocks.tx.productVariant.update).toHaveBeenCalledWith(expect.objectContaining({ where: { id: "pack" }, data: expect.objectContaining({ priceOverrideMinor: 12000n }) }));
    expect(mocks.tx.priceHistory.create).toHaveBeenCalledOnce();
    expect(mocks.audit).toHaveBeenCalledWith(expect.anything(), expect.anything(), expect.objectContaining({ metadata: { syncedVariant: { id: "pack", beforeRetailMinor: "9000", afterRetailMinor: "12000" } } }));
  });

  it("requires a reason when correcting an override even if the base retail price stays the same", async () => {
    mocks.tx.product.findUnique.mockResolvedValue({ id: "product", slug: "oil", sku: "OIL", standardPriceMinor: 10000n, loyaltyPriceMinor: null });
    mocks.tx.productVariant.findMany.mockResolvedValue([{ id: "pack", priceOverrideMinor: 9000n, loyaltyPriceMinor: null }]);
    await expect(saveProductAction(form({ ...productFields, id: "product" }))).rejects.toThrow("A reason is required");
  });

  it("preserves individually priced packs when a product has multiple active variants", async () => {
    mocks.tx.product.findUnique.mockResolvedValue({ id: "product", slug: "oil", sku: "OIL", standardPriceMinor: 10000n, loyaltyPriceMinor: null });
    mocks.tx.productVariant.findMany.mockResolvedValue([{ id: "one-litre", priceOverrideMinor: 9000n }, { id: "four-litre", priceOverrideMinor: 30000n }]);
    await expect(saveProductAction(form({ ...productFields, id: "product", standardPrice: "120", priceReason: "Base price revision" }))).rejects.toThrow("Redirect:");
    expect(mocks.tx.productVariant.update.mock.calls[0][0].data).not.toHaveProperty("priceOverrideMinor");
  });

  it("rejects a retail reduction below a single pack's loyalty price", async () => {
    mocks.tx.product.findUnique.mockResolvedValue({ id: "product", slug: "oil", sku: "OIL", standardPriceMinor: 20000n, loyaltyPriceMinor: null });
    mocks.tx.productVariant.findMany.mockResolvedValue([{ id: "pack", priceOverrideMinor: 20000n, loyaltyPriceMinor: 15000n }]);
    const state = await saveProductFormAction({}, form({ ...productFields, id: "product", priceReason: "Price reduction" }));
    expect(state.error).toMatch(/variant loyalty price/);
    expect(mocks.tx.productVariant.update).not.toHaveBeenCalled();
  });

  it("records a quick-price correction when only the storefront variant price changes", async () => {
    const updatedAt = new Date("2027-01-01T12:00:00Z");
    mocks.tx.product.findUniqueOrThrow.mockResolvedValue({ id: "product", slug: "oil", standardPriceMinor: 10000n, loyaltyPriceMinor: null, variants: [{ id: "pack", priceOverrideMinor: 9000n, loyaltyPriceMinor: null }] });
    mocks.tx.product.updateMany.mockResolvedValue({ count: 1 });
    await updateProductPriceAction(form({ productId: "product", expectedUpdatedAt: updatedAt.toISOString(), standardPrice: "100", priceReason: "Correct old pack price" }));
    expect(mocks.tx.productVariant.update).toHaveBeenCalledWith(expect.objectContaining({ data: { priceOverrideMinor: 10000n } }));
    expect(mocks.tx.priceHistory.create).toHaveBeenCalledOnce();
    expect(mocks.audit).toHaveBeenCalledWith(expect.anything(), expect.anything(), expect.objectContaining({ metadata: expect.objectContaining({ propagatedVariantId: "pack", beforeVariantRetailMinor: "9000" }) }));
  });

  it("creates a category from its name and skips an old redirect URL", async () => {
    mocks.tx.slugRedirect.findUnique.mockResolvedValueOnce({ id: "old-url" }).mockResolvedValue(null);
    await expect(saveCategoryAction(form({ name: "Engine Oils", status: "DRAFT" }))).rejects.toThrow("Redirect: /admin/categories?saved=1");
    expect(mocks.tx.category.create.mock.calls[0][0].data.slug).toMatch(/^engine-oils-[a-f0-9]{8}$/);
  });

  it("retains a category URL when its name changes", async () => {
    mocks.tx.category.findUnique.mockResolvedValue({ id: "category", slug: "existing-url" });
    await expect(saveCategoryAction(form({ id: "category", name: "New name", status: "DRAFT" }))).rejects.toThrow("Redirect:");
    expect(mocks.tx.category.update).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ slug: "existing-url", name: "New name" }) }));
  });
});

describe("product form recovery", () => {
  it("returns a useful duplicate error instead of crashing the page", async () => {
    mocks.tx.product.create.mockRejectedValue({ code: "P2002" });
    expect((await saveProductFormAction({}, form(productFields))).error).toContain("already in use");
  });
  it("keeps successful framework redirects intact", async () => {
    await expect(saveProductFormAction({}, form(productFields))).rejects.toThrow("Redirect: /admin/products/product?saved=1");
  });
  it("returns validation failures without starting a transaction", async () => {
    expect((await saveProductFormAction({}, form({ ...productFields, categoryId: "" }))).error).toContain("required fields");
    expect(mocks.transaction).not.toHaveBeenCalled();
  });
  it("does not expose unexpected database errors to the browser", async () => {
    mocks.transaction.mockRejectedValue(new Error("Private database connection details"));
    const state = await saveProductFormAction({}, form(productFields));
    expect(state.error).toContain("could not be saved");
    expect(state.error).not.toContain("Private database");
  });
});
