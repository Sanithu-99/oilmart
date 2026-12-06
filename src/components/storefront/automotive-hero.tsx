"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, type PointerEvent } from "react";
import { ArrowDown, ArrowUpRight, MapPin, MessageCircle, ShieldCheck } from "lucide-react";
import type { StoreLocale } from "@/lib/i18n/config";
import { oilMatchWhatsAppUrl } from "@/lib/contact/whatsapp";
import "./automotive-hero.css";

const copy = {
  en: { first: "THE RIGHT OIL", second: "FOR EVERY DRIVE.", brands: "Catalogue brands", pickup: "Store pickup", location: "Dehiwala", guidance: "WhatsApp", support: "Guidance", find: "Find your oil", ask: "Ask our team", range: "Explore the range", applications: "Cars · Motorcycles · Commercial vehicles" },
  si: { first: "නිවැරදි එන්ජින් තෙල්", second: "සෑම ගමනකටම.", brands: "වෙළඳ නාම", pickup: "වෙළඳසැලෙන්", location: "දෙහිවල", guidance: "WhatsApp", support: "උපදෙස්", find: "සුදුසු තෙල් සොයන්න", ask: "අපෙන් විමසන්න", range: "නිෂ්පාදන බලන්න", applications: "මෝටර් රථ · යතුරුපැදි · වාණිජ වාහන" },
  ta: { first: "சரியான எண்ணெய்", second: "ஒவ்வொரு பயணத்திற்கும்.", brands: "வணிகப் பெயர்கள்", pickup: "கடையில் பெறுக", location: "தெஹிவளை", guidance: "WhatsApp", support: "வழிகாட்டல்", find: "சரியான எண்ணெயைத் தேட", ask: "எங்களிடம் கேளுங்கள்", range: "பொருட்களை ஆராய", applications: "கார்கள் · மோட்டார் சைக்கிள்கள் · வணிக வாகனங்கள்" },
};

const oilCopy = {
  "en": {
    "eyebrow": "THE OIL SHOP. REFINED.",
    "description": "Engine oils, fluids and filters. The right match for your vehicle, from your local Dehiwala oil shop.",
    "scene": "Engine oils / Fluids / Filters"
  },
  "si": {
    "eyebrow": "ඔබේ වාහනයට සුදුසුම තෙල්",
    "description": "එන්ජින් තෙල්, දියර සහ පෙරහන්. දෙහිවල අපගේ වෙළඳසැලෙන් ඔබේ වාහනයට ගැළපෙන නිෂ්පාදන සොයාගන්න.",
    "scene": "එන්ජින් තෙල් / දියර / පෙරහන්"
  },
  "ta": {
    "eyebrow": "உங்கள் வாகனத்திற்கு ஏற்ற எண்ணெய்",
    "description": "என்ஜின் எண்ணெய்கள், திரவங்கள் மற்றும் வடிகட்டிகள். தெஹிவளையில் உங்கள் வாகனத்திற்கு ஏற்ற பொருட்களைக் கண்டறியுங்கள்.",
    "scene": "என்ஜின் எண்ணெய்கள் / திரவங்கள் / வடிகட்டிகள்"
  }
};

export function AutomotiveHero({ locale, brandCount }: { locale: StoreLocale; brandCount: number }) {
  const text = copy[locale];
  const oil = oilCopy[locale];
  const hero = useRef<HTMLElement>(null);
  const frame = useRef<number | null>(null);
  const point = useRef({ x: 0, y: 0 });
  const reducedMotion = useRef(true);
  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => {
      reducedMotion.current = media.matches;
      if (media.matches) { hero.current?.style.setProperty("--depth-x", "0"); hero.current?.style.setProperty("--depth-y", "0"); }
    };
    update(); media.addEventListener("change", update);
    return () => { media.removeEventListener("change", update); if (frame.current !== null) cancelAnimationFrame(frame.current); };
  }, []);
  function move(event: PointerEvent<HTMLElement>) {
    if (event.pointerType !== "mouse" || reducedMotion.current) return;
    const bounds = event.currentTarget.getBoundingClientRect();
    point.current = { x: (event.clientX - bounds.left) / bounds.width * 2 - 1, y: (event.clientY - bounds.top) / bounds.height * 2 - 1 };
    if (frame.current !== null) return;
    frame.current = requestAnimationFrame(() => {
      hero.current?.style.setProperty("--depth-x", point.current.x.toFixed(4));
      hero.current?.style.setProperty("--depth-y", point.current.y.toFixed(4));
      frame.current = null;
    });
  }
  function leave() {
    if (frame.current !== null) { cancelAnimationFrame(frame.current); frame.current = null; }
    hero.current?.style.setProperty("--depth-x", "0"); hero.current?.style.setProperty("--depth-y", "0");
  }
  return <section ref={hero} lang={locale} className="om-night-hero" aria-labelledby="om-night-title" onPointerMove={move} onPointerLeave={leave}>
    <div className="om-night-glow" aria-hidden="true"/>
    <div className="om-night-copy">
      <p className="om-night-brand">{oil.eyebrow}</p>
      <h1 id="om-night-title"><span>{text.first}</span><span>{text.second}</span></h1>
      <p className="om-night-description">{oil.description}</p>
      <div className="om-night-actions"><Link href={"/" + locale + "/products#catalog-filters"} className="om-night-cta">{text.find}<ArrowUpRight size={18}/></Link><a href={oilMatchWhatsAppUrl()} target="_blank" rel="noreferrer">{text.ask}<ArrowUpRight size={14}/></a></div>
      <div className="om-night-badges"><div><ShieldCheck/><p><strong>{brandCount}</strong><span>{text.brands}</span></p></div><div><MapPin/><p><strong>{text.pickup}</strong><span>{text.location}</span></p></div><div><MessageCircle/><p><strong>{text.guidance}</strong><span>{text.support}</span></p></div></div>
    </div>
    <div className="om-night-stage" aria-hidden="true">
      <div className="om-oil-halo"/>
      <div className="om-oil-pedestal"/>
      <div className="om-night-art"><Image src="/images/storefront/hero-oil-atelier-v2.webp" alt="" fill priority sizes="(max-width: 800px) 100vw, 58vw" unoptimized/></div>
      <span className="om-oil-scene-label">{oil.scene}</span>
      <div className="om-night-particles">{Array.from({ length: 4 }, (_, i) => <i key={i}/>)}</div>
    </div>
    <div className="om-night-bottom"><a href="#product-range"><ArrowDown size={14}/>{text.range}</a><span>{text.applications}</span></div>
    <div className="om-night-foreground" aria-hidden="true"/>
  </section>;
}
