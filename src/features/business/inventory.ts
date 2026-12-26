import { z } from "zod";
import Decimal from "decimal.js";
export const importRowSchema = z.object({
  sourceKey: z.string().min(1).max(100), originalName: z.string().max(2000), originalText: z.string().max(8000),
  sourceCategory: z.string().max(200), sourcePage: z.number().int().positive().optional(), sourceRow: z.number().int().positive().optional(),
  publicName: z.string().min(1).max(240), quantity: z.string().max(40).refine(v => { try { const n = new Decimal(v); return n.isFinite() && n.gte(0) && n.lte("999999999999") && n.decimalPlaces() <= 6; } catch { return false; } }),
  unit: z.string().max(40), priceMinor: z.string().regex(/^\d{1,15}$/),
  brand: z.string().nullable().optional(), suggestedCategory: z.string().optional(), packSize: z.string().nullable().optional(), viscosity: z.string().nullable().optional(), specification: z.string().nullable().optional(), partNumber: z.string().nullable().optional(), compatibilityNotes: z.string().nullable().optional(), internalNotes: z.string().optional(),
  flags: z.array(z.string().max(100)).max(30).default([]),
});
export const stagingSchema = z.object({ version: z.literal(1), filename: z.string().min(1).max(200), sha256: z.string().regex(/^[a-f0-9]{64}$/), pageCount: z.number().int().min(0).max(1000), records: z.array(importRowSchema).min(1).max(5000) });
export type ImportRow = z.infer<typeof importRowSchema> & { decision?: "PENDING" | "APPROVED" | "REJECTED"; matchedVariantId?: string | null; categoryId?: string; reviewNote?: string };
export type ImportChange = { variantId: string; productId: string; inventoryId: string; beforeQuantity: string; afterQuantity: string; beforePrice: string | null; afterPrice: string; beforeProductPrice: string; inventoryVersion: number; variantVersion: string; productVersion: string };
export type ImportBatch = { filename: string; sha256: string; pageCount: number; status: "STAGED" | "APPLIED" | "ROLLED_BACK"; records: ImportRow[]; originalRecords: ImportRow[]; changes: ImportChange[]; createdAt: string; appliedAt?: string };
export function assertRollbackSafe(change: ImportChange, current: { quantity: string; inventoryVersion: number; price: string | null; variantVersion: string; productVersion: string }) {
  if (!new Decimal(change.afterQuantity).eq(current.quantity) || current.inventoryVersion !== change.inventoryVersion || current.price !== change.afterPrice || current.variantVersion !== change.variantVersion || current.productVersion !== change.productVersion) throw new Error("Stock, price or product changed after import. Reconcile manually; rollback cannot overwrite subsequent work.");
}
