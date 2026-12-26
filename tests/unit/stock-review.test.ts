import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ requireAdmin: vi.fn(), transaction: vi.fn(), revalidatePath: vi.fn(), redirect: vi.fn(), audit: vi.fn() }));
vi.mock("@/features/admin/auth/authorization", () => ({ requireAdmin: mocks.requireAdmin }));
vi.mock("@/features/admin/audit", () => ({ writeAudit: mocks.audit }));
vi.mock("@/lib/db/client", () => ({ db: { $transaction: mocks.transaction } }));
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock("next/navigation", () => ({ redirect: mocks.redirect }));
import { confirmStockReview } from "@/features/admin/stock-review-actions";

const version = "2026-12-08T12:00:00.000Z";
const inventory = { id: "stock", variantId: "variant", version: 2, quantityOnHand: "3", quantityReserved: "1", variant: { product: { id: "product", updatedAt: new Date(version), technicalSpecs: { "Stock confirmation required": true } } } };
function form(quantity = "3", unit = "cans") {
  const f = new FormData();
  for (const [key, value] of Object.entries({ inventoryId: "stock", version: "2", productVersion: version, quantity, unit })) f.set(key, value);
  return f;
}
function setup(record = inventory) {
  const tx = { inventory: { findUniqueOrThrow: vi.fn().mockResolvedValue(record), updateMany: vi.fn().mockResolvedValue({ count: 1 }) }, product: { update: vi.fn() }, productVariant: { update: vi.fn() }, inventoryAdjustment: { create: vi.fn() } };
  mocks.transaction.mockImplementation(async callback => callback(tx));
  return tx;
}
beforeEach(() => { vi.resetAllMocks(); mocks.requireAdmin.mockResolvedValue({ id: "owner" }); });

describe("owner stock confirmation", () => {
  it("requires both inventory and catalogue permissions before writing", async () => {
    mocks.requireAdmin.mockResolvedValueOnce({ id: "staff" }).mockRejectedValueOnce(new Error("Denied"));
    await expect(confirmStockReview(form())).rejects.toThrow("Denied");
    expect(mocks.transaction).not.toHaveBeenCalled();
  });
  it("rejects stale inventory and protects reserved stock", async () => {
    let tx = setup({ ...inventory, version: 3 });
    await expect(confirmStockReview(form())).rejects.toThrow("changed");
    expect(tx.product.update).not.toHaveBeenCalled();
    tx = setup();
    await expect(confirmStockReview(form("0"))).rejects.toThrow("reserved stock");
    expect(tx.product.update).not.toHaveBeenCalled();
  });
  it("rejects fractional packaged stock while accepting measured quantities", async () => {
    await expect(confirmStockReview(form("1.4", "cans"))).rejects.toThrow("whole number");
    const tx = setup();
    await confirmStockReview(form("1.4", "L"));
    expect(tx.product.update).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ unitOfSale: "LITRE", technicalSpecs: expect.objectContaining({ "Stock confirmation required": false, "Stock unit": "L" }) }) }));
    expect(tx.inventoryAdjustment.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ actorId: "owner", quantityAfter: "1.4" }) }));
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/en/stock-list");
  });
  it("allows confirming an unchanged count without inventing an adjustment", async () => {
    const tx = setup();
    await confirmStockReview(form());
    expect(tx.inventoryAdjustment.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ quantityDelta: "0", quantityBefore: "3", quantityAfter: "3" }) }));
    expect(mocks.audit).toHaveBeenCalled();
  });
});
