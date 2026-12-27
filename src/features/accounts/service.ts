import "server-only";

import { colomboDate } from "@/features/business/rules";
import { depositTransferProvider } from "@/lib/accounts/order-money";
import { monthRange, type AccountRow } from "@/lib/accounts/ledger";
import { db } from "@/lib/db/client";

const refundPrefix = "financial.refund.";
type RefundRecord = { orderId: string; amountMinor: string; method?: string; reference?: string; completedAt: string };

async function refundRecords() {
  const rows = await db.storeSetting.findMany({ where: { key: { startsWith: refundPrefix } }, select: { id: true, value: true } });
  return rows.map((row) => ({ id: row.id, ...(row.value as unknown as RefundRecord) }));
}

// "NOT provider = x" alone would also drop payments with no provider recorded.
const newMoney = { status: "PAID" as const, amountMinor: { gt: 0n }, OR: [{ provider: null }, { provider: { not: depositTransferProvider } }] };

/** Money customers actually paid for orders, less money given back. Moved deposits count once. */
export async function netOrderPayments() {
  const [paid, refunds] = await Promise.all([db.payment.aggregate({ where: newMoney, _sum: { amountMinor: true } }), refundRecords()]);
  return (paid._sum.amountMinor ?? 0n) - refunds.reduce((total, row) => total + BigInt(row.amountMinor), 0n);
}

/** Every rupee in and out from the start of one shop month to the end of another. */
export async function accountRows(firstMonth: string, lastMonth: string): Promise<AccountRow[]> {
  const from = monthRange(firstMonth), to = monthRange(lastMonth);
  const [payments, refunds, entries] = await Promise.all([
    db.payment.findMany({ where: { ...newMoney, verifiedAt: { gte: from.start, lt: to.end } }, select: { id: true, amountMinor: true, verifiedAt: true, order: { select: { customerName: true, orderNumber: true } } } }),
    refundRecords(),
    db.ledgerEntry.findMany({ where: { removedAt: null, occurredOn: { gte: from.firstDay, lt: to.nextFirstDay } } }),
  ]);
  const rows: AccountRow[] = [
    ...payments.map((row) => ({ id: row.id, date: colomboDate(row.verifiedAt!), kind: "ORDER" as const, label: "Website order", note: `${row.order.customerName} · ${row.order.orderNumber.slice(0, 12)}`, amountMinor: row.amountMinor })),
    ...refunds.filter((row) => { const at = new Date(row.completedAt); return at >= from.start && at < to.end; })
      .map((row) => ({ id: row.id, date: colomboDate(new Date(row.completedAt)), kind: "REFUND" as const, label: "Refund", note: [row.method, row.reference].filter(Boolean).join(" · "), amountMinor: BigInt(row.amountMinor) })),
    ...entries.map((row) => ({ id: row.id, date: row.occurredOn.toISOString().slice(0, 10), kind: row.kind, label: row.category, note: row.note, amountMinor: row.amountMinor })),
  ];
  return rows.sort((a, b) => b.date.localeCompare(a.date));
}
