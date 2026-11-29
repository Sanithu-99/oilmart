import { describe, expect, it } from "vitest";
import { assertPaymentCollectible, createPreorderPlan, currentCollection, readPreorderPlan, settlementOutcome, splitPreorderTotal } from "@/features/orders/preorder";
import { decimalMoney, deliverySettingsSchema, minorDecimal, quoteDelivery } from "@/features/orders/delivery";

describe("50% approved preorder installments", () => {
  const snapshot = () => ({ kind: "PREORDER_GOODS", stockConfirmed: false, depositRequestConfirmed: true, preorder: createPreorderPlan(10001n) });
  it("splits odd minor units exactly and never loses money", () => { expect(splitPreorderTotal(10001n)).toEqual({ depositMinor: 5001n, balanceMinor: 5000n }); expect(() => splitPreorderTotal(0n)).toThrow(); });
  it("does not collect a full price as the deposit", () => {
    const order = { status: "PENDING_PAYMENT", totalMinor: 10001n, pricingSnapshot: snapshot() };
    expect(assertPaymentCollectible(order, { amountMinor: 5001n }).stage).toBe("DEPOSIT"); expect(() => assertPaymentCollectible(order, { amountMinor: 10001n })).toThrow();
  });
  it("requires explicit shop confirmation before collecting the approved deposit", () => { expect(() => assertPaymentCollectible({ status: "PENDING_PAYMENT", totalMinor: 10001n, pricingSnapshot: { ...snapshot(), depositRequestConfirmed: false } }, { amountMinor: 5001n })).toThrow(/approval/); });
  it("records deposit date and ten working days without marking fully paid or committing stock", () => {
    const now = new Date("2026-11-27T09:00:00Z"), outcome = settlementOutcome({ status: "PENDING_PAYMENT", totalMinor: 10001n, pricingSnapshot: snapshot() }, now);
    expect(outcome.status).toBe("PROCESSING"); expect(outcome.commitStock).toBe(false); const plan = readPreorderPlan(outcome.snapshot, 10001n)!;
    expect(plan.phase).toBe("DEPOSIT_PAID"); expect(plan.depositPaidAt).toBe(now.toISOString()); expect(plan.arrivalWorkingDays).toBe(10);
    expect(currentCollection({ status: "PROCESSING", totalMinor: 10001n, pricingSnapshot: outcome.snapshot }).amountMinor).toBe(0n);
  });
  it("collects the exact balance only after physical stock arrival", () => {
    const original = snapshot(), preorder = { ...original.preorder, phase: "BALANCE_DUE", depositPaidAt: "2026-11-27T09:00:00Z", stockArrivedAt: "2026-12-02T09:00:00Z" };
    const order = { status: "PENDING_PAYMENT", totalMinor: 10001n, pricingSnapshot: { ...original, stockConfirmed: true, preorder } };
    expect(assertPaymentCollectible(order, { amountMinor: 5000n }).stage).toBe("BALANCE"); expect(settlementOutcome(order).commitStock).toBe(true);
    expect(() => assertPaymentCollectible({ ...order, pricingSnapshot: { ...order.pricingSnapshot, stockConfirmed: false } }, { amountMinor: 5000n })).toThrow(/stock/);
  });
  it("rejects altered installment plans", () => { expect(() => readPreorderPlan({ ...snapshot(), preorder: { ...snapshot().preorder, depositMinor: "1" } }, 10001n)).toThrow(/review/); });
});
describe("owner-defined delivery quotes", () => {
  const settings = deliverySettingsSchema.parse({ enabled: true, zones: [{ id: "town", name: "Owner configured town", feeMinor: "55000", minOrderMinor: "100000", maxOrderMinor: "1000000", enabled: true }] });
  it("has no invented zones or rates by default", () => { expect(deliverySettingsSchema.parse({})).toEqual({ enabled: false, zones: [], instructions: "" }); });
  it("uses only an enabled zone and its exact flat rate within configured order limits", () => { expect(quoteDelivery(settings, "town", 100000n).feeMinor).toBe("55000"); expect(() => quoteDelivery(settings, "unknown", 100000n)).toThrow(); expect(() => quoteDelivery(settings, "town", 99999n)).toThrow(/limits/); expect(() => quoteDelivery(settings, "town", 1000001n)).toThrow(/limits/); });
  it("rejects disabled delivery, duplicate zones and inverted limits", () => {
    expect(() => quoteDelivery({ ...settings, enabled: false }, "town", 100000n)).toThrow();
    expect(deliverySettingsSchema.safeParse({ ...settings, zones: [settings.zones[0], settings.zones[0]] }).success).toBe(false);
    expect(deliverySettingsSchema.safeParse({ ...settings, zones: [{ ...settings.zones[0], minOrderMinor: "200", maxOrderMinor: "100" }] }).success).toBe(false);
  });
  it("converts configured money without floating point rounding or negative amounts", () => { expect(decimalMoney("1234.5")).toBe("123450"); expect(minorDecimal("123450")).toBe("1234.50"); expect(() => decimalMoney("-1")).toThrow(); expect(() => decimalMoney("1.001")).toThrow(); });
});
