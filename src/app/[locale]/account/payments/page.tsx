import { paymentStatusLabel } from "@/features/payments/status";
import Link from "next/link";
import { requireCustomerPage } from "@/features/customer/auth/authorization";
import { requireLocale } from "@/lib/i18n/config";
import { db } from "@/lib/db/client";
import { humanize } from "@/lib/admin/labels";
import { formatLkr } from "@/lib/pricing/money";
export default async function Page({params}:{params:Promise<{locale:string}>}){
 const locale=requireLocale((await params).locale),customer=await requireCustomerPage(locale);
 const orders=await db.order.findMany({where:{customerId:customer.id},include:{payments:{orderBy:{createdAt:"desc"}}},orderBy:{createdAt:"desc"},take:100});
 return <section className="account-panel"><h1 className="text-3xl">Payments & outstanding balances</h1>{!orders.length&&<p>No orders yet.</p>}{orders.map(order=>{const paid=order.payments.filter(p=>p.status==="PAID").reduce((sum,p)=>sum+p.amountMinor,0n);return <article key={order.id} className="detail-panel my-5"><Link className="text-link break-all" href={`/${locale}/account/orders/${order.id}`}>{order.orderNumber}</Link><p>Payment status: {paymentStatusLabel(order)}</p><p>Total {formatLkr(order.totalMinor)} · Verified {formatLkr(paid)} · Outstanding before refunds {formatLkr(!["CANCELLED","REFUNDED"].includes(order.status)&&order.totalMinor>paid?order.totalMinor-paid:0n)}</p>{order.payments.map(p=><p key={p.id}>{humanize(p.method)} · {humanize(p.status)} · {formatLkr(p.amountMinor)}{p.verifiedAt?` · Verified ${p.verifiedAt.toLocaleDateString("en-LK",{timeZone:"Asia/Colombo"})}`:""}</p>)}<a className="text-link" href={`/api/invoices/${order.id}`}>Invoice / payment statement</a></article>})}</section>;
}
