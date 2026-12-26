import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ tx: { productImage: { findMany: vi.fn(), updateMany: vi.fn(), create: vi.fn() } }, store: vi.fn(), remove: vi.fn(), audit: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/features/admin/audit", () => ({ writeAudit: mocks.audit }));
vi.mock("@/lib/storage/product-images", () => ({ storeProductImage: mocks.store, removeProductImage: mocks.remove }));
vi.mock("@/lib/db/client", () => ({ db: { product: { findUniqueOrThrow: async () => ({ id: "p1", name: "Mobil 1" }) }, $transaction: (work: (tx: unknown) => unknown) => work(mocks.tx) } }));
import { addProductPhoto, photoErrorMessage } from "@/features/admin/product-photos";

const file = new File(["x"], "photo.jpg");
const saved = () => mocks.tx.productImage.create.mock.calls[0][0].data;
beforeEach(() => {
  vi.resetAllMocks();
  mocks.store.mockResolvedValue({ storageKey: "products/p1/a.webp", url: "https://store/a.webp", width: 900, height: 900 });
  mocks.remove.mockResolvedValue(undefined);
  mocks.tx.productImage.create.mockResolvedValue({ id: "new" });
});

describe("product photos", () => {
  it("replaces a bundled stock picture as the main photo", async () => {
    mocks.tx.productImage.findMany.mockResolvedValue([{ url: "/images/products/inventory/a.webp", primary: true, sortOrder: 0 }]);
    await addProductPhoto({ id: "me" }, "p1", file);
    expect(saved()).toMatchObject({ primary: true, sortOrder: 1 });
  });
  it("keeps the shop's own main photo unless asked to change it", async () => {
    mocks.tx.productImage.findMany.mockResolvedValue([{ url: "https://store/old.webp", primary: true, sortOrder: 0 }]);
    await addProductPhoto({ id: "me" }, "p1", file);
    expect(saved().primary).toBe(false);
    mocks.tx.productImage.create.mockClear();
    await addProductPhoto({ id: "me" }, "p1", file, true);
    expect(saved().primary).toBe(true);
  });
  it("removes the stored file when the record can't be saved", async () => {
    mocks.tx.productImage.findMany.mockRejectedValue(new Error("offline"));
    await expect(addProductPhoto({ id: "me" }, "p1", file)).rejects.toThrow("offline");
    expect(mocks.remove).toHaveBeenCalledWith("products/p1/a.webp");
  });
  it("does not show internal errors", () => {
    expect(photoErrorMessage(new Error("connect ECONNREFUSED 10.0.0.1"))).toBe("The photo could not be saved. Please try again.");
  });
});
