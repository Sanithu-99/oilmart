import { businessSettingsSchema, type BusinessSettings } from "./rules";

export type ShopDetailsState = { error?: string; message?: string; version?: string };

export function shopDetailsFromForm(form: FormData, saved: unknown): BusinessSettings {
  const current = businessSettingsSchema.parse(saved);
  const text = (key: string) => String(form.get(key) ?? "").trim();
  return businessSettingsSchema.parse({
    ...current,
    name: text("name"), address: text("address"), email: text("email"),
    phone: text("phone").replace(/[\s()-]/g, ""),
    hours: current.hours.map((_, day) => form.get(`open-${day}`) === "on" ? { opens: text(`opens-${day}`), closes: text(`closes-${day}`) } : null),
    courier: { opens: text("courierOpens"), closes: text("courierCloses") },
    temporarilyClosed: form.get("temporarilyClosed") === "on",
    closureNotice: text("closureNotice"),
  });
}
