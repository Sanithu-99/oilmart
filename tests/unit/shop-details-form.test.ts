import { describe, expect, it } from "vitest";
import { businessSettingsSchema } from "@/features/business/rules";
import { shopDetailsFromForm } from "@/features/business/shop-details-form";

const saved = businessSettingsSchema.parse({
  holidays: [{ date: "2027-01-15", name: "Confirmed holiday", closed: true, nonWorking: true }],
  specialHours: [{ date: "2027-02-01", hours: null }], reminderWorkingDays: [4, 2, 0],
  calendarConfirmedThrough: "2027-12-31", sender: "orders@example.test", staffAlertsEnabled: true,
});
function form() {
  const data = new FormData();
  for (const [key, value] of Object.entries({ name: "My shop", address: saved.address, email: "shop@example.test", phone: "+94 71 571 6717", courierOpens: "10:00", courierCloses: "17:00", closureNotice: "" })) data.set(key, value);
  for (let day = 0; day < 7; day++) { data.set(`open-${day}`, "on"); data.set(`opens-${day}`, "09:00"); data.set(`closes-${day}`, "19:30"); }
  return data;
}
describe("ordinary shop details form", () => {
  it("updates ordinary fields without changing calendars or integration settings", () => {
    const result = shopDetailsFromForm(form(), saved);
    expect(result).toMatchObject({ name: "My shop", email: "shop@example.test", phone: "+94715716717", sender: saved.sender, holidays: saved.holidays, specialHours: saved.specialHours, reminderWorkingDays: saved.reminderWorkingDays, calendarConfirmedThrough: saved.calendarConfirmedThrough, staffAlertsEnabled: true });
  });
  it("saves closed days without demanding hidden opening times", () => {
    const data = form(); data.delete("open-0"); data.delete("opens-0"); data.delete("closes-0");
    expect(shopDetailsFromForm(data, saved).hours[0]).toBeNull();
  });
  it("rejects invalid opening hours and invalid contact details", () => {
    const data = form(); data.set("closes-1", "08:00");
    expect(() => shopDetailsFromForm(data, saved)).toThrow();
    const invalid = form(); invalid.set("phone", "123");
    expect(() => shopDetailsFromForm(invalid, saved)).toThrow();
  });
});
