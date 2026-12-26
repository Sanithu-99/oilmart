import Link from "next/link";
import { requireCustomerPage } from "@/features/customer/auth/authorization";
import { requireLocale } from "@/lib/i18n/config";
import { db } from "@/lib/db/client";
export default async function Page({params}:{params:Promise<{locale:string}>}){
 const locale=requireLocale((await params).locale),customer=await requireCustomerPage(locale);
 const rows=await db.notification.findMany({where:{customerId:customer.id,channel:"IN_APP"},orderBy:{createdAt:"desc"},take:100});
 return <section className="account-panel"><h1 className="text-3xl">Notifications</h1>{!rows.length&&<p>No notifications yet.</p>}{rows.map(row=>{const payload=row.payload as {message?:string;path?:string};return <article key={row.id} className="detail-panel my-4"><h2>{row.subject}</h2><p>{payload.message}</p><small>{row.createdAt.toLocaleString("en-LK",{timeZone:"Asia/Colombo"})}</small>{payload.path?.startsWith(`/${locale}/`)&&<Link className="text-link block" href={payload.path}>View details</Link>}</article>})}</section>;
}
