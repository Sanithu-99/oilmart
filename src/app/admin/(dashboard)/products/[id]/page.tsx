import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { notFound } from "next/navigation";

import { ProductEditor } from "@/components/admin/product-editor";
import { publicationLabel } from "@/lib/admin/labels";
import { requireAdminPage } from "@/features/admin/auth/authorization";
import { db } from "@/lib/db/client";
import { showsPrice } from "@/lib/catalog/public-price";

export default async function EditProductPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ saved?: string; photo?: string }> }) {
  await requireAdminPage("catalog.write");
  const { id } = await params, notice = await searchParams;
  const [product, categories, brands, products] = await Promise.all([
    db.product.findUnique({
      where: { id },
      include: {
        brand: { select: { showPrices: true } },
        translations: true,
        variants: { include: { inventory: true }, orderBy: { sortOrder: "asc" } },
        images: { orderBy: { sortOrder: "asc" } },
        relatedFrom: true,
        priceHistory: { orderBy: { createdAt: "desc" } },
        sourceCatalogueItems: { include: { source: true }, orderBy: [{ source: { effectiveDate: "desc" } }, { sourcePage: "asc" }] },
        looseOilConfig: true,
      },
    }),
    db.category.findMany({ where: { status: { not: "ARCHIVED" } }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
    db.brand.findMany({ where: { status: { not: "ARCHIVED" } }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
    db.product.findMany({ where: { status: { not: "ARCHIVED" } }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
  ]);
  if (!product) notFound();
  return <>
    <div className="admin-breadcrumb"><Link href="/admin/products">Products</Link><ChevronRight size={12}/><span>{product.name}</span></div>
    <div className="admin-page-heading"><div><p className="admin-eyebrow">Catalogue editor</p><h1>{product.name}</h1><p>Last updated {product.updatedAt.toLocaleString("en-LK")} · {publicationLabel(product.status)}</p></div><Link className="admin-secondary-button" href={`/en/products/${product.slug}`}>View storefront</Link></div>
    {notice.photo === "failed" ? <p className="admin-price-warning mb-4" role="alert">The product was saved, but its photo was not. Add the photo again below.</p> : notice.saved === "1" && <p className="admin-stock-saved" role="status">Product saved.</p>}
    {!showsPrice(product) && <p className="admin-price-warning mb-4">Customer prices are hidden for this brand. To publish saved prices, enable Show prices in <Link className="underline" href="/admin/brands">Brands</Link>.</p>}
    <ProductEditor product={product} categories={categories} brands={brands} products={products}/>
  </>;
}
