import type { Metadata } from "next";
import { connection } from "next/server";

import { StockList } from "@/components/storefront/stock-list";
import { getPublicStockList } from "@/features/catalog/stock-list-query";
import { emptyStockFilters, type StockListFilters } from "@/lib/catalog/stock-list";
import { requireLocale } from "@/lib/i18n/config";
import { hasCatalogFilters, publicPageMetadata } from "@/lib/seo/metadata";

type SearchParams = Record<string, string | string[] | undefined>;
const first = (value: string | string[] | undefined) => Array.isArray(value) ? value[0] : value;

export async function generateMetadata({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<SearchParams> }): Promise<Metadata> {
  const locale = requireLocale((await params).locale);
  const query = await searchParams;
  return publicPageMetadata(locale, "stock-list", hasCatalogFilters(query));
}

export default async function StockListPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<SearchParams> }) {
  await connection();
  const locale = requireLocale((await params).locale);
  // Exact quantities stay in the admin area and are not sent to the browser.
  const rows = (await getPublicStockList(locale)).map(row => ({ ...row, quantity: null }));
  const query = await searchParams;
  const category = first(query.category) ?? "";
  const brand = first(query.brand) ?? "";
  const availability = first(query.availability) ?? "";
  const sort = first(query.sort) ?? "name";
  const initialFilters: StockListFilters = {
    ...emptyStockFilters,
    q: (first(query.q) ?? "").slice(0, 200),
    category: rows.some(row => row.category === category) ? category : "",
    brand: rows.some(row => row.brand === brand) ? brand : "",
    availability: ["available", "unavailable", "confirm"].includes(availability) ? availability : "",
    sort: ["name", "price-asc", "price-desc"].includes(sort) ? sort : "name",
  };
  return <StockList key={`${locale}:${JSON.stringify(initialFilters)}`} rows={rows} locale={locale} initialFilters={initialFilters}/>;
}
