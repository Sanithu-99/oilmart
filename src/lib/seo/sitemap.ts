import type { MetadataRoute } from "next";
import { languageAlternates } from "./metadata";
import { locales } from "@/lib/i18n/config";

export const policyPaths = ["privacy", "terms", "returns", "preorder-policy", "photo-credits"] as const;
type SitemapProduct = { slug: string; updatedAt: Date };
type SitemapPolicy = { key: string; locale: string; updatedAt: Date; data: unknown };

export function sitemapEntries(base: string, products: SitemapProduct[], policies: SitemapPolicy[]): MetadataRoute.Sitemap {
  const routes = ["", "/products", "/stock-list", "/contact", "/collection", "/payment-information", "/about"];
  const staticRoutes = routes.flatMap(path => locales.map(locale => ({
    url: new URL(`/${locale}${path}`, base).href,
    alternates: { languages: languageAlternates(path, base) },
    changeFrequency: path === "/products" || path === "/stock-list" ? "daily" as const : "weekly" as const,
    priority: path === "" ? 1 : path === "/products" ? .9 : .5,
  })));
  const productRoutes = products.flatMap(product => locales.map(locale => ({
    url: new URL(`/${locale}/products/${product.slug}`, base).href,
    lastModified: product.updatedAt,
    alternates: { languages: languageAlternates(`/products/${product.slug}`, base) },
    changeFrequency: "weekly" as const, priority: .7,
  })));
  const approved = policies.filter(row => policyPaths.some(path => row.key === `policy.${path}`) && locales.some(locale => locale === row.locale.toLowerCase()) && Boolean((row.data as { approvedAt?: string } | null)?.approvedAt));
  const policyRoutes = approved.map(row => {
    const path = row.key.slice(7);
    const languages = Object.fromEntries(approved.filter(other => other.key === row.key).map(other => [other.locale.toLowerCase(), new URL(`/${other.locale.toLowerCase()}/${path}`, base).href]));
    if (languages.en) languages["x-default"] = languages.en;
    return { url: new URL(`/${row.locale.toLowerCase()}/${path}`, base).href, lastModified: row.updatedAt, alternates: { languages }, changeFrequency: "monthly" as const, priority: .3 };
  });
  // Only actual content timestamps are emitted; crawling does not change a page.
  return [...staticRoutes, ...productRoutes, ...policyRoutes];
}
