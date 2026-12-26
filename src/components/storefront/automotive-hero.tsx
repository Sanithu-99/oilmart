import { Barlow } from "next/font/google";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";

import type { StoreLocale } from "@/lib/i18n/config";
import { oilMatchWhatsAppUrl } from "@/lib/contact/whatsapp";
import "./automotive-hero.css";

const headline = Barlow({ variable: "--font-om-fleet", subsets: ["latin"], weight: ["300", "800"], style: "italic", display: "swap" });

const copy = {
  en: { first: "SILK INSIDE.", second: "BEAST OUTSIDE.", label: "SARANANKARA OIL MART · DEHIWALA", description: "Smooth protection for your engine. Unstoppable performance on every drive.", find: "Explore lubricants", ask: "Find my oil", tags: ["100% genuine", "Engine oils", "Transmission", "Synthetic"], scene: "Speed boat, three-wheeler, car, motorcycle and lorry surrounded by golden engine oil" },
  si: { first: "නිවැරදි තෙල්.", second: "සෑම එන්ජිමකටම.", label: "ඔබේ ගමනට අපේ දැනුම.", description: "මෝටර් රථ, යතුරුපැදි සහ වාණිජ වාහන සඳහා වෙළඳ නාම සහිත එන්ජින් තෙල්, දියර සහ අනෙකුත් නිෂ්පාදන සොයාගන්න.", find: "නිෂ්පාදන බලන්න", ask: "සුදුසු තෙල් සොයන්න", tags: ["100% අව්‍යාජ", "එන්ජින් තෙල්", "ට්‍රාන්ස්මිෂන් තෙල්", "සින්තටික්"], scene: "රන් පැහැති එන්ජින් තෙල් සමඟ බෝට්ටුවක්, ත්‍රීරෝද රථයක්, මෝටර් රථයක්, යතුරුපැදියක් සහ ලොරියක්" },
  ta: { first: "சரியான எண்ணெய்.", second: "ஒவ்வொரு எஞ்சினுக்கும்.", label: "உங்கள் பயணம். எங்கள் வழிகாட்டல்.", description: "உங்கள் கார், மோட்டார் சைக்கிள் மற்றும் வணிக வாகனத்திற்கான எஞ்சின் எண்ணெய்கள், திரவங்கள் மற்றும் பிற பொருட்களை ஆராயுங்கள்.", find: "பொருட்களைப் பார்க்க", ask: "எனது எண்ணெயைத் தேட", tags: ["100% அசல்", "எஞ்சின் எண்ணெய்", "டிரான்ஸ்மிஷன் எண்ணெய்", "சிந்தெடிக்"], scene: "தங்க நிற எஞ்சின் எண்ணெயுடன் படகு, முச்சக்கர வண்டி, கார், மோட்டார் சைக்கிள் மற்றும் லாரி" },
};

export function AutomotiveHero({ locale }: { locale: StoreLocale }) {
  const text = copy[locale];
  return <section className={`om-fleet-hero ${headline.variable}`} aria-labelledby="om-fleet-title">
    <div className="om-fleet-visual"><Image src="/images/storefront/hero-fleet-v2.webp" alt={text.scene} fill preload quality={90} sizes="(max-width: 860px) 170vw, 100vw"/></div>
    <div className="om-fleet-copy">
      <p className="om-fleet-label">{text.label}</p>
      <h1 id="om-fleet-title"><span>{text.first}</span>{" "}<strong>{text.second}</strong></h1>
      <p className="om-fleet-description">{text.description}</p>
      <div className="om-fleet-actions"><a href={oilMatchWhatsAppUrl()} className="om-fleet-primary" target="_blank" rel="noreferrer">{text.ask}<ArrowRight size={18} aria-hidden="true"/></a><Link href={`/${locale}/products`}>{text.find}</Link></div>
      <ul>{text.tags.map((tag) => <li key={tag}>{tag}</li>)}</ul>
    </div>
  </section>;
}
