"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { writeAudit } from "@/features/admin/audit";
import { requireAdmin } from "@/features/admin/auth/authorization";
import { addProductPhoto, photoErrorMessage } from "@/features/admin/product-photos";
import { db } from "@/lib/db/client";
import { removeProductImage } from "@/lib/storage/product-images";

export type PhotoUploadResult = { ok?: boolean; error?: string };

/** Receives one browser-resized photo at a time, so a batch never exceeds the request limit. */
export async function addProductPhotoAction(form: FormData): Promise<PhotoUploadResult> {
  try {
    const actor = await requireAdmin("catalog.write");
    const productId = z.string().min(1).parse(form.get("productId"));
    const file = form.get("photo");
    if (!(file instanceof File) || !file.size) return { error: "Choose a photo first." };
    await addProductPhoto(actor, productId, file, form.get("makeMain") === "true");
  } catch (error) {
    return { error: photoErrorMessage(error) };
  }
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function deleteProductImageAction(form: FormData) {
  const actor = await requireAdmin("catalog.write");
  const imageId = z.string().min(1).parse(form.get("imageId"));
  const image = await db.productImage.findUniqueOrThrow({ where: { id: imageId } });
  await db.$transaction(async (tx) => {
    await tx.productImage.delete({ where: { id: imageId } });
    if (image.primary) {
      const next = await tx.productImage.findFirst({ where: { productId: image.productId }, orderBy: { sortOrder: "asc" } });
      if (next) await tx.productImage.update({ where: { id: next.id }, data: { primary: true } });
    }
    const remaining = await tx.productImage.findMany({ where: { productId: image.productId }, orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }], select: { id: true } });
    for (const [sortOrder, item] of remaining.entries()) await tx.productImage.update({ where: { id: item.id }, data: { sortOrder } });
    await writeAudit(tx, actor, { action: "PRODUCT_IMAGE_DELETED", entityType: "ProductImage", entityId: image.id, before: image });
  });
  await removeProductImage(image.storageKey);
  revalidatePath("/", "layout");
  redirect(`/admin/products/${image.productId}?image=deleted`);
}

export async function setPrimaryProductImageAction(form: FormData) {
  const actor = await requireAdmin("catalog.write");
  const imageId = z.string().min(1).parse(form.get("imageId"));
  const image = await db.productImage.findUniqueOrThrow({ where: { id: imageId } });
  await db.$transaction(async (tx) => {
    await tx.productImage.updateMany({ where: { productId: image.productId }, data: { primary: false } });
    await tx.productImage.update({ where: { id: image.id }, data: { primary: true } });
    await writeAudit(tx, actor, { action: "PRODUCT_IMAGE_PRIMARY_CHANGED", entityType: "ProductImage", entityId: image.id });
  });
  revalidatePath("/", "layout");
  redirect(`/admin/products/${image.productId}?image=primary`);
}

export async function moveProductImageAction(form: FormData) {
  const actor = await requireAdmin("catalog.write");
  const imageId = z.string().min(1).parse(form.get("imageId"));
  const direction = z.enum(["up", "down"]).parse(form.get("direction"));
  const image = await db.productImage.findUniqueOrThrow({ where: { id: imageId }, select: { id: true, productId: true } });

  await db.$transaction(async (tx) => {
    const ordered = await tx.productImage.findMany({ where: { productId: image.productId }, orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }], select: { id: true, sortOrder: true } });
    const index = ordered.findIndex((item) => item.id === image.id);
    const targetIndex = direction === "up" ? index - 1 : index + 1;
    if (index < 0 || targetIndex < 0 || targetIndex >= ordered.length) return;
    const target = ordered[targetIndex];
    const current = ordered[index];
    // A temporary negative position avoids transient equal ordering and keeps the swap explicit.
    await tx.productImage.update({ where: { id: current.id }, data: { sortOrder: -1 } });
    await tx.productImage.update({ where: { id: target.id }, data: { sortOrder: current.sortOrder } });
    await tx.productImage.update({ where: { id: current.id }, data: { sortOrder: target.sortOrder } });
    await writeAudit(tx, actor, { action: "PRODUCT_IMAGE_REORDERED", entityType: "ProductImage", entityId: image.id, metadata: { direction } });
  }, { isolationLevel: "Serializable" });

  revalidatePath("/", "layout");
  redirect(`/admin/products/${image.productId}?image=reordered`);
}
