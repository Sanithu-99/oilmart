import { storeConfig } from "@/lib/config/store";

export type LegalSection = { title: string; paragraphs?: string[]; items?: string[] };

export function LegalDocument({ title, introduction, sections }: { title: string; introduction: string; sections: LegalSection[] }) {
  return <article className="legal-page site-container" lang="en">
    <p className="eyebrow">Saranankara Oil Mart</p><h1>{title}</h1>
    <p className="legal-updated">Last updated: November 2026</p><p>{introduction}</p>
    {sections.map((section) => <section key={section.title}>
      <h2>{section.title}</h2>
      {section.paragraphs?.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
      {section.items && <ul>{section.items.map((item) => <li key={item}>{item}</li>)}</ul>}
    </section>)}
    <section><h2>Contact us</h2>
      <address>{storeConfig.address.line1}, {storeConfig.address.line2}, {storeConfig.address.city} {storeConfig.address.postalCode}, {storeConfig.address.country}</address>
      <p>Phone: <a href={`tel:${storeConfig.phone.replace(/\s/g, "")}`}>{storeConfig.phone}</a> · <a href={`https://wa.me/${storeConfig.whatsapp}`} target="_blank" rel="noreferrer">WhatsApp the store</a></p>
    </section>
  </article>;
}
