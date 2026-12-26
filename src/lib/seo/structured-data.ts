import { storeConfig } from "@/lib/config/store";
import type { BusinessSettings } from "@/features/business/rules";

const days = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"] as const;
export type OpeningHours = { dayOfWeek: string[]; opens: string; closes: string };

/** Only publish a supplied schedule, never infer hours from stock or old directory listings. */
export function parseOpeningHours(value: unknown): OpeningHours[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((row: unknown) => {
    if (!row || typeof row !== "object") return [];
    const item = row as Record<string, unknown>;
    const dayOfWeek = (Array.isArray(item.dayOfWeek) ? item.dayOfWeek : [item.dayOfWeek])
      .filter((day): day is string => typeof day === "string")
      .map(day => day.replace(/^https:\/\/schema.org\//, ""));
    const validTime = (time: unknown): time is string => typeof time === "string" && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time);
    if (!dayOfWeek.length || dayOfWeek.some(day => !days.some(valid => valid === day)) || !validTime(item.opens) || !validTime(item.closes)) return [];
    return [{ dayOfWeek: [...new Set(dayOfWeek)], opens: item.opens, closes: item.closes }];
  });
}

export function localBusinessSchema(baseUrl: string, hours: OpeningHours[] = [], business?: BusinessSettings) {
  const url = new URL("/", baseUrl).href;
  return {
    "@context": "https://schema.org", "@type": ["LocalBusiness", "AutoPartsStore"],
    "@id": `${url}#store`, url, name: storeConfig.name,
    telephone: storeConfig.phone.replace(/\s/g, ""), hasMap: storeConfig.mapsUrl,
    currenciesAccepted: storeConfig.currency,
    address: {
      "@type": "PostalAddress", streetAddress: `${storeConfig.address.line1}, ${storeConfig.address.line2}`,
      addressLocality: storeConfig.address.city, postalCode: storeConfig.address.postalCode, addressCountry: storeConfig.address.countryCode,
    },
    ...(hours.length ? { openingHoursSpecification: hours.map(row => ({ "@type": "OpeningHoursSpecification", ...row })) } : {}),
    ...(business ? { name: business.name, telephone: business.phone, email: business.email, address: { "@type": "PostalAddress", streetAddress: business.address, addressCountry: "LK" } } : {}),
  };
}
export function breadcrumbSchema(baseUrl: string, entries: { name: string; path: string }[]) {
  return { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: entries.map((entry,index) => ({ "@type": "ListItem", position: index+1, name: entry.name, item: new URL(entry.path,baseUrl).href })) };
}

type SchemaProduct = {
  slug: string; sku: string; name: string; shortDescription: string | null; description: string | null;
  brand: { name: string } | null; images: { url: string; representative?: boolean }[];
  priceMinor: bigint; currency: string; inStock: boolean;
};

export function productSchema(product: SchemaProduct, locale: string, baseUrl: string) {
  const url = new URL(`/${locale}/products/${product.slug}`, baseUrl).href;
  const price = `${product.priceMinor / 100n}.${(product.priceMinor % 100n).toString().padStart(2, "0")}`;
  return {
    "@context": "https://schema.org", "@type": "Product", "@id": `${url}#product`, url,
    name: product.name, sku: product.sku,
    description: product.shortDescription || product.description || undefined,
    image: product.images.filter(image => !image.representative).map(image => new URL(image.url, baseUrl).href),
    ...(product.brand ? { brand: { "@type": "Brand", name: product.brand.name } } : {}),
    ...(product.priceMinor > 0n ? { offers: {
      "@type": "Offer", url, priceCurrency: product.currency, price,
      itemCondition: "https://schema.org/NewCondition",
      availability: product.inStock ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
      seller: { "@type": "AutoPartsStore", "@id": `${new URL("/", baseUrl).href}#store`, name: storeConfig.name },
    } } : {}),
  };
}

export function openingHoursText(hours: OpeningHours[], locale: string) {
  const dayName = (day: string) => new Intl.DateTimeFormat(locale, { weekday: "short", timeZone: "UTC" })
    .format(new Date(Date.UTC(2024, 0, 1 + days.findIndex(value => value === day))));
  return hours.map(row => `${row.dayOfWeek.map(dayName).join(", ")}: ${row.opens}–${row.closes}`);
}
