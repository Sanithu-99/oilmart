import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Camera, ChevronRight, Download, ImageIcon, Search } from "lucide-react";
import { QuickPhotoUpload } from "@/components/admin/product-photo-upload";
import { requireAdminPage } from "@/features/admin/auth/authorization";
import { getProductImageAudit } from "@/features/admin/image-audit";
import { filterImageAudit, imageAuditFilters } from "@/lib/catalog/image-audit";

const labels: Record<string, string> = { missing: "Missing product photos", "logo-only": "Brand logo only", representative: "Representative photo; exact pack needed", "low-detail": "Needs clearer photo", "shared-import": "Shared imported photos", unreadable: "Unreadable images", review: "Quality unmeasured", ready: "No automatic issue", all: "All active products" };
type Search = { q?: string; issue?: string; brand?: string; page?: string };
const hrefFor = (params: Search, page?: number, exportCsv = false) => {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries({ ...params, page: page ? String(page) : undefined })) if (value) query.set(key, value);
  return `/admin/products/images${exportCsv ? "/export" : ""}?${query.toString()}`;
};

export default async function ProductImagesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const actor = await requireAdminPage("catalog.read");
  const rawParams = await searchParams;
  const params: Search = Object.fromEntries(Object.entries(rawParams).filter(([, value]) => typeof value === "string"));
  const issue = imageAuditFilters.find(value => value === params.issue) ?? "missing";
  const query = (params.q ?? "").slice(0, 200);
  const audit = await getProductImageAudit();
  const brands = [...new Set(audit.rows.map(row => row.brand))].sort();
  const filtered = filterImageAudit(audit.rows, issue, query, params.brand);
  const pageCount = Math.max(1, Math.ceil(filtered.length / 20));
  const page = Math.min(pageCount, Math.max(1, Math.trunc(Number(params.page) || 1)));
  const rows = filtered.slice((page - 1) * 20, page * 20);
  const state = { q: query, issue, brand: params.brand };
  return <>
    <div className="admin-breadcrumb"><Link href="/admin/products">Products</Link><ChevronRight size={12}/><span>Image audit</span></div>
    <div className="admin-page-heading"><div><p className="admin-eyebrow">Exact products, clear photographs</p><h1>Product photos</h1><p>See which products still need a photo, and add one straight from the list.</p></div><a className="admin-primary-button" href={hrefFor(state, undefined, true)}><Download size={16}/>Download filtered CSV</a></div>
    <section className="admin-source-summary-grid" aria-label="Image audit summary">
      <Link href="/admin/products/images?issue=missing"><Camera size={20}/><div><strong>{audit.counts.missing} missing product photos</strong><span>{audit.counts.logoOnly} currently show only a brand logo</span></div></Link>
      <Link href="/admin/products/images?issue=low-detail"><ImageIcon size={20}/><div><strong>{audit.counts.lowDetail} need a clearer photo</strong><span>{audit.counts.total} active products checked · {audit.counts.shared} share imported images</span></div></Link>
      <Link href="/admin/products/images?issue=representative"><Camera size={20}/><div><strong>{audit.counts.representative} representative photos</strong><span>Clearly labelled illustrations; exact shop photos can replace them</span></div></Link>
    </section>
    <aside className="admin-source-policy"><strong>A logo is not a product photograph</strong><p>Use a clear front-label photo of the exact grade, size and part code. Owner uploads stay in place. The clarity check flags small original or visible product detail; large canvases cannot prove sharpness. Remote image quality needs manual review.</p><span>Checked {audit.checkedAt.toLocaleString("en-LK")}</span></aside>
    <form className="admin-filterbar admin-source-filter" method="get">
      <label><Search size={16}/><input name="q" defaultValue={query} placeholder="Search SKU, brand or product" aria-label="Search SKU, brand or product"/></label>
      <select name="issue" defaultValue={issue} aria-label="Image issue">{imageAuditFilters.map(value => <option key={value} value={value}>{labels[value]}</option>)}</select>
      <select name="brand" defaultValue={params.brand ?? ""} aria-label="Brand"><option value="">All brands</option>{brands.map(brand => <option key={brand}>{brand}</option>)}</select>
      <button>Apply filters</button>
    </form>
    <section className="admin-table-card">
      <div className="admin-table-scroll"><table className="admin-product-table admin-source-table">
        <thead><tr><th>Customer preview</th><th>Exact product</th><th>Photo issue</th><th>Image detail</th><th>Next step</th></tr></thead>
        <tbody>{rows.map(row => <tr key={row.id}>
          <td>{row.displayUrl ? <Image src={row.displayUrl} alt={row.missingProductPhoto ? `${row.brand} brand logo only; product photograph missing` : row.name} width={84} height={84} unoptimized className="h-20 w-20 object-contain"/> : <Camera size={32} aria-label="No product photograph"/>}{row.status === "logo-only" && <small>Logo only</small>}</td>
          <td><strong>{row.name}</strong><code>{row.sku}</code><small>{row.brand}</small></td>
          <td><strong>{labels[row.status]}</strong><p>{row.reason}</p></td>
          <td><strong>{row.width && row.height ? `${row.width} × ${row.height}px` : "No measured image"}</strong><small>{row.foregroundWidth && row.foregroundHeight ? `Visible detail ${row.foregroundWidth} × ${row.foregroundHeight}px` : ""}</small><small>{row.sourceNativeWidth && row.sourceNativeHeight ? `Known original ${row.sourceNativeWidth} × ${row.sourceNativeHeight}px` : ""}</small><small>{row.source === "owner" ? "Owner/database image" : row.source === "none" ? "No photo" : `${row.source} photograph`}</small></td>
          <td><Link href={row.productUrl} target="_blank" rel="noreferrer">View product</Link>{actor.permissions.has("catalog.write") && <><Link href={row.editUrl}>Edit product</Link><QuickPhotoUpload productId={row.id} name={row.name} hasPhoto={!row.missingProductPhoto}/></>}</td>
        </tr>)}</tbody>
      </table></div>
      {!rows.length && <div className="admin-empty-state"><Camera size={28}/><strong>No matching image issues</strong><p>Change the issue filter or clear your search to review other products.</p><Link href="/admin/products/images?issue=all">Review all active products</Link></div>}
      <footer className="admin-table-footer"><span>{filtered.length} products · Page {page} of {pageCount}</span><div>{page > 1 && <Link href={hrefFor(state, page - 1)}><ArrowLeft size={14}/> Previous</Link>}{page < pageCount && <Link href={hrefFor(state, page + 1)}>Next <ArrowRight size={14}/></Link>}</div></footer>
    </section>
  </>;
}
