import { withItemCode } from "@/lib/catalog/item-code";
import { OrderOperations, ReceiptNote } from "@/components/customer/order-operations";
import Link from "next/link";
import { humanize, orderStatusLabel } from "@/lib/admin/labels";
import { requireAdminPage } from "@/features/admin/auth/authorization";
import { OrderReview } from "@/components/admin/order-review";
import { db } from "@/lib/db/client";
import { orderInclude } from "@/features/orders/service";
import { formatLkr } from "@/lib/pricing/money";
import type { Prisma } from "@/generated/prisma/client";
import { currentCollection } from "@/features/orders/preorder";

export default async function OrdersPage({ searchParams }: { searchParams: Promise<{ page?: string; status?: string }> }) {
  const actor = await requireAdminPage("orders.read"), query = await searchParams;
  const page = Math.max(1, Math.floor(Number(query.page) || 1)), take = 12;
  const statuses = ["DRAFT", "PENDING_PAYMENT", "AWAITING_MANUAL_VERIFICATION", "PAID", "PROCESSING", "READY_FOR_PICKUP", "OUT_FOR_DELIVERY", "COMPLETED", "CANCELLED"] as const;
  const status = statuses.find((value) => value === query.status);
  const where: Prisma.OrderWhereInput = status ? { status } : {};
  const [orders, count] = await Promise.all([db.order.findMany({ where, include: { ...orderInclude, notes: { where: { internal: false }, orderBy: { createdAt: "desc" }, take: 4 } }, orderBy: { createdAt: "desc" }, skip: (page - 1) * take, take }), db.order.count({ where })]);
  return <><header className="admin-page-heading"><div><p className="admin-eyebrow">Stock before payment</p><h1>Orders</h1><p>Confirm stock, check the payment has arrived, then prepare the order.</p></div></header><form noValidate className="admin-filterbar"><label>Status<select name="status" defaultValue={status ?? ""}><option value="">All statuses</option>{statuses.map((value) => <option key={value} value={value}>{orderStatusLabel(value)}</option>)}</select></label><button>Apply</button></form>
    <div className="grid gap-6 xl:grid-cols-2">{orders.map((order) => {
      const collection = currentCollection(order), snapshot = (order.pricingSnapshot ?? {}) as Record<string, unknown>;
      return <article className="admin-panel" key={order.id}><h2 className="break-all text-lg">{order.orderNumber}</h2><p>{order.customerName} · {order.customerPhone}</p><p className="my-2 font-semibold">{orderStatusLabel(order.status)} · Full total {formatLkr(order.totalMinor)}</p><p>{snapshot.kind === "QUOTATION_FEE" ? "Quotation preparation fee (not merchandise)" : order.fulfillmentMethod === "DELIVERY" ? "Delivery" : "Store pickup"}</p>
        {collection.plan && <div className="my-3 rounded-xl bg-amber-50 p-3 text-sm"><strong>Pre-order: {humanize(collection.plan.phase)}</strong><p>Deposit: {formatLkr(BigInt(collection.plan.depositMinor))} · Balance: {formatLkr(BigInt(collection.plan.balanceMinor))}</p>{collection.plan.depositPaidAt && <p>Deposit verified {new Date(collection.plan.depositPaidAt).toLocaleDateString("en-LK", { timeZone: "Asia/Colombo" })}. Arrival at the store within ten working days after verified deposit. Confirm arrival only after inventory receipt is recorded.</p>}</div>}
        <ul className="my-4 space-y-2 text-sm">{order.items.map((item) => <li key={item.id}>{item.quantity.toString()} × {withItemCode(item.productName, item.product?.itemCode)} · {item.variantName}</li>)}</ul>{Boolean(order.deliveryAddress) && <p className="my-3 whitespace-pre-wrap text-sm">Delivery: {Object.values(order.deliveryAddress as Record<string, unknown>).filter(value => typeof value === "string").join(", ")}</p>}{order.notes.map(note => <ReceiptNote key={note.id} body={note.body}/>)}{actor.permissions.has("orders.manage") && <OrderReview key={order.updatedAt.toISOString()} id={order.id} updatedAt={order.updatedAt.toISOString()} status={order.status} total={collection.amountMinor.toString()} preorderPhase={collection.plan?.phase} delivery={order.fulfillmentMethod === "DELIVERY"} feeOrder={snapshot.kind === "QUOTATION_FEE"} hosted={order.payments.some((payment) => payment.method === "ONLINE_PROVIDER")}/>}{actor.permissions.has("orders.manage") && <OrderOperations order={order} staff/>}</article>;
    })}</div>{!orders.length && <p className="admin-panel">No orders match this view.</p>}
    <nav className="admin-pager" aria-label="Order pages">{page > 1 && <Link href={`?page=${page - 1}&status=${status ?? ""}`}>Previous</Link>}<span>Page {page} · {count} orders</span>{page * take < count && <Link href={`?page=${page + 1}&status=${status ?? ""}`}>Next</Link>}</nav></>;
}
