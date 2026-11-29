import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { db } from "@/lib/db/client";
import { auditPhoto, selectAuditImage, type AuditProduct, type ImageDimensions } from "@/lib/catalog/image-audit";
import sourceChecks from "../../../docs/assets/photo-source-check-2026-11-25.json";

export async function buildProductImageAudit(products: AuditProduct[]) {
  const sharedCounts = new Map<string, number>();
  for (const product of products) {
    const selected = selectAuditImage(product);
    if (selected.image && selected.source === "imported") sharedCounts.set(selected.image.url, (sharedCounts.get(selected.image.url) ?? 0) + 1);
  }
  const inspected = new Map<string, Promise<{ dimensions: ImageDimensions | null; unreadable: boolean }>>();
  const publicRoot = path.resolve(process.cwd(), "public");
  function inspect(url: string) {
    let result = inspected.get(url);
    if (!result) {
      result = (async () => {
        // Never fetch arbitrary image URLs on the server; remote uploads need manual review.
        if (!url.startsWith("/") || url.startsWith("//")) return { dimensions: null, unreadable: false };
        const localPath = path.resolve(publicRoot, url.replace(/^\//, ""));
        if (!localPath.startsWith(publicRoot + path.sep)) return { dimensions: null, unreadable: true };
        try {
          const bytes = await readFile(localPath);
          const metadata = await sharp(bytes).metadata();
          if (!metadata.width || !metadata.height) return { dimensions: null, unreadable: true };
          const trimmed = await sharp(bytes).rotate().flatten({ background: "#ffffff" }).trim({ background: "#ffffff", threshold: 20 }).toBuffer({ resolveWithObject: true });
          const knownSource = sourceChecks.find(source => source.file === path.basename(url));
          return { dimensions: { width: metadata.width, height: metadata.height, foregroundWidth: trimmed.info.width, foregroundHeight: trimmed.info.height, sourceNativeWidth: knownSource?.sourceWidth ?? null, sourceNativeHeight: knownSource?.sourceHeight ?? null }, unreadable: false };
        } catch { return { dimensions: null, unreadable: true }; }
      })();
      inspected.set(url, result);
    }
    return result;
  }
  // Keep decoding bounded so a large catalogue cannot allocate every image buffer at once.
  const rows = [];
  for (const product of products) {
    const selected = selectAuditImage(product);
    const inspectedImage = selected.image ? await inspect(selected.image.url) : { dimensions: null, unreadable: false };
    rows.push(auditPhoto(product, inspectedImage.dimensions, Boolean(selected.image && (sharedCounts.get(selected.image.url) ?? 0) > 1), inspectedImage.unreadable));
  }
  return rows;
}

export async function getProductImageAudit() {
  const products = await db.product.findMany({
    where: { status: "ACTIVE" }, orderBy: [{ brand: { name: "asc" } }, { name: "asc" }],
    select: { id: true, sku: true, slug: true, name: true, brand: { select: { name: true, slug: true, logoUrl: true } }, images: { orderBy: [{ primary: "desc" }, { sortOrder: "asc" }], select: { url: true, width: true, height: true } } },
  });
  const rows = await buildProductImageAudit(products);
  return { rows, checkedAt: new Date(), counts: { total: rows.length, missing: rows.filter(row => row.missingProductPhoto).length, representative: rows.filter(row => row.representativePhoto).length, logoOnly: rows.filter(row => row.status === "logo-only").length, lowDetail: rows.filter(row => row.lowDetail).length, shared: rows.filter(row => row.sharedImportedImage).length, review: rows.filter(row => row.qualityUnknown).length, unreadable: rows.filter(row => row.unreadable).length } };
}
