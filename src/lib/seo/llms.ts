import type { BusinessSettings } from "@/features/business/rules";

export function llmsText(baseUrl: string, business: Pick<BusinessSettings, "name" | "address" | "phone" | "email">) {
  const url = new URL("/", baseUrl);
  const link = (path: string) => new URL(path, url).href;
  const line = (value: string) => value.replace(/[\r\n]+/g, " ").trim();
  return `# ${line(business.name)}

> Automotive lubricants, engine oils, transmission fluids, filters and car-care products from a store in Dehiwala, Sri Lanka. The website is available in English, Sinhala and Tamil.

## Business information

- Address: ${line(business.address)}
- Telephone: ${line(business.phone)}
- Email: ${line(business.email)}
- Currency: LKR (Sri Lankan rupees).
- Collection: store pickup or customer-arranged courier collection after the store confirms the order and payment arrangements.

## Main pages

- [English homepage](${link("/en")}): store overview and product categories.
- [Sinhala homepage](${link("/si")}): Sinhala storefront.
- [Tamil homepage](${link("/ta")}): Tamil storefront.
- [Product catalogue](${link("/en/products")}): product names, brands, grades, specifications and pack sizes.
- [Stock and published prices](${link("/en/stock-list")}): current public prices and availability labels, with enquiry options.
- [About the store](${link("/en/about")}): business background and product guidance.
- [Contact and opening hours](${link("/en/contact")}): address, telephone, directions and current opening schedule. Confirm before visiting on holidays.
- [Collection information](${link("/en/collection")}): store pickup and customer-arranged courier instructions.
- [Payment information](${link("/en/payment-information")}): payment instructions and order confirmation requirements.
- [XML sitemap](${link("/sitemap.xml")}): canonical public product and information URLs in supported languages.

## Product information

Product detail pages are the source for the exact grade, pack size, description, public price and availability. Some products require the store to confirm a price or availability; an unpublished price does not mean the product is free. Prices and availability can change. Use the current product page and contact the store before payment or collection.

Product photographs may show a representative example when labelled. Category artwork illustrates a product category and does not establish stock or an exact product specification. Match vehicle handbook requirements and manufacturer approvals before choosing a lubricant or filter.
`;
}
