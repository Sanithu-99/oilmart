import Link from "next/link";

import { LedgerEntryForm } from "@/components/admin/ledger-entry-form";
import { removeLedgerEntryAction } from "@/features/accounts/actions";
import { accountRows } from "@/features/accounts/service";
import { requireAdminPage } from "@/features/admin/auth/authorization";
import { colomboDate } from "@/features/business/rules";
import { accountTotals, shiftMonth, validMonth } from "@/lib/accounts/ledger";
import { formatLkr } from "@/lib/pricing/money";

const monthName = (month: string, style: "long" | "short" = "long") => new Date(`${month}-01T00:00:00Z`).toLocaleDateString("en-LK", { month: style, year: "numeric", timeZone: "UTC" });
const plain = (amount: bigint) => formatLkr(amount).replace(/LKR\s*/, "");
const dayName = (date: string) => new Date(`${date}T00:00:00Z`).toLocaleDateString("en-LK", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });

export default async function AccountsPage({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
  await requireAdminPage("orders.manage");
  const today = colomboDate(), month = validMonth((await searchParams).month), current = today.slice(0, 7);
  const months = Array.from({ length: 6 }, (_, index) => shiftMonth(month, -index));
  const all = await accountRows(months.at(-1)!, month);
  const rows = all.filter((row) => row.date.startsWith(month)), totals = accountTotals(rows);
  const days = [...new Set(rows.map((row) => row.date))];
  return <>
    <header className="admin-page-heading"><div><h1>Sales & expenses</h1><p>Money in and money out, month by month. Website orders and refunds are added for you.</p></div></header>
    <nav className="admin-pager admin-ledger-months" aria-label="Choose month"><Link href={`?month=${shiftMonth(month, -1)}`}>Previous month</Link><strong>{monthName(month)}</strong>{month < current ? <Link href={`?month=${shiftMonth(month, 1)}`}>Next month</Link> : <span/>}</nav>
    <section className="admin-stat-grid" aria-label={`Totals for ${monthName(month)}`}>
      <article><p>Website orders</p><strong>{formatLkr(totals.orders - totals.refunds)}</strong><small>{totals.refunds ? `After ${formatLkr(totals.refunds)} refunds` : "Checked payments"}</small></article>
      <article><p>Shop sales</p><strong>{formatLkr(totals.sales)}</strong><small>Money in you added</small></article>
      <article><p>Expenses</p><strong>{formatLkr(totals.expenses)}</strong><small>Money out you added</small></article>
      <article className={totals.left < 0n ? "is-warning" : ""}><p>Money left</p><strong>{formatLkr(totals.left)}</strong><small>Money in, less money out</small></article>
    </section>
    <div className="admin-management-grid admin-ledger-layout">
      <section className="admin-form-card"><h2 className="admin-login-title">Add an entry</h2><LedgerEntryForm today={today}/><p className="admin-form-help">Don&apos;t add website orders here. They&apos;re already counted.</p></section>
      <div className="admin-ledger-stack">
        <section className="admin-stock-table" aria-label={`Entries for ${monthName(month)}`}>
          {!rows.length && <p className="admin-ledger-empty">Nothing recorded for {monthName(month)} yet.</p>}
          {days.map((day) => <div key={day}><h2 className="admin-ledger-day">{dayName(day)}</h2>{rows.filter((row) => row.date === day).map((row) => {
            const out = row.kind === "EXPENSE" || row.kind === "REFUND", manual = row.kind === "SALE" || row.kind === "EXPENSE";
            return <div className="admin-login-row admin-ledger-row" key={row.id}>
              <div><strong>{row.label}</strong>{row.note && <small>{row.note}</small>}</div>
              <b className={out ? "is-out" : "is-in"}>{out ? "−" : "+"}{formatLkr(row.amountMinor)}</b>
              {manual ? <form action={removeLedgerEntryAction}><input type="hidden" name="id" value={row.id}/><button className="admin-secondary-button" aria-label={`Remove ${row.label} ${formatLkr(row.amountMinor)}`}>Remove</button></form> : <span>Automatic</span>}
            </div>;
          })}</div>)}
        </section>
        <section className="admin-stock-table admin-ledger-history"><h2 className="admin-ledger-day">Last 6 months (LKR)</h2><table><thead><tr><th scope="col">Month</th><th scope="col">Money in</th><th scope="col">Money out</th><th scope="col">Left</th></tr></thead><tbody>{months.map((key) => {
          const sum = accountTotals(all.filter((row) => row.date.startsWith(key)));
          return <tr key={key}><th scope="row"><Link href={`?month=${key}`}>{monthName(key, "short")}</Link></th><td>{plain(sum.orders + sum.sales)}</td><td>{plain(sum.refunds + sum.expenses)}</td><td>{plain(sum.left)}</td></tr>;
        })}</tbody></table></section>
      </div>
    </div>
  </>;
}
