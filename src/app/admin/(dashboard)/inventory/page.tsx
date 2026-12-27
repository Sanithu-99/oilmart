import { parseItemCode } from "@/lib/catalog/item-code";
import { ArrowLeft, ArrowRight, ChevronDown, Search } from "lucide-react";
import Link from "next/link";

import { adjustInventoryAction } from "@/features/admin/catalog-actions";
import { requireAdminPage } from "@/features/admin/auth/authorization";
import { InventoryAdjustmentType, type Prisma } from "@/generated/prisma/client";
import { stockNotCounted } from "@/lib/admin/stock-count";
import { db } from "@/lib/db/client";

const PAGE_SIZE = 25;
const views = [["", "All items"], ["in", "In stock"], ["low", "Low or out"], ["out", "Out of stock"], ["uncounted", "Not counted yet"]] as const;
const adjustmentTypes = [[InventoryAdjustmentType.RECEIPT, "Stock received"], [InventoryAdjustmentType.CORRECTION, "Stock count correction"], [InventoryAdjustmentType.DAMAGE, "Damaged stock"]] as const;
const statusLabels = { in: "In stock", low: "Low stock", out: "Out of stock", uncounted: "Not counted", inactive: "Not on sale" };

type SearchParams = { q?: string; view?: string; page?: string; adjusted?: string };

function formatQuantity(value: { toString(): string }) {
  return Number(value).toLocaleString("en-LK", { maximumFractionDigits: 6 });
}

function pageHref(q: string, view: string, page = 1) {
  const params = new URLSearchParams();
  if (q) params.set("q", q);
  if (view) params.set("view", view);
  if (page > 1) params.set("page", String(page));
  return params.size ? `/admin/inventory?${params}` : "/admin/inventory";
}

export default async function InventoryPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const actor = await requireAdminPage("inventory.read");
  const canAdjust = actor.permissions.has("inventory.adjust");
  const query = await searchParams;
  const q = query.q?.trim().slice(0, 100) ?? "";
  const view = views.find(([value]) => value === query.view)?.[0] ?? "";
  const contains = { contains: q, mode: "insensitive" as const };
  const where: Prisma.InventoryWhereInput = q ? { variant: { OR: [{ sku: contains }, { product: { name: contains } }, { product: { sku: contains } }, ...(parseItemCode(q) ? [{ product: { itemCode: parseItemCode(q) } }] : [])] } } : {};

  const stock = await db.inventory.findMany({
    where,
    select: { id: true, quantityOnHand: true, quantityReserved: true, lowStockThreshold: true, updatedAt: true, variant: { select: { active: true, product: { select: { status: true, technicalSpecs: true } } } } },
    orderBy: [{ updatedAt: "desc" }, { id: "asc" }],
  });
  const items = stock.map((item) => {
    const available = item.quantityOnHand.minus(item.quantityReserved);
    const onSale = item.variant.active && item.variant.product.status === "ACTIVE";
    const status: keyof typeof statusLabels = !onSale ? "inactive" : stockNotCounted(item.variant.product.technicalSpecs, item.updatedAt) ? "uncounted" : available.lte(0) ? "out" : available.lte(item.lowStockThreshold) ? "low" : "in";
    return { id: item.id, available, status };
  });
  const matches = (status: string, selected: string) => !selected || status === selected || (selected === "low" && status === "out");
  const filtered = items.filter((item) => matches(item.status, view));
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const page = Math.min(pageCount, Math.max(1, Number.parseInt(query.page ?? "1", 10) || 1));
  const visible = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const details = await db.inventory.findMany({
    where: { id: { in: visible.map((item) => item.id) } },
    include: { variant: { include: { product: true } }, adjustments: { orderBy: { createdAt: "desc" }, take: 3, include: { actor: { select: { name: true, email: true } } } } },
  });
  const byId = new Map(details.map((item) => [item.id, item]));

  return <>
    <div className="admin-page-heading">
      <div><h1>Stock levels</h1><p>Find a product, then add or remove stock. Each change is saved in its history.</p></div>
    </div>
    {query.adjusted === "1" && <p className="admin-stock-saved" role="status">Stock change saved.</p>}

    <section className="admin-stock-table" aria-label="Stock items">
      <div className="admin-stock-toolbar">
        <nav aria-label="Filter by stock status">{views.map(([value, label]) => <Link key={value} href={pageHref(q, value)} aria-current={view === value ? "page" : undefined}>{label}<span>{items.filter((item) => matches(item.status, value)).length}</span></Link>)}</nav>
        <form role="search">
          {view && <input type="hidden" name="view" value={view}/>}
          <label><Search size={16} aria-hidden="true"/><input name="q" type="search" defaultValue={q} placeholder="Item code or product name" aria-label="Find a product" maxLength={100}/></label>
          <button>Search</button>
        </form>
      </div>
      <div className="admin-stock-row admin-stock-columns" aria-hidden="true"><span>Product</span><span>On hand</span><span>Reserved</span><span>Available</span><span>Status</span><span/></div>

      {visible.map(({ id, available, status }) => {
        const item = byId.get(id);
        if (!item) return null;
        const specs = (item.variant.product.technicalSpecs ?? {}) as Record<string, unknown>;
        const unit = typeof specs["Stock unit"] === "string" ? specs["Stock unit"] : "";
        return <details className="admin-disclosure" key={id}>
          <summary className="admin-stock-row">
            <div><strong>{item.variant.product.name}</strong><small><b>{item.variant.product.itemCode}</b> {item.variant.sku}</small></div>
            <span data-label="On hand">{formatQuantity(item.quantityOnHand)}</span>
            <span data-label="Reserved">{formatQuantity(item.quantityReserved)}</span>
            <span data-label="Available"><b>{formatQuantity(available)}</b>{unit && <small> {unit}</small>}</span>
            <em className={`admin-stock-badge is-${status}`}>{statusLabels[status]}</em>
            <ChevronDown size={16} aria-hidden="true"/>
          </summary>
          <div className="admin-inventory-detail">
            {canAdjust && <form action={adjustInventoryAction} className="admin-inline-form">
              <input type="hidden" name="inventoryId" value={id}/>
              <label className="admin-field">Quantity to add or remove *<input name="quantityDelta" type="number" step="0.000001" inputMode="decimal" placeholder="e.g. 12 or -2.5" required/></label>
              <label className="admin-field">Reason for change<select name="type">{adjustmentTypes.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
              <label className="admin-field span-2">Note *<input name="reason" required placeholder="Supplier receipt, damage report, physical count…"/></label>
              <button className="admin-primary-button">Save stock change</button>
            </form>}
            <div className="admin-history-list">
              <h2>Recent changes</h2>
              {!item.adjustments.length && <p>No changes recorded yet.</p>}
              {item.adjustments.map((adjustment) => <div key={adjustment.id}><strong>{Number(adjustment.quantityDelta) > 0 ? "+" : ""}{formatQuantity(adjustment.quantityDelta)}</strong><span>{adjustment.reason}</span><small>{adjustment.actor?.name ?? adjustment.actor?.email ?? "System"} · {adjustment.createdAt.toLocaleString("en-LK", { timeZone: "Asia/Colombo" })}</small></div>)}
            </div>
          </div>
        </details>;
      })}
      {!visible.length && <p className="admin-stock-empty">No stock items match your search.</p>}
      <footer className="admin-table-footer">
        <span>{filtered.length} {filtered.length === 1 ? "item" : "items"} · Page {page} of {pageCount}</span>
        <div>{page > 1 && <Link href={pageHref(q, view, page - 1)}><ArrowLeft size={14}/> Previous</Link>}{page < pageCount && <Link href={pageHref(q, view, page + 1)}>Next <ArrowRight size={14}/></Link>}</div>
      </footer>
    </section>
  </>;
}
