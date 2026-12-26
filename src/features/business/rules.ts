import { z } from "zod";

const clock = z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/);
const date = z.iso.date();
const interval = z.object({ opens: clock, closes: clock }).refine(v => v.opens < v.closes, "Closing time must follow opening time");
export const businessSettingsSchema = z.object({
  name: z.string().trim().min(1).max(120).default("Saranankara Oil Mart"),
  website: z.url().startsWith("https://").default("https://saranankaraoilmart.com"),
  address: z.string().trim().min(1).max(500).default("70/5B, Dhammalankara Mawatha, Hill Street, Dehiwala-Mount Lavinia 10350, Sri Lanka"),
  phone: z.string().regex(/^\+94\d{9}$/).default("+94715716717"),
  email: z.email().default("info@saranankaraoilmart.com"),
  sender: z.email().default("orders@saranankaraoilmart.com"),
  replyTo: z.email().default("info@saranankaraoilmart.com"),
  placeId: z.string().regex(/^[\w-]+$/).default("ChIJhQQyO7Fb4joR7aBSkOjG7d0"),
  currency: z.literal("LKR").default("LKR"), timezone: z.literal("Asia/Colombo").default("Asia/Colombo"),
  hours: z.array(interval.nullable()).length(7).default(() => Array.from({ length: 7 }, (_, day) => ({ opens: day === 0 || day === 6 ? "09:00" : "08:30", closes: "19:30" }))),
  courier: interval.default({ opens: "10:00", closes: "17:00" }),
  holidays: z.array(z.object({ date, name: z.string().max(160), closed: z.boolean().default(true), nonWorking: z.boolean().default(true) })).max(1000).default([]),
  specialHours: z.array(z.object({ date, hours: interval.nullable() })).max(366).default([]),
  closureNotice: z.string().max(1000).default(""), temporarilyClosed: z.boolean().default(false),
  calendarConfirmedThrough: date.nullable().default(null),
  reminderWorkingDays: z.array(z.number().int().min(0).max(30)).max(10).default([3, 1, 0]),
  loyaltyEnabled: z.literal(false).default(false), googleReviewsEnabled: z.boolean().default(false),
  staffAlertsEnabled: z.boolean().default(false),
});
export type BusinessSettings = z.infer<typeof businessSettingsSchema>;
export const pickupNotice = "Store Pickup Only — Collect in person at Hill Street, Dehiwala, or arrange your own Uber/PickMe courier after payment confirmation.";
export const hoursNotice = "Opening hours may occasionally vary on regular days, Poya days, and public holidays. Please call or WhatsApp +94 71 571 6717 to confirm before visiting.";
export const courierDisclaimer = "Customers arrange and pay their courier independently. Saranankara Oil Mart is not responsible for third-party transit delays, spills or damage after the sealed order is handed to your appointed courier, except where applicable law provides otherwise.";
export function colomboDate(now = new Date()) { return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Colombo", year: "numeric", month: "2-digit", day: "2-digit" }).format(now); }
export function localClock(now = new Date()) { return new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Colombo", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(now); }
export function hoursForDate(settings: BusinessSettings, day: string) {
  if (settings.temporarilyClosed) return null;
  const special = settings.specialHours.find(row => row.date === day);
  if (special) return special.hours;
  if (settings.holidays.some(row => row.date === day && row.closed)) return null;
  return settings.hours[new Date(`${day}T12:00:00Z`).getUTCDay()] ?? null;
}
export function isStoreOpen(settings: BusinessSettings, now = new Date(), courier = false) {
  const hours = hoursForDate(settings, colomboDate(now)), time = localClock(now);
  return Boolean(hours && time >= hours.opens && time < hours.closes && (!courier || time >= settings.courier.opens && time < settings.courier.closes));
}
/** Date-only arithmetic avoids UTC/local-midnight and DST boundary errors. Holiday dates are managed, never inferred. */
export function addWorkingDays(start: string, count: number, settings: Pick<BusinessSettings, "holidays">) {
  if (!date.safeParse(start).success || !Number.isInteger(count) || count < 0 || count > 366) throw new Error("Invalid working-day calculation");
  const cursor = new Date(`${start}T12:00:00Z`);
  for (let added = 0; added < count;) {
    cursor.setUTCDate(cursor.getUTCDate() + 1);
    const day = cursor.toISOString().slice(0, 10), weekday = cursor.getUTCDay();
    if (weekday !== 0 && weekday !== 6 && !settings.holidays.some(h => h.date === day && h.nonWorking)) added++;
  }
  return cursor.toISOString().slice(0, 10);
}
