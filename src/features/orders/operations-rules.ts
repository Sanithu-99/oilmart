import { z } from "zod";
import { CommerceError } from "./rules";
export const courierSchema = z.object({ provider: z.enum(["Uber", "PickMe"]), riderName: z.string().trim().min(2).max(120), riderPhone: z.string().regex(/^(?:\+94|0)7\d{8}$/), registration: z.string().trim().max(40).default(""), tripLink: z.string().max(2000).default(""), expectedAt: z.iso.datetime({ offset: true }) }).superRefine((v, ctx) => {
  if (!v.tripLink) return;
  try { const u = new URL(v.tripLink); if (u.protocol !== "https:" || u.username || u.password || u.port || !["uber.com","pickme.lk"].some(host => u.hostname === host || u.hostname.endsWith(`.${host}`))) throw new Error(); } catch { ctx.addIssue({ code: "custom", message: "Use an official Uber or PickMe HTTPS trip link" }); }
});
export const preorderTransitions: Record<string, string[]> = {
  DEPOSIT_CONFIRMED: ["SUPPLIER_ORDER_PLACED", "SUPPLIER_UNABLE_TO_FULFIL", "CUSTOMER_CANCELLED"],
  SUPPLIER_ORDER_PLACED: ["AWAITING_ARRIVAL", "SUPPLIER_DELAYED", "SUPPLIER_UNABLE_TO_FULFIL", "CUSTOMER_CANCELLED"],
  AWAITING_ARRIVAL: ["SUPPLIER_DELAYED", "SUPPLIER_UNABLE_TO_FULFIL"],
  SUPPLIER_DELAYED: ["AWAITING_ARRIVAL", "SUPPLIER_UNABLE_TO_FULFIL"],
  SUPPLIER_UNABLE_TO_FULFIL: ["REFUND_PENDING", "TRANSFERRED_TO_ALTERNATIVE_PRODUCT"],
  CUSTOMER_CANCELLED: ["REFUND_PENDING"],
  REFUND_PENDING: ["REFUNDED"],
  ARRIVED_AT_STORE: ["ABANDONED", "REFUND_PENDING"],
};
export function assertPreorderTransition(from: string, to: string) { if (!preorderTransitions[from]?.includes(to)) throw new CommerceError(`Pre-order cannot move from ${from} to ${to}`); }
export function quotationCredit(total: bigint, fee: bigint, paid: boolean, issuedAt: Date, validUntil: Date, now = new Date(), alreadyConverted = false) {
  if (alreadyConverted) throw new CommerceError("This quotation has already been converted");
  if (now < issuedAt || now >= validUntil || total < 0n || fee < 0n) throw new CommerceError("Quotation is expired or invalid");
  if (paid && fee > total) throw new CommerceError("The paid fee exceeds the product total. Management must resolve the excess before conversion.");
  const credit = paid ? fee : 0n;
  return { credit, payable: total-credit };
}
