import Image from "next/image";
import Link from "next/link";
import { ArrowDown, ArrowUpRight, MapPin } from "lucide-react";

import type { StoreLocale } from "@/lib/i18n/config";
import { oilMatchWhatsAppUrl } from "@/lib/contact/whatsapp";
import "./automotive-hero.css";
import { HeroMotion } from "./hero-motion";

const copy = {
  en: { first: "SILK INSIDE.", second: "BEAST", third: "OUTSIDE.", label: "SARANANKARA OIL MART · DEHIWALA", description: "Smooth protection for your engine. Unstoppable performance on every Sri Lankan road. Explore 100% genuine oils for your daily drive.", find: "Explore lubricants", ask: "Find my oil", range: "Discover the range", location: "Dehiwala · Sri Lanka", products: "BRANDS FOR YOUR NEXT FILL", applications: "Cars · Motorcycles · Commercial vehicles", scene: "A car, motorcycle and commercial truck surrounded by a golden oil splash", collection: "Explore" },
  si: { first: "නිවැරදි තෙල්.", second: "සෑම", third: "එන්ජිමකටම.", label: "ඔබේ ගමනට අපේ දැනුම.", description: "මෝටර් රථ, යතුරුපැදි සහ වාණිජ වාහන සඳහා වෙළඳ නාම සහිත එන්ජින් තෙල්, දියර සහ අනෙකුත් නිෂ්පාදන සොයාගන්න.", find: "නිෂ්පාදන බලන්න", ask: "සුදුසු තෙල් සොයන්න", range: "නිෂ්පාදන සොයන්න", location: "දෙහිවල · ශ්‍රී ලංකාව", products: "ඔබේ මීළඟ තේරීම සඳහා වෙළඳ නාම", applications: "මෝටර් රථ · යතුරුපැදි · වාණිජ වාහන", scene: "රන් පැහැති තෙල් දහරක් සමඟ මෝටර් රථයක්, යතුරුපැදියක් සහ ලොරියක්", collection: "බලන්න" },
  ta: { first: "சரியான எண்ணெய்.", second: "ஒவ்வொரு", third: "எஞ்சினுக்கும்.", label: "உங்கள் பயணம். எங்கள் வழிகாட்டல்.", description: "உங்கள் கார், மோட்டார் சைக்கிள் மற்றும் வணிக வாகனத்திற்கான எஞ்சின் எண்ணெய்கள், திரவங்கள் மற்றும் பிற பொருட்களை ஆராயுங்கள்.", find: "பொருட்களைப் பார்க்க", ask: "எனது எண்ணெயைத் தேட", range: "பொருட்களை ஆராய", location: "தெஹிவளை · இலங்கை", products: "உங்கள் அடுத்த தேர்விற்கான பிராண்டுகள்", applications: "கார்கள் · மோட்டார் சைக்கிள்கள் · வணிக வாகனங்கள்", scene: "தங்க நிற எண்ணெய் அலையுடன் ஒரு கார், மோட்டார் சைக்கிள் மற்றும் வணிக லாரி", collection: "ஆராயுங்கள்" },
};

// Editorial brand previews link to the live catalogue without making stock claims.
const brandPacks = [
  { slug: "caltex", name: "Caltex", product: "Havoline ProDS", image: "/images/storefront/categories/havoline-prods-eco.jpg" },
  { slug: "castrol", name: "Castrol", product: "CRB Turbomax", image: "/images/storefront/categories/castrol-crb-turbomax.png" },
  { slug: "servo", name: "Servo", product: "4T", image: "/images/storefront/categories/servo-4t-xtra.png" },
];

export function AutomotiveHero({ locale, brandSlugs }: { locale: StoreLocale; brandSlugs: string[] }) {
  const text = copy[locale];
  const packs = brandPacks.filter(pack => brandSlugs.includes(pack.slug));

  return <HeroMotion locale={locale}>
    <div className="om-drive-top"><p>SARANANKARA OIL MART</p><span><MapPin size={13}/>{text.location}</span></div>
    <div className="om-drive-copy">
      <p className="om-drive-eyebrow"><span/>{text.label}</p>
      <h1 id="om-drive-title"><span>{text.first}</span>{" "}<span>{text.second}</span>{" "}<em>{text.third}</em></h1>
      <p className="om-drive-description">{text.description}</p>
      <div className="om-drive-actions"><a href={oilMatchWhatsAppUrl()} className="om-drive-primary" target="_blank" rel="noreferrer">{text.ask}<ArrowUpRight size={19}/></a><Link href={`/${locale}/products`}>{text.find}<ArrowUpRight size={16}/></Link></div>
    </div>
    <div className="om-drive-visual">
      <div className="om-drive-ring" aria-hidden="true"/>
      <div className="om-drive-orbit" aria-hidden="true"/>
      <div className="om-drive-light" aria-hidden="true"/>
      <span className="om-drive-watermark" aria-hidden="true">DRIVE</span>
      <div className="om-drive-vehicles"><Image src="/images/storefront/hero-automotive-3d-v1.webp" alt={text.scene} fill preload sizes="(max-width: 800px) 100vw, 65vw"/></div>
      <div className="om-drive-droplets" aria-hidden="true">{Array.from({ length: 5 }, (_, index) => <span key={index}/>)}</div>
      <p className="om-drive-applications">{text.applications}</p>
    </div>
    {packs.length > 0 && <div className="om-drive-packs"><p>{text.products}</p><div>{packs.map(pack => <Link className="om-drive-pack" key={pack.slug} href={`/${locale}/products?brand=${pack.slug}`} aria-label={`${text.collection} ${pack.name}`}><div className="om-drive-pack-photo"><Image src={pack.image} alt={`${pack.name} ${pack.product} engine oil`} fill sizes="(max-width: 800px) 24vw, 120px"/></div><div><strong>{pack.name}</strong><span>{pack.product}</span></div><ArrowUpRight size={15}/></Link>)}</div></div>}
    <a className="om-drive-scroll" href="#product-range"><ArrowDown size={15}/>{text.range}</a>
  </HeroMotion>;
}
