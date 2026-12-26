import Link from "next/link";
import { requireAdminPage } from "@/features/admin/auth/authorization";
import { confirmStockReview } from "@/features/admin/stock-review-actions";
import { db } from "@/lib/db/client";

export default async function StockReviewPage() {
  await requireAdminPage("inventory.adjust");
  const actor = await requireAdminPage("catalog.write");
  const records = await db.inventory.findMany({ where: { variant: { active: true, product: { status: "ACTIVE" } } }, include: { variant: { include: { product: true } } }, orderBy: { updatedAt: "desc" } });
  const pending = records.filter(record => {
    const specs = (record.variant.product.technicalSpecs ?? {}) as Record<string, unknown>;
    return specs["Stock confirmation required"] === true && record.updatedAt.getTime() <= new Date(String(specs["Stock review timestamp"])).getTime();
  });
  return <>
    <div className="admin-page-heading"><div><p className="admin-eyebrow">Customer stock list</p><h1>Review stock & units</h1><p>Confirm physical quantities and selling units. Changes appear on the customer stock list.</p></div><Link href="/en/stock-list" className="admin-secondary-button">View customer list</Link></div>
    {pending.length > 0 && <section className="admin-panel admin-stock-notice"><h2>{pending.length} {pending.length === 1 ? "item needs" : "items need"} stock confirmation</h2><p>Enter the physical quantity and the unit you sell. Reserved quantities remain protected. <Link className="text-link" href="/admin/products/prices">Edit product prices</Link> · <Link className="text-link" href="/admin/inventory">Manage inventory</Link></p></section>}
    <section className="admin-list-stack">{pending.map(record => {
      const product = record.variant.product;
      const specs = (product.technicalSpecs ?? {}) as Record<string, unknown>;
      return <article className="admin-panel admin-stock-item" key={record.id}><div><h2>{product.name}</h2><p>{record.variant.sku} · {record.quantityReserved.toString()} reserved · Current unit: {String(specs["Stock unit"] || "Please confirm")}</p></div><form action={confirmStockReview} className="admin-inline-form">
        <input type="hidden" name="inventoryId" value={record.id}/><input type="hidden" name="version" value={record.version}/><input type="hidden" name="productVersion" value={product.updatedAt.toISOString()}/>
        <label className="admin-field">Physical stock<input name="quantity" inputMode="decimal" required defaultValue={record.quantityOnHand.toString()}/></label>
        <label className="admin-field">Selling unit<select name="unit" required defaultValue=""><option value="" disabled>Choose the confirmed unit</option>{["pcs", "bottles", "tubes", "L", "ml", "cans", "tins", "drums", "packs", "kg", "g"].map(unit => <option key={unit}>{unit}</option>)}</select></label>
        <button className="admin-primary-button" disabled={!actor.permissions.has("inventory.adjust")}>Confirm stock & unit</button><Link href={`/admin/products/${product.id}`} className="admin-secondary-button">Edit price / product</Link>
      </form></article>;
    })}</section>
    {!pending.length && <section className="admin-panel"><p>All stock quantities and units are confirmed.</p></section>}
  </>;
}
