import { publicPageMetadata } from "@/lib/seo/metadata";
import { requireLocale } from "@/lib/i18n/config";
import { CopyAccountNumber } from "@/components/customer/copy-account";
import { enabledPaymentMethods, getPaymentSettings } from "@/features/payments/settings";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  return publicPageMetadata(requireLocale((await params).locale), "payment-information");
}

export default async function Page() {
  const settings = await getPaymentSettings(), methods = enabledPaymentMethods(settings);
  return <section className="site-container py-12"><h1 className="font-display text-4xl">How to pay</h1><div className="detail-panel my-8 space-y-4">
    {methods.includes("CASH") && <><h2 className="font-display text-2xl">Cash</h2><p>Pay in cash at the store in Dehiwala. Place your order first and wait for us to confirm the stock, then pay when you visit.</p></>}
    {methods.includes("BANK") && <><h2 className="font-display text-2xl">Bank transfer</h2><p>Bank: {settings.bankName}</p><p>Branch: {settings.branch}</p><p>Account number: {settings.accountNumber}</p><CopyAccountNumber value={settings.accountNumber}/><p>Account holder: {settings.accountName}</p><p>Wait for the shop to confirm your order before transferring. Then upload your receipt in My Orders. We check that the money has arrived before marking the order paid.</p></>}
    {methods.includes("PHONE") && <><h2 className="font-display text-2xl">Phone transfer</h2><p>Your order page shows the number to use after we confirm your order.</p></>}
    {methods.includes("HOSTED") && <><h2 className="font-display text-2xl">Online payment</h2><p>Your order page shows a secure payment link after we confirm your order.</p></>}
    {!methods.length && <p>Please contact the store before paying.</p>}
    <p>If you&apos;re sending a courier to collect, the order must be paid in full first.</p>
  </div></section>;
}
