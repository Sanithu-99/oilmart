import { enqueueNotification } from "@/features/business/notifications";
import "server-only";
import { randomUUID } from "node:crypto";
import Decimal from "decimal.js";
import { db } from "@/lib/db/client";
import { calculatePrice } from "@/features/pricing/service";
import { resolvePromotionUnitPrice } from "@/features/pricing/promotions";
import { enabledPaymentMethods, getPaymentSettings } from "@/features/payments/settings";
import { writeAudit } from "@/features/admin/audit";
import type { Prisma } from "@/generated/prisma/client";
import { assertCurrentVersion, assertQuantity, CommerceError, stockMovement, purchaseFingerprint, type checkoutSchema } from "./rules";
import type { z } from "zod";
import { createPreorderPlan } from "./preorder";
import { deliveryAddressSchema, deliverySettingsSchema, quoteDelivery } from "./delivery";
import { publicRetailPrice } from "@/lib/catalog/public-price";
import { loyaltyPricingEnabled } from "@/lib/config/features";

const orderInclude = { items: { include: { product: { select: { itemCode: true } } } }, payments: { include: { attempts: { orderBy: { createdAt: "desc" as const }, take: 1 } } }, sourceQuotation: true, sourcePreOrder: true } satisfies Prisma.OrderInclude;
export type ManagedOrder = Prisma.OrderGetPayload<{ include: typeof orderInclude }>;
export { orderInclude };

export async function createOrder(customerId: string, userId: string, input: z.infer<typeof checkoutSchema>) {
  if (input.fulfillment === "DELIVERY") throw new CommerceError("Store pickup only. Arrange your own courier after full payment verification and shop readiness confirmation.");
  const settings = await getPaymentSettings();
  if (!enabledPaymentMethods(settings).includes(input.method)) throw new CommerceError("This payment method is unavailable. Choose another method.");
  return db.$transaction(async (tx) => {
    const customer = await tx.customerProfile.findUniqueOrThrow({ where: { id: customerId }, include: { user: true, loyaltyMembership: true } });
    if (!customer.user.emailVerified || !customer.user.phone) throw new CommerceError("Verify your email and add a mobile number in your account before ordering.");
    const source = input.source === "cart"
      ? await tx.cart.findFirst({ where: { id: input.sourceId, customerId }, include: { items: true } })
      : input.source === "preorder"
        ? await tx.preOrder.findFirst({ where: { id: input.sourceId, customerId } })
        : await tx.quotation.findFirst({ where: { id: input.sourceId, customerId } });
    if (!source) throw new CommerceError("Request not found.");
    const existing = input.source === "cart" ? await tx.order.findUnique({ where: { cartId: source.id } }) : "orderId" in source && source.orderId ? await tx.order.findUnique({ where: { id: source.orderId } }) : null;
    if (existing) {
      if (existing.customerId !== customerId) throw new CommerceError("Request not found.");
      return existing;
    }
    if (input.source !== "cart" && (!input.sourceVersion || source.updatedAt.toISOString() !== input.sourceVersion)) throw new CommerceError("This request changed. Reload and review the current terms before accepting.");
    const now = new Date();
    const policy = input.source === "preorder" ? await tx.contentEntry.findUnique({where:{key_locale:{key:"policy.preorder-policy",locale:input.locale.toUpperCase() as "EN"|"SI"|"TA"}}}) : null;
    const approvedPolicy = policy?.status === "ACTIVE" && !!(policy.data as {approvedAt?:string}|null)?.approvedAt ? policy : null;
    if (approvedPolicy && input.policyVersion !== approvedPolicy.updatedAt.toISOString()) throw new CommerceError("The pre-order policy changed. Reload and review the current policy before accepting.");
    if ("expiresAt" in source && source.expiresAt && source.expiresAt <= now) throw new CommerceError("This request has expired.");
    if (input.source === "cart" && source.status !== "ACTIVE") throw new CommerceError("This cart is no longer active.");
    if (input.source === "preorder" && source.status !== "APPROVED") throw new CommerceError("Shop approval is required before continuing with a pre-order.");
    if (input.source === "preorder" && (!("variantId" in source) || !source.variantId || !("approvedUnitPriceMinor" in source) || !source.approvedUnitPriceMinor || !("supplierConfirmedAt" in source) || !source.supplierConfirmedAt)) throw new CommerceError("The shop must confirm supplier availability and the approved price before payment.");
    if (input.source === "preorder" && input.preorderTermsAccepted !== "on") throw new CommerceError("Accept the 50% pre-order deposit and ten-working-day arrival terms before continuing.");
    if ("validUntil" in source && source.validUntil && source.validUntil <= now) throw new CommerceError("This quotation has expired.");
    if (input.source === "quotation" && !["PREPARED", "SENT"].includes(source.status)) throw new CommerceError("The owner must prepare your quotation fee first.");
    const fee = "feeMinor" in source ? source.feeMinor : null;
    const requested = "items" in source ? source.items.map((item) => ({ variantId: item.variantId, quantity: item.quantity.toString() })) : "variantId" in source ? [{ variantId: source.variantId ?? "", quantity: source.quantity.toString() }] : [];
    if (fee === null && !requested.length) throw new CommerceError("Your cart is empty.");
    const variants = await tx.productVariant.findMany({ where: { id: { in: requested.map((item) => item.variantId) }, active: true, product: { status: "ACTIVE" } }, include: { inventory: true, product: { include: { brand: true } } } });
    const membership = customer.loyaltyMembership;
    const loyaltyEligible = loyaltyPricingEnabled && Boolean(customer.user.emailVerified && customer.user.phoneVerifiedAt && membership?.status === "ACTIVE" && (!membership.expiresAt || membership.expiresAt > now));
    const promotions = await tx.promotion.findMany({ where: { active: true, AND: [{ OR: [{ startsAt: null }, { startsAt: { lte: now } }] }, { OR: [{ endsAt: null }, { endsAt: { gte: now } }] }] }, include: { products: true, categories: true } });
    const pricedInput = requested.map((item) => {
      const variant = variants.find((entry) => entry.id === item.variantId);
      if (!variant) throw new CommerceError("A selected product or size is unavailable.");
      if (input.source === "cart" && (!variant.inventory || new Decimal(variant.inventory.quantityOnHand.toString()).minus(variant.inventory.quantityReserved.toString()).lt(item.quantity))) throw new CommerceError("Insufficient available stock. Request a pre-order or contact the store.");
      assertQuantity(item.quantity, variant.minQuantity.toString(), variant.quantityStep.toString());
      const standardUnitPriceMinor = input.source === "preorder" && "approvedUnitPriceMinor" in source && source.approvedUnitPriceMinor ? source.approvedUnitPriceMinor : publicRetailPrice(variant.product, variant.priceOverrideMinor, variant.name).priceMinor;
      if (standardUnitPriceMinor <= 0n) throw new CommerceError("Ask the shop to confirm the price before ordering.");
      const loyaltyUnitPriceMinor = variant.loyaltyPriceMinor ?? variant.product.loyaltyPriceMinor;
      const base = loyaltyEligible && loyaltyUnitPriceMinor != null ? loyaltyUnitPriceMinor : standardUnitPriceMinor;
      const promotion = input.source === "preorder" ? undefined : resolvePromotionUnitPrice({ productId: variant.productId, categoryId: variant.product.categoryId, baseUnitPriceMinor: base, loyaltyEligible, promotions: promotions.map((entry) => ({ ...entry, productIds: entry.products.map((p) => p.productId), categoryIds: entry.categories.map((c) => c.categoryId) })) });
      return { productId: variant.productId, quantity: item.quantity, standardUnitPriceMinor, loyaltyUnitPriceMinor, promotionUnitPriceMinor: promotion?.unitPriceMinor };
    });
    // Actual hosted payments never use the unapproved card-surcharge estimate.
    const pricing = calculatePrice(pricedInput, { loyaltyEligible });
    if (input.source === "cart" && (!input.fingerprint || input.fingerprint !== purchaseFingerprint(requested.map((item, index) => ({ ...item, unitPriceMinor: pricing.lines[index]!.unitPriceMinor.toString() }))))) throw new CommerceError("Your cart changed. Reload and review the selected items before continuing.");
    let deliveryMinor = 0n;
    let deliveryAddress: Prisma.InputJsonObject | undefined;
    let deliveryZone: Prisma.InputJsonObject | undefined;
    if (input.fulfillment === "DELIVERY") {
      if (input.method === "CASH") throw new CommerceError("Cash on delivery is not enabled. Choose an available electronic payment or store pickup.");
      if (fee !== null) throw new CommerceError("A quotation preparation fee has no delivery. Request delivery with the merchandise order.");
      const deliveryRow = await tx.storeSetting.findUnique({ where: { key_locale: { key: "commerce.delivery", locale: "EN" } } });
      if ((deliveryRow?.updatedAt.toISOString() ?? "") !== input.deliverySettingsVersion) throw new CommerceError("Delivery fees or areas changed. Reload and review the current options.");
      const deliverySettings = deliverySettingsSchema.parse(deliveryRow?.value ?? {});
      const zone = quoteDelivery(deliverySettings, input.deliveryZoneId ?? "", pricing.totalMinor);
      const address = deliveryAddressSchema.safeParse({ line1: input.deliveryLine1, line2: input.deliveryLine2 ?? "", city: input.deliveryCity, postalCode: input.deliveryPostalCode, instructions: input.deliveryInstructions ?? "" });
      if (!address.success) throw new CommerceError("Enter a complete Sri Lankan delivery address and five-digit postal code.");
      deliveryMinor = BigInt(zone.feeMinor);
      deliveryAddress = { ...address.data, country: "LK", zoneId: zone.id, zoneName: zone.name };
      deliveryZone = { id: zone.id, name: zone.name, feeMinor: zone.feeMinor, settingsVersion: deliveryRow?.updatedAt.toISOString() ?? "" };
    }
    const total = fee ?? pricing.totalMinor + deliveryMinor;
    if (total !== BigInt(input.expectedTotal)) throw new CommerceError("The price changed. Reload and review the current total before continuing.");
    const order = await tx.order.create({ data: {
      orderNumber: `SOM-${randomUUID()}`, customerId, cartId: input.source === "cart" ? source.id : null,
      status: "DRAFT", fulfillmentMethod: input.fulfillment ?? "PICKUP", locale: input.locale.toUpperCase() as "EN" | "SI" | "TA", customerName: customer.user.name ?? customer.firstName ?? "Customer", customerPhone: customer.user.phone, customerEmail: customer.user.email, ...(deliveryAddress ? { deliveryAddress } : {}),
      subtotalMinor: fee ?? pricing.subtotalMinor, discountMinor: fee !== null ? 0n : pricing.discountMinor, deliveryMinor, totalMinor: total,
      pricingSnapshot: { kind: fee !== null ? "QUOTATION_FEE" : input.source === "preorder" ? "PREORDER_GOODS" : "GOODS", source: input.source, sourceId: source.id, paymentChoice: input.method, loyaltyEligible, stockConfirmed: false, ...(deliveryZone ? { deliveryZone } : {}), ...(input.source === "preorder" ? { acceptedPreorderPolicy: approvedPolicy ? {id:approvedPolicy.id,version:approvedPolicy.updatedAt.toISOString(),body:approvedPolicy.body,approvedAt:(approvedPolicy.data as {approvedAt:string}).approvedAt,acceptedAt:now.toISOString()} : null, preorder: createPreorderPlan(total), preorderTermsAcceptedAt: now.toISOString(), depositRequestConfirmed: false } : {}), feeAcceptedMinor: fee?.toString() ?? null, feeTerms: "terms" in source ? source.terms : null }, placedAt: now,
      items: { create: requested.map((item, index) => { const variant = variants.find((entry) => entry.id === item.variantId)!; return { productId: variant.productId, variantId: variant.id, sku: variant.sku, productName: variant.product.name, variantName: variant.name, quantity: item.quantity, unitPriceMinor: pricing.lines[index]!.unitPriceMinor, discountMinor: pricing.lines[index]!.lineDiscountMinor, lineTotalMinor: pricing.lines[index]!.lineTotalMinor }; }) },
      statusHistory: { create: { toStatus: "DRAFT", actorId: userId, reason: fee !== null ? "Customer accepted the owner-set quotation fee. Awaiting shop confirmation." : input.source === "preorder" ? "Approved pre-order accepted. A 50% deposit must be verified before supplier ordering; typical arrival is ten working days after verified deposit." : "Awaiting physical stock confirmation. No payment requested." } },
    } });
    if (input.source === "cart") await tx.cart.update({ where: { id: source.id }, data: { status: "CONVERTED" } });
    if (input.source === "preorder") {
      await tx.preOrder.update({ where: { id: source.id }, data: { status: "CONVERTED_TO_ORDER", orderId: order.id } });
      await tx.preOrderHistory.create({ data: { preOrderId: source.id, fromStatus: "APPROVED", toStatus: "CONVERTED_TO_ORDER", actorId: userId, notes: `Customer accepted a 50% deposit plan for ${order.orderNumber}. Do not place the supplier order until the deposit is verified.` } });
    }
    if (input.source === "quotation") {
      await tx.quotation.update({ where: { id: source.id }, data: { status: "ACCEPTED", acceptedAt: now, orderId: order.id, feeCollectionEnabled: true } });
      await tx.quotationHistory.create({ data: { quotationId: source.id, fromStatus: source.status as "PREPARED" | "SENT", toStatus: "ACCEPTED", actorId: userId, notes: `Customer accepted quotation service fee ${total} minor units. No funds collected.` } });
    }
    await writeAudit(tx, { id: userId }, { action: "ORDER_REQUESTED", entityType: "Order", entityId: order.id, after: { totalMinor: total.toString(), source: input.source } });
    await enqueueNotification(tx, { customerId, email: order.customerEmail, phone: order.customerPhone, event: "ORDER_REQUESTED", key: `${order.id}:requested`, message: `${order.orderNumber}: request received. Wait for shop approval and payment instructions. Store pickup only.`, path: `/${input.locale}/account/orders/${order.id}` });
    return order;
  }, { isolationLevel: "Serializable", maxWait: 10000, timeout: 20000 });
}

export async function moveOrderStock(tx: Prisma.TransactionClient, order: ManagedOrder, operation: "reserve" | "release" | "commit", actorId: string | null) {
  for (const item of order.items) {
    const inventory = await tx.inventory.findUnique({ where: { variantId: item.variantId }, include: { variant: { include: { product: true } } } });
    if (!inventory || operation === "reserve" && (!inventory.variant.active || inventory.variant.product.status !== "ACTIVE")) throw new CommerceError("A selected size is no longer available.");
    const next = stockMovement(inventory.quantityOnHand.toString(), inventory.quantityReserved.toString(), item.quantity.toString(), operation);
    const changed = await tx.inventory.updateMany({ where: { id: inventory.id, version: inventory.version }, data: { quantityOnHand: next.onHand, quantityReserved: next.reserved, version: { increment: 1 } } });
    if (changed.count !== 1) throw new CommerceError("Stock changed while saving. Reload and try again.");
    if (operation === "commit") await tx.inventoryAdjustment.create({ data: { inventoryId: inventory.id, type: "SALE", quantityDelta: new Decimal(item.quantity.toString()).negated().toString(), quantityBefore: inventory.quantityOnHand.toString(), quantityAfter: next.onHand, reason: "Verified order payment", referenceType: "Order", referenceId: order.id, idempotencyKey: `order-sale:${order.id}:${item.id}`, actorId } });
  }
}

export async function loadManagedOrder(tx: Prisma.TransactionClient, id: string, expected: Date) {
  const order = await tx.order.findUnique({ where: { id }, include: orderInclude });
  if (!order) throw new CommerceError("Order not found.");
  assertCurrentVersion(order.updatedAt, expected);
  return order;
}
