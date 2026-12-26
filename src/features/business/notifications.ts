import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db/client";
import { getEnv } from "@/lib/env";
import { getBusinessSettings } from "./settings";
import { sendTransactionalSms } from "@/features/customer/verification/sms-provider";
export const notificationSubjects: Record<string, string> = {
  QUOTATION_REQUESTED: "Quotation request received",
  LOW_STOCK: "Low-stock review required",
  ORDER_REQUESTED: "Order request received", CONFIRM: "Order confirmed — payment instructions available", PAYMENT_RECEIPT_SUBMITTED: "Payment receipt awaiting verification", VERIFY_PAYMENT: "Payment verified", RECORD_PARTIAL: "Partial payment verified", REJECT_REPORT: "Payment receipt needs replacement", PREORDER_REQUESTED: "Pre-order request received", PREORDER_APPROVED: "Pre-order approved", DEPOSIT_CONFIRMED: "Pre-order deposit confirmed", SUPPLIER_DELAYED: "Supplier delay update", ARRIVED: "Your pre-order has arrived", BALANCE_REMINDER: "Final balance reminder", COLLECTION_REMINDER: "Collection deadline reminder", COLLECTION_OVERDUE: "Collection overdue — contact the store", COMPLETED: "Order completed", QUOTATION_FEE: "Quotation fee request", QUOTATION_FEE_VERIFIED: "Quotation fee confirmed", QUOTATION_ISSUED: "Your quotation is ready", QUOTATION_EXPIRING: "Quotation expiration reminder", REFUND_PENDING: "Refund review started", RECORD_REFUND: "Refund recorded", READY_FOR_PICKUP: "Order ready for collection", PROCESSING: "Order preparation update", PREORDER_STAGE: "Pre-order supplier update", HANDOVER: "Order collected", CANCEL: "Order cancelled", GRANT_EXTENSION: "Collection extension approved", CANCELLATION_REQUEST: "Cancellation review requested", EXTENSION_REQUEST: "Collection extension requested", COURIER: "Courier details received",
};
const escape = (value: string) => value.replace(/[&<>"']/g,c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" })[c]!);
export function emailHtml(name: string, subject: string, message: string, link: string, address: string) {
  return `<!doctype html><html><body style="margin:0;background:#f4f4f5;font-family:Arial,sans-serif;color:#18181b"><table role="presentation" style="width:100%;max-width:600px;margin:24px auto;background:white"><tr><td style="padding:28px;border-top:5px solid #c42828"><h1 style="font-size:22px">${escape(name)}</h1><h2 style="font-size:20px">${escape(subject)}</h2><p style="line-height:1.6;white-space:pre-line">${escape(message)}</p><p><a href="${escape(link)}" style="display:inline-block;background:#b91c1c;color:white;padding:14px 20px;text-decoration:none">View secure account</a></p><p style="font-size:12px">${escape(address)}<br>Store pickup only. Contact +94 71 571 6717 for assistance.</p></td></tr></table></body></html>`;
}
export async function enqueueNotification(tx: Prisma.TransactionClient, input: { customerId?: string | null; email?: string | null; phone?: string | null; event: string; key: string; message: string; path: string; sms?: boolean }) {
  const subject = notificationSubjects[input.event] ?? "Saranankara Oil Mart update";
  for (const [channel, recipient] of [["EMAIL", input.email], ...(input.sms ? [["SMS", input.phone]] : [])] as const) {
    if (!recipient) continue;
    const idempotencyKey = `commerce:${input.key}:${channel}`;
    await tx.notification.upsert({ where: { idempotencyKey }, create: { customerId: input.customerId, channel: channel as "EMAIL" | "SMS", recipient, subject, templateKey: input.event, payload: { message: input.message, path: input.path }, idempotencyKey }, update: {} });
  }
  if (input.customerId) await tx.notification.upsert({ where: { idempotencyKey: `commerce:${input.key}:IN_APP` }, create: { customerId: input.customerId, channel: "IN_APP", recipient: input.customerId, subject, templateKey: input.event, payload: { message: input.message, path: input.path }, idempotencyKey: `commerce:${input.key}:IN_APP`, status: "SENT", sentAt: new Date() }, update: {} });
}
/** Provider acceptance is recorded separately from final delivery; no bearer-token URLs enter this queue. */
export async function drainNotifications(limit = 25) {
  const env = getEnv(), business = await getBusinessSettings(), now = new Date();
  const pending = await db.notification.findMany({ where: { channel: { in: ["EMAIL","SMS"] }, OR: [{ status: { in: ["PENDING","FAILED"] } }, { status: "PROCESSING", availableAt: { lte: now } }], availableAt: { lte: now }, attempts: { lt: 5 }, idempotencyKey: { startsWith: "commerce:" } }, orderBy: { availableAt: "asc" }, take: limit });
  let accepted = 0, failed = 0;
  for (const row of pending) {
    if (row.channel === "EMAIL") {
      const [daily, monthly] = await Promise.all([
        db.notification.count({where:{channel:"EMAIL",sentAt:{gte:new Date(Date.now()-24*60*60_000)}}}),
        db.notification.count({where:{channel:"EMAIL",sentAt:{gte:new Date(Date.now()-31*24*60*60_000)}}}),
      ]);
      if (daily >= (Number(process.env.EMAIL_DAILY_LIMIT)||90) || monthly >= (Number(process.env.EMAIL_MONTHLY_LIMIT)||2900)) continue;
    }
    // Resend deduplicates for 24 hours. Do not automatically retry outside that window.
    if (row.createdAt.getTime() < now.getTime()-23*60*60_000) { await db.notification.updateMany({ where: { id: row.id, updatedAt: row.updatedAt }, data: { status: "FAILED", attempts: 5, lastError: "Delivery uncertain or retry window expired; reconcile provider logs before any manual resend." } }); failed++; continue; }
    const claim = await db.notification.updateMany({ where: { id: row.id, updatedAt: row.updatedAt, availableAt: { lte: now } }, data: { status: "PROCESSING", attempts: { increment: 1 }, availableAt: new Date(now.getTime()+5*60_000) } });
    if (!claim.count) continue;
    try {
      const payload = row.payload as { message: string; path: string };
      if (typeof payload.message !== "string" || !/^(?:\/(?:en|si|ta)\/(?:account|requests)|\/admin(?:\/|$))/.test(payload.path)) throw new Error("Invalid notification payload");
      let providerMessageId = "";
      if (row.channel === "EMAIL") {
        if (env.EMAIL_PROVIDER !== "resend" || !env.RESEND_API_KEY) throw new Error("Email provider unavailable");
        const response = await fetch("https://api.resend.com/emails", { method: "POST", cache: "no-store", redirect: "error", signal: AbortSignal.timeout(10000), headers: { authorization: `Bearer ${env.RESEND_API_KEY}`, "content-type":"application/json", "idempotency-key":row.idempotencyKey }, body: JSON.stringify({ from: env.EMAIL_FROM || business.sender, reply_to: env.EMAIL_REPLY_TO || business.replyTo, to: [row.recipient], subject: row.subject, text: payload.message, html: emailHtml(business.name, row.subject ?? "Store update", payload.message, new URL(payload.path,env.APP_URL).href,business.address) }) });
        if (!response.ok) throw new Error("Email provider unavailable");
        const result = await response.json() as { id?: string };
        if (!result.id) throw new Error("Email acknowledgement missing");
        providerMessageId = result.id;
      } else {
        if (!await sendTransactionalSms(row.recipient, `${row.subject}: ${payload.message}`, row.id)) throw new Error("SMS provider unavailable");
        providerMessageId = row.id;
      }
      await db.notification.update({ where: { id: row.id }, data: { status: "SENT", sentAt: new Date(), lastError: null, payload: { ...payload, providerMessageId, providerState: "ACCEPTED_NOT_DELIVERY_CONFIRMED" } } }); accepted++;
    } catch {
      await db.notification.update({ where: { id: row.id }, data: { status: "FAILED", lastError: "Provider unavailable or acknowledgement missing. Check server configuration and provider logs.", availableAt: new Date(Date.now()+Math.min(60,2**(row.attempts+1))*60_000) } }); failed++;
    }
  }
  return { accepted, failed };
}
