import "server-only";
import { cache } from "react";
import { getBusinessSettings } from "@/features/business/settings";

export const getStoreOpeningHours = cache(async () => {
  const settings = await getBusinessSettings();
  const days = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  return settings.hours.flatMap((hours, index) => hours ? [{ dayOfWeek: [days[index]!], ...hours }] : []);
});
