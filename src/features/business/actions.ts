"use server";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/features/admin/auth/authorization";
import { writeAudit } from "@/features/admin/audit";
import { db } from "@/lib/db/client";
import { businessSettingsSchema } from "./rules";
import { shopDetailsFromForm, type ShopDetailsState } from "./shop-details-form";
import { z } from "zod";

export async function saveShopDetails(_previous: ShopDetailsState, form: FormData): Promise<ShopDetailsState> {
  try {
    const actor = await requireAdmin("settings.manage");
    const version = await db.$transaction(async (tx) => {
      const where = { key_locale: { key: "business.settings", locale: "EN" as const } };
      const before = await tx.storeSetting.findUnique({ where });
      if ((before?.updatedAt.toISOString() ?? "") !== String(form.get("version") ?? "")) throw new Error("Shop details changed. Reload the page before saving.");
      const value = shopDetailsFromForm(form, before?.value ?? {});
      const after = await tx.storeSetting.upsert({ where, create: { key: "business.settings", locale: "EN", value, public: false }, update: { value, public: false } });
      await writeAudit(tx, actor, { action: "BUSINESS_SETTINGS_SAVED", entityType: "StoreSetting", entityId: after.id, before, after });
      return after.updatedAt.toISOString();
    }, { isolationLevel: "Serializable" });
    revalidatePath("/", "layout");
    return { message: "Shop details saved.", version };
  } catch (error) {
    if (error instanceof z.ZodError) return { error: "Check your contact details and opening times. Closing time must be later than opening time." };
    if (error instanceof Error && error.message === "Shop details changed. Reload the page before saving.") return { error: error.message };
    return { error: "Could not save shop details. Check your access and try again. Your entries are still here." };
  }
}
export async function saveBusinessSettings(form: FormData) {
  const actor = await requireAdmin("settings.manage");
  const raw = String(form.get("settings") ?? "");
  if (raw.length > 100000) throw new Error("Settings are too large");
  const value = businessSettingsSchema.parse(JSON.parse(raw));
  await db.$transaction(async tx => {
    const where = { key_locale: { key: "business.settings", locale: "EN" as const } };
    const before = await tx.storeSetting.findUnique({ where });
    if ((before?.updatedAt.toISOString() ?? "") !== String(form.get("version") ?? "")) throw new Error("Settings changed. Reload before saving.");
    const after = await tx.storeSetting.upsert({ where, create: { key: "business.settings", locale: "EN", value, public: false }, update: { value, public: false } });
    await writeAudit(tx, actor, { action: "BUSINESS_SETTINGS_SAVED", entityType: "StoreSetting", entityId: after.id, before, after });
  }, { isolationLevel: "Serializable" });
  revalidatePath("/", "layout");
}
