"use client";
import Link from "next/link";
import { useActionState, useState } from "react";
import { checkoutAction, reportPaymentAction, type OrderActionState } from "@/features/orders/actions";
import { checkoutCopy } from "@/lib/i18n/checkout";
import type { CheckoutMethod } from "@/features/orders/rules";
import { quoteDelivery, type DeliverySettings } from "@/features/orders/delivery";
import { formatLkr } from "@/lib/pricing/money";
import { splitPreorderTotal } from "@/features/orders/preorder";

export function CheckoutForm({ source, sourceId, total, locale, methods, sourceVersion = "", fingerprint = "", delivery, deliverySettingsVersion = "", policyVersion = "" }: { source: "cart" | "preorder" | "quotation"; sourceId: string; total: string; locale: string; methods: CheckoutMethod[]; sourceVersion?: string; fingerprint?: string; delivery?: DeliverySettings; deliverySettingsVersion?: string; policyVersion?: string }) {
  const [state, action, pending] = useActionState(checkoutAction, {} as OrderActionState);
  const [method, setMethod] = useState<string>(methods[0] ?? "");
  const [accepted, setAccepted] = useState(false);
  const [fulfillment] = useState("PICKUP"), [zoneId, setZoneId] = useState("");
  const [address, setAddress] = useState({ deliveryLine1: "", deliveryLine2: "", deliveryCity: "", deliveryPostalCode: "", deliveryInstructions: "" });
  const copy = checkoutCopy(locale);
  let deliveryFee = 0n, deliveryError = "";
  if (fulfillment === "DELIVERY" && delivery) {
    try { deliveryFee = BigInt(quoteDelivery(delivery, zoneId, BigInt(total)).feeMinor); } catch (error) { deliveryError = error instanceof Error ? error.message : "Select a delivery zone."; }
  }
  const displayedTotal = BigInt(total) + deliveryFee;
  const availableMethods = fulfillment === "DELIVERY" ? methods.filter(value => value !== "CASH") : methods;
  const selectedMethod = availableMethods.includes(method as CheckoutMethod) ? method : availableMethods[0] ?? "";
  const money = (minor: bigint) => formatLkr(minor, `${locale}-LK`);
  if (state.orderId) return <div role="status"><p>{source === "preorder" ? "Pre-order deposit request saved. Do not pay until the shop confirms it. Supplier ordering starts only after the 50% deposit is verified." : copy.notice}</p><Link className="button-primary mt-4" href={`/${locale}/account/orders/${state.orderId}`}>{copy.viewOrder}</Link></div>;
  if (!methods.length) return <p>{copy.noMethods}</p>;
  return <form noValidate onReset={(event) => event.preventDefault()} action={action} className="request-form">
    <input type="hidden" name="source" value={source}/><input type="hidden" name="sourceId" value={sourceId}/><input type="hidden" name="expectedTotal" value={displayedTotal.toString()}/><input type="hidden" name="locale" value={locale}/>
    <input type="hidden" name="sourceVersion" value={sourceVersion}/><input type="hidden" name="fingerprint" value={fingerprint}/>
    <input type="hidden" name="fulfillment" value={fulfillment}/><input type="hidden" name="deliverySettingsVersion" value={deliverySettingsVersion}/>
    <input type="hidden" name="policyVersion" value={policyVersion}/>{source === "preorder" && <><input type="hidden" name="preorderTermsAccepted" value={accepted ? "on" : ""}/><Link className="text-link" href={`/${locale}/preorder-policy`} target="_blank">Review the pre-order policy before accepting</Link></>}
    <p>{source === "quotation" ? copy.feeNote : source === "preorder" ? "A 50% deposit is required before the shop orders from the supplier. The product typically arrives at the store within ten working days (estimate) after verified receipt of the deposit. The remaining balance is due after confirmed store arrival and before pickup or dispatch." : copy.notice}</p>
    {source !== "quotation" && <p className="purchase-stock-notice">Store Pickup Only. Collect in person at Hill Street, Dehiwala, or arrange your own Uber/PickMe courier after full payment verification and shop readiness confirmation. Courier collection: 10:00 AM to 5:00 PM.</p>}
    {fulfillment === "DELIVERY" && delivery && <><label>Delivery area<select name="deliveryZoneId" value={zoneId} onChange={event => { setZoneId(event.target.value); setAccepted(false); }}><option value="">Choose your area</option>{delivery.zones.filter(zone => zone.enabled).map(zone => <option key={zone.id} value={zone.id}>{zone.name} — {money(BigInt(zone.feeMinor))}</option>)}</select></label>{delivery.instructions && <p className="text-sm">{delivery.instructions}</p>}{deliveryError && <p role="status" className="text-sm">{deliveryError} <Link className="text-link" href={`/${locale}/requests?kind=quote`}>Request a delivery quotation</Link></p>}{([["deliveryLine1", "Delivery address line 1"], ["deliveryLine2", "Delivery address line 2 (optional)"], ["deliveryCity", "Delivery city"], ["deliveryPostalCode", "Five-digit postal code"], ["deliveryInstructions", "Delivery instructions (optional)"]] as const).map(([key, label]) => <label key={key}>{label}<input name={key} value={address[key]} maxLength={key === "deliveryInstructions" ? 300 : key === "deliveryCity" ? 100 : key === "deliveryPostalCode" ? 5 : 200} inputMode={key === "deliveryPostalCode" ? "numeric" : "text"} onChange={event => { setAddress(current => ({ ...current, [key]: event.target.value })); setAccepted(false); }}/></label>)}<p className="text-sm">The shop confirms the delivery area and address before requesting payment. Cash delivery is not offered through this checkout.</p></>}
    <p className="font-semibold">{fulfillment === "DELIVERY" ? `Delivery fee: ${money(deliveryFee)} · ` : ""}{copy.total}: {money(displayedTotal)}</p>
    {source === "preorder" && <p className="text-sm">50% deposit: {money(splitPreorderTotal(displayedTotal).depositMinor)}. Remaining balance: {money(splitPreorderTotal(displayedTotal).balanceMinor)}.</p>}
    {availableMethods.length ? <label>{copy.method}<select name="method" value={selectedMethod} onChange={(event) => { setMethod(event.target.value); setAccepted(false); }}>{availableMethods.map((value) => <option key={value} value={value}>{copy[value]}</option>)}</select></label> : <p>{copy.noMethods}</p>}
    <label className="request-consent"><input type="checkbox" name="accepted" checked={accepted} onChange={(event) => setAccepted(event.target.checked)}/><span>{source === "preorder" ? "I accept this total, the 50% deposit before supplier ordering, the remaining balance after store arrival, and estimated arrival within ten working days after my deposit is verified." : copy.accept}</span></label>
    <button className="button-primary" disabled={pending || !accepted || Boolean(deliveryError) || !availableMethods.length} aria-busy={pending}>{pending ? copy.waiting : copy.continue}</button>
    {state.error && <p role="alert" className="request-error">{state.error}</p>}
  </form>;
}

export function ReportPaymentForm({ orderId, updatedAt, locale }: { orderId: string; updatedAt: string; locale: string }) {
  const [state, action, pending] = useActionState(reportPaymentAction, {} as OrderActionState);
  const [reference, setReference] = useState("");
  const [accepted, setAccepted] = useState(false);
  const copy = checkoutCopy(locale);
  return <form noValidate onReset={(event) => event.preventDefault()} action={action} className="request-form mt-6"><input type="hidden" name="orderId" value={orderId}/><input type="hidden" name="updatedAt" value={updatedAt}/><label>{copy.reference}<input name="reference" value={reference} onChange={(event) => setReference(event.target.value)} minLength={3} maxLength={160} aria-describedby="payment-reference-help"/></label><label>Payment receipt (PDF, JPEG, PNG or WebP; maximum 3 MB)<input type="file" name="receipt" accept="application/pdf,image/jpeg,image/png,image/webp"/></label><p id="payment-reference-help" className="text-sm">{copy.verifyNote}</p><label className="request-consent"><input type="checkbox" name="accepted" checked={accepted} onChange={(event) => setAccepted(event.target.checked)}/><span>{copy.referenceAccept}</span></label><button className="button-primary" disabled={pending || !accepted || reference.trim().length < 3}>{pending ? copy.waiting : copy.report}</button>{state.error && <p role="alert" className="request-error">{state.error}</p>}{state.message && <p role="status">{state.message}</p>}</form>;
}
