import Link from "next/link";
import { ArrowRight, Boxes, ClipboardList, Package, Plus } from "lucide-react";
import { netOrderPayments } from "@/features/accounts/service";
import { requireAdminPage } from "@/features/admin/auth/authorization";
import { stockNotCounted } from "@/lib/admin/stock-count";
import { db } from "@/lib/db/client";
import { formatLkr } from "@/lib/pricing/money";

export default async function AdminOverviewPage({ searchParams }: { searchParams: Promise<{ forbidden?: string }> }) {
  const actor = await requireAdminPage("admin.dashboard.read");
  const canOrders = actor.permissions.has("orders.read");
  const canProducts = actor.permissions.has("catalog.read");
  const canStock = actor.permissions.has("inventory.read");
  const canRequests = actor.permissions.has("quotations.manage") || actor.permissions.has("preorders.manage");
  const [pendingOrders, payments, products, missingPrices, stock, quotes, preorders] = await Promise.all([
    canOrders ? db.order.count({ where: { status: { in: ["DRAFT", "PENDING_PAYMENT", "AWAITING_MANUAL_VERIFICATION", "PAID", "PROCESSING", "READY_FOR_PICKUP", "OUT_FOR_DELIVERY"] } } }) : 0,
    canOrders ? netOrderPayments() : 0n,
    canProducts ? db.product.count({ where: { status: "ACTIVE" } }) : 0,
    canProducts ? db.product.count({ where: { status: "ACTIVE", standardPriceMinor: 0n } }) : 0,
    canStock ? db.inventory.findMany({ where: { variant: { active: true, product: { status: "ACTIVE" } } }, include: { variant: { include: { product: true } } } }) : [],
    actor.permissions.has("quotations.manage") ? db.quotation.count({ where: { status: "REQUESTED" } }) : 0,
    actor.permissions.has("preorders.manage") ? db.preOrder.count({ where: { status: "PENDING_APPROVAL" } }) : 0,
  ]);
  const lowStock = stock.filter((item) => !stockNotCounted(item.variant.product.technicalSpecs, item.updatedAt) && item.quantityOnHand.minus(item.quantityReserved).lte(item.lowStockThreshold));
  return <>
    {(await searchParams).forbidden === "1" && <p role="alert" className="admin-forbidden">You do not have access to that page. Choose a section from your menu.</p>}
    <header className="admin-page-heading"><div><h1>Home</h1><p>Your shop at a glance. Start with the work that needs attention.</p></div></header>
    <section className="admin-quick-actions" aria-label="Quick actions">
      {canOrders && <Link href="/admin/orders"><ClipboardList size={20}/><span>View orders</span><ArrowRight size={16}/></Link>}
      {actor.permissions.has("catalog.write") && <Link href="/admin/products/new"><Plus size={20}/><span>Add product</span><ArrowRight size={16}/></Link>}
      {canStock && <Link href="/admin/inventory"><Boxes size={20}/><span>{actor.permissions.has("inventory.adjust") ? "Update stock" : "View stock"}</span><ArrowRight size={16}/></Link>}
    </section>
    <section className="admin-stat-grid" aria-label="Shop summary">
      {canOrders && <article><p>Orders to finish</p><strong>{pendingOrders}</strong><small><Link href="/admin/orders">View orders</Link></small></article>}
      {canOrders && <article><p>Payments received</p><strong>{formatLkr(payments)}</strong><small>{actor.permissions.has("orders.manage") ? <Link href="/admin/accounts">Website orders, after refunds</Link> : "Website orders, after refunds"}</small></article>}
      {canProducts && <article><p>Products for sale</p><strong>{products}</strong><small><Link href="/admin/products">Manage products</Link></small></article>}
      {canStock && <article className={lowStock.length ? "is-warning" : ""}><p>Low stock</p><strong>{lowStock.length}</strong><small><Link href="/admin/inventory?view=low">Check stock levels</Link></small></article>}
    </section>
    <section className="admin-panel admin-home-tasks" aria-label="To do"><h2>Needs attention</h2>
      {canProducts && <Link href="/admin/products?pricing=missing"><Package size={18}/><span>{missingPrices ? `${missingPrices} products need a price` : "All published products have a price"}</span><ArrowRight size={16}/></Link>}
      {canStock && <Link href="/admin/inventory?view=low"><Boxes size={18}/><span>{lowStock.length ? `${lowStock.length} ${lowStock.length === 1 ? "item is" : "items are"} running low` : "Stock levels look good"}</span><ArrowRight size={16}/></Link>}
      {canRequests && <Link href="/admin/requests"><ClipboardList size={18}/><span>{quotes + preorders ? `${quotes + preorders} customer requests to review` : "No new customer requests"}</span><ArrowRight size={16}/></Link>}
      {!canProducts && !canStock && !canRequests && <p>Use the menu to open the areas available to you.</p>}
    </section>
  </>;
}
