import Link from "next/link";
import { ArrowUpRight, Scale } from "lucide-react";
import { homepageComparisonRows, type ComparisonProduct, type LocalCompetitorPrice } from "@/lib/catalog/local-price-comparisons";
import { formatLkr } from "@/lib/pricing/money";
import type { StoreLocale } from "@/lib/i18n/config";
import "./homepage-price-comparison.css";

const copy = {
  en: { eyebrow: "THE PRICE BALANCE", title: "Compare before you buy.", ours: "Our listed price", average: "Retailer average", competitor: "Retailer price", product: "View product", sources: "Compared listings", pending: "No verified same-city listing yet.", city: "Dehiwala–Mount Lavinia", online: "Sri Lankan online retailers", unknown: "Location unverified", checked: "Checked", note: "Same product and pack. Item prices only; delivery and payment fees excluded.", lower: "lower", higher: "higher", equal: "The listed prices match." },
  si: { eyebrow: "මිල සැසඳීම", title: "මිලදී ගැනීමට පෙර සසඳන්න.", ours: "අපගේ මිල", average: "වෙළඳසැල් සාමාන්‍යය", competitor: "වෙළඳසැලේ මිල", product: "නිෂ්පාදනය බලන්න", sources: "සැසඳූ මිල", pending: "එම නගරයේ තහවුරු කළ මිලක් තවම නොමැත.", city: "දෙහිවල–ගල්කිස්ස", online: "ශ්‍රී ලංකාවේ අන්තර්ජාල වෙළඳසැල්", unknown: "ස්ථානය තහවුරු කර නැත", checked: "පරීක්ෂා කළේ", note: "එකම නිෂ්පාදනය හා ඇසුරුම. බෙදාහැරීමේ සහ ගෙවීම් ගාස්තු ඇතුළත් නොවේ.", lower: "අඩුයි", higher: "වැඩියි", equal: "මිල සමානයි." },
  ta: { eyebrow: "விலை ஒப்பீடு", title: "வாங்கும் முன் ஒப்பிடுங்கள்.", ours: "எங்கள் விலை", average: "கடைகளின் சராசரி", competitor: "கடையின் விலை", product: "பொருளைப் பார்க்க", sources: "ஒப்பிடப்பட்ட விலைகள்", pending: "அதே நகரில் சரிபார்க்கப்பட்ட விலை இன்னும் இல்லை.", city: "தெஹிவளை–கல்கிசை", online: "இலங்கை இணையக் கடைகள்", unknown: "இடம் சரிபார்க்கப்படவில்லை", checked: "சரிபார்த்தது", note: "ஒரே பொருளும் பொதி அளவும். விநியோக மற்றும் கட்டணச் செலவுகள் சேர்க்கப்படவில்லை.", lower: "குறைவு", higher: "அதிகம்", equal: "விலைகள் சமம்." },
};

export function HomepagePriceComparison({ products, competitors, locale, scope = "same-city" }: { products: ComparisonProduct[]; competitors: ReadonlyMap<string, LocalCompetitorPrice[]>; locale: StoreLocale; scope?: "same-city" | "online" }) {
  const row = homepageComparisonRows(products, competitors, 1)[0];
  if (!row) return null;
  const text = copy[locale];
  const sources = row.competitors;
  const own = BigInt(row.priceMinor);
  const average = sources.length ? (sources.reduce((sum, source) => sum + BigInt(source.priceMinor), 0n) + BigInt(Math.floor(sources.length / 2))) / BigInt(sources.length) : null;
  const difference = average === null ? null : own - average;
  const tilt = average === null ? 0 : Math.max(-10, Math.min(10, (Number(average - own) / Math.max(Number(average), Number(own))) * 40));
  const leftY = 70 - 110 * Math.sin(tilt * Math.PI / 180);
  const rightY = 70 + 110 * Math.sin(tilt * Math.PI / 180);
  const comparisonLabel = sources.length > 1 ? text.average : text.competitor;
  const oldest = sources.length ? sources.reduce((a, b) => a.checkedAt < b.checkedAt ? a : b).checkedAt : null;
  return <section id="price-comparison" className="price-balance" aria-labelledby="price-balance-title">
    <header className="price-balance-heading"><div><p>{text.eyebrow}</p><h2 id="price-balance-title">{text.title}</h2></div><span>{scope === "same-city" ? text.city : text.online}</span></header>
    <div className="price-balance-grid">
      <div className="price-balance-product"><Scale size={22} aria-hidden="true"/><h3>{row.name}</h3><p>{row.packSize}</p><Link href={`/${locale}/products/${row.slug}`}>{text.product}<ArrowUpRight size={14} aria-hidden="true"/></Link></div>
      <div className="price-balance-visual">
        <svg viewBox="0 0 400 200" role="img" aria-label={`${text.ours}: ${formatLkr(own, locale)}. ${comparisonLabel}: ${average === null ? text.pending : formatLkr(average, locale)}`}>
          <text x="90" y="16" textAnchor="middle" className="price-balance-label">{text.ours}</text>
          <text x="90" y="39" textAnchor="middle" className="price-balance-value">{formatLkr(own, locale)}</text>
          <text x="310" y="16" textAnchor="middle" className="price-balance-label">{comparisonLabel}{sources.length > 1 ? ` (${sources.length})` : ""}</text>
          <text x="310" y="39" textAnchor="middle" className="price-balance-value price-balance-other">{average === null ? "—" : formatLkr(average, locale)}</text>
          <g fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M200 70v105m-26 13h52m-44-13h36" className="price-balance-stand"/>
            <path d={`M90 ${leftY}L310 ${rightY}`} strokeWidth="4"/>
            <circle cx="200" cy="70" r="6" fill="currentColor"/>
            <path d={`M90 ${leftY}L42 ${leftY + 68}M90 ${leftY}L138 ${leftY + 68}M42 ${leftY + 68}Q90 ${leftY + 112} 138 ${leftY + 68}Z`} className="price-balance-pan"/>
            <path d={`M310 ${rightY}L262 ${rightY + 68}M310 ${rightY}L358 ${rightY + 68}M262 ${rightY + 68}Q310 ${rightY + 112} 358 ${rightY + 68}Z`} className="price-balance-pan price-balance-pan-other"/>
          </g>
        </svg>
        {difference !== null && <p className={`price-balance-difference ${difference < 0n ? "is-lower" : ""}`}>{difference === 0n ? text.equal : `${text.ours}: ${formatLkr(difference < 0n ? -difference : difference, locale)} ${difference < 0n ? text.lower : text.higher}`}</p>}
      </div>
      <div className="price-balance-sources"><p>{text.sources}</p>{sources.length ? <ul>{sources.map(source => <li key={source.sourceUrl}><a href={source.sourceUrl} target="_blank" rel="noreferrer"><span>{source.name}<small>{source.city || text.unknown}</small></span><strong>{formatLkr(BigInt(source.priceMinor), locale)} ↗</strong></a></li>)}</ul> : <span className="price-balance-pending">{text.pending}</span>}</div>
    </div>
    <footer><span>{text.note}</span>{oldest && <span>{text.checked} <time dateTime={oldest}>{new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Colombo" }).format(new Date(oldest))}</time></span>}</footer>
  </section>;
}
