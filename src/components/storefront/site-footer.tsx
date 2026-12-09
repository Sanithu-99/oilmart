import { photoCopy } from "@/lib/i18n/product-photos";
import Link from "next/link";
import { stockListCopy } from "@/lib/i18n/stock-list";

import { storeConfig } from "@/lib/config/store";
import type { StoreLocale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import { ParticleWordmark } from "./particle-wordmark";
import { getStoreOpeningHours } from "@/features/store/queries";
import { openingHoursText } from "@/lib/seo/structured-data";

export async function SiteFooter({ locale, dictionary }: { locale: StoreLocale; dictionary: Dictionary }) {
  const hours = openingHoursText(await getStoreOpeningHours(), locale);
  const legalLabels = { en: ["Terms & Conditions", "Privacy Policy"], si: ["නියමයන් හා කොන්දේසි", "පෞද්ගලිකත්ව ප්‍රතිපත්තිය"], ta: ["விதிமுறைகள்", "தனியுரிமைக் கொள்கை"] }[locale];
  return <footer className="storefront-footer" id="contact">
    <div className="site-container footer-service-grid">
      <section className="footer-service-card">
        <span className="footer-service-number">01</span>
        <div><h2>{dictionary.footer.store}</h2>{"\n"}<address>{storeConfig.address.line1}, {storeConfig.address.line2}{"\n"}<br/>{storeConfig.address.city} {storeConfig.address.postalCode}</address>{"\n"}<a className="footer-service-link" href={`tel:${storeConfig.phone.replace(/\s/g, "")}`}>{storeConfig.phone}</a>{hours.length > 0 && <p>{hours.map(line => <span className="block" key={line}>{line}{"\n"}</span>)}</p>}</div>
      </section>
      <section className="footer-service-card">
        <span className="footer-service-number">02</span>
        <div><h2>{dictionary.footer.pickup}</h2><p>{dictionary.footer.pickupBody}</p><span className="footer-service-note">{dictionary.footer.confirmation}</span></div>
      </section>
      <section className="footer-service-card">
        <span className="footer-service-number">03</span>
        <div><h2>{dictionary.footer.delivery}</h2><p>{dictionary.footer.deliveryBody}</p></div>
      </section>
    </div>
    <div className="site-container footer-meta"><Link href={`/${locale}`} className="footer-small-wordmark"><span className="footer-small-wordmark-copy"><strong>Saranankara</strong>{" "}<span>Oil Mart</span></span></Link><p>© {new Date().getFullYear()} {storeConfig.name}. {dictionary.footer.rights}</p></div>
    <nav className="site-container footer-legal-links" aria-label="Store policies"><Link href={`/${locale}/terms`}>{legalLabels[0]}</Link><Link href={`/${locale}/privacy`}>{legalLabels[1]}</Link><Link href={`/${locale}/photo-credits`}>{photoCopy(locale).credits}</Link><Link href={`/${locale}/stock-list`}>{stockListCopy(locale).nav}</Link></nav>
    <section className="footer-oil-signoff" aria-label="Interactive Saranankara Oil Mart particle wordmark">
      <span className="footer-oil-content">
        <span className="footer-oil-caption">Automotive oils · Dehiwala</span>
        <span className="footer-wordmark-stage" aria-hidden="true">
          <ParticleWordmark/>
        </span>
      </span>
      <span className="sr-only">Saranankara Oil Mart. Move a pointer or touch the wordmark to interact with the particles.</span>
    </section>
  </footer>;
}
