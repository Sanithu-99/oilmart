import { getCurrentCustomer } from "@/features/customer/auth/authorization";
import { getAuthorizedAdmin } from "@/features/admin/auth/authorization";
import { getBusinessSettings } from "@/features/business/settings";
import { getPaymentSettings } from "@/features/payments/settings";
import { commercePdf } from "@/features/business/pdf";
import { orderStatusLabel } from "@/lib/admin/labels";
import { db } from "@/lib/db/client";
import { paymentInstructions } from "@/features/payments/instructions";
import { orderMoney } from "@/lib/accounts/order-money";
import { formatLkr } from "@/lib/pricing/money";
import { withItemCode } from "@/lib/catalog/item-code";
export async function GET(_request:Request,{params}:{params:Promise<{id:string}>}){
 const [customer,admin]=await Promise.all([getCurrentCustomer(),getAuthorizedAdmin("orders.read")]);
 if(!customer&&!admin)return new Response(null,{status:404});
 const order=await db.order.findUnique({where:{id:(await params).id},include:{items:{include:{product:{select:{itemCode:true}}}},payments:true}});
 if(!order||(!admin&&order.customerId!==customer?.id))return new Response(null,{status:404});
 const business=await getBusinessSettings(),bank=await getPaymentSettings();
 const money=orderMoney(order),paid=money.paidMinor;
 const snapshot=order.pricingSnapshot as Record<string,unknown>;
 const line=(label:string,amount:bigint)=>`${label}: ${formatLkr(amount)}`;
 const totals=[
  ...(order.totalMinor!==order.subtotalMinor?[line(order.discountMinor>0n?"Total before discount":"Items total",order.subtotalMinor)]:[]),
  ...(order.discountMinor>0n?[line(snapshot.quotationFeeCreditMinor?"Less quotation fee already paid":"Less discount",-order.discountMinor)]:[]),
  ...(order.deliveryMinor>0n?[line("Delivery",order.deliveryMinor)]:[]),
  line("Order total",order.totalMinor),line("Paid",paid),
  ...(money.movedInMinor>0n?[line("Included in paid: deposit moved from another order",money.movedInMinor)]:[]),
  ...(money.movedOutMinor>0n?[line("Moved to another order",money.movedOutMinor)]:[]),
  ...(money.refundedMinor>0n?[line("Refunded",money.refundedMinor)]:[]),
  line("Left to pay",money.dueMinor),
 ];
 const bytes=await commercePdf({kind:paid>0n?"Invoice & payment statement":"Pro forma invoice — payment unverified",reference:order.orderNumber,business,customer:order.customerName,phone:order.customerPhone,email:order.customerEmail,issued:order.createdAt.toLocaleString("en-LK",{timeZone:"Asia/Colombo"}),items:order.items.map(i=>({name:withItemCode(`${i.productName} ${i.variantName??""}`,i.product?.itemCode),quantity:i.quantity.toString(),unitPrice:formatLkr(i.unitPriceMinor),total:`${formatLkr(i.lineTotalMinor)}${i.discountMinor>0n?` (after ${formatLkr(i.discountMinor)} discount)`:""}`})),totals,terms:`Order status: ${orderStatusLabel(order.status)}. ${typeof snapshot.terms==="string"?snapshot.terms:""} ${snapshot.paymentChoice==="CASH"?"":"Payment receipt upload is not proof of verified funds."}`,bank:paymentInstructions(bank,snapshot.paymentChoice)});
 return new Response(Buffer.from(bytes),{headers:{"content-type":"application/pdf","content-disposition":`attachment; filename="invoice-${order.id}.pdf"`,"cache-control":"private, no-store","x-robots-tag":"noindex, nofollow"}});
}
