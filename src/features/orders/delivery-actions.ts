"use server";
import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/features/admin/auth/authorization";
import { writeAudit } from "@/features/admin/audit";
import { db } from "@/lib/db/client";
import { CommerceError } from "./rules";
import { decimalMoney, deliverySettingsSchema } from "./delivery";
import type { OrderActionState } from "./actions";

export async function saveDeliverySettingsAction(_state: OrderActionState, form: FormData): Promise<OrderActionState> {
  try {
    const actor = await requireAdmin("settings.manage");
    if (form.get("enabled") === "on") throw new CommerceError("Direct delivery is unavailable. Only store pickup and customer-arranged collection are supported.");
    if (form.get("verified") !== "on") throw new CommerceError("Confirm that these zones, fees and limits are approved by the shop.");
    const raw = String(form.get("zones") ?? "[]");
    if (raw.length > 30000) throw new CommerceError("Too many delivery settings.");
    const rows: unknown = JSON.parse(raw);
    if (!Array.isArray(rows) || rows.length > 30) throw new CommerceError("Use at most 30 delivery zones.");
    const zones = rows.map(row => {
      if (!row || typeof row !== "object") throw new CommerceError("Invalid delivery zone.");
      const value = row as Record<string, unknown>;
      return { id: value.id || randomUUID(), name: value.name, feeMinor: decimalMoney(String(value.fee ?? "")), minOrderMinor: decimalMoney(String(value.minimum || "0")), maxOrderMinor: value.maximum ? decimalMoney(String(value.maximum)) : null, enabled: value.enabled };
    });
    const parsed = deliverySettingsSchema.safeParse({ enabled: form.get("enabled") === "on", instructions: form.get("instructions") ?? "", zones });
    if (!parsed.success) throw new CommerceError(parsed.error.issues.map(issue => issue.message).join(" "));
    await db.$transaction(async tx => {
      const where = { key_locale: { key: "commerce.delivery", locale: "EN" as const } };
      const before = await tx.storeSetting.findUnique({ where });
      if ((before?.updatedAt.toISOString() ?? "") !== String(form.get("updatedAt") ?? "")) throw new CommerceError("Delivery settings changed. Reload before saving.");
      const after = await tx.storeSetting.upsert({ where, create: { key: "commerce.delivery", locale: "EN", public: false, value: parsed.data }, update: { value: parsed.data, public: false } });
      await writeAudit(tx, actor, { action: "DELIVERY_SETTINGS_UPDATED", entityType: "StoreSetting", entityId: after.id, before, after });
    }, { isolationLevel: "Serializable", maxWait: 10000, timeout: 20000 });
    revalidatePath("/admin/payments");
    for (const locale of ["en", "si", "ta"]) revalidatePath(`/${locale}`, "layout");
    return { message: "Delivery zones, fees and limits saved. Reload before making more changes." };
  } catch (error) { return { error: error instanceof CommerceError ? error.message : "Could not save delivery settings. Check your access and connection and retry." }; }
}
