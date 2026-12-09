import type { StoreLocale } from "./config";

const en = {
  nav: "Stock & prices", eyebrow: "THE CUSTOMER STOCK LIST", title: "Find it. Check it. Ask us.",
  intro: "A simple list of products, availability and unit prices. Search a name, oil grade or filter number to get started.",
  dated: "Inventory report", notice: "Quantities and prices are from this dated report, not live stock. Please confirm today's price and availability before payment or collection.",
  search: "Search products", placeholder: "Try Mobil, 10W-30 or C-110…", category: "Category", allCategories: "All categories", brand: "Brand", allBrands: "All brands",
  availability: "Availability", allAvailability: "All availability", available: "In stock", unavailable: "Out of stock", confirm: "Please confirm", refresh: "Refresh stock",
  sort: "Sort by", name: "Name A–Z", low: "Price: low to high", high: "Price: high to low",
  product: "Product", group: "Category / brand", quantity: "Available quantity", price: "Unit price (LKR)", action: "Enquire",
  ask: "Ask on WhatsApp", share: "Share this view", copy: "Copy link", print: "Print list", copied: "Link copied. Filters are included.",
  copyFailed: "Copy the link below to share this view.", shareFailed: "Sharing is unavailable. Use Copy link.", reset: "Clear filters", results: "products", showing: "Showing", of: "of",
  empty: "No products match your search.", emptyBody: "Try another name, grade or part number, or clear your filters.",
  previous: "Previous", next: "Next", page: "Page", catalogue: "Browse the shop", unknownQuantity: "Confirm quantity / unit", note: "Prices are per listed pack or stock unit. Loose oils are priced per listed unit, not per drum.",
  printNote: "Saranankara Oil Mart · Stock & prices. Stock may change as orders are placed.",
};
type StockListCopy = typeof en;
const si: StockListCopy = {
  ...en, nav: "තොග සහ මිල", eyebrow: "පාරිභෝගික තොග ලැයිස්තුව", title: "සොයන්න. බලන්න. විමසන්න.",
  intro: "භාණ්ඩ, ලබාගත හැකි ප්‍රමාණ සහ ඒකක මිල එකම ලැයිස්තුවක. නම, තෙල් ශ්‍රේණිය හෝ ෆිල්ටර් අංකය අනුව සොයන්න.",
  dated: "තොග වාර්තාව", notice: "ප්‍රමාණ සහ මිල මෙම දිනැති වාර්තාවේ දත්තයි. ගෙවීමට හෝ ලබාගැනීමට පෙර අද මිල සහ තොග තහවුරු කරගන්න.",
  search: "භාණ්ඩ සොයන්න", category: "කාණ්ඩය / වෙළඳ නාමය", allCategories: "සියලු කාණ්ඩ සහ වෙළඳ නාම", availability: "තොග තත්ත්වය", allAvailability: "සියලු තත්ත්ව",
  available: "වාර්තාවේ තොග ඇත", unavailable: "වාර්තාවේ තොග නැත", confirm: "තහවුරු කරගන්න", sort: "පිළිවෙළ", name: "නම A–Z", low: "මිල: අඩු සිට වැඩි", high: "මිල: වැඩි සිට අඩු",
  product: "භාණ්ඩය", group: "කාණ්ඩය / වෙළඳ නාමය", quantity: "වාර්තාවේ ප්‍රමාණය", price: "ඒකක මිල (LKR)", action: "විමසන්න", ask: "WhatsApp මගින් විමසන්න",
  share: "මෙම ලැයිස්තුව බෙදාගන්න", copy: "සබැඳිය පිටපත් කරන්න", print: "මුද්‍රණය කරන්න", copied: "සබැඳිය පිටපත් විය. පෙරහන් ඇතුළත්ය.", reset: "පෙරහන් ඉවත් කරන්න", results: "භාණ්ඩ", showing: "පෙන්වන්නේ", of: "/",
  empty: "ගැළපෙන භාණ්ඩ හමු නොවීය.", emptyBody: "වෙනත් නමක් හෝ අංකයක් සොයන්න, නැතහොත් පෙරහන් ඉවත් කරන්න.", previous: "පෙර", next: "ඊළඟ", page: "පිටුව", catalogue: "වෙළඳසැල බලන්න", unknownQuantity: "ප්‍රමාණය / ඒකකය තහවුරු කරන්න",
};
const ta: StockListCopy = {
  ...en, nav: "இருப்பு மற்றும் விலை", eyebrow: "வாடிக்கையாளர் இருப்புப் பட்டியல்", title: "தேடுங்கள். பாருங்கள். கேளுங்கள்.",
  intro: "பொருட்கள், இருப்பு மற்றும் அலகு விலைகளை ஒரே பட்டியலில் காணலாம். பெயர், எண்ணெய் தரம் அல்லது வடிகட்டி எண்ணைத் தேடுங்கள்.",
  dated: "இருப்பு அறிக்கை", notice: "அளவுகளும் விலைகளும் இந்தத் தேதியிட்ட அறிக்கையிலிருந்து பெறப்பட்டவை. பணம் செலுத்தும் அல்லது சேகரிக்கும் முன் இன்றைய விலையையும் இருப்பையும் உறுதிப்படுத்துங்கள்.",
  search: "பொருட்களைத் தேடுங்கள்", category: "வகை / வர்த்தகப் பெயர்", allCategories: "அனைத்து வகைகளும்", availability: "இருப்பு", allAvailability: "அனைத்து நிலைகளும்", available: "அறிக்கையில் இருப்பில் உள்ளது", unavailable: "அறிக்கையில் இருப்பு இல்லை", confirm: "உறுதிப்படுத்துங்கள்",
  sort: "வரிசைப்படுத்து", name: "பெயர் A–Z", low: "விலை: குறைந்தது முதல்", high: "விலை: அதிகமானது முதல்", product: "பொருள்", group: "வகை / வர்த்தகப் பெயர்", quantity: "அறிக்கை அளவு", price: "அலகு விலை (LKR)", action: "விசாரிக்க", ask: "WhatsApp இல் கேளுங்கள்",
  share: "இந்தப் பட்டியலைப் பகிரவும்", copy: "இணைப்பை நகலெடு", print: "அச்சிடு", copied: "இணைப்பு நகலெடுக்கப்பட்டது. வடிப்பான்களும் உள்ளன.", reset: "வடிப்பான்களை நீக்கு", results: "பொருட்கள்", showing: "காட்டப்படுகிறது", of: "/",
  empty: "பொருத்தமான பொருட்கள் இல்லை.", emptyBody: "வேறு பெயர் அல்லது எண்ணைத் தேடுங்கள், அல்லது வடிப்பான்களை நீக்குங்கள்.", previous: "முந்தைய", next: "அடுத்த", page: "பக்கம்", catalogue: "கடையைப் பாருங்கள்", unknownQuantity: "அளவு / அலகை உறுதிப்படுத்துங்கள்",
};
export function stockListCopy(locale: StoreLocale): StockListCopy { return { en, si, ta }[locale]; }
