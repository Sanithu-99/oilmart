import Link from "next/link";
import { Droplet, MapPin, MessageCircle, Phone, Search, UserRound } from "lucide-react";

import { getBusinessSettings } from "@/features/business/settings";
import type { StoreLocale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import { CartButton } from "./cart-provider";
import { LanguageSwitcher } from "./language-switcher";
import { MobileMenu } from "./mobile-menu";
import { ThemeToggle } from "@/components/theme-toggle";
import { stockListCopy } from "@/lib/i18n/stock-list";

export async function SiteHeader({ locale, dictionary }: { locale: StoreLocale; dictionary: Dictionary }) {
  const settings = await getBusinessSettings();
  const fullStoreAddress = settings.address;
  const storeConfig = { phone: settings.phone, mapsUrl: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(settings.name)}&query_place_id=${settings.placeId}` };
  const nav = [
    [dictionary.nav.shop, `/${locale}/products`],
    [stockListCopy(locale).nav, `/${locale}/stock-list`],
    [dictionary.nav.categories, `/${locale}/products#catalog-filters`],
    [dictionary.nav.brands, `/${locale}#brands`],
    [dictionary.nav.offers, `/${locale}#offers`],
    [dictionary.nav.about, `/${locale}/about`],
    [dictionary.nav.contact, `/${locale}/contact`],
  ];
  return <header className="site-header">
    <div className="site-container header-main-row">
      <Link href={`/${locale}`} className="brand-lockup" aria-label="Saranankara Oil Mart home">
        <span className="brand-mark"><Droplet size={24} strokeWidth={1.8}/></span>
        <span><strong>Saranankara</strong><small>Oil Mart</small></span>
      </Link>

      <nav className="desktop-primary-nav" aria-label="Primary navigation">
        {nav.map(([label, href]) => <Link className="nav-link" href={href} key={href}>{label}</Link>)}
      </nav>

      <form noValidate action={`/${locale}/products`} className="header-search-form">
        <label className="header-search-field"><Search size={16}/><input name="q" placeholder={dictionary.nav.search} aria-label={dictionary.nav.search}/></label>
      </form>

      <div className="header-actions">
        <ThemeToggle locale={locale}/>
        <Link className="om-header-shop" href={`/${locale}/products`}>{dictionary.nav.shop}<span aria-hidden="true">&#8599;</span></Link>
        <a className="header-quick-link" href={`tel:${storeConfig.phone.replace(/\s/g, "")}`} aria-label={`Call ${storeConfig.phone}`} title={storeConfig.phone}><Phone size={18}/></a>
        <a className="header-quick-link" href={storeConfig.mapsUrl} target="_blank" rel="noreferrer" aria-label={`Open ${fullStoreAddress} in Google Maps`} title={fullStoreAddress}><MapPin size={18}/></a>
        <a className="header-quick-link" href={`https://wa.me/${settings.phone.slice(1)}`} aria-label="WhatsApp the store"><MessageCircle size={18}/></a><nav className="header-language-links" aria-label="Language selector"><LanguageSwitcher locale={locale}/></nav>
        <Link className="icon-button account-button" href={`/${locale}/account`} aria-label="Account"><UserRound size={19}/></Link>
        <CartButton/>
        <MobileMenu label={dictionary.nav.menu}>
            <form noValidate action={`/${locale}/products`}><label className="header-search-field"><Search size={16}/><input name="q" placeholder={dictionary.nav.search} aria-label={dictionary.nav.search}/></label></form>
            <nav className="mobile-primary-nav" aria-label="Mobile navigation">{nav.map(([label, href]) => <Link href={href} key={href}>{label}</Link>)}</nav>
            <div className="mobile-menu-utilities">
              <a href={`tel:${storeConfig.phone.replace(/\s/g, "")}`}><Phone size={16}/><span>{storeConfig.phone}</span></a>
              <a href={storeConfig.mapsUrl} target="_blank" rel="noreferrer" aria-label={`Open ${fullStoreAddress} in Google Maps`}><MapPin size={16}/><span>70/5B, Hill St</span></a>
            </div>
            <nav className="mobile-language-links" aria-label="Language selector"><LanguageSwitcher locale={locale}/></nav>
        </MobileMenu>
      </div>
    </div>
  </header>;
}
