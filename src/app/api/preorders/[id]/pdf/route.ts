import { getCurrentCustomer } from "@/features/customer/auth/authorization";
import { getAuthorizedAdmin } from "@/features/admin/auth/authorization";
import { getBusinessSettings } from "@/features/business/settings";
import { getPaymentSettings } from "@/features/payments/settings";
import { commercePdf } from "@/features/business/pdf";
import { splitPreorderTotal } from "@/features/orders/preorder";
import { db } from "@/lib/db/client";
import { formatLkr,multiplyMinorUnits } from "@/lib/pricing/money";
export async function GET(_request:Request,{params}:{params:Promise<{id:string}>}){
 const [customer,admin]=await Promise.all([getCurrentCustomer(),getAuthorizedAdmin("preorders.manage")]);
 if(!customer&&!admin)return new Response(null,{status:404});
 const request=await db.preOrder.findUnique({where:{id:(await params).id},include:{product:true,variant:true}});
 if(!request?.approvedUnitPriceMinor||!request.supplierConfirmedAt||!request.product||!request.variant||(!admin&&request.customerId!==customer?.id))return new Response(null,{status:404});
 const business=await getBusinessSettings(),bank=await getPaymentSettings(),total=multiplyMinorUnits(request.approvedUnitPriceMinor,request.quantity.toString()),split=splitPreorderTotal(total);
 const bytes=await commercePdf({kind:"Pre-order approval / pro forma invoice",reference:request.reference,business,customer:request.customerName,phone:request.customerPhone,email:request.customerEmail,vehicle:request.notes,issued:(request.reviewedAt??request.updatedAt).toLocaleString("en-LK",{timeZone:"Asia/Colombo"}),items:[{name:`${request.product.name} ${request.variant.name} — ${request.approvedSpecification??""}`,quantity:request.quantity.toString(),unitPrice:formatLkr(request.approvedUnitPriceMinor),total:formatLkr(total)}],totals:[`Approved total: ${formatLkr(total)}`,`Required 50% deposit: ${formatLkr(split.depositMinor)}`,`Remaining balance: ${formatLkr(split.balanceMinor)}`],terms:`${request.decisionNotes??""}\nApproval is not proof of payment. Accept the request and wait for the shop's deposit instructions before transferring. The approved price locks on verified deposit. Typical arrival is ten working days after deposit clearance, excluding weekends and configured public/mercantile holidays; this is an estimate. Pay the balance and collect within seven working days of arrival notification.`,bank:[bank.bankName,bank.branch,`Account: ${bank.accountNumber}`,`Holder: ${bank.accountName||"Pending confirmation — do not transfer until confirmed"}`]});
 return new Response(Buffer.from(bytes),{headers:{"content-type":"application/pdf","content-disposition":`attachment; filename="preorder-${request.id}.pdf"`,"cache-control":"private, no-store","x-robots-tag":"noindex, nofollow"}});
}
