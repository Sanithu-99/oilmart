import { getCurrentCustomer } from "@/features/customer/auth/authorization";
import { getAuthorizedAdmin } from "@/features/admin/auth/authorization";
import { getBusinessSettings } from "@/features/business/settings";
import { getPaymentSettings } from "@/features/payments/settings";
import { commercePdf } from "@/features/business/pdf";
import { db } from "@/lib/db/client";
import { formatLkr } from "@/lib/pricing/money";
export async function GET(_request:Request,{params}:{params:Promise<{id:string}>}){
 const [customer,admin]=await Promise.all([getCurrentCustomer(),getAuthorizedAdmin("orders.read")]);
 if(!customer&&!admin)return new Response(null,{status:404});
 const order=await db.order.findUnique({where:{id:(await params).id},include:{items:true,payments:true}});
 if(!order||(!admin&&order.customerId!==customer?.id))return new Response(null,{status:404});
 const business=await getBusinessSettings(),bank=await getPaymentSettings();
 const paid=order.payments.filter(p=>p.status==="PAID").reduce((sum,p)=>sum+p.amountMinor,0n);
 const snapshot=order.pricingSnapshot as Record<string,unknown>;
 const refundRecords=Array.isArray(snapshot.refunds)?snapshot.refunds as {amountMinor:string}[]:[];
 const refunded=refundRecords.reduce((sum,r)=>sum+BigInt(r.amountMinor),0n);
 const bytes=await commercePdf({kind:paid>0n?"Invoice & payment statement":"Pro forma invoice — payment unverified",reference:order.orderNumber,business,customer:order.customerName,phone:order.customerPhone,email:order.customerEmail,issued:order.createdAt.toLocaleString("en-LK",{timeZone:"Asia/Colombo"}),items:order.items.map(i=>({name:`${i.productName} ${i.variantName??""}`,quantity:i.quantity.toString(),unitPrice:formatLkr(i.unitPriceMinor),total:formatLkr(i.lineTotalMinor)})),totals:[`Order total: ${formatLkr(order.totalMinor)}`,`Verified payments: ${formatLkr(paid)}`,`Recorded refunds: ${formatLkr(refunded)}`,`Outstanding before refunds: ${formatLkr(!["CANCELLED","REFUNDED"].includes(order.status)&&order.totalMinor>paid?order.totalMinor-paid:0n)}`],terms:`Order status: ${order.status}. ${typeof snapshot.terms==="string"?snapshot.terms:""} Payment receipt upload is not proof of verified funds.`,bank:[bank.bankName,bank.branch,`Account: ${bank.accountNumber}`,`Holder: ${bank.accountName||"Pending confirmation — contact the store before transferring"}`]});
 return new Response(Buffer.from(bytes),{headers:{"content-type":"application/pdf","content-disposition":`attachment; filename="invoice-${order.id}.pdf"`,"cache-control":"private, no-store","x-robots-tag":"noindex, nofollow"}});
}
