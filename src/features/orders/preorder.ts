import { z } from "zod";
import { CommerceError, isPaymentOpen } from "./rules";
import { addWorkingDays, colomboDate, type BusinessSettings } from "@/features/business/rules";

const planSchema = z.object({
  phase: z.enum(["AWAITING_DEPOSIT", "DEPOSIT_PAID", "BALANCE_DUE", "PAID"]),
  depositMinor: z.string().regex(/^\d+$/), balanceMinor: z.string().regex(/^\d+$/),
  approved: z.literal(true), depositPaidAt: z.string().datetime().nullable().default(null),
  arrivalWorkingDays: z.literal(10), stockArrivedAt: z.string().datetime().nullable().default(null),
  expectedArrivalDate: z.iso.date().optional(), collectionDeadline: z.iso.date().optional(), calendarConfirmed: z.boolean().optional(),
});
export type PreorderPlan = z.infer<typeof planSchema>;
export function splitPreorderTotal(total: bigint) {
  if (total <= 0n) throw new CommerceError("A pre-order needs a confirmed positive price.");
  const depositMinor = (total + 1n) / 2n;
  return { depositMinor, balanceMinor: total - depositMinor };
}
export function createPreorderPlan(total: bigint): PreorderPlan {
  const split = splitPreorderTotal(total);
  return { phase: "AWAITING_DEPOSIT", approved: true, depositMinor: split.depositMinor.toString(), balanceMinor: split.balanceMinor.toString(), depositPaidAt: null, stockArrivedAt: null, arrivalWorkingDays: 10 };
}
export function readPreorderPlan(snapshot: Record<string, unknown>, total: bigint): PreorderPlan | null {
  if (snapshot.kind !== "PREORDER_GOODS") return null;
  const plan = planSchema.safeParse(snapshot.preorder);
  const expected = splitPreorderTotal(total);
  if (!plan.success || plan.data.depositMinor !== expected.depositMinor.toString() || plan.data.balanceMinor !== expected.balanceMinor.toString()) throw new CommerceError("The pre-order payment plan needs a shop review.");
  return plan.data;
}
type OrderPaymentContext = { status: string; totalMinor: bigint; pricingSnapshot: unknown };
export function currentCollection(order: OrderPaymentContext) {
  const snapshot = (order.pricingSnapshot ?? {}) as Record<string, unknown>;
  const partial = typeof snapshot.partialReceivedMinor === "string" && /^\d+$/.test(snapshot.partialReceivedMinor) ? BigInt(snapshot.partialReceivedMinor) : 0n;
  const remaining = (amount: bigint) => { if (partial > amount) throw new CommerceError("Partial payments need an accounting review"); return amount-partial; };
  const plan = readPreorderPlan(snapshot, order.totalMinor);
  if (!plan) return { stage: "FULL" as const, amountMinor: remaining(order.totalMinor), plan: null };
  if (plan.phase === "AWAITING_DEPOSIT") return { stage: "DEPOSIT" as const, amountMinor: remaining(BigInt(plan.depositMinor)), plan };
  if (plan.phase === "BALANCE_DUE") return { stage: "BALANCE" as const, amountMinor: remaining(BigInt(plan.balanceMinor)), plan };
  return { stage: "CLOSED" as const, amountMinor: 0n, plan };
}
export function assertPaymentCollectible(order: OrderPaymentContext, payment: { amountMinor: bigint }) {
  const snapshot = (order.pricingSnapshot ?? {}) as Record<string, unknown>, collection = currentCollection(order);
  if (snapshot.refundStatus || snapshot.transferredMinor || ["SUPPLIER_UNABLE_TO_FULFIL","CUSTOMER_CANCELLED","ABANDONED"].includes(String(snapshot.preorderStage))) throw new CommerceError("Payments are blocked while management reconciles this order exception");
  if (!isPaymentOpen(order.status) || collection.stage === "CLOSED" || collection.amountMinor <= 0n || payment.amountMinor !== collection.amountMinor) throw new CommerceError("The payment does not match the amount currently due.");
  if (collection.stage === "DEPOSIT") {
    if (snapshot.depositRequestConfirmed !== true) throw new CommerceError("Shop approval is required before requesting the pre-order deposit.");
  } else if (snapshot.stockConfirmed !== true) throw new CommerceError("Shop stock confirmation is required before payment.");
  return collection;
}
export function settlementOutcome(order: OrderPaymentContext, now = new Date(), settings?: Pick<BusinessSettings, "holidays" | "calendarConfirmedThrough">) {
  const snapshot = (order.pricingSnapshot ?? {}) as Record<string, unknown>, collection = currentCollection(order);
  if (collection.stage === "DEPOSIT" && collection.plan) {
    const expectedArrivalDate = addWorkingDays(colomboDate(now), 10, settings ?? { holidays: [] });
    return { status: "PROCESSING" as const, commitStock: false, snapshot: { ...snapshot, partialReceivedMinor: "0", paymentReview: "VERIFIED", preorder: { ...collection.plan, phase: "DEPOSIT_PAID", depositPaidAt: now.toISOString(), expectedArrivalDate, calendarConfirmed: Boolean(settings?.calendarConfirmedThrough && settings.calendarConfirmedThrough >= expectedArrivalDate) } } };
  }
  if (collection.stage === "CLOSED") throw new CommerceError("There is no payable pre-order installment.");
  return { status: "PAID" as const, commitStock: true, snapshot: collection.plan ? { ...snapshot, partialReceivedMinor: "0", paymentReview: "VERIFIED", preorder: { ...collection.plan, phase: "PAID" } } : { ...snapshot, partialReceivedMinor: "0" } };
}
