import { getBusinessSettings } from "@/features/business/settings";
import { enqueueNotification } from "@/features/business/notifications";
import "server-only";
import { db } from "@/lib/db/client";
import { orderInclude, moveOrderStock } from "@/features/orders/service";
import { CommerceError, isPaymentOpen } from "@/features/orders/rules";
import { getPayHereConfig } from "./payhere-config";
import { payHereAmount, payHereNotificationSchema, verifyPayHereNotification } from "./payhere";
import { assertPaymentCollectible, readPreorderPlan, settlementOutcome } from "@/features/orders/preorder";
import type { Prisma } from "@/generated/prisma/client";

/** Browser returns never call this function. Only a verified provider notification can settle funds. */
export async function processPayHereNotification(fields: Record<string, string>) {
  const config = getPayHereConfig();
  if (!config) return { status: 503, message: "Payment provider is unavailable." };
  const parsed = payHereNotificationSchema.safeParse(fields);
  if (!parsed.success || !verifyPayHereNotification(config, parsed.data)) return { status: 400, message: "Invalid payment notification." };
  const input = parsed.data;
  const business = await getBusinessSettings();
  return db.$transaction(async (tx) => {
    const attempt = await tx.paymentAttempt.findUnique({ where: { id: input.order_id }, include: { payment: true } });
    if (!attempt) return { status: 404, message: "Payment request not found." };
    const metadata = attempt.requestMetadata as Record<string, unknown> | null;
    const payment = attempt.payment;
    const order = await tx.order.findUnique({ where: { id: payment.orderId }, include: orderInclude });
    if (!order || metadata?.provider !== "payhere" || metadata.merchantId !== config.merchantId || metadata.mode !== config.mode || metadata.currency !== input.payhere_currency || metadata.amountMinor !== payment.amountMinor.toString() || input.payhere_amount !== payHereAmount(payment.amountMinor) || payment.currency !== input.payhere_currency || payment.method !== "ONLINE_PROVIDER") return { status: 400, message: "Payment does not match the confirmed request." };
    const snapshot = order.pricingSnapshot as Record<string, unknown>;
    const plan = readPreorderPlan(snapshot, order.totalMinor);
    const stage = metadata.collectionStage ?? "FULL";
    const expectedAmount = stage === "DEPOSIT" && plan ? BigInt(plan.depositMinor) : stage === "BALANCE" && plan ? BigInt(plan.balanceMinor) : !plan && stage === "FULL" ? order.totalMinor : null;
    if (expectedAmount !== payment.amountMinor) return { status: 400, message: "Payment installment does not match the approved plan." };
    // A duplicate callback must never commit stock again or replace a settled reference.
    if (payment.status === "PAID") {
      if (input.status_code === "2" && payment.provider === "payhere" && payment.providerReference === input.payment_id && attempt.status === "SUCCEEDED") return { status: 200, message: "Payment already recorded." };
      await tx.auditLog.create({ data: { action: "PAYHERE_SETTLED_NOTIFICATION_REVIEW", entityType: "Order", entityId: order.id, metadata: { paymentId: input.payment_id, statusCode: input.status_code } } });
      return { status: 200, message: "Notification received for shop review." };
    }
    if (!(stage === "DEPOSIT" ? snapshot.depositRequestConfirmed === true && plan?.phase === "AWAITING_DEPOSIT" : snapshot.stockConfirmed === true) || !isPaymentOpen(order.status) || !["PENDING", "AWAITING_VERIFICATION"].includes(payment.status) || attempt.status === "CANCELLED") {
      await tx.auditLog.create({ data: { action: "PAYHERE_CLOSED_ORDER_NOTIFICATION_REVIEW", entityType: "Order", entityId: order.id, metadata: { paymentId: input.payment_id, statusCode: input.status_code, attemptId: attempt.id } } });
      return { status: 200, message: "Notification received for shop reconciliation." };
    }
    if (input.status_code !== "2") {
      if (input.status_code !== "0") await tx.paymentAttempt.update({ where: { id: attempt.id }, data: { status: "FAILED", failureCode: input.status_code, failureMessage: "Provider did not report a successful payment." } });
      return { status: 200, message: "Payment status recorded; no funds confirmed." };
    }
    assertPaymentCollectible(order, payment);
    const claimed = await tx.payment.updateMany({ where: { id: payment.id, status: { in: ["PENDING", "AWAITING_VERIFICATION"] } }, data: { status: "PAID", provider: "payhere", providerReference: input.payment_id, verifiedAt: new Date() } });
    if (claimed.count !== 1) throw new CommerceError("Payment changed during verification.");
    const outcome = settlementOutcome(order, new Date(), business);
    if (outcome.commitStock) await moveOrderStock(tx, order, "commit", null);
    await tx.paymentAttempt.update({ where: { id: attempt.id }, data: { status: "SUCCEEDED", providerAttemptId: input.payment_id, responseMetadata: { provider: "payhere", paymentId: input.payment_id, statusCode: input.status_code }, failureCode: null, failureMessage: null } });
    const changed = await tx.order.updateMany({ where: { id: order.id, updatedAt: order.updatedAt, status: order.status }, data: { status: outcome.status, pricingSnapshot: outcome.snapshot as Prisma.InputJsonObject, ...(outcome.commitStock ? { inventoryCommittedAt: new Date() } : {}) } });
    if (changed.count !== 1) throw new CommerceError("Order changed during verification.");
    if (order.sourceQuotation) {
      await tx.quotation.update({ where: { id: order.sourceQuotation.id }, data: { feePaid: true } });
      await tx.quotationHistory.create({ data: { quotationId: order.sourceQuotation.id, fromStatus: "ACCEPTED", toStatus: "ACCEPTED", notes: "Quotation service fee verified by PayHere notification." } });
    }
    await tx.orderStatusHistory.create({ data: { orderId: order.id, fromStatus: order.status, toStatus: outcome.status, reason: outcome.commitStock ? "Payment verified through the signed PayHere server notification." : "50% pre-order deposit verified. Supplier ordering may proceed; arrival at the store is within ten working days. The remaining balance is unpaid." } });
    await tx.auditLog.create({ data: { action: "PAYHERE_PAYMENT_VERIFIED", entityType: "Order", entityId: order.id, after: { amountMinor: payment.amountMinor.toString(), paymentId: input.payment_id, attemptId: attempt.id, collectionStage: stage } } });
    await enqueueNotification(tx,{customerId:order.customerId,email:order.customerEmail,phone:order.customerPhone,event:order.sourceQuotation?"QUOTATION_FEE_VERIFIED":stage==="DEPOSIT"?"DEPOSIT_CONFIRMED":"VERIFY_PAYMENT",key:`payhere:${attempt.id}:verified`,message:`${order.orderNumber}: the exact payment was verified through the signed payment-provider notification. Check your account for the current balance and collection status.`,path:`/${order.locale.toLowerCase()}/account/orders/${order.id}`,sms:true});
    return { status: 200, message: "Payment verified." };
  }, { isolationLevel: "Serializable", maxWait: 10000, timeout: 20000 });
}
