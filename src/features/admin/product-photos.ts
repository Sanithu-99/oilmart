import "server-only";

import { writeAudit, type AuditActor } from "@/features/admin/audit";
import { db } from "@/lib/db/client";
import { removeProductImage, storeProductImage } from "@/lib/storage/product-images";

/** Bundled stock pictures stand in until the shop adds its own photo. */
const isPlaceholder = (url: string) => url.startsWith("/images/");

export async function addProductPhoto(actor: AuditActor, productId: string, file: File, makeMain = false) {
  const product = await db.product.findUniqueOrThrow({ where: { id: productId }, select: { id: true, name: true } });
  const stored = await storeProductImage(productId, file);
  try {
    return await db.$transaction(async (tx) => {
      const existing = await tx.productImage.findMany({ where: { productId }, orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] });
      const current = existing.find((image) => image.primary);
      const primary = makeMain || !current || isPlaceholder(current.url);
      const sortOrder = (existing.at(-1)?.sortOrder ?? -1) + 1;
      if (primary) await tx.productImage.updateMany({ where: { productId, primary: true }, data: { primary: false } });
      const image = await tx.productImage.create({ data: { productId, altText: `${product.name} — product view ${sortOrder + 1}`, ...stored, sortOrder, primary } });
      await writeAudit(tx, actor, { action: "PRODUCT_IMAGE_UPLOADED", entityType: "ProductImage", entityId: image.id, after: image });
      return image;
    }, { isolationLevel: "Serializable" });
  } catch (error) {
    await removeProductImage(stored.storageKey).catch(() => undefined);
    throw error;
  }
}

/** Only messages written for the shop are shown; anything else stays generic. */
export function photoErrorMessage(error: unknown) {
  if (error instanceof Error) {
    if (error.name === "AuthorizationError") return "Your session has expired. Sign in again, then retry.";
    if (/^(Image |Upload a valid)/.test(error.message)) return error.message;
    if (error.message.startsWith("S3")) return "Photo storage is not connected. Check the storage settings in Vercel.";
  }
  return "The photo could not be saved. Please try again.";
}
