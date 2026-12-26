import "server-only";
import { cache } from "react";
import { db } from "@/lib/db/client";
import { businessSettingsSchema } from "./rules";
export const getBusinessSettings = cache(async () => {
  const row = await db.storeSetting.findUnique({ where: { key_locale: { key: "business.settings", locale: "EN" } } });
  return businessSettingsSchema.parse(row?.value ?? {});
});
