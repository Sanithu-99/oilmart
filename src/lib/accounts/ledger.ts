import { z } from "zod";

import { colomboDate } from "@/features/business/rules";
import { multiplyMinorUnits } from "@/lib/pricing/money";

export const saleCategories = ["Shop sales", "Other money in"] as const;
export const expenseCategories = ["Stock purchases", "Wages", "Rent", "Electricity & water", "Phone & internet", "Transport", "Repairs", "Other"] as const;

/** "1,250.50" rupees becomes 125050 cents. Returns null for anything that is not a plain positive amount. */
export function rupeesToMinor(value: unknown): bigint | null {
  const text = String(value ?? "").trim();
  if (!/^(?:\d+|\d{1,3}(?:,\d{2,3})*,\d{3})(?:\.\d{1,2})?$/.test(text)) return null;
  const digits = text.replaceAll(",", "");
  if (digits.length > 12) return null;
  const minor = multiplyMinorUnits(100n, digits);
  return minor > 0n ? minor : null;
}

export function parseLedgerEntry(input: Record<string, unknown>, now = new Date()) {
  const kind = z.enum(["SALE", "EXPENSE"], { error: "Choose money in or money out." }).safeParse(input.kind);
  if (!kind.success) return { error: "Choose money in or money out." } as const;
  const categories: readonly string[] = kind.data === "SALE" ? saleCategories : expenseCategories;
  const category = String(input.category ?? "");
  if (!categories.includes(category)) return { error: "Choose what it was for." } as const;
  const amountMinor = rupeesToMinor(input.amount);
  if (amountMinor === null) return { error: "Enter the amount in rupees, for example 2500 or 2500.50." } as const;
  const date = z.iso.date().safeParse(input.date);
  if (!date.success || date.data < "2000-01-01") return { error: "Choose the date." } as const;
  if (date.data > colomboDate(now)) return { error: "The date can't be in the future." } as const;
  const note = String(input.note ?? "").trim();
  if (note.length > 200) return { error: "Keep the note under 200 characters." } as const;
  return { data: { kind: kind.data, category, amountMinor, occurredOn: date.data, note } } as const;
}

/** Sri Lanka has no daylight saving, so a shop month always starts at midnight +05:30. */
export function monthRange(month: string) {
  const [year, number] = month.split("-").map(Number) as [number, number];
  const next = shiftMonth(month, 1);
  return { start: new Date(`${month}-01T00:00:00+05:30`), end: new Date(`${next}-01T00:00:00+05:30`), firstDay: new Date(Date.UTC(year, number - 1, 1)), nextFirstDay: new Date(Date.UTC(year, number, 1)) };
}

export function shiftMonth(month: string, by: number) {
  const [year, number] = month.split("-").map(Number) as [number, number];
  return new Date(Date.UTC(year, number - 1 + by, 1)).toISOString().slice(0, 7);
}

export function validMonth(value: string | undefined, now = new Date()) {
  const current = colomboDate(now).slice(0, 7);
  return value && /^20\d{2}-(?:0[1-9]|1[0-2])$/.test(value) && value <= current ? value : current;
}

export type AccountRow = { id: string; date: string; kind: "ORDER" | "REFUND" | "SALE" | "EXPENSE"; label: string; note: string; amountMinor: bigint };

export function accountTotals(rows: readonly AccountRow[]) {
  const of = (kind: AccountRow["kind"]) => rows.filter((row) => row.kind === kind).reduce((total, row) => total + row.amountMinor, 0n);
  const orders = of("ORDER"), refunds = of("REFUND"), sales = of("SALE"), expenses = of("EXPENSE");
  return { orders, refunds, sales, expenses, left: orders + sales - refunds - expenses };
}
