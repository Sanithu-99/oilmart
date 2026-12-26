import { it,expect } from "vitest";
import { paymentStatusLabel } from "@/features/payments/status";
const order={totalMinor:100n,status:"PENDING_PAYMENT",payments:[] as {status:string;amountMinor:bigint}[],pricingSnapshot:{}};
it.each([
 ["Unpaid",{}],
 ["Awaiting Verification",{payments:[{status:"AWAITING_VERIFICATION",amountMinor:100n}]}],
 ["Partially Paid",{payments:[{status:"PAID",amountMinor:50n}]}],
 ["Paid in Full",{payments:[{status:"PAID",amountMinor:100n}]}],
 ["Rejected",{pricingSnapshot:{paymentReview:"REJECTED"}}],
 ["Refund Pending",{pricingSnapshot:{refundStatus:"REFUND_PENDING"}}],
 ["Refunded",{status:"REFUNDED"}],
] as const)("displays %s from the verified ledger and review state",(expected,change)=>{const value={...order,...change};expect(paymentStatusLabel({...value,payments:[...value.payments]})).toBe(expected);});
