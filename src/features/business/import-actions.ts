"use server";
import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import Decimal from "decimal.js";
import type { Prisma } from "@/generated/prisma/client";
import { requireAdmin } from "@/features/admin/auth/authorization";
import { writeAudit } from "@/features/admin/audit";
import { db } from "@/lib/db/client";
import { stagingSchema, importRowSchema, assertRollbackSafe, type ImportBatch, type ImportChange } from "./inventory";
import { z } from "zod";
import { UnitOfSale } from "@/generated/prisma/client";
const json = (value: unknown) => JSON.parse(JSON.stringify(value)) as Prisma.InputJsonObject;
function key(id: string) { if (!/^[\w-]+$/.test(id)) throw new Error("Invalid import"); return { key_locale: { key: `inventory.import.${id}`, locale: "EN" as const } }; }
export async function stageInventory(form: FormData) {
  const actor = await requireAdmin("inventory.adjust");
  const file = form.get("file");
  if (!(file instanceof File) || file.size > 3*1024*1024) throw new Error("Upload a staging JSON file up to 3 MB");
  const value = stagingSchema.parse(JSON.parse(await file.text()));
  if (new Set(value.records.map(row => row.sourceKey)).size !== value.records.length) throw new Error("Duplicate source keys");
  const id = randomUUID();
  const batch: ImportBatch = { ...value, status: "STAGED", records: value.records, originalRecords: value.records, changes: [], createdAt: new Date().toISOString() };
  await db.$transaction(async tx => {
    await tx.storeSetting.create({ data: { key: `inventory.import.${id}`, locale: "EN", value: json(batch), public: false } });
    await writeAudit(tx, actor, { action: "INVENTORY_STAGED", entityType: "InventoryImport", entityId: id, after: { sha256: value.sha256, rows: value.records.length } });
  });
  revalidatePath("/admin/imports");
}
export async function reviewInventoryRow(form: FormData) {
  const actor = await requireAdmin("inventory.adjust");
  const id = String(form.get("id")), sourceKey = String(form.get("sourceKey"));
  await db.$transaction(async tx => {
    const row = await tx.storeSetting.findUniqueOrThrow({ where: key(id) });
    if (row.updatedAt.toISOString() !== form.get("version")) throw new Error("Import changed. Reload.");
    const batch = row.value as unknown as ImportBatch;
    if (batch.status !== "STAGED") throw new Error("Only staged rows can be reviewed");
    const target = batch.records.find(r => r.sourceKey === sourceKey);
    if (!target) throw new Error("Row missing");
    const decision = String(form.get("decision"));
    if (!["APPROVED", "REJECTED", "PENDING"].includes(decision)) throw new Error("Invalid decision");
    const revised = importRowSchema.parse({ ...target, publicName: form.get("publicName"), quantity: form.get("quantity"), priceMinor: form.get("priceMinor"), unit: form.get("unit") });
    const note = String(form.get("note") ?? "").trim();
    const variantId = String(form.get("variantId") ?? "");
    if (decision === "APPROVED" && (note.length < 3 || !variantId || !revised.unit || new Decimal(revised.quantity).decimalPlaces() > 6)) throw new Error("Approval requires an exact variant, unit, review note and quantity representable to six decimal places. Preserve disputed source precision in the original record.");
    Object.assign(target, revised, { decision, matchedVariantId: variantId || null, reviewNote: note.slice(0,2000) });
    await tx.storeSetting.update({ where: { id: row.id }, data: { value: json(batch) } });
    await writeAudit(tx, actor, { action: "INVENTORY_ROW_REVIEWED", entityType: "InventoryImport", entityId: id, after: { sourceKey, decision, variantId, note } });
  }, { isolationLevel: "Serializable" });
  revalidatePath("/admin/imports");
}
export async function createImportDraft(form: FormData) {
  const actor = await requireAdmin("catalog.write");
  await requireAdmin("inventory.adjust");
  const input = z.object({ id: z.string(), version: z.string(), sourceKey: z.string(), name: z.string().trim().min(1).max(240), categoryId: z.string().min(1), brandId: z.string(), unitOfSale: z.enum(UnitOfSale), variantName: z.string().min(1).max(120) }).parse(Object.fromEntries(form));
  if (form.get("reviewed") !== "on" || /--|low profit|don.t order|new price/i.test(input.name)) throw new Error("Review the public name and remove internal notes before creating a draft");
  await db.$transaction(async tx => {
    const row = await tx.storeSetting.findUniqueOrThrow({ where: key(input.id) });
    const batch = row.value as unknown as ImportBatch;
    if (row.updatedAt.toISOString() !== input.version || batch.status !== "STAGED") throw new Error("Staging record changed. Reload.");
    const source = batch.records.find(r => r.sourceKey === input.sourceKey);
    if (!source || source.matchedVariantId) throw new Error("Row already matched or missing");
    await tx.category.findUniqueOrThrow({ where: { id: input.categoryId } });
    if (input.brandId) await tx.brand.findUniqueOrThrow({ where: { id: input.brandId } });
    const sku = `IMP-${input.id}-${input.sourceKey.replace(/[^a-z0-9]/gi,"-")}`;
    const product = await tx.product.create({ data: { sku, slug: sku.toLowerCase(), name: input.name, categoryId: input.categoryId, brandId: input.brandId || null, unitOfSale: input.unitOfSale, type: /loose/i.test(source.originalName) && ["LITRE","MILLILITRE"].includes(input.unitOfSale) ? "LOOSE_OIL" : "STANDARD", status: "DRAFT", standardPriceMinor: 0n, variants: { create: { sku: `${sku}-V1`, name: input.variantName, minQuantity: ["LITRE","MILLILITRE","KILOGRAM","GRAM"].includes(input.unitOfSale) ? "0.001" : "1", quantityStep: ["LITRE","MILLILITRE","KILOGRAM","GRAM"].includes(input.unitOfSale) ? "0.001" : "1", inventory: { create: {} } } } }, include: { variants: true } });
    source.matchedVariantId = product.variants[0]!.id;
    source.publicName = input.name;
    await tx.storeSetting.update({ where: { id: row.id }, data: { value: json(batch) } });
    await writeAudit(tx, actor, { action: "INVENTORY_DRAFT_CREATED", entityType: "Product", entityId: product.id, after: { sourceKey: source.sourceKey, importId: input.id, status: "DRAFT" } });
  }, { isolationLevel: "Serializable" });
  revalidatePath("/admin", "layout");
}
export async function applyInventory(form: FormData) {
  const actor = await requireAdmin("inventory.adjust");
  if (form.get("confirmed") !== "on") throw new Error("Review and confirm the complete import");
  const id = String(form.get("id"));
  await db.$transaction(async tx => {
    const row = await tx.storeSetting.findUniqueOrThrow({ where: key(id) });
    if (row.updatedAt.toISOString() !== form.get("version")) throw new Error("Import changed. Reload preview.");
    const batch = row.value as unknown as ImportBatch;
    if (batch.status !== "STAGED" || batch.records.some(r => !r.decision || r.decision === "PENDING")) throw new Error("Approve or reject every row before committing");
    const approved = batch.records.filter(r => r.decision === "APPROVED");
    if (!approved.length || new Set(approved.map(r => r.matchedVariantId)).size !== approved.length) throw new Error("Each approved row must match a distinct variant; do not merge similar products");
    const changes: ImportChange[] = [];
    for (const item of approved) {
      const variant = await tx.productVariant.findUniqueOrThrow({ where: { id: item.matchedVariantId! }, include: { inventory: true, product: true } });
      const inventory = variant.inventory;
      if (!inventory || new Decimal(item.quantity).lt(inventory.quantityReserved.toString())) throw new Error("Imported stock would invalidate reservations");
      if (form.get(`stock:${item.sourceKey}`) !== `${inventory.version}:${variant.updatedAt.toISOString()}:${variant.product.updatedAt.toISOString()}`) throw new Error("Stock or price changed since preview. Reload before approving.");
      const updated = await tx.inventory.update({ where: { id: inventory.id }, data: { quantityOnHand: item.quantity, version: { increment: 1 } } });
      const updatedVariant = await tx.productVariant.update({ where: { id: variant.id }, data: { priceOverrideMinor: BigInt(item.priceMinor) } });
      await tx.inventoryAdjustment.create({ data: { inventoryId: inventory.id, type: "CORRECTION", quantityBefore: inventory.quantityOnHand, quantityAfter: item.quantity, quantityDelta: new Decimal(item.quantity).minus(inventory.quantityOnHand.toString()).toString(), reason: `Inventory import ${id}: ${item.reviewNote}`, referenceType: "InventoryImport", referenceId: id, idempotencyKey: `import:${id}:${item.sourceKey}`, actorId: actor.id } });
      changes.push({ variantId: variant.id, productId: variant.productId, inventoryId: inventory.id, beforeQuantity: inventory.quantityOnHand.toString(), afterQuantity: item.quantity, beforePrice: variant.priceOverrideMinor?.toString() ?? null, afterPrice: item.priceMinor, beforeProductPrice: variant.product.standardPriceMinor.toString(), inventoryVersion: updated.version, variantVersion: updatedVariant.updatedAt.toISOString(), productVersion: variant.product.updatedAt.toISOString() });
    }
    batch.status = "APPLIED"; batch.changes = changes; batch.appliedAt = new Date().toISOString();
    await tx.storeSetting.update({ where: { id: row.id }, data: { value: json(batch) } });
    await writeAudit(tx, actor, { action: "INVENTORY_IMPORT_APPLIED", entityType: "InventoryImport", entityId: id, after: json(changes) });
  }, { isolationLevel: "Serializable", timeout: 60000 });
  revalidatePath("/", "layout");
}
export async function rollbackInventory(form: FormData) {
  const actor = await requireAdmin("inventory.adjust");
  const id = String(form.get("id"));
  if (form.get("confirmed") !== "on") throw new Error("Confirm rollback");
  await db.$transaction(async tx => {
    const row = await tx.storeSetting.findUniqueOrThrow({ where: key(id) });
    const batch = row.value as unknown as ImportBatch;
    if (batch.status !== "APPLIED") throw new Error("Only an applied import can be rolled back");
    for (const change of batch.changes) {
      const variant = await tx.productVariant.findUniqueOrThrow({ where: { id: change.variantId }, include: { inventory: true, product: true } });
      const inventory = variant.inventory!;
      assertRollbackSafe(change, { quantity: inventory.quantityOnHand.toString(), inventoryVersion: inventory.version, price: variant.priceOverrideMinor?.toString() ?? null, variantVersion: variant.updatedAt.toISOString(), productVersion: variant.product.updatedAt.toISOString() });
      if (new Decimal(change.beforeQuantity).lt(inventory.quantityReserved.toString())) throw new Error("Rollback conflicts with reserved stock");
      await tx.inventory.update({ where: { id: inventory.id }, data: { quantityOnHand: change.beforeQuantity, version: { increment: 1 } } });
      await tx.productVariant.update({ where: { id: variant.id }, data: { priceOverrideMinor: change.beforePrice === null ? null : BigInt(change.beforePrice) } });
      await tx.inventoryAdjustment.create({ data: { inventoryId: inventory.id, type: "CORRECTION", quantityBefore: inventory.quantityOnHand, quantityAfter: change.beforeQuantity, quantityDelta: new Decimal(change.beforeQuantity).minus(inventory.quantityOnHand.toString()).toString(), reason: `Rollback ${id}`, referenceType: "InventoryImport", referenceId: id, idempotencyKey: `rollback:${id}:${variant.id}`, actorId: actor.id } });
    }
    batch.status = "ROLLED_BACK";
    await tx.storeSetting.update({ where: { id: row.id }, data: { value: json(batch) } });
    await writeAudit(tx, actor, { action: "INVENTORY_IMPORT_ROLLED_BACK", entityType: "InventoryImport", entityId: id });
  }, { isolationLevel: "Serializable", timeout: 60000 });
  revalidatePath("/", "layout");
}
