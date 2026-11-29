import type { Metadata } from "next";
import { LegalDocument, type LegalSection } from "@/components/storefront/legal-document";
import { requireLocale } from "@/lib/i18n/config";

export const metadata: Metadata = { title: "Terms & Conditions" };

const sections: LegalSection[] = [
  {
    "title": "1. General and governing law",
    "items": [
      "These Terms & Conditions are governed by the laws of the Democratic Socialist Republic of Sri Lanka.",
      "Disputes arising from purchases or use of this website are subject to the exclusive jurisdiction of the courts in Sri Lanka, subject to mandatory rights under applicable law."
    ]
  },
  {
    "title": "2. Product information and vehicle compatibility",
    "items": [
      "Customer responsibility: While our team provides general oil grade recommendations via WhatsApp or in-store, the vehicle owner or mechanic must verify the manufacturer's recommended viscosity, API/ACEA specification, fluid type, and filter part number before use.",
      "Misuse: Saranankara Oil Mart is not responsible for engine, transmission, or mechanical damage caused by selecting, purchasing, or installing an incorrect oil grade, fluid, or filter, to the extent permitted by applicable law.",
      "Product packaging: Product images are illustrative. Manufacturer packaging, labels, and bottle designs may change without prior notice."
    ]
  },
  {
    "title": "3. Pricing and stock availability",
    "items": [
      "Subject to change: All prices listed in Sri Lankan Rupees (LKR) may change without prior notice due to market fluctuations, import duties, and supplier revisions.",
      "Price on Request and loose oils: Items without a confirmed fixed retail price, and loose oils where applicable, are quoted at the prevailing rate at the time of inquiry.",
      "Order confirmation: Submitting an online cart or WhatsApp inquiry does not confirm an order. Our Dehiwala team must verify physical stock and the final total before payment is requested. Approved preorders follow the deposit process below."
    ]
  },
  {
    "title": "4. Store pickup and islandwide delivery",
    "items": [
      "Store pickup: Wait for an order-ready confirmation before travelling to 70/5B, Dhammalankara Mawatha, Hill St, Dehiwala-Mount Lavinia. Reserved stock is held for 48 hours unless a deposit is paid or the team agrees otherwise.",
      "Delivery: Third-party courier dispatch normally takes place within 24-48 hours of payment and stock confirmation. The checkout displays an available configured zone rate; orders outside the configured service area or weight limit require a manual quote. The store confirms the final delivery fee before payment.",
      "Transit delays: Weather, traffic, and unforeseen third-party courier disruptions may delay delivery. Inspect parcels on arrival and report transit leakage within 24 hours with photos. These reporting terms do not remove mandatory consumer rights."
    ]
  },
  {
    "title": "5. Approved preorders",
    "items": [
      "Shop approval and a confirmed product price are required before a preorder can proceed.",
      "A 50% deposit is required. Once the shop verifies receipt of that deposit, the product will be ordered and delivered to the store within 10 working days. The arrival period starts after verified deposit receipt, not after submitting a request or payment reference.",
      "The remaining balance is due once arrival at the store is confirmed, before collection or dispatch. Any delivery charges are confirmed separately. Contact the shop promptly about delays, cancellation, or refund arrangements."
    ]
  },
  {
    "title": "6. Returns, exchanges, and refunds",
    "items": [
      "Seal policy: Due to contamination and tampering risks, we do not accept change-of-mind returns or exchanges of opened, unsealed, or used containers, or loose oils.",
      "Eligible exchanges: Unopened products in their original, undamaged, factory-sealed condition may be exchanged within 7 days with the original receipt, subject to store inspection.",
      "Return shipping: If the customer orders the wrong grade or part, the customer bears return and redelivery courier costs. Statutory remedies for defective, misdescribed, or incorrectly supplied goods remain unaffected."
    ]
  },
  {
    "title": "7. Genuine products and manufacturer warranty",
    "items": [
      "We source inventory strictly from authorized distributors and established suppliers across Sri Lanka.",
      "Product defects are handled under the relevant manufacturer or local distributor warranty terms, alongside rights that cannot be excluded by law."
    ]
  },
  {
    "title": "8. Accounts, loyalty, and quotations",
    "items": [
      "Provide accurate account information and protect your password. Do not access another customer's data, manipulate loyalty eligibility, or disrupt the service.",
      "Loyalty applications require review. Member pricing applies only to eligible, verified memberships under store rules. Reorders use current prices and availability.",
      "The shop owner sets each quotation fee individually. Review and accept the fee before payment; paying a quotation fee does not purchase the quoted goods."
    ]
  }
];

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  requireLocale((await params).locale);
  return <><LegalDocument title={"Terms & Conditions"} introduction={"Welcome to Saranankara Oil Mart (https://www.saranankaraoilmart.com). By browsing our catalogue, requesting a quote via WhatsApp, or placing an order for pickup or delivery, you agree to the following Terms & Conditions."} sections={sections}/><div className="site-container legal-provider-links"><a href="https://policies.google.com/terms" target="_blank" rel="noreferrer">Google Terms of Service</a></div></>;
}
