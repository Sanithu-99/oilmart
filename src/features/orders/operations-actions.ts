"use server";
import { enqueueNotification } from "@/features/business/notifications";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createHash } from "node:crypto";
import Decimal from "decimal.js";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db/client";
import { requireCustomer } from "@/features/customer/auth/authorization";
import { requireAdmin } from "@/features/admin/auth/authorization";
import { writeAudit } from "@/features/admin/audit";
import { getBusinessSettings } from "@/features/business/settings";
import { colomboDate, isStoreOpen } from "@/features/business/rules";
import { loadManagedOrder, moveOrderStock } from "./service";
import { CommerceError } from "./rules";
import { courierSchema, assertPreorderTransition } from "./operations-rules";
import { readPreorderPlan } from "./preorder";
import { rupeesToMinor } from "@/lib/accounts/ledger";
const request = z.object({ id: z.string().min(1), version: z.coerce.date(), operation: z.enum(["COURIER", "EXTENSION_REQUEST", "CANCELLATION_REQUEST", "PREORDER_STAGE", "GRANT_EXTENSION", "HANDOVER", "REFUND_PENDING", "RECORD_REFUND", "TRANSFER_DEPOSIT", "RELEASE_ABANDONED"]), note: z.string().trim().min(3).max(1000) });
export async function orderOperations(form: FormData) {
  const input = request.parse(Object.fromEntries(form));
  const customerAction = ["COURIER","EXTENSION_REQUEST","CANCELLATION_REQUEST"].includes(input.operation);
  const customer = customerAction ? await requireCustomer() : null;
  const actor = customerAction ? { id: customer!.userId } : await requireAdmin("orders.manage");
  if (input.operation === "RELEASE_ABANDONED") await requireAdmin("inventory.adjust");
  const settings = await getBusinessSettings();
  await db.$transaction(async tx => {
    const order = await loadManagedOrder(tx, input.id, input.version);
    if (customer && order.customerId !== customer.id) throw new CommerceError("Order not found");
    const snapshot = (order.pricingSnapshot ?? {}) as Record<string, unknown>;
    const plan = readPreorderPlan(snapshot, order.totalMinor);
    const paid = order.payments.filter(p => p.status === "PAID").reduce((a,p) => a+p.amountMinor, 0n);
    const refunds = Array.isArray(snapshot.refunds) ? snapshot.refunds as Array<{ amountMinor: string }> : [];
    const refunded = refunds.reduce((a,r) => a+BigInt(r.amountMinor), 0n);
    const transferred = BigInt(String(snapshot.transferredMinor ?? "0"));
    let next = { ...snapshot };
    let status = order.status;
    if (input.operation === "COURIER") {
      if (paid-refunded < order.totalMinor || order.status !== "READY_FOR_PICKUP") throw new CommerceError("Full payment verification and order-ready confirmation are required before arranging a courier");
      const courier = courierSchema.parse(Object.fromEntries(form));
      if (new Date(courier.expectedAt) <= new Date() || !isStoreOpen(settings, new Date(courier.expectedAt), true)) throw new CommerceError("Choose an upcoming collection time during configured courier and store hours");
      next.courier = courier;
    } else if (input.operation === "EXTENSION_REQUEST") {
      if (!plan?.collectionDeadline || colomboDate() > String(snapshot.originalCollectionDeadline??plan.collectionDeadline) || snapshot.extensionRequestedAt) throw new CommerceError("Request an extension before the original collection period expires; an existing request remains available for staff review");
      next.extensionRequestedAt = new Date().toISOString();
      next.extensionRequestNote = input.note;
      next.originalCollectionDeadline = plan.collectionDeadline;
    } else if (input.operation === "CANCELLATION_REQUEST") {
      if (["COMPLETED","CANCELLED","REFUNDED"].includes(order.status)) throw new CommerceError("This order is closed");
      next.cancellationRequestedAt = new Date().toISOString();
      next.cancellationRequestNote = input.note;
    } else if (input.operation === "GRANT_EXTENSION") {
      const deadline = z.iso.date().parse(form.get("deadline"));
      if (!plan?.collectionDeadline || !snapshot.extensionRequestedAt || paid-refunded < order.totalMinor || deadline <= plan.collectionDeadline || deadline <= colomboDate() || ["COMPLETED","CANCELLED","REFUNDED"].includes(order.status)) throw new CommerceError("A timely customer request and verified full balance are required. Set a later deadline.");
      next = { ...next, extensionGrantedAt: new Date().toISOString(), preorder: { ...plan, collectionDeadline: deadline } };
    } else if (input.operation === "PREORDER_STAGE") {
      if (!plan || !plan.depositPaidAt) throw new CommerceError("Verify the deposit before supplier ordering");
      const stage = String(form.get("stage"));
      const current = String(snapshot.preorderStage ?? (plan.stockArrivedAt ? "ARRIVED_AT_STORE" : "DEPOSIT_CONFIRMED"));
      assertPreorderTransition(current, stage);
      if (stage === "ABANDONED" && (!plan.collectionDeadline || colomboDate() <= plan.collectionDeadline)) throw new CommerceError("The collection period has not expired");
      if (["REFUNDED","TRANSFERRED_TO_ALTERNATIVE_PRODUCT"].includes(stage)) throw new CommerceError("Record actual refund or deposit transfer separately with a verifiable financial reference");
      next.preorderStage = stage;
      if (stage === "SUPPLIER_UNABLE_TO_FULFIL") next.refundOffer = "Full deposit refund or full deposit transfer offered; target processing 3–5 working days.";
      // Abandonment never forfeits funds or releases stock automatically.
    } else if (input.operation === "HANDOVER") {
      if (order.status !== "READY_FOR_PICKUP" || paid-refunded < order.totalMinor) throw new CommerceError("Ready status and verified full payment are required for handover");
      if (snapshot.courier && !isStoreOpen(settings, new Date(), true)) throw new CommerceError("Courier handover is outside the configured collection hours");
      next.handover = { at: new Date().toISOString(), actorId: actor.id, note: input.note, courier: snapshot.courier ?? null };
      status = "COMPLETED";
    } else if (input.operation === "RELEASE_ABANDONED") {
      const accepted = snapshot.acceptedPreorderPolicy as { approvedAt?: string; body?: string; version?: string } | null;
      if (!plan?.stockArrivedAt || !plan.collectionDeadline || !plan.calendarConfirmed || !settings.calendarConfirmedThrough || settings.calendarConfirmedThrough < plan.collectionDeadline || plan.collectionDeadline >= colomboDate() || snapshot.preorderStage !== "ABANDONED" || snapshot.resaleReleasedAt || !accepted?.approvedAt || !accepted.body || !accepted.version || form.get("verified") !== "on" || refunded || transferred || snapshot.refundStatus || order.payments.some(p=>p.status==="AWAITING_VERIFICATION")) throw new CommerceError("Reviewed abandonment, a confirmed holiday calendar, an expired collection deadline, an accepted approved policy and explicit lawful-forfeiture/physical-stock confirmation are required. Resolve outstanding payment reports first.");
      if (order.inventoryCommittedAt) {
        for (const item of order.items) {
          const inventory = await tx.inventory.findUniqueOrThrow({where:{variantId:item.variantId}});
          const after = new Decimal(inventory.quantityOnHand.toString()).plus(item.quantity.toString()).toString();
          const changed = await tx.inventory.updateMany({where:{id:inventory.id,version:inventory.version},data:{quantityOnHand:after,version:{increment:1}}});
          if(changed.count!==1)throw new CommerceError("Stock changed during resale review");
          await tx.inventoryAdjustment.create({data:{inventoryId:inventory.id,type:"RETURN",quantityDelta:item.quantity,quantityBefore:inventory.quantityOnHand,quantityAfter:after,reason:`Management-approved abandoned collection release: ${input.note}`,referenceType:"Order",referenceId:order.id,idempotencyKey:`resale:${order.id}:${item.id}`,actorId:actor.id}});
        }
      } else if (snapshot.stockConfirmed === true) await moveOrderStock(tx,order,"release",actor.id);
      else throw new CommerceError("No received or reserved stock is available for resale review");
      await tx.payment.updateMany({where:{orderId:order.id,status:"PENDING"},data:{status:"CANCELLED"}});
      await tx.paymentAttempt.updateMany({where:{payment:{orderId:order.id},status:{in:["CREATED","PENDING"]}},data:{status:"CANCELLED"}});
      const deposit=BigInt(plan.depositMinor),forfeiture=paid<deposit?paid:deposit;
      next={...next,resaleReleasedAt:new Date().toISOString(),forfeitedMinor:forfeiture.toString(),forfeitureReviewedBy:actor.id,forfeitureReviewNote:input.note,...(paid>forfeiture?{refundStatus:"REFUND_PENDING"}:{})};
      status="CANCELLED";
    } else if (input.operation === "TRANSFER_DEPOSIT") {
      if (!plan || snapshot.preorderStage !== "SUPPLIER_UNABLE_TO_FULFIL" || refunded || transferred || paid <= 0n || form.get("verified") !== "on") throw new CommerceError("Supplier non-fulfilment, the full remaining deposit and recorded customer consent are required");
      const targetId = z.string().min(1).parse(form.get("alternativeOrderId"));
      if (targetId === order.id) throw new CommerceError("Choose a distinct alternative order");
      const target = await tx.order.findUniqueOrThrow({ where: { id: targetId }, include: { payments: true } });
      const targetSnapshot = target.pricingSnapshot as Record<string, unknown>;
      if (target.customerId !== order.customerId || target.status !== "DRAFT" || targetSnapshot.kind !== "GOODS" || target.payments.length || target.totalMinor < paid) throw new CommerceError("The alternative must be this customer's unpaid draft merchandise order with a total at least equal to the full deposit");
      await tx.payment.create({ data: { orderId: target.id, method: "MANUAL_OTHER", amountMinor: paid, status: "PAID", provider: "deposit-transfer", providerReference: order.id, verifiedAt: new Date() } });
      await tx.order.update({ where: { id: target.id }, data: { pricingSnapshot: { ...targetSnapshot, partialReceivedMinor: paid.toString(), depositTransferredFrom: order.id } as Prisma.InputJsonObject } });
      next = { ...next, transferredMinor: paid.toString(), transferredToOrderId: target.id, preorderStage: "TRANSFERRED_TO_ALTERNATIVE_PRODUCT" };
      status = "CANCELLED";
      await tx.orderNote.create({ data: { orderId: target.id, authorId: actor.id, internal: false, body: `Full deposit transferred from ${order.orderNumber}: ${paid} cents. Customer consent: ${input.note}` } });
    } else if (input.operation === "REFUND_PENDING") {
      if (paid <= refunded+transferred) throw new CommerceError("No refundable verified payment remains");
      if (order.payments.some(p => p.status === "AWAITING_VERIFICATION")) throw new CommerceError("Check the customer's reported payment before starting a refund");
      next.refundStatus = "REFUND_PENDING";
    } else if (input.operation === "RECORD_REFUND") {
      if (order.sourceQuotation?.purchaseOrderId) throw new CommerceError("This quotation fee was already credited to a purchase. Reconcile the purchase credit before refunding the fee.");
      const amount = String(rupeesToMinor(form.get("amount")) ?? 0n);
      const reference = z.string().trim().min(3).max(160).parse(form.get("reference"));
      const method = z.string().trim().min(2).max(100).parse(form.get("method"));
      if (snapshot.refundStatus !== "REFUND_PENDING" || form.get("verified") !== "on" || BigInt(amount) <= 0n || refunded+transferred+BigInt(amount) > paid) throw new CommerceError("Confirm an actual completed refund within the verified paid balance");
      const refundKey = createHash("sha256").update(`${method.toLowerCase().replace(/\s+/g,"")}|${reference.toUpperCase().replace(/\s+/g,"")}`).digest("hex");
      await tx.storeSetting.create({ data: { key: `financial.refund.${refundKey}`, locale: "EN", public: false, value: { orderId: order.id, amountMinor: amount, reference, method, recordedBy: actor.id, completedAt: new Date().toISOString() } } });
      if (order.sourceQuotation) await tx.quotation.update({ where: { id: order.sourceQuotation.id }, data: { feePaid: false } });
      next.refunds = [...refunds, { amountMinor: amount, reference, method, at: new Date().toISOString(), actorId: actor.id }];
      next.refundStatus = refunded+BigInt(amount) === paid ? "REFUNDED" : "REFUND_PENDING";
      if (refunded+BigInt(amount) === paid) {
        status = "REFUNDED";
        // Goods still at the shop go back on sale. Goods already handed over return only when staff confirm them.
        if (order.inventoryCommittedAt) {
          if (!snapshot.resaleReleasedAt && (order.status !== "COMPLETED" || form.get("returned") === "on")) {
            for (const item of order.items) {
              const inventory = await tx.inventory.findUniqueOrThrow({ where: { variantId: item.variantId } });
              const after = new Decimal(inventory.quantityOnHand.toString()).plus(item.quantity.toString()).toString();
              const changed = await tx.inventory.updateMany({ where: { id: inventory.id, version: inventory.version }, data: { quantityOnHand: after, version: { increment: 1 } } });
              if (changed.count !== 1) throw new CommerceError("Stock changed while saving the refund. Reload and try again.");
              await tx.inventoryAdjustment.create({ data: { inventoryId: inventory.id, type: "RETURN", quantityDelta: item.quantity, quantityBefore: inventory.quantityOnHand, quantityAfter: after, reason: `Refunded order returned to stock: ${input.note}`, referenceType: "Order", referenceId: order.id, idempotencyKey: `refund-return:${order.id}:${item.id}`, actorId: actor.id } });
            }
            next.stockReturnedAt = new Date().toISOString();
          }
        } else if (snapshot.stockConfirmed === true && order.status !== "CANCELLED") await moveOrderStock(tx, order, "release", actor.id);
        await tx.payment.updateMany({ where: { orderId: order.id, status: "PENDING" }, data: { status: "CANCELLED" } });
        await tx.paymentAttempt.updateMany({ where: { payment: { orderId: order.id }, status: { in: ["CREATED", "PENDING"] } }, data: { status: "CANCELLED" } });
      }
    }
    await tx.order.update({ where: { id: order.id }, data: { pricingSnapshot: next as Prisma.InputJsonObject, status, ...(status === "COMPLETED" ? { completedAt: new Date() } : {}) } });
    await tx.orderNote.create({ data: { orderId: order.id, authorId: actor.id, internal: false, body: `${input.operation}: ${input.note}` } });
    if (status !== order.status) await tx.orderStatusHistory.create({ data: { orderId: order.id, fromStatus: order.status, toStatus: status, actorId: actor.id, reason: input.note } });
    await enqueueNotification(tx, { customerId: order.customerId, email: order.customerEmail, phone: order.customerPhone, event: input.operation, key: `${order.id}:${input.operation}:${input.version.toISOString()}`, message: `${order.orderNumber}: ${input.note}${typeof next.refundOffer === "string" ? ` ${next.refundOffer}` : ""}`, path: `/${order.locale.toLowerCase()}/account/orders/${order.id}` });
    await writeAudit(tx, actor, { action: input.operation, entityType: "Order", entityId: order.id, before: { status: order.status }, after: { status, note: input.note, stage: next.preorderStage, refundStatus: next.refundStatus } });
  }, { isolationLevel: "Serializable" });
  revalidatePath("/", "layout");
}
