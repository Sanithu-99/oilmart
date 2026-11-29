import { z } from "zod";
import { CommerceError } from "./rules";

const minor = z.string().regex(/^\d{1,12}$/);
export const deliverySettingsSchema = z.object({
  enabled: z.boolean().default(false), instructions: z.string().trim().max(1000).default(""),
  zones: z.array(z.object({ id: z.string().regex(/^[A-Za-z0-9_-]{1,60}$/), name: z.string().trim().min(2).max(100), feeMinor: minor, minOrderMinor: minor.default("0"), maxOrderMinor: minor.nullable().default(null), enabled: z.boolean().default(true) })).max(30).default([]),
}).superRefine((settings, ctx) => {
  if (new Set(settings.zones.map(zone => zone.id)).size !== settings.zones.length) ctx.addIssue({ code: "custom", message: "Each delivery zone must have a unique identifier." });
  for (const zone of settings.zones) if (zone.maxOrderMinor !== null && BigInt(zone.maxOrderMinor) < BigInt(zone.minOrderMinor)) ctx.addIssue({ code: "custom", message: `Maximum order must be at least the minimum for ${zone.name}.` });
  if (settings.enabled && !settings.zones.some(zone => zone.enabled)) ctx.addIssue({ code: "custom", message: "Add an enabled delivery zone before enabling delivery." });
});
export type DeliverySettings = z.infer<typeof deliverySettingsSchema>;
export const deliveryAddressSchema = z.object({ line1: z.string().trim().min(5).max(200), line2: z.string().trim().max(200).default(""), city: z.string().trim().min(2).max(100), postalCode: z.string().trim().regex(/^\d{5}$/), instructions: z.string().trim().max(300).default("") });
export function quoteDelivery(settings: DeliverySettings, zoneId: string, merchandiseMinor: bigint) {
  if (!settings.enabled) throw new CommerceError("Delivery is not enabled. Choose pickup or request a delivery quotation.");
  const zone = settings.zones.find(entry => entry.id === zoneId && entry.enabled);
  if (!zone) throw new CommerceError("Choose an available delivery zone or request a quotation.");
  if (merchandiseMinor < BigInt(zone.minOrderMinor) || zone.maxOrderMinor !== null && merchandiseMinor > BigInt(zone.maxOrderMinor)) throw new CommerceError("This order is outside the selected zone's delivery limits. Choose pickup or request a quotation.");
  return zone;
}
export function decimalMoney(value: string) {
  if (!/^\d{1,10}(?:\.\d{1,2})?$/.test(value)) throw new CommerceError("Enter a non-negative LKR amount with at most two decimal places.");
  const [whole, fraction = ""] = value.split(".");
  return (BigInt(whole) * 100n + BigInt(fraction.padEnd(2, "0"))).toString();
}
export function minorDecimal(value: string) { const amount = BigInt(value); return `${amount / 100n}.${(amount % 100n).toString().padStart(2, "0")}`; }
