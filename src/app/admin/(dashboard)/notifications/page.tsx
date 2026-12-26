import { DetailList } from "@/components/admin/detail-list";
import { requireAdminPage } from "@/features/admin/auth/authorization";
import { humanize } from "@/lib/admin/labels";
import { db } from "@/lib/db/client";
export default async function Page() {
  await requireAdminPage("orders.read");
  const rows = await db.notification.findMany({ where: { idempotencyKey: { startsWith: "commerce:" } }, orderBy: { createdAt: "desc" }, take: 100 });
  const overdue = await db.storeSetting.findMany({ where: { OR: [{OR: [{key: { startsWith: "operations.overdue." }},{key:{startsWith:"operations.arrival."}},{key:"jobs.smsHealth"}]},{key:{startsWith:"operations.arrival."}},{key:"jobs.smsHealth"}] }, select: { id: true, value: true }, take: 100 });
  return <><header className="admin-page-heading"><div><h1>Messages & alerts</h1><p>Messages sent to customers, and anything that needs a follow-up. “Sent” means the provider accepted it; delivery shows once confirmed.</p></div></header><section className="admin-panel"><h2>Collection, arrival & gateway reviews</h2>{overdue.map(row => <DetailList key={row.id} value={row.value}/>)}{!overdue.length && <p>No overdue alerts recorded.</p>}</section><section className="admin-panel mt-6"><h2>Recent notification attempts</h2>{rows.map(row => <article className="my-4 border-b pb-4" key={row.id}><strong>{row.subject}</strong><p>{humanize(row.channel)} · {humanize(row.status)} · Attempt {row.attempts} of {row.maxAttempts} · {row.createdAt.toLocaleString("en-LK", { timeZone: "Asia/Colombo" })}</p><p>Provider status: {humanize(String((row.payload as Record<string,unknown>).providerState??"Pending acknowledgement"))}</p><p>{row.lastError}</p></article>)}{!rows.length && <p>No queued commerce notifications.</p>}</section></>;
}
