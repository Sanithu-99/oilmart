"use server";

import Decimal from "decimal.js";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireAdmin } from "@/features/admin/auth/authorization";
import { writeAudit } from "@/features/admin/audit";
import { db } from "@/lib/db/client";
import type { Prisma } from "@/generated/prisma/client";

const unitTypes = { pcs: "UNIT", bottles: "BOTTLE", tubes: "UNIT", L: "LITRE", ml: "MILLILITRE", cans: "UNIT", tins: "UNIT", drums: "DRUM", packs: "PACK", kg: "OTHER", g: "OTHER" } as const;

export async function confirmStockReview(form: FormData) {
  const actor = await requireAdmin("inventory.adjust");
  await requireAdmin("catalog.write");
  const input = z.object({ inventoryId: z.string().min(1), version: z.coerce.number().int().nonnegative(), productVersion: z.string().datetime(), quantity: z.string().min(1), unit: z.enum(["pcs", "bottles", "tubes", "L", "ml", "cans", "tins", "drums", "packs", "kg", "g"]) }).parse(Object.fromEntries(form));
  const quantity = new Decimal(input.quantity);
  if (!quantity.isFinite() || quantity.isNegative() || quantity.decimalPlaces() > 3 || quantity.gt("999999999999")) throw new Error("Enter a valid physical stock quantity with up to three decimals.");
  if (!["L", "ml", "kg", "g"].includes(input.unit) && !quantity.isInteger()) throw new Error("Packaged stock must be a whole number. Confirm the selling unit.");
  await db.$transaction(async tx => {
    const inventory = await tx.inventory.findUniqueOrThrow({ where: { id: input.inventoryId }, include: { variant: { include: { product: true } } } });
    const product = inventory.variant.product;
    if (inventory.version !== input.version || product.updatedAt.toISOString() !== input.productVersion) throw new Error("Stock or product changed. Reload before confirming.");
    if (quantity.lt(inventory.quantityReserved.toString())) throw new Error("Physical stock cannot be lower than reserved stock. Reconcile reservations first.");
    const specs = (product.technicalSpecs ?? {}) as Record<string, Prisma.InputJsonValue>;
    const measured = ["L", "ml", "kg", "g"].includes(input.unit);
    await tx.product.update({ where: { id: product.id }, data: { unitOfSale: unitTypes[input.unit], technicalSpecs: { ...specs, "Stock unit": input.unit, "Stock confirmation required": false } } });
    const updated = await tx.inventory.updateMany({ where: { id: inventory.id, version: input.version }, data: { quantityOnHand: quantity.toString(), version: { increment: 1 } } });
    if (updated.count !== 1) throw new Error("Stock changed. Reload before confirming.");
    await tx.productVariant.update({ where: { id: inventory.variantId }, data: { minQuantity: measured ? "0.001" : "1", quantityStep: measured ? "0.001" : "1" } });
    await tx.inventoryAdjustment.create({ data: { inventoryId: inventory.id, type: "CORRECTION", quantityDelta: quantity.minus(inventory.quantityOnHand.toString()).toString(), quantityBefore: inventory.quantityOnHand, quantityAfter: quantity.toString(), reason: "Owner confirmed physical stock and selling unit", actorId: actor.id } });
    await writeAudit(tx, actor, { action: "STOCK_UNIT_CONFIRMED", entityType: "Product", entityId: product.id, before: { quantity: inventory.quantityOnHand.toString(), unit: specs["Stock unit"] ?? null }, after: { quantity: quantity.toString(), unit: input.unit } });
  }, { isolationLevel: "Serializable" });
  revalidatePath("/admin", "layout");
  for (const locale of ["en", "si", "ta"]) { revalidatePath(`/${locale}/stock-list`); revalidatePath(`/${locale}/products`); }
  redirect("/admin/stock-review?saved=1");
}
