// @vitest-environment node
import { readFile } from "node:fs/promises";
import sharp from "sharp";
import { describe, expect, it } from "vitest";
import targets from "../../docs/assets/catalogue-photo-fill-targets-2026-11-28.json";
import { representativeProductImage, representativePhotoCredits } from "@/lib/catalog/representative-photos";
import { officialProductImage } from "@/lib/catalog/official-images";
import { auditPhoto, selectAuditImage, type AuditProduct } from "@/lib/catalog/image-audit";

const product: AuditProduct = { id: "p", sku: "INV-566B4AD5A8", name: "Fuji C-206", slug: "fuji-c206", brand: { name: "Fuji", slug: "fuji" }, images: [] };
describe("approved representative product photos", () => {
  it("covers every previously missing SKU with an exact match or an explicitly representative photo", async () => {
    for (const sku of targets) {
      const image = officialProductImage(sku) ?? representativeProductImage(sku);
      expect(image, sku).not.toBeNull();
      const metadata = await sharp(await readFile(`public${image!.url}`)).metadata();
      expect(metadata.width, sku).toBe(image!.width);
      expect(metadata.height, sku).toBe(image!.height);
    }
  });
  it("does not classify a representative category image as a verified exact pack", () => {
    const selected = selectAuditImage(product);
    expect(selected.source).toBe("representative");
    const audit = auditPhoto(product, { width: 960, height: 640 });
    expect(audit.status).toBe("representative"); expect(audit.missingProductPhoto).toBe(false);
    expect(audit.needsExactPhoto).toBe(true); expect(audit.reason).toContain("labelled representative");
  });
  it("preserves shop uploads and existing photographs over representative fallbacks", () => {
    for (const url of ["/uploads/actual-fuji.webp", "/images/products/inventory/actual-fuji.webp"]) {
      const selected = selectAuditImage({ ...product, images: [{ url, width: 900, height: 900 }] });
      expect(selected.image?.url).toBe(url); expect(selected.source).not.toBe("representative");
    }
  });
  it("does not guess a photo for unknown or prototype SKUs", () => {
    for (const sku of ["__proto__", "constructor", "UNKNOWN"]) expect(representativeProductImage(sku)).toBeNull();
  });
  it("retains safe plain-text authors and HTTPS source/licence links for credits", () => {
    for (const image of representativePhotoCredits) {
      expect(image.representative).toBe(true); expect(image.credit?.author).toBeTruthy();
      expect(image.credit?.author).not.toMatch(/<[^>]*>/);
      expect(image.credit?.sourceUrl).toMatch(/^https:\/\//); expect(image.credit?.licenseUrl).toMatch(/^https:\/\//);
    }
  });
});
