import { PriceListImport } from "@/components/admin/price-list-import";
import { requireAdminPage } from "@/features/admin/auth/authorization";
import { colomboDate } from "@/features/business/rules";
import { db } from "@/lib/db/client";

export default async function PriceListImportPage() {
  await requireAdminPage("catalog.write");
  const brands = await db.brand.findMany({ where: { status: "ACTIVE" }, select: { name: true }, orderBy: { name: "asc" } });
  return <>
    <div className="admin-page-heading"><div><h1>Import a price list</h1><p>Add a whole brand at once from Excel. You check every product before anything is saved.</p></div><a className="admin-secondary-button" href="/templates/price-list-template.csv" download>Download a blank template</a></div>
    <PriceListImport brands={brands.map((brand) => brand.name)} today={colomboDate()}/>
  </>;
}
