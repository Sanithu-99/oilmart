import Image from "next/image";
import type { Metadata } from "next";
import { representativePhotoCredits } from "@/lib/catalog/representative-photos";
import { requireLocale } from "@/lib/i18n/config";
import { photoCopy } from "@/lib/i18n/product-photos";

export const metadata: Metadata = { title: "Photo credits and representative images" };

export default async function PhotoCreditsPage({ params }: { params: Promise<{ locale: string }> }) {
  const locale = requireLocale((await params).locale);
  const copy = photoCopy(locale);
  return <article className="legal-page site-container">
    <p className="eyebrow">Saranankara Oil Mart</p><h1>{copy.credits}</h1>
    <p>{copy.detail}</p><p>Listings marked “Representative photo” show a product-category example. It is not a photograph of the exact stocked brand, part number, condition, grade or pack. Exact shop uploads take priority.</p>
    <p>Reference photographs are resized and encoded as WebP, with orientation corrected where needed. Product labels and watermarks are not removed. Adapted Creative Commons photographs retain the source licence linked below.</p>
    <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{representativePhotoCredits.map(photo => <section className="detail-panel" key={photo.id}>
      <Image src={photo.url} alt={photo.alt} width={320} height={220} unoptimized className="h-48 w-full object-contain"/>
      <h2 className="break-words">{photo.id.replaceAll("-", " ")}</h2>
      <p>{photo.credit?.author}</p><p><a href={photo.credit?.sourceUrl} target="_blank" rel="noreferrer">Original photograph and attribution</a></p>
      <p><a href={photo.credit?.licenseUrl} target="_blank" rel="noreferrer">{photo.credit?.license}</a></p>
      <p><a href={photo.url}>WebP version used on this site</a></p>
    </section>)}</div>
  </article>;
}
