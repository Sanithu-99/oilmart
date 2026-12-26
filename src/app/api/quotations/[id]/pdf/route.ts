import { getCurrentCustomer } from "@/features/customer/auth/authorization";
import { getAuthorizedAdmin } from "@/features/admin/auth/authorization";
import { getBusinessSettings } from "@/features/business/settings";
import { getPaymentSettings } from "@/features/payments/settings";
import { commercePdf } from "@/features/business/pdf";
import { db } from "@/lib/db/client";
import { formatLkr } from "@/lib/pricing/money";
export async function GET(_request:Request,{params}:{params:Promise<{id:string}>}){
 const [customer,admin]=await Promise.all([getCurrentCustomer(),getAuthorizedAdmin("quotations.manage")]);
 if(!customer&&!admin)return new Response(null,{status:404});
 const quote=await db.quotation.findUnique({where:{id:(await params).id},include:{items:true}});
 if(!quote?.issuedAt||(!admin&&quote.customerId!==customer?.id))return new Response(null,{status:404});
 const business=await getBusinessSettings(),bank=await getPaymentSettings();
 const credit=quote.feePaid?(quote.feeMinor>(quote.totalMinor??0n)?quote.totalMinor??0n:quote.feeMinor):0n;
 const bytes=await commercePdf({kind:"Quotation",reference:quote.reference,business,customer:quote.customerName,phone:quote.customerPhone,email:quote.customerEmail,vehicle:quote.notes,issued:quote.issuedAt.toLocaleString("en-LK",{timeZone:"Asia/Colombo"}),expires:quote.validUntil?.toLocaleString("en-LK",{timeZone:"Asia/Colombo"}),items:quote.items.map(i=>({name:i.requestedName,quantity:i.requestedQuantity.toString(),unitPrice:formatLkr(i.quotedUnitPriceMinor??0n),total:formatLkr(i.lineTotalMinor??0n)})),totals:[`Product total: ${formatLkr(quote.totalMinor??0n)}`,`Quotation fee: ${formatLkr(quote.feeMinor)}`,`Verified fee credit on purchase within validity: ${formatLkr(credit)}`,`Final payable: ${formatLkr((quote.totalMinor??0n)-credit)}`],terms:quote.terms??"",bank:[bank.bankName,bank.branch,`Account: ${bank.accountNumber}`,`Holder: ${bank.accountName||"Pending confirmation — do not transfer until confirmed"}`]});
 return new Response(Buffer.from(bytes),{headers:{"content-type":"application/pdf","content-disposition":`attachment; filename="quotation-${quote.id}.pdf"`,"cache-control":"private, no-store","x-robots-tag":"noindex, nofollow"}});
}
