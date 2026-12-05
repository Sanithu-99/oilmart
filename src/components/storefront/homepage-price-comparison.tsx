import Link from "next/link";
import { ArrowRight, MapPin, ShieldCheck } from "lucide-react";
import { homepageComparisonRows, type ComparisonProduct, type LocalCompetitorPrice } from "@/lib/catalog/local-price-comparisons";
import { formatLkr } from "@/lib/pricing/money";
import type { StoreLocale } from "@/lib/i18n/config";
import { storeConfig } from "@/lib/config/store";
import "./homepage-price-comparison.css";

const copy = {
  en: { eyebrow: "THE LOCAL PRICE CHECK", title: "Know the price. Compare locally.", body: "Our listed prices, alongside verified competitor prices from Dehiwala–Mount Lavinia. The same product. The same pack.", city: "Dehiwala–Mount Lavinia only", browse: "Browse our prices", product: "Product / pack", ours: "Our price", competitors: "Same-city competitors", emptyTitle: "Local competitor prices are not available yet", emptyBody: "Our listed prices are shown below. Matching competitor prices will appear after their product and same-city location are verified.", unavailable: "No verified local price", checked: "Checked", note: "Individual listed item prices. Delivery and payment fees excluded. Competitor checks expire after 24 hours.", fair: "Named sources. Real check times. No assumed savings.", noProducts: "Fixed-price products are not available right now." },
  si: { eyebrow: "ප්‍රදේශයේ මිල සැසඳීම", title: "මිල දැනගෙන, සසඳා බලන්න.", body: "දෙහිවල–ගල්කිස්ස ප්‍රදේශයේ තහවුරු කළ තරඟකාරී මිල සමඟ අපගේ මිල. එකම නිෂ්පාදනය හා එකම ඇසුරුම් ප්‍රමාණය.", city: "දෙහිවල–ගල්කිස්ස පමණි", browse: "අපගේ මිල බලන්න", product: "නිෂ්පාදනය / ඇසුරුම", ours: "අපගේ මිල", competitors: "එම නගරයේ අනෙකුත් වෙළඳසැල්", emptyTitle: "ප්‍රදේශයේ තරඟකාරී මිල තවම නොමැත", emptyBody: "අපගේ මිල පහත දැක්වේ. නිෂ්පාදනය හා වෙළඳසැලේ ප්‍රදේශය තහවුරු කළ පසු අනෙකුත් මිල පෙන්වනු ලැබේ.", unavailable: "තහවුරු කළ ප්‍රදේශීය මිලක් නොමැත", checked: "පරීක්ෂා කළේ", note: "භාණ්ඩයේ මිල පමණි. බෙදාහැරීමේ හා ගෙවීම් ගාස්තු ඇතුළත් නොවේ. අනෙකුත් මිල පරීක්ෂාව පැය 24 කින් කල් ඉකුත් වේ.", fair: "නම් කළ මූලාශ්‍ර හා සැබෑ පරීක්ෂා වේලාවන්. ඉතිරිය උපකල්පනය නොකරයි.", noProducts: "ස්ථාවර මිල සහිත නිෂ්පාදන දැනට නොමැත." },
  ta: { eyebrow: "உள்ளூர் விலை ஒப்பீடு", title: "விலையை அறிந்து ஒப்பிடுங்கள்.", body: "தெஹிவளை–கல்கிசையில் சரிபார்க்கப்பட்ட போட்டியாளர் விலைகளுடன் எங்கள் விலைகள். ஒரே பொருள், ஒரே பொதி அளவு.", city: "தெஹிவளை–கல்கிசை மட்டும்", browse: "எங்கள் விலைகளைப் பார்க்க", product: "பொருள் / பொதி", ours: "எங்கள் விலை", competitors: "அதே நகரிலுள்ள கடைகள்", emptyTitle: "உள்ளூர் போட்டியாளர் விலைகள் இன்னும் கிடைக்கவில்லை", emptyBody: "எங்கள் விலைகள் கீழே உள்ளன. பொருளும் கடையின் நகரமும் சரிபார்க்கப்பட்ட பிறகு போட்டியாளர் விலைகள் காட்டப்படும்.", unavailable: "சரிபார்க்கப்பட்ட உள்ளூர் விலை இல்லை", checked: "சரிபார்த்தது", note: "பொருள் விலைகள் மட்டும். விநியோக மற்றும் கட்டணச் செலவுகள் சேர்க்கப்படவில்லை. போட்டியாளர் விலைகள் 24 மணி நேரத்திற்குப் பிறகு காலாவதியாகும்.", fair: "பெயரிடப்பட்ட ஆதாரங்கள். உண்மையான சரிபார்ப்பு நேரங்கள். ஊகிக்கப்பட்ட சேமிப்பு இல்லை.", noProducts: "நிலையான விலையுள்ள பொருட்கள் தற்போது இல்லை." },
};

export function HomepagePriceComparison({ products, competitors, locale }: { products: ComparisonProduct[]; competitors: ReadonlyMap<string, LocalCompetitorPrice[]>; locale: StoreLocale }) {
  const text = copy[locale];
  const rows = homepageComparisonRows(products, competitors);
  const hasLocalPrices = rows.some(row => row.competitors.length);
  return <section id="price-comparison" className="local-comparison-section" aria-labelledby="homepage-price-comparison-title">
    <div className="site-container local-comparison-layout">
      <div className="local-comparison-intro">
        <p className="local-comparison-eyebrow">{text.eyebrow}</p>
        <h2 id="homepage-price-comparison-title">{text.title}</h2>
        <p className="local-comparison-body">{text.body}</p>
        <a href={storeConfig.mapsUrl} className="local-comparison-location" target="_blank" rel="noreferrer"><MapPin size={15} aria-hidden="true"/>{text.city}</a>
        <a className="local-comparison-browse" href="#catalog-grid">{text.browse}<ArrowRight size={17} aria-hidden="true"/></a>
      </div>
      <div className="local-comparison-panel">
        {!hasLocalPrices && <div className="local-comparison-notice"><ShieldCheck size={21} aria-hidden="true"/><div><strong>{text.emptyTitle}</strong><p>{text.emptyBody}</p></div></div>}
        {rows.length ? <div className="local-comparison-scroll" role="region" aria-label={text.title} tabIndex={0}>
          <table className="local-comparison-table">
            <caption className="sr-only">{text.body}</caption>
            <thead><tr><th scope="col">{text.product}</th><th scope="col">{text.ours}</th><th scope="col">{text.competitors}</th></tr></thead>
            <tbody>{rows.map(row => <tr key={row.sku}>
              <th scope="row"><Link href={`/${locale}/products/${row.slug}`}>{row.name}</Link>{row.packSize && <small>{row.packSize}</small>}</th>
              <td className="local-comparison-ourPrice">{formatLkr(BigInt(row.priceMinor), locale)}</td>
              <td data-label={text.competitors}>{row.competitors.length ? <ul className="local-comparison-retailers">{row.competitors.map(retailer => <li key={retailer.sourceUrl}>
                <div><a href={retailer.sourceUrl} target="_blank" rel="noreferrer">{retailer.name} ↗</a><strong>{formatLkr(BigInt(retailer.priceMinor), locale)}</strong></div>
                <a className="local-comparison-address" href={retailer.locationSource} target="_blank" rel="noreferrer">{retailer.address} ↗</a>
                <small>{text.checked} <time dateTime={retailer.checkedAt}>{new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Colombo" }).format(new Date(retailer.checkedAt))}</time></small>
              </li>)}</ul> : <span className="local-comparison-unavailable">{text.unavailable}</span>}</td>
            </tr>)}</tbody>
          </table>
        </div> : <p className="local-comparison-noProducts">{text.noProducts}</p>}
        <div className="local-comparison-footnote"><ShieldCheck size={15} aria-hidden="true"/><p><strong>{text.fair}</strong><span>{text.note}</span></p></div>
      </div>
    </div>
  </section>;
}
