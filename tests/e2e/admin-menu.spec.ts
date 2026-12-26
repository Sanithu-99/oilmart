import "dotenv/config";
import { randomBytes, randomUUID } from "node:crypto";
import { PrismaPg } from "@prisma/adapter-pg";
import { expect as baseExpect, test, type Page } from "@playwright/test";
import { hash } from "bcryptjs";
import { PrismaClient, type Prisma } from "../../src/generated/prisma/client";
import { adminMenu } from "../../src/lib/admin/navigation";
import { businessSettingsSchema } from "../../src/features/business/rules";

const expect = baseExpect.configure({ timeout: 15_000 });
const connectionString = process.env.DATABASE_URL!;
if (!["localhost", "127.0.0.1"].includes(new URL(connectionString).hostname)) throw new Error("Run admin menu tests against a disposable local database.");
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
const suffix = randomUUID().slice(0, 8);
const password = randomBytes(24).toString("base64url");
const email = `menu-owner-${suffix}@local.invalid`;
const limitedEmail = `menu-staff-${suffix}@local.invalid`;
let userIds: string[] = [];
let roleId: string;
let previousSettings: Awaited<ReturnType<typeof db.storeSetting.findFirst>>;
const calendar = { holidays: [{ date: "2027-01-15", name: "QA confirmed holiday", closed: true, nonWorking: true }], specialHours: [{ date: "2027-02-01", hours: null }], calendarConfirmedThrough: "2027-12-31", reminderWorkingDays: [4, 2, 0] };

test.beforeAll(async () => {
  const owner = await db.role.findUniqueOrThrow({ where: { key: "owner" } });
  const staff = await db.role.create({ data: { key: `qa-menu-${suffix}`, name: "QA orders only", permissions: { create: ["admin.dashboard.read", "orders.read"].map((key) => ({ permission: { connect: { key } } })) } } });
  roleId = staff.id;
  const passwordHash = await hash(password, 4);
  const admin = await db.user.create({ data: { name: "QA Shop Owner", email, passwordHash, roles: { create: { roleId: owner.id } } } });
  const limited = await db.user.create({ data: { name: "QA Order Staff", email: limitedEmail, passwordHash, roles: { create: { roleId } } } });
  userIds = [admin.id, limited.id];
  const where = { key_locale: { key: "business.settings", locale: "EN" as const } };
  previousSettings = await db.storeSetting.findUnique({ where });
  const value = businessSettingsSchema.parse(calendar);
  await db.storeSetting.upsert({ where, create: { key: "business.settings", locale: "EN", value }, update: { value } });
});

test.afterAll(async () => {
  const where = { key_locale: { key: "business.settings", locale: "EN" as const } };
  if (previousSettings) await db.storeSetting.update({ where, data: { value: previousSettings.value as Prisma.InputJsonValue, public: previousSettings.public } });
  else await db.storeSetting.deleteMany({ where: { key: "business.settings", locale: "EN" } });
  await db.auditLog.deleteMany({ where: { actorId: { in: userIds } } });
  await db.user.deleteMany({ where: { id: { in: userIds } } });
  if (roleId) await db.role.delete({ where: { id: roleId } });
  await db.$disconnect();
});

async function login(page: Page, account = email) {
  page.setDefaultTimeout(15_000);
  await page.goto("/admin/login");
  await page.getByLabel("Email address").fill(account);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in securely" }).click();
  await expect(page).toHaveURL(/\/admin$/);
}

async function primaryMenu(page: Page) {
  if (page.viewportSize()!.width <= 760) {
    const details = page.locator(".admin-mobile-menu");
    if (!await details.evaluate((element) => (element as HTMLDetailsElement).open)) await details.locator("summary").click();
    return page.getByRole("navigation", { name: "Mobile admin navigation" });
  }
  return page.getByRole("navigation", { name: "Admin navigation", exact: true });
}

test("six familiar sections keep every admin page reachable and responsive", async ({ page }, info) => {
  test.setTimeout(240_000);
  await login(page);
  await expect((await primaryMenu(page)).getByRole("link")).toHaveText(["Home", "Orders", "Products", "Stock", "Customers", "Settings"]);
  if (page.viewportSize()!.width <= 760) await page.getByRole("button", { name: "Close navigation" }).click();
  await page.screenshot({ path: info.outputPath("simple-home.png"), fullPage: true, caret: "initial" });
  for (const group of adminMenu.filter((item) => item.id !== "home")) {
    await (await primaryMenu(page)).getByRole("link", { name: group.label, exact: true }).click();
    for (const item of group.items) {
      if (item.advanced) {
        const details = page.locator(".admin-section-navigation details");
        if (!await details.evaluate((element) => (element as HTMLDetailsElement).open)) await details.locator("summary").click();
      }
      const nav = page.getByRole("navigation", { name: item.advanced ? `More ${group.label.toLowerCase()} tools` : `${group.label} pages`, exact: true });
      await nav.getByRole("link", { name: item.label, exact: true }).click();
      await expect(page).toHaveURL(new RegExp(`${item.href}$`));
      await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
      await expect(page.locator("body")).not.toContainText("Application error:");
      expect.soft(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${item.href} at ${page.viewportSize()!.width}px`).toBeLessThanOrEqual(1);
      await expect(page.locator(".admin-section-navigation").getByRole("link", { name: item.label, exact: true })).toHaveAttribute("aria-current", "page");
    }
  }
});

test("shop details save without JSON and keep the existing holiday calendar", async ({ page }, info) => {
  await login(page);
  await page.goto("/admin/settings");
  const form = page.getByRole("form", { name: "Shop details", exact: true });
  await form.getByLabel("Shop name").fill(`QA Shop ${suffix}`);
  await form.getByLabel("Phone number").fill("+94 71 571 6717");
  await form.getByLabel("Sunday", { exact: true }).uncheck();
  await form.getByLabel("Tuesday opens", { exact: true }).fill("10:00");
  await form.getByLabel("Tuesday closes", { exact: true }).fill("18:00");
  await form.getByRole("button", { name: "Save shop details" }).click();
  await expect(form.getByRole("status")).toHaveText("Shop details saved.");
  const saved = businessSettingsSchema.parse((await db.storeSetting.findUniqueOrThrow({ where: { key_locale: { key: "business.settings", locale: "EN" } } })).value);
  expect(saved).toMatchObject({ ...calendar, name: `QA Shop ${suffix}`, phone: "+94715716717" });
  expect(saved.hours[0]).toBeNull();
  expect(saved.hours[2]).toEqual({ opens: "10:00", closes: "18:00" });
  await page.reload();
  await expect(form.getByLabel("Shop name")).toHaveValue(`QA Shop ${suffix}`);
  await expect(form.getByLabel("Sunday", { exact: true })).not.toBeChecked();
  await page.screenshot({ path: info.outputPath("simple-shop-settings.png"), fullPage: true, caret: "initial" });
  await form.getByLabel("Tuesday closes", { exact: true }).fill("08:00");
  await form.getByRole("button", { name: "Save shop details" }).click();
  await expect(form.getByRole("alert")).toContainText("Closing time must be later");
  await expect(form.getByLabel("Tuesday closes", { exact: true })).toHaveValue("08:00");
  expect(businessSettingsSchema.parse((await db.storeSetting.findUniqueOrThrow({ where: { key_locale: { key: "business.settings", locale: "EN" } } })).value).hours[2]?.closes).toBe("18:00");
});

test("staff only see permitted sections and cannot open shop settings", async ({ page }) => {
  await login(page, limitedEmail);
  await expect((await primaryMenu(page)).getByRole("link")).toHaveText(["Home", "Orders"]);
  await page.goto("/admin/settings");
  await expect(page).toHaveURL(/\/admin\?forbidden=1/);
  await expect(page.getByRole("heading", { name: "Home", exact: true })).toBeVisible();
  await expect(page.getByRole("form", { name: "Shop details", exact: true })).toHaveCount(0);
});
