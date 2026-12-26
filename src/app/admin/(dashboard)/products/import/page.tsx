import Link from "next/link";
import { requireAdminPage } from "@/features/admin/auth/authorization";
import { CatalogueImport } from "@/components/admin/catalogue-import";

export default async function CatalogueImportPage() {
  await requireAdminPage("catalog.write");
  return <><div className="admin-page-heading"><div><p className="admin-eyebrow">Caltex retail catalogue</p><h1>Bulk product import</h1><p>Import products and their complete public specifications. Each material code and pack stays separate.</p></div><a className="admin-primary-button" href="/templates/caltex-catalogue-2026-10-26.csv" download>Download complete CSV</a></div><CatalogueImport/><Link className="text-link mt-6" href="/admin/products">Back to products</Link></>;
}
