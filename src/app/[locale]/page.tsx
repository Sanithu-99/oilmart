import { Suspense } from "react";

import { EditorialLanding } from "@/components/storefront/editorial-landing";
import { CustomerReviews } from "@/components/storefront/customer-reviews";
import { StoreProof } from "@/components/storefront/store-proof";
import { getCatalogExperienceData, getHomepagePromotion } from "@/features/catalog/queries";
import { requireLocale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { publicPageMetadata } from "@/lib/seo/metadata";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  return publicPageMetadata(requireLocale((await params).locale), "home");
}

export default async function LocaleHome({ params }: { params: Promise<{ locale: string }> }) {
  const locale = requireLocale((await params).locale);
  const dictionary = getDictionary(locale);
  const [catalog, promotion] = await Promise.all([getCatalogExperienceData(locale), getHomepagePromotion()]);

  return <>
    <EditorialLanding products={catalog.products} brands={catalog.brands} locale={locale} dictionary={dictionary}/>
    <Suspense fallback={null}><CustomerReviews locale={locale}/></Suspense>
    <StoreProof locale={locale}/>
    {promotion && <section className="automotive-offer" id="offers"><div className="site-container"><p>{dictionary.nav.offers}</p><h2>{promotion.name}</h2>{promotion.description && <span>{promotion.description}</span>}</div></section>}
  </>;
}
