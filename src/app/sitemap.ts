import type { MetadataRoute } from "next";

import { getSitemapProducts } from "@/features/catalog/queries";
import { resolveAppUrl } from "@/lib/config/app-url";
import { locales } from "@/lib/i18n/config";
import { db } from "@/lib/db/client";
export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = resolveAppUrl();
  const products = await getSitemapProducts();
  const policies = await db.contentEntry.findMany({ where: { key: { startsWith: "policy." }, status: "ACTIVE" } });
  const staticRoutes = locales.flatMap((locale) => [
    { url: `${base}/${locale}`, lastModified: new Date(), changeFrequency: "weekly" as const, priority: locale === "en" ? 1 : .8 },
    { url: `${base}/${locale}/products`, lastModified: new Date(), changeFrequency: "daily" as const, priority: .9 },
    { url: `${base}/${locale}/stock-list`, changeFrequency: "daily" as const, priority: .7 },
    { url: `${base}/${locale}/contact`, changeFrequency: "monthly" as const, priority: .5 },
    { url: `${base}/${locale}/collection`, changeFrequency: "monthly" as const, priority: .4 },
    { url: `${base}/${locale}/payment-information`, changeFrequency: "monthly" as const, priority: .4 },
    { url: `${base}/${locale}/about`, changeFrequency: "monthly" as const, priority: .4 },
  ]);
  const productRoutes = products.flatMap((product) => locales.map((locale) => ({ url: `${base}/${locale}/products/${product.slug}`, lastModified: product.updatedAt, changeFrequency: "weekly" as const, priority: .7 })));
  const policyRoutes = policies.filter(row => (row.data as { approvedAt?: string } | null)?.approvedAt).map(row => ({ url: `${base}/${row.locale.toLowerCase()}/${row.key.slice(7)}`, lastModified: row.updatedAt, changeFrequency: "monthly" as const, priority: .3 }));
  return [...staticRoutes, ...productRoutes, ...policyRoutes];
}
