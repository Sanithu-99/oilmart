import { resolveSourceRetailPrice } from "./source-retail-prices";

type PricedProduct = { sku: string; name: string; standardPriceMinor: bigint; brand?: { showPrices?: boolean } | null };

/** Customers see a price only for brands switched on in Admin > Brands. Two Lockheed fluids are filed under another brand. */
export function showsPrice(product: { name: string; brand?: { showPrices?: boolean } | null }) {
  return product.brand?.showPrices === true || /\blockheed\b/i.test(product.name);
}

/** The price a customer may see or pay. Zero means "Price to be confirmed"; admin pages keep using the real price. */
export function publicRetailPrice(product: PricedProduct, override?: bigint | null, variantName?: string) {
  return showsPrice(product) ? resolveSourceRetailPrice(product, override, variantName) : { priceMinor: 0n, reference: null };
}

const priceDetail = /price|gross retail|^vat$|includes vat/i;
export function withoutPriceDetails(specs: Record<string, unknown>) {
  return Object.fromEntries(Object.entries(specs).filter(([key]) => !priceDetail.test(key)));
}
