import type { MetadataRoute } from "next";

import { getSitemapProducts } from "@/features/catalog/queries";
import { resolveAppUrl } from "@/lib/config/app-url";
import { db } from "@/lib/db/client";
import { sitemapEntries } from "@/lib/seo/sitemap";
export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = resolveAppUrl();
  const [products, policies] = await Promise.all([
    getSitemapProducts(),
    db.contentEntry.findMany({ where: { key: { startsWith: "policy." }, status: "ACTIVE" }, select: { key: true, locale: true, updatedAt: true, data: true } }),
  ]);
  return sitemapEntries(base, products, policies);
}
