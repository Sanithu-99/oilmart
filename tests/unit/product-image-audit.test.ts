// @vitest-environment node
import { describe, expect, it } from "vitest";
import { auditPhoto, filterImageAudit, imageAuditCsv, selectAuditImage, type AuditProduct } from "@/lib/catalog/image-audit";

const product = (changes: Partial<AuditProduct> = {}): AuditProduct => ({ id: "p1", sku: "TEST-1", slug: "oil", name: "Oil 1 L", brand: { name: "Laugfs", slug: "laugfs" }, images: [], ...changes });
describe("storefront product image audit", () => {
  it("identifies a brand logo fallback as a missing product photograph", () => {
    const row = auditPhoto(product({ name: "Velomatic ATF Dexron III 4 L" }), null);
    expect(row.status).toBe("logo-only"); expect(row.missingProductPhoto).toBe(true);
    expect(row.brandLogoFallback).toBe(true); expect(row.displayUrl).toBe("/images/brands/laugfs.webp");
  });
  it("distinguishes an unbranded missing photo from a branded logo-only tile", () => {
    const row = auditPhoto(product({ brand: null }), null);
    expect(row.status).toBe("missing"); expect(row.displayUrl).toBeNull();
  });
  it("preserves an owner image even when a verified exact-SKU alternative exists", () => {
    const selected = selectAuditImage(product({ sku: "INV-9F0F6C436C", images: [{ url: "/uploads/shop-exact-pack.webp", width: 900, height: 1200 }] }));
    expect(selected.image?.url).toBe("/uploads/shop-exact-pack.webp"); expect(selected.source).toBe("owner");
  });
  it("mirrors the storefront's owner-image guard and existing sorted first image", () => {
    const selected = selectAuditImage(product({ sku: "INV-9F0F6C436C", images: [{ url: "/images/products/inventory/first.webp", width: 900, height: 900 }, { url: "/uploads/second.webp", width: 1000, height: 1000 }] }));
    expect(selected.image?.url).toBe("/images/products/inventory/first.webp");
  });
  it("uses a verified exact-SKU image before the imported placeholder", () => {
    const selected = selectAuditImage(product({ sku: "INV-9F0F6C436C", images: [{ url: "/images/products/inventory/generic.webp", width: 900, height: 900 }] }));
    expect(selected.source).toBe("official"); expect(selected.image?.url).toContain("eurol-atf-7400-1l");
  });
  it("flags a logo stored as a product-image record", () => {
    expect(auditPhoto(product({ images: [{ url: "/images/brands/laugfs.webp", width: 1000, height: 1000 }] }), null).missingProductPhoto).toBe(true);
  });
  it("does not mistake a large padded canvas for detailed source photography", () => {
    const row = auditPhoto(product({ images: [{ url: "/images/products/inventory/tiny.webp", width: 900, height: 900 }] }), { width: 900, height: 900, foregroundWidth: 800, foregroundHeight: 800, sourceNativeWidth: 250, sourceNativeHeight: 350 });
    expect(row.lowDetail).toBe(true); expect(row.status).toBe("low-detail");
  });
  it("flags small visible detail and leaves unmeasured remote uploads for review", () => {
    const p = product({ images: [{ url: "https://images.example.com/photo.webp", width: 4000, height: 4000 }] });
    expect(auditPhoto(p, { width: 900, height: 900, foregroundWidth: 120, foregroundHeight: 300 }).lowDetail).toBe(true);
    expect(auditPhoto(p, null).status).toBe("review");
  });
  it("keeps shared-photo review visible even when clarity is also low", () => {
    const row = auditPhoto(product({ images: [{ url: "/images/products/inventory/shared.webp", width: 900, height: 900 }] }), { width: 900, height: 900, foregroundWidth: 100, foregroundHeight: 200 }, true);
    expect(filterImageAudit([row], "shared-import")).toHaveLength(1);
  });
  it("exports exact identifiers and safe spreadsheet cells with filters preserved", () => {
    const row = auditPhoto(product({ sku: "=IMPORTXML(1)", name: 'Oil "special", 1 L' }), null);
    expect(filterImageAudit([row], "missing", "special", "Laugfs")).toHaveLength(1);
    expect(filterImageAudit([row], "missing", "different")).toHaveLength(0);
    const csv = imageAuditCsv([row]);
    expect(csv).toContain('"\'=IMPORTXML(1)"'); expect(csv).toContain('Oil ""special"", 1 L');
    expect(csv).toContain('"/en/products/oil"'); expect(csv).toContain('"/admin/products/p1"');
  });
});
