"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useId, useRef, type PointerEvent } from "react";
import { ArrowDown, ArrowUpRight, MapPin, MessageCircle, ShieldCheck } from "lucide-react";
import type { StoreLocale } from "@/lib/i18n/config";
import { oilMatchWhatsAppUrl } from "@/lib/contact/whatsapp";
import "./automotive-hero.css";

const copy = {
  en: { first: "THE RIGHT OIL", second: "FOR EVERY DRIVE.", brands: "Catalogue brands", pickup: "Store pickup", location: "Dehiwala", guidance: "WhatsApp", support: "Guidance", find: "Find your oil", ask: "Ask our team", range: "Explore the range", applications: "Cars · Motorcycles · Commercial vehicles" },
  si: { first: "නිවැරදි එන්ජින් තෙල්", second: "සෑම ගමනකටම.", brands: "වෙළඳ නාම", pickup: "වෙළඳසැලෙන්", location: "දෙහිවල", guidance: "WhatsApp", support: "උපදෙස්", find: "සුදුසු තෙල් සොයන්න", ask: "අපෙන් විමසන්න", range: "නිෂ්පාදන බලන්න", applications: "මෝටර් රථ · යතුරුපැදි · වාණිජ වාහන" },
  ta: { first: "சரியான எண்ணெய்", second: "ஒவ்வொரு பயணத்திற்கும்.", brands: "வணிகப் பெயர்கள்", pickup: "கடையில் பெறுக", location: "தெஹிவளை", guidance: "WhatsApp", support: "வழிகாட்டல்", find: "சரியான எண்ணெயைத் தேட", ask: "எங்களிடம் கேளுங்கள்", range: "பொருட்களை ஆராய", applications: "கார்கள் · மோட்டார் சைக்கிள்கள் · வணிக வாகனங்கள்" },
};

function MetalGear({ reverse = false }: { reverse?: boolean }) {
  const id = useId().replace(/:/g, "");
  const teeth = Array.from({ length: 96 }, (_, index) => {
    const angle = index / 96 * Math.PI * 2;
    const radius = index % 4 < 2 ? 68 : 60;
    return `${80 + Math.cos(angle) * radius},${80 + Math.sin(angle) * radius}`;
  }).join(" ");
  return <svg viewBox="0 0 170 170" className={reverse ? "om-metal-gear is-reverse" : "om-metal-gear"} focusable="false">
    <defs><linearGradient id={`${id}-metal`} x1="0" y1="0" x2="1" y2="1"><stop stopColor="#f4f1df"/><stop offset=".3" stopColor="#849294"/><stop offset=".48" stopColor="#d9d7c9"/><stop offset=".7" stopColor="#68777b"/><stop offset="1" stopColor="#c9c3ad"/></linearGradient><radialGradient id={`${id}-rim`}><stop offset=".45" stopColor="#0a1011"/><stop offset=".68" stopColor="#3a4547"/><stop offset=".72" stopColor="#d7d3c1"/><stop offset=".85" stopColor="#647174"/><stop offset="1" stopColor="#bcc2b8"/></radialGradient></defs>
    <polygon points={teeth} transform="translate(6 8)" fill="#344044" stroke="#1a2326" strokeWidth="2"/>
    <polygon points={teeth} fill={`url(#${id}-metal)`} stroke="#d7d7c6" strokeWidth="1.2"/>
    <circle cx="80" cy="80" r="49" fill="none" stroke="#f6ead0" strokeWidth="2" opacity=".65"/>
    <circle cx="80" cy="80" r="39" fill={`url(#${id}-rim)`} stroke="#39474a" strokeWidth="3"/>
    <circle cx="80" cy="80" r="20" fill="#11191b" stroke="#b6b9aa" strokeWidth="3"/>
    {[0, 60, 120, 180, 240, 300].map(angle => <circle key={angle} cx={80 + 43 * Math.cos(angle * Math.PI / 180)} cy={80 + 43 * Math.sin(angle * Math.PI / 180)} r="3" fill="#283438" stroke="#d5d3be" strokeWidth=".7"/>)}
  </svg>;
}

export function AutomotiveHero({ locale, brandCount }: { locale: StoreLocale; brandCount: number }) {
  const text = copy[locale];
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
  return <section ref={hero} className="om-night-hero" aria-labelledby="om-night-title" onPointerMove={move} onPointerLeave={leave}>
    <div className="om-night-glow" aria-hidden="true"/>
    <div className="om-night-stage" aria-hidden="true">
      <div className="om-night-road"/>
      <div className="om-night-gears"><div className="om-gear-one"><MetalGear/></div><div className="om-gear-two"><MetalGear reverse/></div><div className="om-gear-three"><MetalGear/></div><div className="om-gear-four"><MetalGear reverse/></div></div>
      <div className="om-night-art"><Image src="/images/storefront/hero-automotive-3d-v1.webp" alt="" fill priority sizes="(max-width: 800px) 100vw, 65vw" unoptimized/></div>
      <div className="om-night-particles">{Array.from({ length: 8 }, (_, i) => <i key={i}/>)}</div>
    </div>
    <div className="om-night-copy">
      <p className="om-night-brand">SARANANKARA <span>OIL MART</span></p>
      <h1 id="om-night-title"><span>{text.first}</span><span>{text.second}</span></h1>
      <div className="om-night-badges"><div><ShieldCheck/><p><strong>{brandCount}</strong><span>{text.brands}</span></p></div><div><MapPin/><p><strong>{text.pickup}</strong><span>{text.location}</span></p></div><div><MessageCircle/><p><strong>{text.guidance}</strong><span>{text.support}</span></p></div></div>
      <div className="om-night-actions"><Link href={`/${locale}/products#catalog-filters`} className="om-night-cta">{text.find}<ArrowUpRight size={20}/></Link><a href={oilMatchWhatsAppUrl()} target="_blank" rel="noreferrer">{text.ask}<ArrowUpRight size={14}/></a></div>
    </div>
    <div className="om-night-bottom"><a href="#product-range"><ArrowDown size={14}/>{text.range}</a><span>{text.applications}</span></div>
    <div className="om-night-foreground" aria-hidden="true"/>
  </section>;
}
