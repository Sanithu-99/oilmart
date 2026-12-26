"use server";
import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db/client";
import { requireAdmin } from "@/features/admin/auth/authorization";
import { requireCustomer } from "@/features/customer/auth/authorization";
import { writeAudit } from "@/features/admin/audit";
import { enqueueNotification } from "@/features/business/notifications";
import { quotationCredit } from "@/features/orders/operations-rules";
import { multiplyMinorUnits } from "@/lib/pricing/money";
import { getPaymentSettings, enabledPaymentMethods } from "@/features/payments/settings";
const lineSchema = z.object({ variantId: z.string().min(1), quantity: z.string().regex(/^\d+(?:\.\d{1,6})?$/).refine(v => Number(v)>0 && Number(v)<=10000), unitPriceMinor: z.string().regex(/^\d{1,12}$/) });
export async function issueQuotation(form: FormData) {
  const actor = await requireAdmin("quotations.manage");
  const id = z.string().min(1).parse(form.get("id")), version = z.coerce.date().parse(form.get("version"));
  const raw = String(form.get("items") ?? "");
  if (raw.length > 50000) throw new Error("Quotation is too large");
  const items = z.array(lineSchema).min(1).max(100).parse(JSON.parse(raw));
  const terms = z.string().trim().min(3).max(4000).parse(form.get("terms"));
  await db.$transaction(async tx => {
    const quote = await tx.quotation.findUniqueOrThrow({ where: { id } });
    if (quote.updatedAt.getTime() !== version.getTime() || quote.purchaseOrderId || !["ACCEPTED","PREPARED","SENT"].includes(quote.status) || quote.feeMinor > 0n && !quote.feePaid) throw new Error("Verify the assigned fee before issuing an itemized quotation. Reload if it changed.");
    const variants = await tx.productVariant.findMany({ where: { id: { in: items.map(i=>i.variantId) }, active: true }, include: { product: true } });
    if (items.some(i=>!variants.some(v=>v.id===i.variantId))) throw new Error("A quoted variant is unavailable");
    const priced = items.map(i=>({ ...i, total: multiplyMinorUnits(BigInt(i.unitPriceMinor),i.quantity) }));
    const total = priced.reduce((sum,i)=>sum+i.total,0n), now = new Date(), validUntil = new Date(now.getTime()+7*24*60*60_000);
    await tx.quotationItem.deleteMany({ where: { quotationId: id } });
    await tx.quotationItem.createMany({ data: priced.map(i=>({ quotationId:id, productId:variants.find(v=>v.id===i.variantId)!.productId, variantId:i.variantId, requestedName:variants.find(v=>v.id===i.variantId)!.product.name, requestedQuantity:i.quantity, quotedUnitPriceMinor:BigInt(i.unitPriceMinor), lineTotalMinor:i.total })) });
    await tx.quotation.update({ where: { id }, data: { status:"SENT", subtotalMinor:total, totalMinor:total, issuedAt:now, validUntil, terms } });
    await tx.quotationHistory.create({ data: { quotationId:id, fromStatus:quote.status, toStatus:"SENT", actorId:actor.id, notes:`Itemized quotation issued. Valid until ${validUntil.toISOString()}. ${terms}` } });
    await enqueueNotification(tx,{ customerId:quote.customerId,email:quote.customerEmail,event:"QUOTATION_ISSUED",key:`${id}:issued:${version.toISOString()}`,message:`${quote.reference}: your itemized quotation is ready and valid for seven days. A paid quotation fee is credited once when you proceed within its validity period.`,path:"/en/account/quotations" });
    await writeAudit(tx,actor,{ action:"QUOTATION_ISSUED",entityType:"Quotation",entityId:id,before:quote,after:{totalMinor:total.toString(),items:priced.map(i=>({...i,total:i.total.toString()})),validUntil} });
  },{isolationLevel:"Serializable"});
  revalidatePath("/","layout");
}
export async function acceptQuotation(form: FormData) {
  const customer = await requireCustomer();
  const id = z.string().min(1).parse(form.get("id")), version = z.coerce.date().parse(form.get("version"));
  const locale = z.enum(["en","si","ta"]).parse(form.get("locale"));
  const method = z.enum(["CASH","BANK","PHONE","HOSTED"]).parse(form.get("method"));
  if (form.get("accepted") !== "on") throw new Error("Accept the exact specification, price and quotation terms");
  const settings = await getPaymentSettings();
  if (!enabledPaymentMethods(settings).includes(method)) throw new Error("Payment method unavailable");
  await db.$transaction(async tx=>{
    const quote = await tx.quotation.findFirstOrThrow({where:{id,customerId:customer.id},include:{items:true,order:{include:{payments:true}}}});
    if(quote.purchaseOrderId) return;
    if(quote.updatedAt.getTime()!==version.getTime()||quote.status!=="SENT"||!quote.issuedAt||!quote.validUntil||quote.totalMinor===null)throw new Error("Quotation changed or is not issued");
    const feeSnapshot = quote.order?.pricingSnapshot as Record<string,unknown> | undefined;
    const refunds = Array.isArray(feeSnapshot?.refunds) ? feeSnapshot.refunds as {amountMinor:string}[] : [];
    const netFeePaid = (quote.order?.payments.filter(p=>p.status==="PAID").reduce((sum,p)=>sum+p.amountMinor,0n)??0n)-refunds.reduce((sum,r)=>sum+BigInt(r.amountMinor),0n);
    const paidFee = quote.feePaid && (quote.feeMinor===0n || quote.order?.status!=="REFUNDED" && netFeePaid>=quote.feeMinor);
    if(quote.feeMinor>0n&&!paidFee)throw new Error("Quotation fee must be verified");
    const {credit,payable}=quotationCredit(quote.totalMinor,quote.feeMinor,paidFee,quote.issuedAt,quote.validUntil);
    if(!quote.items.length||quote.items.some(i=>!i.variantId||!i.productId||i.quotedUnitPriceMinor===null||i.lineTotalMinor===null))throw new Error("Itemized quotation incomplete");
    const variants=await tx.productVariant.findMany({where:{id:{in:quote.items.map(i=>i.variantId!)},active:true,product:{status:"ACTIVE"}},include:{inventory:true}});
    if(quote.items.some(i=>!variants.some(v=>v.id===i.variantId)))throw new Error("A quoted product is no longer available");
    const order=await tx.order.create({data:{orderNumber:`SOM-${randomUUID()}`,customerId:customer.id,status:"DRAFT",fulfillmentMethod:"PICKUP",locale:locale.toUpperCase() as "EN"|"SI"|"TA",customerName:quote.customerName,customerPhone:quote.customerPhone,customerEmail:quote.customerEmail,subtotalMinor:quote.totalMinor,discountMinor:credit,totalMinor:payable,pricingSnapshot:{kind:"GOODS",paymentChoice:method,stockConfirmed:false,quotationId:id,quotationFeeCreditMinor:credit.toString(),termsAcceptedAt:new Date().toISOString(),terms:quote.terms},items:{create:quote.items.map(i=>({productId:i.productId!,variantId:i.variantId!,sku:variants.find(v=>v.id===i.variantId)!.sku,productName:i.requestedName,variantName:variants.find(v=>v.id===i.variantId)!.name,quantity:i.requestedQuantity,unitPriceMinor:i.quotedUnitPriceMinor!,lineTotalMinor:i.lineTotalMinor!}))},statusHistory:{create:{toStatus:"DRAFT",actorId:customer.userId,reason:"Issued quotation accepted with a single verified fee credit. Stock confirmation required before payment."}}}});
    await tx.quotation.update({where:{id},data:{purchaseOrderId:order.id,feeCreditedAt:credit>0n?new Date():null,status:"CONVERTED_TO_ORDER",acceptedAt:new Date()}});
    await tx.quotationHistory.create({data:{quotationId:id,fromStatus:"SENT",toStatus:"CONVERTED_TO_ORDER",actorId:customer.userId,notes:`Converted to ${order.orderNumber}; credit ${credit} cents once.`}});
    await writeAudit(tx,{id:customer.userId},{action:"QUOTATION_CONVERTED",entityType:"Quotation",entityId:id,after:{orderId:order.id,creditMinor:credit.toString()}});
    await enqueueNotification(tx,{customerId:customer.id,email:quote.customerEmail,event:"ORDER_REQUESTED",key:`quote:${id}:converted`,message:`${order.orderNumber}: quotation accepted. Verified quotation fee credit applied once. Wait for stock confirmation before payment.`,path:`/${locale}/account/orders/${order.id}`});
  },{isolationLevel:"Serializable"});
  revalidatePath("/","layout");
}
