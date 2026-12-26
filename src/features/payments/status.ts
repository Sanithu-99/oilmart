export function paymentStatusLabel(input:{totalMinor:bigint;status:string;payments:{status:string;amountMinor:bigint}[];pricingSnapshot:unknown}){
 const snapshot=(input.pricingSnapshot??{}) as Record<string,unknown>;
 if(input.status==="REFUNDED"||snapshot.refundStatus==="REFUNDED")return "Refunded";
 if(snapshot.refundStatus==="REFUND_PENDING")return "Refund Pending";
 const paid=input.payments.filter(p=>p.status==="PAID").reduce((sum,p)=>sum+p.amountMinor,0n);
 if(paid>=input.totalMinor&&input.payments.some(p=>p.status==="PAID"))return "Paid in Full";
 if(input.payments.some(p=>p.status==="AWAITING_VERIFICATION"))return "Awaiting Verification";
 if(snapshot.paymentReview==="REJECTED")return "Rejected";
 return paid>0n?"Partially Paid":"Unpaid";
}
