import { enabledPaymentMethods, type PaymentSettings } from "./settings";
import type { CheckoutMethod } from "@/features/orders/rules";

/** Payment wording for documents. Bank details appear only while bank transfer is switched on. */
export function paymentInstructions(settings: PaymentSettings, chosen?: unknown) {
  const enabled = enabledPaymentMethods(settings);
  const methods = enabled.includes(chosen as CheckoutMethod) ? [chosen as CheckoutMethod] : enabled;
  const lines = methods.flatMap((method) => method === "CASH" ? ["Cash: pay at the store."]
    : method === "BANK" ? [`Bank transfer: ${settings.bankName}, ${settings.branch}`, `Account: ${settings.accountNumber}`, `Holder: ${settings.accountName}`]
    : method === "PHONE" ? [`Phone transfer: ${settings.receivingPhone} (${settings.phoneAccountName})`]
    : ["Online payment: use the link in your order page."]);
  return lines.length ? lines : ["Contact the store before paying."];
}
