import type { Metadata } from "next";
import Link from "next/link";
import { Droplets } from "lucide-react";

export const metadata: Metadata = { title: "Page not found", robots: { index: false } };

export default function NotFound() {
  return <main className="page-missing">
    <Link href="/en" className="page-missing-brand"><Droplets size={24} aria-hidden="true"/>Saranankara Oil Mart</Link>
    <p>Error 404</p>
    <h1>We can&apos;t find that page.</h1>
    <span>The link may be old, or the address may have a typing mistake.</span>
    <div><Link href="/en/products" className="button-primary">Browse products</Link><Link href="/en" className="button-secondary">Go to the homepage</Link></div>
  </main>;
}
