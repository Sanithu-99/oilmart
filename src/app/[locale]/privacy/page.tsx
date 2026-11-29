import type { Metadata } from "next";
import { LegalDocument, type LegalSection } from "@/components/storefront/legal-document";
import { requireLocale } from "@/lib/i18n/config";

export const metadata: Metadata = { title: "Privacy Policy" };

const sections: LegalSection[] = [
  {
    "title": "1. Information we collect",
    "paragraphs": [
      "When you interact with our website or contact our Dehiwala store team, we may collect:"
    ],
    "items": [
      "Contact details: Your name, phone number, WhatsApp number, and email address.",
      "Delivery information: Your physical delivery address and billing details for courier dispatch.",
      "Vehicle information: Your vehicle make, model, year, and preferred oil grade when you use Oil Match Help or request a quote.",
      "Account and transaction information: Account credentials stored securely, saved addresses, order and invoice records, loyalty applications, verification status, consent choices, and payment references or gateway transaction identifiers. Do not send full card details over WhatsApp; card payments use the configured gateway.",
      "Website usage data: Basic browser and device information, essential session cookies, and security events needed to keep the website functional and prevent misuse. Optional marketing requires a separate choice."
    ]
  },
  {
    "title": "2. How we use your information",
    "items": [
      "Help you select engine oils, filters, and lubricants. You or your mechanic must verify the manufacturer's required specification before use.",
      "Confirm stock, calculate delivery charges, process orders, and arrange pickups or courier shipments, preorders, and quotations.",
      "Send order updates, receipts, verification messages, or availability notices via WhatsApp, email, SMS, or phone call as needed.",
      "Authenticate accounts, review loyalty eligibility, prevent misuse, and improve our website catalogue and customer support."
    ]
  },
  {
    "title": "3. Sharing your information",
    "items": [
      "No selling of data: We never sell, rent, or trade your personal information or phone number to third parties for marketing.",
      "Service providers: We share only necessary details with trusted courier partners, configured payment gateways, and the hosting, database, email, and SMS providers needed to operate the store. These services may process information outside Sri Lanka under their applicable safeguards and terms.",
      "WhatsApp communications: When you contact us through WhatsApp, those messages are also subject to WhatsApp's privacy terms.",
      "Google services: Opening the Google Maps listing or using an enabled Google review display is also subject to Google's privacy terms. The review display is only enabled when configured."
    ]
  },
  {
    "title": "4. Data security and retention",
    "items": [
      "We take reasonable administrative and technical steps to protect your contact and order details from unauthorized access.",
      "We retain order and invoice records for as long as needed to fulfil purchases, handle warranty or return requests, prevent fraud, and meet applicable Sri Lankan tax and accounting obligations."
    ]
  },
  {
    "title": "5. Access, correction, and deletion requests",
    "paragraphs": [
      "You can ask our team to provide access to your personal information, correct inaccurate details, or delete eligible contact and profile data. We may need to verify your identity. Records required for tax, invoicing, dispute resolution, or other legal obligations may need to be retained. Account Preferences also provides profile and deletion-request options.",
      "Sri Lanka's Personal Data Protection Act, No. 9 of 2022, as amended, provides a framework for data protection. Statutory rights apply as the relevant provisions come into force. These store request options remain available regardless of that commencement timetable."
    ]
  }
];

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  requireLocale((await params).locale);
  return <><LegalDocument title={"Privacy Policy"} introduction={"At Saranankara Oil Mart (https://www.saranankaraoilmart.com), we respect your privacy and are committed to protecting the personal details you share when browsing our catalogue, messaging us on WhatsApp, or placing an order."} sections={sections}/><div className="site-container legal-provider-links"><a href="https://www.whatsapp.com/legal/privacy-policy" target="_blank" rel="noreferrer">WhatsApp Privacy Policy</a><a href="https://policies.google.com/privacy" target="_blank" rel="noreferrer">Google Privacy Policy</a></div></>;
}
