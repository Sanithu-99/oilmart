import type { Metadata } from "next";

import { CatalogExperience } from "@/components/storefront/catalog-experience";
import { getCatalogExperienceData } from "@/features/catalog/queries";
import { requireLocale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { hasCatalogFilters, publicPageMetadata } from "@/lib/seo/metadata";

type SearchParams = Record<string, string | string[] | undefined>;
const first = (value: string | string[] | undefined) => Array.isArray(value) ? value[0] : value;

export async function generateMetadata({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<SearchParams> }): Promise<Metadata> {
  const locale = requireLocale((await params).locale);
  const query = await searchParams;
  return publicPageMetadata(locale, "products", hasCatalogFilters(query));
}

export default async function CatalogPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<SearchParams> }) {
  const locale = requireLocale((await params).locale);
  const query = await searchParams;
  const dictionary = getDictionary(locale);
  const catalog = await getCatalogExperienceData(locale);

  return <CatalogExperience
    key={JSON.stringify([locale, query])}
    products={catalog.products}
    brands={catalog.brands}
    locale={locale}
    dictionary={dictionary}
    syncUrl
    initialFilters={{
      q: first(query.q)?.trim(),
      category: first(query.category),
      brand: first(query.brand),
      grade: first(query.grade),
      availability: first(query.availability),
      section: first(query.section),
    }}
  />;
}
