import "server-only";
import { cache } from "react";
import { db } from "@/lib/db/client";
import { parseOpeningHours } from "@/lib/seo/structured-data";

export const getStoreOpeningHours = cache(async () => {
  const settings = await db.deliverySettings.findUnique({ where: { id: "default" }, select: { openingHours: true } });
  return parseOpeningHours(settings?.openingHours);
});
