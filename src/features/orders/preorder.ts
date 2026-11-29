import { z } from "zod";
import { CommerceError, isPaymentOpen } from "./rules";

const planSchema = z.object({
  phase: z.enum(["AWAITING_DEPOSIT", "DEPOSIT_PAID", "BALANCE_DUE", "PAID"]),
  depositMinor: z.string().regex(/^\d+$/), balanceMinor: z.string().regex(/^\d+$/),
  approved: z.literal(true), depositPaidAt: z.string().datetime().nullable().default(null),
  arrivalWorkingDays: z.literal(10), stockArrivedAt: z.string().datetime().nullable().default(null),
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
  const snapshot = order.pricingSnapshot as Record<string, unknown>;
  const plan = readPreorderPlan(snapshot, order.totalMinor);
  if (!plan) return { stage: "FULL" as const, amountMinor: order.totalMinor, plan: null };
  if (plan.phase === "AWAITING_DEPOSIT") return { stage: "DEPOSIT" as const, amountMinor: BigInt(plan.depositMinor), plan };
  if (plan.phase === "BALANCE_DUE") return { stage: "BALANCE" as const, amountMinor: BigInt(plan.balanceMinor), plan };
  return { stage: "CLOSED" as const, amountMinor: 0n, plan };
}
export function assertPaymentCollectible(order: OrderPaymentContext, payment: { amountMinor: bigint }) {
  const snapshot = order.pricingSnapshot as Record<string, unknown>, collection = currentCollection(order);
  if (!isPaymentOpen(order.status) || collection.stage === "CLOSED" || collection.amountMinor <= 0n || payment.amountMinor !== collection.amountMinor) throw new CommerceError("The payment does not match the amount currently due.");
  if (collection.stage === "DEPOSIT") {
    if (snapshot.depositRequestConfirmed !== true) throw new CommerceError("Shop approval is required before requesting the pre-order deposit.");
  } else if (snapshot.stockConfirmed !== true) throw new CommerceError("Shop stock confirmation is required before payment.");
  return collection;
}
export function settlementOutcome(order: OrderPaymentContext, now = new Date()) {
  const snapshot = order.pricingSnapshot as Record<string, unknown>, collection = currentCollection(order);
  if (collection.stage === "DEPOSIT" && collection.plan) return { status: "PROCESSING" as const, commitStock: false, snapshot: { ...snapshot, preorder: { ...collection.plan, phase: "DEPOSIT_PAID", depositPaidAt: now.toISOString() } } };
  if (collection.stage === "CLOSED") throw new CommerceError("There is no payable pre-order installment.");
  return { status: "PAID" as const, commitStock: true, snapshot: collection.plan ? { ...snapshot, preorder: { ...collection.plan, phase: "PAID" } } : snapshot };
}
