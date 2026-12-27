import { describe, expect, it, vi } from "vitest";

import { monthRange, parseLedgerEntry, rupeesToMinor, shiftMonth, validMonth } from "@/lib/accounts/ledger";
import { orderMoney } from "@/lib/accounts/order-money";
import { paymentInstructions } from "@/features/payments/instructions";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/db/client", () => ({ db: {} }));
import { paymentSettingsSchema } from "@/features/payments/settings";

const now = new Date("2026-12-31T20:00:00Z"); // already 1 January in Sri Lanka

describe("sales and expenses", () => {
  it("reads rupees exactly and refuses unclear amounts", () => {
    expect(rupeesToMinor("2,500.5")).toBe(250050n);
    expect(rupeesToMinor("1,25,000")).toBe(12500000n);
    for (const bad of ["", "0", "-5", "1.234", "1,25", "abc", "1e5", "9999999999999"]) expect(rupeesToMinor(bad)).toBeNull();
  });
  it("uses the Sri Lankan date for months and future dates", () => {
    expect(validMonth(undefined, now)).toBe("2027-01");
    expect(validMonth("2027-02", now)).toBe("2027-01");
    expect(validMonth("2026-13", now)).toBe("2027-01");
    expect(shiftMonth("2027-01", -1)).toBe("2026-12");
    expect(monthRange("2026-12").end.toISOString()).toBe("2026-12-31T18:30:00.000Z");
    const entry = { kind: "SALE", category: "Shop sales", amount: "10" };
    expect(parseLedgerEntry({ ...entry, date: "2027-01-01" }, now)).toHaveProperty("data");
    expect(parseLedgerEntry({ ...entry, date: "2027-01-02" }, now)).toHaveProperty("error");
    expect(parseLedgerEntry({ ...entry, category: "Rent", date: "2027-01-01" }, now)).toHaveProperty("error");
  });
  it("shows bank details only while bank transfer is on", () => {
    expect(paymentInstructions(paymentSettingsSchema.parse({}), "BANK")).toEqual(["Cash: pay at the store."]);
    const bank = paymentSettingsSchema.parse({ bankEnabled: true, accountName: "QA", accountNumber: "123" });
    expect(paymentInstructions(bank, "CASH")).toEqual(["Cash: pay at the store."]);
    expect(paymentInstructions(bank, "BANK").join()).toContain("123");
  });
  it("separates moved deposits from money still due", () => {
    expect(orderMoney({ totalMinor: 150n, status: "DRAFT", pricingSnapshot: {}, payments: [{ status: "PAID", amountMinor: 100n, provider: "deposit-transfer" }, { status: "PENDING", amountMinor: 50n }] })).toMatchObject({ paidMinor: 100n, movedInMinor: 100n, dueMinor: 50n });
  });
});
