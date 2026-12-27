"use client";

import { useActionState, useState } from "react";

import { addLedgerEntryAction, type LedgerState } from "@/features/accounts/actions";
import { expenseCategories, saleCategories } from "@/lib/accounts/ledger";

export function LedgerEntryForm({ today }: { today: string }) {
  const [kind, setKind] = useState<"SALE" | "EXPENSE">("SALE");
  const [category, setCategory] = useState<string>(saleCategories[0]);
  const [amount, setAmount] = useState(""), [date, setDate] = useState(today), [note, setNote] = useState("");
  const [state, action, pending] = useActionState(async (previous: LedgerState, form: FormData) => {
    const result = await addLedgerEntryAction(previous, form);
    if (result.saved) { setAmount(""); setNote(""); }
    return result;
  }, {});
  const choose = (next: "SALE" | "EXPENSE") => { setKind(next); setCategory(next === "SALE" ? saleCategories[0] : expenseCategories[0]); };
  return <form noValidate action={action} onReset={(event) => event.preventDefault()} className="admin-login-fields">
    <fieldset className="admin-ledger-kind"><legend className="sr-only">Money in or money out</legend>
      {([["SALE", "Money in"], ["EXPENSE", "Money out"]] as const).map(([value, label]) => <label key={value}><input type="radio" name="kind" value={value} checked={kind === value} onChange={() => choose(value)}/><span>{label}</span></label>)}
    </fieldset>
    <label className="admin-field">What for<select name="category" value={category} onChange={(event) => setCategory(event.target.value)}>{(kind === "SALE" ? saleCategories : expenseCategories).map((name) => <option key={name}>{name}</option>)}</select></label>
    <label className="admin-field">Amount (LKR)<input name="amount" inputMode="decimal" autoComplete="off" placeholder="0.00" value={amount} onChange={(event) => setAmount(event.target.value)} required/></label>
    <label className="admin-field">Date<input name="date" type="date" max={today} value={date} onChange={(event) => setDate(event.target.value)} required/></label>
    <label className="admin-field">Note (optional)<input name="note" maxLength={200} autoComplete="off" value={note} onChange={(event) => setNote(event.target.value)}/></label>
    {state.error && <p className="admin-form-error" role="alert">{state.error}</p>}
    {state.saved && <p className="admin-stock-saved" role="status">{state.saved}</p>}
    <button className="admin-primary-button" disabled={pending}>{pending ? "Saving…" : kind === "SALE" ? "Add money in" : "Add money out"}</button>
  </form>;
}
