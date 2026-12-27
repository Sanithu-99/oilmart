"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { requireAdmin } from "@/features/admin/auth/authorization";
import { writeAudit } from "@/features/admin/audit";
import { parseLedgerEntry } from "@/lib/accounts/ledger";
import { db } from "@/lib/db/client";
import { formatLkr } from "@/lib/pricing/money";

export type LedgerState = { error?: string; saved?: string };

export async function addLedgerEntryAction(_previous: LedgerState, form: FormData): Promise<LedgerState> {
  const actor = await requireAdmin("orders.manage");
  const parsed = parseLedgerEntry(Object.fromEntries(form));
  if ("error" in parsed) return { error: parsed.error };
  const { occurredOn, ...entry } = parsed.data;
  await db.$transaction(async (tx) => {
    const row = await tx.ledgerEntry.create({ data: { ...entry, occurredOn: new Date(`${occurredOn}T00:00:00Z`), createdById: actor.id } });
    await writeAudit(tx, actor, { action: "LEDGER_ENTRY_ADDED", entityType: "LedgerEntry", entityId: row.id, after: row });
  });
  revalidatePath("/admin/accounts");
  return { saved: `${entry.category}: ${formatLkr(entry.amountMinor)} saved for ${occurredOn}.` };
}

/** Hides a mistake from the totals. The row and who removed it stay on record. */
export async function removeLedgerEntryAction(form: FormData) {
  const actor = await requireAdmin("orders.manage");
  const id = z.string().min(1).parse(form.get("id"));
  await db.$transaction(async (tx) => {
    const removed = await tx.ledgerEntry.updateMany({ where: { id, removedAt: null }, data: { removedAt: new Date() } });
    if (removed.count) await writeAudit(tx, actor, { action: "LEDGER_ENTRY_REMOVED", entityType: "LedgerEntry", entityId: id });
  });
  revalidatePath("/admin/accounts");
}
