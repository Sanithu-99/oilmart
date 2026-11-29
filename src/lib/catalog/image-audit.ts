import { getBrandLogoPath } from "./brand-logos";
import { manufacturerImage } from "./manufacturer-images";
import { officialProductImage } from "./official-images";
import { representativeProductImage } from "./representative-photos";

export type AuditProduct = {
  id: string; sku: string; name: string; slug: string;
  brand: { name: string; slug: string; logoUrl?: string | null } | null;
  images: Array<{ url: string; width: number | null; height: number | null }>;
};
export type ImageDimensions = { width: number; height: number; foregroundWidth?: number; foregroundHeight?: number; sourceNativeWidth?: number | null; sourceNativeHeight?: number | null };
export type AuditImageSource = "owner" | "official" | "manufacturer" | "imported" | "representative" | "none";

/** Mirrors presentProduct: a non-imported database image prevents a fallback replacement.
 * The database images must be sorted primary descending, then sortOrder ascending.
 */
export function selectAuditImage(product: AuditProduct) {
  const official = officialProductImage(product.sku);
  const manufacturer = manufacturerImage(product.brand?.name, product.name);
  const verified = official ?? manufacturer;
  const ownerImages = product.images.some(image => !image.url.startsWith("/images/products/inventory/"));
  const representative = !verified && !product.images.length ? representativeProductImage(product.sku) : null;
  const selected = verified && !ownerImages ? verified : product.images[0] ?? representative;
  const source: AuditImageSource = verified && !ownerImages ? official ? "official" : "manufacturer" : representative ? "representative" : selected ? ownerImages ? "owner" : "imported" : "none";
  return { image: selected, source, brandLogo: getBrandLogoPath(product.brand?.slug, product.brand?.logoUrl) };
}

export function auditPhoto(product: AuditProduct, dimensions: ImageDimensions | null, sharedImportedImage = false, unreadable = false) {
  const selected = selectAuditImage(product);
  const imageUrl = selected.image?.url ?? null;
  const representativePhoto = selected.source === "representative";
  const logoUsedAsPhoto = Boolean(imageUrl && (imageUrl === selected.brandLogo || /^\/images\/(?:brands|logos)\//i.test(imageUrl)));
  const missingProductPhoto = !imageUrl || logoUsedAsPhoto;
  const brandLogoFallback = !imageUrl && Boolean(selected.brandLogo);
  const lowDetail = !missingProductPhoto && !representativePhoto && Boolean(
    dimensions && (Math.max(dimensions.sourceNativeWidth ?? 0, dimensions.sourceNativeHeight ?? 0) > 0 && Math.max(dimensions.sourceNativeWidth ?? 0, dimensions.sourceNativeHeight ?? 0) < 550 || Math.max(dimensions.foregroundWidth ?? dimensions.width, dimensions.foregroundHeight ?? dimensions.height) < 550)
  );
  const qualityUnknown = !missingProductPhoto && !dimensions && !unreadable;
  const status = missingProductPhoto ? brandLogoFallback || logoUsedAsPhoto ? "logo-only" : "missing" : unreadable ? "unreadable" : representativePhoto ? "representative" : lowDetail ? "low-detail" : sharedImportedImage && selected.source === "imported" ? "shared-import" : qualityUnknown ? "review" : "ready";
  const reason = status === "logo-only" ? "A brand logo is shown, not a photograph of this product." : status === "missing" ? "No product photograph or brand logo is available." : status === "unreadable" ? "The selected local image could not be decoded; replace it with an exact product photo." : status === "low-detail" ? "Known source or visible product detail is below 550px on its long edge; inspect and upload a clearer exact pack photo." : status === "shared-import" ? "This imported photograph is shared by several SKUs. Confirm the exact grade, pack and part code." : status === "review" ? "Image quality is unmeasured. Review the original rather than trusting stored dimensions." : "No issue detected by this automated check; packaging and sharpness still need visual review.";
  return {
    id: product.id, sku: product.sku, brand: product.brand?.name ?? "Unbranded", name: product.name,
    imageUrl, displayUrl: imageUrl ?? selected.brandLogo, source: selected.source,
    status, reason: representativePhoto ? "A labelled representative category photo is displayed. Upload the exact stocked pack or part photo to replace it." : reason, missingProductPhoto, representativePhoto, needsExactPhoto: missingProductPhoto || representativePhoto, brandLogoFallback, logoUsedAsPhoto, lowDetail,
    sharedImportedImage: sharedImportedImage && selected.source === "imported", qualityUnknown, unreadable,
    width: dimensions?.width ?? selected.image?.width ?? null, height: dimensions?.height ?? selected.image?.height ?? null,
    foregroundWidth: dimensions?.foregroundWidth ?? null, foregroundHeight: dimensions?.foregroundHeight ?? null,
    sourceNativeWidth: dimensions?.sourceNativeWidth ?? null, sourceNativeHeight: dimensions?.sourceNativeHeight ?? null,
    productUrl: `/en/products/${product.slug}`, editUrl: `/admin/products/${product.id}`,
  };
}
export type ProductImageAuditRow = ReturnType<typeof auditPhoto>;
export const imageAuditFilters = ["missing", "logo-only", "representative", "low-detail", "shared-import", "unreadable", "review", "ready", "all"] as const;
export type ImageAuditFilter = typeof imageAuditFilters[number];

export function filterImageAudit(rows: ProductImageAuditRow[], filter: string, query = "", brand = "") {
  const term = query.trim().toLowerCase();
  return rows.filter(row => (filter === "all" || (filter === "missing" ? row.missingProductPhoto : filter === "shared-import" ? row.sharedImportedImage : row.status === filter)) && (!brand || row.brand === brand) && (!term || `${row.sku} ${row.brand} ${row.name}`.toLowerCase().includes(term)));
}

function csvCell(value: unknown) {
  let text = String(value ?? "");
  if (/^[=+\-@]/.test(text.trimStart()) || /^[\t\r\n]/.test(text)) text = `'${text}`;
  return `"${text.replaceAll('"', '""')}"`;
}
export function imageAuditCsv(rows: ProductImageAuditRow[]) {
  const columns = ["sku", "brand", "name", "status", "reason", "imageUrl", "source", "representativePhoto", "needsExactPhoto", "width", "height", "sourceNativeWidth", "sourceNativeHeight", "foregroundWidth", "foregroundHeight", "productUrl", "editUrl"] as const;
  return "\uFEFF" + columns.join(",") + "\r\n" + rows.map(row => columns.map(column => csvCell(row[column])).join(",")).join("\r\n") + "\r\n";
}
