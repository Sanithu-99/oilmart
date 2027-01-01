import { publicPageMetadata } from "@/lib/seo/metadata";
import { requireLocale } from "@/lib/i18n/config";
import { getBusinessSettings } from "@/features/business/settings";
export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  return publicPageMetadata(requireLocale((await params).locale), "about");
}
export default async function Page() { const settings = await getBusinessSettings(); return <section className="site-container py-12"><h1 className="font-display text-4xl">{settings.name}</h1><div className="detail-panel my-8 space-y-4"><p>Automotive lubricants, fluids, filters and care products for drivers and workshops in Dehiwala.</p><address>{settings.address}</address><p>Browse available products, request help matching a filter or lubricant, or ask the team about pre-order availability. Exact specifications and availability are confirmed by the store before payment.</p></div></section>; }
