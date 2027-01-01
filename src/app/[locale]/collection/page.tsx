import { publicPageMetadata } from "@/lib/seo/metadata";
import { requireLocale } from "@/lib/i18n/config";
import { getBusinessSettings } from "@/features/business/settings";
import { pickupNotice, courierDisclaimer } from "@/features/business/rules";
export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  return publicPageMetadata(requireLocale((await params).locale), "collection");
}
export default async function Page() { const settings = await getBusinessSettings(); return <section className="site-container py-12"><h1 className="font-display text-4xl">Collection information</h1><div className="detail-panel my-8 space-y-4"><p>{pickupNotice}</p><address>{settings.address}</address><p>Wait for staff to confirm your order is ready before travelling. For Uber or PickMe Flash, full payment must be verified before you dispatch your rider.</p><p>Customer-arranged courier collection hours: {settings.courier.opens}–{settings.courier.closes}. You book and pay the courier directly. Share the provider, rider name and phone, vehicle registration if available, trip link and expected collection time in your order or through WhatsApp.</p><p>{courierDisclaimer}</p><a className="text-link" href={`https://wa.me/${settings.phone.slice(1)}?text=${encodeURIComponent("Hello, please confirm my order is ready before I arrange collection.")}`}>Confirm collection on WhatsApp</a></div></section>; }
