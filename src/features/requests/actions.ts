"use server";

import Decimal from "decimal.js";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireCustomer } from "@/features/customer/auth/authorization";
import { requireAdmin } from "@/features/admin/auth/authorization";
import { writeAudit } from "@/features/admin/audit";
import { db } from "@/lib/db/client";
import { assertPersistentRateLimit } from "@/lib/security/admin-rate-limit";
import { commerceCopy } from "@/lib/i18n/commerce";
import { requestSchema, quotationFeeMinor, assertPreorderDecision, assertQuotationEditable, RequestValidationError } from "./validation";
import { enqueueNotification } from "@/features/business/notifications";

export type RequestState = { reference?: string; error?: string; invalidFields?: string[] };

export async function submitRequestAction(_state: RequestState, form: FormData): Promise<RequestState> {
  const locale = String(form.get("locale") ?? "en");
  const parsed = requestSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: commerceCopy(locale).failed, invalidFields: parsed.error.issues.map((issue) => String(issue.path[0])) };
  const input = parsed.data;
  try {
    const customer = await requireCustomer();
    if (!customer.user.emailVerified) return { error: locale === "en" ? "Verify your email before sending a request." : commerceCopy(locale).failed };
    await assertPersistentRateLimit("customer-request", customer.id, 10, 60 * 60_000);
    const reference = `${input.kind === "quote" ? "QUO" : "PRE"}-${input.requestKey}`;
    const notes = [input.vehicle && `Vehicle / customer reference: ${input.vehicle}`, input.notes].filter(Boolean).join("\n");
    await db.$transaction(async (tx) => {
      const existing = input.kind === "quote" ? await tx.quotation.findUnique({ where: { reference } }) : await tx.preOrder.findUnique({ where: { reference } });
      if (existing) {
        if (existing.customerId !== customer.id) throw new Error("Invalid reference");
        return;
      }
      const product = input.productSlug ? await tx.product.findFirst({ where: { slug: input.productSlug, status: "ACTIVE" }, include: { variants: { where: { active: true }, orderBy: { sortOrder: "asc" } } } }) : null;
      if (input.productSlug && !product) throw new Error("Product unavailable");
      const variant = input.variantId ? product?.variants.find((item) => item.id === input.variantId) : product?.variants[0];
      if (product && !variant) throw new Error("Select a valid size");
      const contact = { customerId: customer.id, customerName: input.name, customerPhone: input.phone, customerEmail: customer.user.email, notes };
      if (input.kind === "preorder") {
        if (product && (!product.acceptsPreOrders || !variant)) throw new Error("Pre-orders are unavailable");
        if (!product && input.requestedProduct.length < 3) throw new Error("Enter the requested product name");
        const quantity = new Decimal(input.quantity);
        if (variant && (quantity.lt(variant.minQuantity.toString()) || !quantity.minus(variant.minQuantity.toString()).mod(variant.quantityStep.toString()).isZero())) throw new Error("Invalid quantity");
        await tx.preOrder.create({ data: { ...contact, reference, productId: product?.id, variantId: variant?.id, requestedProduct: product?.name ?? input.requestedProduct, requestDetails: { brand: input.brand, grade: input.grade, packSize: input.packSize, vehicle: input.vehicle }, quantity: input.quantity, status: "PENDING_APPROVAL", history: { create: { toStatus: "PENDING_APPROVAL", actorId: customer.userId, notes: "Customer requested approval; no stock reserved or payment collected." } } } });
      } else {
        await tx.quotation.create({ data: { ...contact, reference, status: "REQUESTED", feeCollectionEnabled: false, feePaid: false, items: { create: { productId: product?.id, variantId: variant?.id, requestedName: product?.name ?? (input.vehicle || "Customer quotation request"), requestedQuantity: input.quantity } }, history: { create: { toStatus: "REQUESTED", actorId: customer.userId, notes: "Owner must set and confirm the fee before payment." } } } });
      }
      await enqueueNotification(tx,{customerId:customer.id,email:customer.user.email,phone:input.phone,event:input.kind==="preorder"?"PREORDER_REQUESTED":"QUOTATION_REQUESTED",key:`${reference}:requested`,message:`${reference}: your request was received. Wait for supplier availability, specification, price or quotation-fee approval before payment.`,path:`/${locale}/requests?kind=${input.kind}`});
    }, { isolationLevel: "Serializable" });
    revalidatePath(`/${locale}/requests`);
    revalidatePath("/admin/requests");
    return { reference };
  } catch { return { error: commerceCopy(locale).failed }; }
}

export async function reviewRequestAction(_state: RequestState, form: FormData): Promise<RequestState> {
  const input = z.object({ id: z.string().min(1), kind: z.enum(["quote", "preorder"]), updatedAt: z.coerce.date(), decision: z.enum(["APPROVED", "REJECTED", "PREPARED"]), notes: z.string().trim().min(3).max(2000), fee: z.string().default(""), unitPrice: z.string().optional(), specification: z.string().trim().max(1000).optional(), supplierConfirmed: z.string().optional(), matchedVariantId: z.string().optional() }).safeParse(Object.fromEntries(form));
  if (!input.success) return { error: "Enter a review note and a valid fee for quotations." };
  try {
    const data = input.data;
    const actor = await requireAdmin(data.kind === "quote" ? "quotations.manage" : "preorders.manage");
    await db.$transaction(async (tx) => {
      if (data.kind === "quote") {
        const before = await tx.quotation.findUniqueOrThrow({ where: { id: data.id } });
        assertQuotationEditable(before.status);
        if (data.decision !== "PREPARED" && data.decision !== "REJECTED") throw new RequestValidationError("Invalid quotation decision");
        const feeMinor = data.decision === "PREPARED" ? quotationFeeMinor(data.fee) : before.feeMinor;
        const result = await tx.quotation.updateMany({ where: { id: data.id, updatedAt: data.updatedAt }, data: { status: data.decision, feeMinor, terms: data.notes, reviewedById: actor.id, reviewedAt: new Date(), feeCollectionEnabled: false, feePaid: false } });
        if (result.count !== 1) throw new RequestValidationError("This request changed. Reload and try again.");
        await tx.quotationHistory.create({ data: { quotationId: data.id, fromStatus: before.status, toStatus: data.decision, actorId: actor.id, notes: `${data.notes}\nFee (minor units): ${feeMinor}` } });
        await enqueueNotification(tx,{customerId:before.customerId,email:before.customerEmail,event:"QUOTATION_FEE",key:`${before.id}:review:${data.updatedAt.toISOString()}`,message:`${before.reference}: ${data.notes}. Review the individually assigned quotation fee in your account before proceeding.`,path:"/en/requests?kind=quote"});
        await writeAudit(tx, actor, { action: "QUOTATION_REVIEWED", entityType: "Quotation", entityId: data.id, before, after: { status: data.decision, feeMinor: feeMinor.toString(), terms: data.notes } });
      } else {
        const before = await tx.preOrder.findUniqueOrThrow({ where: { id: data.id } });
        if (!(before.status === "APPROVED" && !before.approvedUnitPriceMinor && !before.orderId)) assertPreorderDecision(before.status);
        if (data.decision === "PREPARED") throw new RequestValidationError("Invalid pre-order decision");
        if (data.decision === "APPROVED" && (data.supplierConfirmed !== "on" || !data.specification || !data.unitPrice || quotationFeeMinor(data.unitPrice) <= 0n)) throw new RequestValidationError("Confirm supplier availability, exact specification and a positive approved unit price.");
        const matched = data.decision === "APPROVED" && !before.variantId ? await tx.productVariant.findUniqueOrThrow({ where: { id: data.matchedVariantId || "" }, include: { product: true } }) : null;
        if (matched && (!matched.active || matched.product.status !== "ACTIVE")) throw new RequestValidationError("Select an active catalogue variant before approving payment");
        const result = await tx.preOrder.updateMany({ where: { id: data.id, updatedAt: data.updatedAt }, data: { status: data.decision, decisionNotes: data.notes, reviewedById: actor.id, reviewedAt: new Date(), ...(data.decision === "APPROVED" ? { approvedUnitPriceMinor: quotationFeeMinor(data.unitPrice!), approvedSpecification: data.specification, supplierConfirmedAt: new Date(), ...(matched ? { productId: matched.productId, variantId: matched.id } : {}) } : {}) } });
        if (result.count !== 1) throw new RequestValidationError("This request changed. Reload and try again.");
        await tx.preOrderHistory.create({ data: { preOrderId: data.id, fromStatus: before.status, toStatus: data.decision, actorId: actor.id, notes: data.notes } });
        await enqueueNotification(tx,{customerId:before.customerId,email:before.customerEmail,phone:before.customerPhone,event:data.decision==="APPROVED"?"PREORDER_APPROVED":"PREORDER_STAGE",key:`${before.id}:review:${data.updatedAt.toISOString()}`,message:`${before.reference}: ${data.notes}. Review the confirmed specification, price and deposit terms in your account. Do not pay until the shop confirms your payment request.`,path:"/en/requests?kind=preorder"});
        await writeAudit(tx, actor, { action: "PREORDER_REVIEWED", entityType: "PreOrder", entityId: data.id, before, after: { status: data.decision, decisionNotes: data.notes } });
      }
    }, { isolationLevel: "Serializable" });
    revalidatePath("/admin/requests");
    for (const locale of ["en", "si", "ta"]) revalidatePath(`/${locale}/requests`);
    return { reference: "Review saved. No payment collected or order created." };
  } catch (error) { return { error: error instanceof RequestValidationError ? error.message : "Could not save review. Check your access, reload and retry." }; }
}
