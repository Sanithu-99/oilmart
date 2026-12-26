import "server-only";
import { db } from "@/lib/db/client";
import { deliverySettingsSchema } from "./delivery";

export async function getDeliverySettings() {
  const row = await db.storeSetting.findUnique({ where: { key_locale: { key: "commerce.delivery", locale: "EN" } } });
  return { settings: { ...deliverySettingsSchema.parse(row?.value ?? {}), enabled: false }, updatedAt: row?.updatedAt.toISOString() ?? "" };
}
