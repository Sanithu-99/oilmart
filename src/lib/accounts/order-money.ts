export const depositTransferProvider = "deposit-transfer";

type OrderMoneyInput = {
  totalMinor: bigint;
  status: string;
  pricingSnapshot: unknown;
  payments: ReadonlyArray<{ status: string; amountMinor: bigint; provider?: string | null }>;
};

/** What one order received, gave back and still owes. A moved deposit is the same money, not a new payment. */
export function orderMoney(order: OrderMoneyInput) {
  const snapshot = (order.pricingSnapshot ?? {}) as Record<string, unknown>;
  const paidRows = order.payments.filter((payment) => payment.status === "PAID");
  const sum = (rows: typeof paidRows) => rows.reduce((total, row) => total + row.amountMinor, 0n);
  const paidMinor = sum(paidRows);
  const movedInMinor = sum(paidRows.filter((row) => row.provider === depositTransferProvider));
  const refundedMinor = (Array.isArray(snapshot.refunds) ? snapshot.refunds as Array<{ amountMinor: string }> : [])
    .reduce((total, row) => total + BigInt(row.amountMinor), 0n);
  const movedOutMinor = BigInt(String(snapshot.transferredMinor ?? "0"));
  const closed = ["CANCELLED", "REFUNDED"].includes(order.status);
  return { paidMinor, movedInMinor, movedOutMinor, refundedMinor, dueMinor: !closed && order.totalMinor > paidMinor ? order.totalMinor - paidMinor : 0n };
}
