import { CopyAccountNumber } from "./copy-account";
import Image from "next/image";
import { ReportPaymentForm } from "./checkout-form";
import { checkoutCopy } from "@/lib/i18n/checkout";
import { paymentSettingsSchema } from "@/features/payments/settings";
import { currentHostedLink, paymentQr } from "@/features/payments/qr";
import { isPaymentOpen } from "@/features/orders/rules";
import { getEnv } from "@/lib/env";
import type { ManagedOrder } from "@/features/orders/service";
import { payHereEnabled } from "@/features/payments/payhere-config";
import { PayHereCheckout } from "./payhere-checkout";
import { currentCollection, readPreorderPlan } from "@/features/orders/preorder";
import { formatLkr } from "@/lib/pricing/money";

export async function OrderPayment({ order, locale }: { order: ManagedOrder; locale: string }) {
  const copy = checkoutCopy(locale);
  const snapshot = (order.pricingSnapshot ?? {}) as Record<string, unknown>;
  const preorder = readPreorderPlan(snapshot, order.totalMinor);
  if (order.status === "DRAFT") return <p className="purchase-stock-notice">{preorder ? "The shop must confirm your approved pre-order deposit request. Do not send money yet. Supplier ordering starts only after the 50% deposit is verified." : copy.stockPending}</p>;
  if (order.status === "CANCELLED") return <p>{copy.cancelled}</p>;
  if (preorder?.phase === "DEPOSIT_PAID") return <section className="detail-panel mt-8"><h3 className="font-display text-2xl">Pre-order deposit verified</h3><p className="mt-4">50% deposit received: {formatLkr(BigInt(preorder.depositMinor), `${locale}-LK`)}. The supplier order may now proceed. The product typically arrives within ten working days (estimate) after the verified deposit.</p>{preorder.depositPaidAt && <p className="mt-3">Deposit verified: {new Date(preorder.depositPaidAt).toLocaleDateString(`${locale}-LK`, { timeZone: "Asia/Colombo" })}.</p>}<p className="mt-3">Remaining balance: {formatLkr(BigInt(preorder.balanceMinor), `${locale}-LK`)}. It will be requested only after the shop confirms arrival and available stock. The order is not fully paid.</p></section>;
  if (!isPaymentOpen(order.status)) return <p className="purchase-stock-notice">{order.payments.some((payment) => payment.status === "PAID") ? copy.paid : copy.cancelled}</p>;
  if (snapshot.stockConfirmed !== true && !(preorder?.phase === "AWAITING_DEPOSIT" && snapshot.depositRequestConfirmed === true)) return <p>{copy.stockPending}</p>;
  const settings = paymentSettingsSchema.parse(snapshot.paymentDetails ?? {});
  const payment = order.payments.find((entry) => ["PENDING", "AWAITING_VERIFICATION"].includes(entry.status));
  if (!payment) return <p>{copy.stockPending}</p>;
  const hosted = settings.hostedEnabled ? currentHostedLink(order, settings.hostedHost) : null;
  const automatic = payment.method === "ONLINE_PROVIDER" && payHereEnabled(settings);
  const internal = new URL(`/${locale}/account/orders/${order.id}`, getEnv().APP_URL).toString();
  const qr = await paymentQr(hosted ?? internal);
  return <section className="detail-panel mt-8"><h3 className="font-display text-2xl">{copy.payment}</h3><p className="my-4 break-all text-sm">{copy.reference}: <strong>{order.orderNumber}</strong></p>
    <p className="mb-4 font-semibold">{preorder?.phase === "AWAITING_DEPOSIT" ? "50% pre-order deposit due" : preorder?.phase === "BALANCE_DUE" ? "Remaining pre-order balance due" : "Amount due"}: {formatLkr(currentCollection(order).amountMinor, `${locale}-LK`)}</p>
    {preorder?.phase === "AWAITING_DEPOSIT" && <p className="mb-4 text-sm">Pay the deposit before the shop orders from the supplier. Estimated arrival is within ten working days after verified receipt. This deposit does not mean the product is already in stock.</p>}
    {payment.method === "BANK_TRANSFER" && settings.bankEnabled && <div className="space-y-2 text-sm"><p>{copy.bank}: <strong>{settings.bankName}</strong> {settings.branch}</p><p>{copy.account}: <strong>{settings.accountName}</strong></p><p>{copy.number}: <strong>{settings.accountNumber}</strong></p><CopyAccountNumber value={settings.accountNumber}/><p>{copy.transferNote}</p></div>}
    {payment.method === "MANUAL_OTHER" && settings.phoneEnabled && <div className="space-y-2 text-sm"><p>{copy.phoneNote}</p><p>{copy.phone}: <strong>{settings.receivingPhone}</strong></p><p>{copy.recipient}: <strong>{settings.phoneAccountName}</strong></p></div>}
    {payment.method === "CASH_ON_PICKUP" && <p>{preorder?.phase === "AWAITING_DEPOSIT" ? "Pay this deposit at the store before supplier ordering. The shop verifies cash when collected." : copy.cashNote}</p>}
    {payment.method === "ONLINE_PROVIDER" && (hosted ? <a className="button-primary" href={hosted} target="_blank" rel="noreferrer">{copy.openPayment}</a> : automatic ? <PayHereCheckout orderId={order.id} updatedAt={order.updatedAt.toISOString()} locale={locale}/> : <p>{copy.pendingLink}</p>)}
    {settings.instructions && <p className="mt-4 whitespace-pre-wrap text-sm">{settings.instructions}</p>}
    <div className="mt-6"><Image src={qr} width={280} height={280} unoptimized alt={copy.qr}/><p className="max-w-sm text-xs">{copy.qrNote}</p></div>
    {payment.method !== "CASH_ON_PICKUP" && !automatic && <ReportPaymentForm key={order.updatedAt.toISOString()} orderId={order.id} updatedAt={order.updatedAt.toISOString()} locale={locale}/>}
  </section>;
}
