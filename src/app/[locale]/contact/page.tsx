import { publicPageMetadata } from "@/lib/seo/metadata";
import { requireLocale } from "@/lib/i18n/config";
import { getBusinessSettings } from "@/features/business/settings";
import { isStoreOpen, hoursNotice } from "@/features/business/rules";
export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  return publicPageMetadata(requireLocale((await params).locale), "contact");
}
export default async function Page() {
  const settings = await getBusinessSettings();
  return <section className="site-container py-12"><h1 className="font-display text-4xl">Visit {settings.name}</h1><div className="detail-panel my-8"><address>{settings.address}</address><p className="mt-4"><a href={`tel:${settings.phone}`}>{settings.phone}</a> · <a href={`mailto:${settings.email}`}>{settings.email}</a></p><p className="my-4">{isStoreOpen(settings) ? "Open now" : "Closed now"} · Asia/Colombo</p><a className="button-primary" href={`https://wa.me/${settings.phone.slice(1)}`}>Chat on WhatsApp</a><a className="text-link ml-4" href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(settings.name)}&query_place_id=${settings.placeId}`}>Store location on Google Maps</a><h2 className="mt-8 text-2xl">Opening hours</h2><dl>{settings.hours.map((hours,i) => <div className="order-line" key={i}><dt>{["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"][i]}</dt><dd>{hours ? `${hours.opens}–${hours.closes}` : "Closed"}</dd></div>)}</dl><p className="mt-4">{hoursNotice}</p><p>{settings.closureNotice}</p><h2 className="mt-6 text-2xl">Special opening hours and closures</h2>{settings.specialHours.map(h => <p key={h.date}>{h.date}: {h.hours ? `${h.hours.opens}–${h.hours.closes}` : "Closed"}</p>)}{settings.holidays.filter(h => h.closed).map(h => <p key={h.date}>{h.date}: Closed · {h.name}</p>)}</div></section>;
}
