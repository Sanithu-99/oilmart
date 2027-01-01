import type { Metadata } from "next";
import { resolveAppUrl } from "@/lib/config/app-url";
import { storeConfig } from "@/lib/config/store";
import { locales, type StoreLocale } from "@/lib/i18n/config";

export function languageAlternates(path = "", base = resolveAppUrl()) {
  return Object.fromEntries([
    ...locales.map(locale => [locale, new URL(`/${locale}${path}`, base).href]),
    ["x-default", new URL(`/en${path}`, base).href],
  ]);
}

export function plainDescription(value: string, maximum = 160) {
  const text = value.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
  if (text.length <= maximum) return text;
  const excerpt = text.slice(0, maximum - 1);
  const boundary = excerpt.lastIndexOf(" ");
  return `${excerpt.slice(0, boundary > maximum / 2 ? boundary : excerpt.length)}…`;
}

export function hasCatalogFilters(query: Record<string, string | string[] | undefined>) {
  return ["q", "category", "brand", "grade", "availability", "section", "sort", "page"].some(key => {
    const value = query[key];
    return Array.isArray(value) ? value.some(item => item.trim()) : Boolean(value?.trim());
  });
}

type PageDetails = { title: string; description: string; images?: string[]; noIndex?: boolean; absoluteTitle?: boolean };
export function pageMetadata(locale: StoreLocale, path: string, details: PageDetails): Metadata {
  const description = plainDescription(details.description);
  const url = new URL(`/${locale}${path}`, resolveAppUrl()).href;
  const title = details.absoluteTitle ? details.title : `${details.title} | ${storeConfig.name}`;
  const images = details.images?.length ? details.images : ["/images/storefront/hero-fleet-v2.webp"];
  return {
    title: details.absoluteTitle ? { absolute: details.title } : details.title,
    description,
    alternates: { canonical: url, languages: languageAlternates(path) },
    robots: details.noIndex ? { index: false, follow: true } : { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1, "max-video-preview": -1 },
    openGraph: { type: "website", url, siteName: storeConfig.name, title, description, locale: { en: "en_LK", si: "si_LK", ta: "ta_LK" }[locale], alternateLocale: locales.filter(value => value !== locale).map(value => `${value}_LK`), images },
    twitter: { card: "summary_large_image", title, description, images },
  };
}

const pages = {
  en: {
    home: ["Engine Oils in Dehiwala | Saranankara Oil Mart", "Engine oils, transmission fluids, filters and car-care products in Dehiwala, Sri Lanka. Browse exact grades and packs, then confirm pickup with our team."],
    about: ["About our Dehiwala oil shop", "Meet Saranankara Oil Mart in Dehiwala, Sri Lanka. Explore our automotive lubricant, fluid and filter catalogue and contact our team for product guidance."],
    contact: ["Contact & opening hours in Dehiwala", "Find Saranankara Oil Mart on Hill Street, Dehiwala. Check opening hours, get directions, call or WhatsApp the team before visiting or collecting an order."],
    collection: ["Store pickup & courier collection", "Arrange collection from Saranankara Oil Mart in Dehiwala. Check store pickup and customer-arranged courier instructions before collecting your order."],
    "payment-information": ["Payment information", "Read Saranankara Oil Mart payment instructions. Confirm your order with the Dehiwala store before paying or arranging a courier collection."],
    products: ["Engine oils, lubricants & filters", "Browse engine oils, transmission fluids, gear oils, filters and car-care products. Compare grades and pack sizes at Saranankara Oil Mart in Dehiwala."],
    "stock-list": ["Stock & prices", "Search products and published unit prices at Saranankara Oil Mart in Dehiwala. Filter by brand and category, then confirm availability with our team."],
  },
  si: {
    home: ["දෙහිවල එන්ජින් තෙල් | Saranankara Oil Mart", "දෙහිවල සරනංකර ඔයිල් මාර්ට් වෙතින් එන්ජින් තෙල්, ගියර් තෙල්, දියර සහ ෆිල්ටර් සොයාගන්න. ශ්‍රේණිය හා ඇසුරුම තෝරා ලබාගැනීම අප සමඟ තහවුරු කරන්න."],
    about: ["දෙහිවල අපගේ තෙල් වෙළඳසැල ගැන", "දෙහිවල සරනංකර ඔයිල් මාර්ට් ගැන දැනගන්න. වාහන තෙල්, දියර සහ ෆිල්ටර් බලන්න. නිෂ්පාදන තේරීමට අපගේ කණ්ඩායම අමතන්න."],
    contact: ["අප අමතන්න සහ විවෘත වේලාවන්", "දෙහිවල හිල් වීදියේ සරනංකර ඔයිල් මාර්ට් වෙත මඟ සොයාගන්න. පැමිණීමට පෙර විවෘත වේලාවන් පරීක්ෂා කර දුරකථනයෙන් හෝ WhatsApp මඟින් අමතන්න."],
    collection: ["වෙළඳසැලෙන් සහ කුරියර් මඟින් ලබාගැනීම", "දෙහිවල සරනංකර ඔයිල් මාර්ට් වෙතින් ඔබගේ ඇණවුම ලබාගන්න. පැමිණීමට හෝ ඔබගේ කුරියර් යැවීමට පෙර ලබාගැනීමේ උපදෙස් කියවන්න."],
    "payment-information": ["ගෙවීම් තොරතුරු", "සරනංකර ඔයිල් මාර්ට් ගෙවීම් උපදෙස් කියවන්න. ගෙවීමට හෝ කුරියර් යැවීමට පෙර දෙහිවල වෙළඳසැල සමඟ ඔබගේ ඇණවුම තහවුරු කරන්න."],
    products: ["එන්ජින් තෙල්, දියර සහ ෆිල්ටර්", "දෙහිවල සරනංකර ඔයිල් මාර්ට් හි එන්ජින් තෙල්, ගියර් තෙල්, දියර සහ ෆිල්ටර් බලන්න. නිවැරදි ශ්‍රේණිය සහ ඇසුරුම් ප්‍රමාණය තෝරන්න."],
    "stock-list": ["නිෂ්පාදන සහ මිල ගණන්", "සරනංකර ඔයිල් මාර්ට් හි නිෂ්පාදන සහ ප්‍රකාශිත මිල ගණන් සොයන්න. වෙළඳ නාමය සහ වර්ගය අනුව තෝරා ලබාගත හැකි බව අප සමඟ තහවුරු කරන්න."],
  },
  ta: {
    home: ["தெஹிவளை எஞ்சின் எண்ணெய் | Saranankara Oil Mart", "தெஹிவளை சரணங்கர ஒயில் மார்ட்டில் எஞ்சின் எண்ணெய், திரவங்கள் மற்றும் வடிகட்டிகளைத் தேடுங்கள். தரம், பொதி அளவைத் தேர்ந்து பெறுவதை உறுதிப்படுத்துங்கள்."],
    about: ["தெஹிவளையில் எங்கள் எண்ணெய்க் கடை பற்றி", "தெஹிவளை சரணங்கர ஒயில் மார்ட் பற்றி அறியுங்கள். வாகன எண்ணெய்கள், திரவங்கள், வடிகட்டிகளைப் பார்த்து பொருள் தேர்வுக்கு எங்களைத் தொடர்புகொள்ளுங்கள்."],
    contact: ["தொடர்பு மற்றும் திறந்திருக்கும் நேரம்", "தெஹிவளை ஹில் வீதியில் சரணங்கர ஒயில் மார்ட்டைக் கண்டறியுங்கள். வருவதற்கு முன் நேரத்தைப் பார்த்து தொலைபேசி அல்லது WhatsApp மூலம் தொடர்புகொள்ளுங்கள்."],
    collection: ["கடையில் மற்றும் கூரியர் மூலம் பெறுதல்", "தெஹிவளை சரணங்கர ஒயில் மார்ட்டிலிருந்து உங்கள் ஆர்டரைப் பெறுங்கள். வருவதற்கு அல்லது கூரியரை அனுப்புவதற்கு முன் வழிமுறைகளைப் படியுங்கள்."],
    "payment-information": ["கட்டணத் தகவல்கள்", "சரணங்கர ஒயில் மார்ட்டின் கட்டண வழிமுறைகளைப் படியுங்கள். பணம் செலுத்தும் முன் அல்லது கூரியரை அனுப்பும் முன் உங்கள் ஆர்டரை உறுதிப்படுத்துங்கள்."],
    products: ["எஞ்சின் எண்ணெய்கள், திரவங்கள், வடிகட்டிகள்", "தெஹிவளை சரணங்கர ஒயில் மார்ட்டில் எஞ்சின் எண்ணெய்கள், கியர் எண்ணெய்கள், திரவங்கள், வடிகட்டிகளைப் பாருங்கள். சரியான தரம் மற்றும் பொதி அளவைத் தேர்ந்தெடுங்கள்."],
    "stock-list": ["பொருட்கள் மற்றும் விலைகள்", "சரணங்கர ஒயில் மார்ட்டின் பொருட்கள் மற்றும் வெளியிடப்பட்ட விலைகளைத் தேடுங்கள். வணிகப் பெயர், வகையால் தேர்ந்து கிடைப்பதை உறுதிப்படுத்துங்கள்."],
  },
} as const;

export type PublicPage = keyof typeof pages.en;
export function publicPageMetadata(locale: StoreLocale, page: PublicPage, noIndex = false) {
  const [title, description] = pages[locale][page];
  return pageMetadata(locale, page === "home" ? "" : `/${page}`, { title, description, absoluteTitle: page === "home", noIndex });
}

export function productMetaDescription(product: { name: string; shortDescription: string | null; description: string | null; seoDescription?: string | null }, locale: StoreLocale) {
  if (product.seoDescription?.trim()) return plainDescription(product.seoDescription);
  const detail = product.shortDescription?.trim() || product.description?.trim();
  if (detail && plainDescription(detail).length >= 70) return plainDescription(detail);
  const fallback = {
    en: `${product.name}${detail && !product.name.includes(detail) ? `. ${detail}` : ""}. Check pack details and availability at Saranankara Oil Mart in Dehiwala, Sri Lanka.`,
    si: `${product.name}. දෙහිවල සරනංකර ඔයිල් මාර්ට් වෙතින් ඇසුරුම් තොරතුරු සහ ලබාගත හැකි බව තහවුරු කරන්න.`,
    ta: `${product.name}. தெஹிவளை சரணங்கர ஒயில் மார்ட்டில் பொதி விவரங்கள் மற்றும் கிடைப்பதை உறுதிப்படுத்துங்கள்.`,
  };
  return plainDescription(fallback[locale]);
}
