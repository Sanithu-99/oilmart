"use client";

import { useActionState, useState } from "react";
import { confirmRetailImportAction, previewRetailImportAction, type RetailImportState } from "@/features/admin/price-import-actions";

function amount(minor:string|null){if(minor===null)return "Inherit / none";const n=BigInt(minor);return `LKR ${n/100n}.${(n%100n).toString().padStart(2,"0")}`;}

export function RetailPriceImport({initialCsv=""}:{initialCsv?:string}){
  const [csv,setCsv]=useState(initialCsv),[fileError,setFileError]=useState("");
  const [preview,previewAction,previewPending]=useActionState(previewRetailImportAction,{} as RetailImportState);
  const [result,confirmAction,confirmPending]=useActionState(confirmRetailImportAction,{} as RetailImportState);
  const [confirmed,setConfirmed]=useState(false),[overridesAcknowledged,setOverridesAcknowledged]=useState(false),[reason,setReason]=useState("");
  const current=preview.csv===csv&&Boolean(preview.rows?.length)&&!result.message;
  const hasOverrides=Boolean(preview.rows?.some(row=>row.preservedVariantOverrides>0));
  return <div className="space-y-8">
    <form noValidate action={previewAction} onReset={event=>event.preventDefault()} className="request-form">
      <label className="product-size-label">Upload a CSV<input type="file" accept=".csv,text/csv" onChange={async event=>{const file=event.target.files?.[0];if(!file)return;if(file.size>250000){setFileError("Choose a CSV no larger than 250 KB.");return;}setCsv(await file.text());setFileError("");setConfirmed(false);}}/></label>
      <label className="product-size-label">Retail price CSV<textarea name="csv" rows={12} maxLength={250000} value={csv} onChange={event=>{setCsv(event.target.value);setConfirmed(false);}} spellCheck={false} className="font-mono text-xs"/></label>
      <p className="text-sm">Use exact product SKUs. Leave variant_sku blank for the product base price, or enter the exact variant SKU to change that override. Blank loyalty_price_lkr preserves it; CLEAR removes the override and restores inheritance. Only LKR retail and loyalty columns are accepted.</p>
      <button className="admin-primary-button" disabled={previewPending||confirmPending||!csv.trim()}>{previewPending?"Checking prices…":"Preview changes"}</button>
      {(fileError||preview.error)&&<p role="alert" className="request-error">{fileError||preview.error}</p>}
    </form>
    {current&&<section className="admin-table-card">
      <div className="p-5"><h2 className="font-display text-2xl">Review {preview.rows!.length} price rows</h2><p className="mt-2 text-sm">No prices are saved yet. Source dates remain visible: the 2024 filter lists are historical references. Confirm the listed retail amounts are still appropriate before applying them.</p></div>
      <div className="admin-table-scroll"><table className="admin-product-table"><thead><tr><th>Exact target</th><th>Retail before → after</th><th>Loyalty before → after</th><th>Source and variant handling</th></tr></thead><tbody>{preview.rows!.map(row=><tr key={`${row.sku}|${row.variantSku}`}><td><strong>{row.sku}</strong><p>{row.name}</p><small>{row.variantSku?`Variant ${row.variantSku}`:"Product base only"}</small></td><td>{amount(row.beforeRetailMinor)} → {amount(row.afterRetailMinor)}</td><td>{amount(row.beforeLoyaltyMinor)} → {row.loyaltyChanged?amount(row.afterLoyaltyMinor):"Preserved"}</td><td><small>{row.sourceDate||"Owner-entered current price"}<br/>{row.sourceReference}</small>{row.preservedVariantOverrides>0&&<p className="text-amber-800">{row.preservedVariantOverrides} variant retail overrides stay unchanged.</p>}</td></tr>)}</tbody></table></div>
      <form noValidate onReset={event=>event.preventDefault()} action={confirmAction} className="request-form p-5"><input type="hidden" name="token" value={preview.token??""}/><input type="hidden" name="csv" value={csv}/>
        <label className="product-size-label">Reason for this price update<input name="reason" value={reason} onChange={event=>setReason(event.target.value)} minLength={3} maxLength={240} placeholder="Supplier retail revision checked by shop owner"/></label>
        {hasOverrides&&<label className="request-consent"><input type="checkbox" name="overridesAcknowledged" checked={overridesAcknowledged} onChange={event=>setOverridesAcknowledged(event.target.checked)}/><span>I understand product-base changes preserve existing variant retail overrides. Only explicit variant rows change them.</span></label>}
        <label className="request-consent"><input type="checkbox" name="confirmed" checked={confirmed} onChange={event=>setConfirmed(event.target.checked)}/><span>I reviewed the exact SKUs, current retail amounts, loyalty prices, source dates and tax treatment. Apply this entire batch.</span></label>
        <button className="admin-primary-button" disabled={confirmPending||!confirmed||reason.trim().length<3||(hasOverrides&&!overridesAcknowledged)}>{confirmPending?"Saving reviewed batch…":"Confirm and save prices"}</button><p className="text-xs">Preview expires after 15 minutes. Any product or variant change requires another preview.</p>
      </form>
    </section>}
    {result.error&&<p role="alert" className="request-error">{result.error}</p>}{result.message&&<p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-900">{result.message}</p>}
  </div>;
}
