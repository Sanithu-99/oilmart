import { getBusinessSettings } from "@/features/business/settings";
import { Suspense } from "react";
import type { Metadata } from "next";

import { EditorialLanding } from "@/components/storefront/editorial-landing";
import { HomepagePriceComparison } from "@/components/storefront/homepage-price-comparison";
import { getLocalCompetitorPrices } from "@/features/catalog/local-price-comparisons";
import { CustomerReviews } from "@/components/storefront/customer-reviews";
import { StoreProof } from "@/components/storefront/store-proof";
import { getCatalogExperienceData, getHomepagePromotion } from "@/features/catalog/queries";
import { resolveAppUrl } from "@/lib/config/app-url";
import { localBusinessSchema } from "@/lib/seo/structured-data";
import { getStoreOpeningHours } from "@/features/store/queries";
import { requireLocale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/dictionaries";

export const metadata: Metadata = { title: "Premium automotive lubricants in Sri Lanka" };

export default async function LocaleHome({ params }: { params: Promise<{ locale: string }> }) {
  const locale = requireLocale((await params).locale);
  const dictionary = getDictionary(locale);
  const [catalog, promotion, openingHours, localPrices] = await Promise.all([getCatalogExperienceData(locale), getHomepagePromotion(), getStoreOpeningHours(), getLocalCompetitorPrices()]);
  const jsonLd = localBusinessSchema(resolveAppUrl(), openingHours, await getBusinessSettings());

  return <>
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }}/>
    <EditorialLanding products={catalog.products} brands={catalog.brands} locale={locale} dictionary={dictionary} comparison={<HomepagePriceComparison products={catalog.products} competitors={localPrices} locale={locale}/>}/>
    <Suspense fallback={null}><CustomerReviews locale={locale}/></Suspense>
    <StoreProof locale={locale}/>
    {promotion && <section className="automotive-offer" id="offers"><div className="site-container"><p>{dictionary.nav.offers}</p><h2>{promotion.name}</h2>{promotion.description && <span>{promotion.description}</span>}</div></section>}
  </>;
}
