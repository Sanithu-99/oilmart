"use client";

import { useActionState, useState } from "react";
import { confirmCatalogueImport, previewCatalogueImport, type CatalogueImportState } from "@/features/admin/catalogue-import-actions";

export function CatalogueImport() {
  const [csv, setCsv] = useState("");
  const [prepared, setPrepared] = useState(true);
  const [revision, setRevision] = useState(0);
  const [previewRevision, setPreviewRevision] = useState(-1);
  const [fileError, setFileError] = useState("");
  const [preview, previewAction, pending] = useActionState(previewCatalogueImport, {} as CatalogueImportState);
  const [result, confirmAction, saving] = useActionState(confirmCatalogueImport, {} as CatalogueImportState);
  const current = previewRevision === revision && !!preview.rows?.length && !result.message;
  return <div className="space-y-8">
    <form action={previewAction} onSubmit={() => setPreviewRevision(revision)} className="request-form">
      <label className="request-consent"><input type="checkbox" name="prepared" checked={prepared} onChange={event => { setPrepared(event.target.checked); setRevision(value => value + 1); }}/><span>Use all 205 reviewed products from the supplied six-page Caltex PDF (26 October 2026). The original CSV contains only 191 products.</span></label>
      {!prepared && <><label>Upload supplier or template CSV<input type="file" accept=".csv,text/csv" onChange={async event => { const file = event.target.files?.[0]; if (!file) return; setRevision(value => value + 1); if (file.size > 250000) { setFileError("Choose a CSV up to 250 KB."); return; } setCsv(await file.text()); setFileError(""); setRevision(value => value + 1); }}/></label><label>Catalogue CSV<textarea name="csv" value={csv} rows={10} maxLength={250000} onChange={event => { setCsv(event.target.value); setRevision(value => value + 1); }}/></label></>}
      <p>Includes material code, material description, product specifications, pack size, category, gross retail price per pack, effective date and VAT treatment. Wholesale amounts are discarded. Existing product selling prices and stock stay unchanged.</p>
      <button className="admin-primary-button" disabled={pending || saving || (!prepared && !csv.trim())}>{pending ? "Checking catalogue…" : "Preview product import"}</button>
      {(fileError || preview.error) && <p role="alert">{fileError || preview.error}</p>}
    </form>
    {current && <section className="admin-table-card"><div className="p-5"><h2>{preview.rows!.length} products to review</h2><p>{preview.rows!.filter(row => !row.productId).length} new products; {preview.rows!.filter(row => row.productId).length} existing exact matches. New products will be published with availability requiring confirmation. The supplier list contains no stock quantities.</p></div><div className="admin-table-scroll"><table className="admin-product-table"><thead><tr><th>Material code / description</th><th>Product specification</th><th>Pack / category</th><th>Gross retail per pack (LKR)</th><th>Import action</th></tr></thead><tbody>{preview.rows!.map(row => <tr key={row.materialCode}><td><strong>{row.materialCode}</strong><p>{row.description}</p></td><td className="whitespace-pre-line">{row.specification || "Not specified"}</td><td>{row.packSize}<p>{row.category}</p></td><td>{(Number(row.retailMinor) / 100).toLocaleString("en-LK", { minimumFractionDigits: 2 })}<small>{row.sourceDate} · VAT {row.pricesIncludeVat ? "included" : "excluded"}</small></td><td>{row.productId ? <><strong>Link existing product</strong><p>{row.productName}</p><small>Selling price and stock preserved</small></> : "Create product; confirm stock"}</td></tr>)}</tbody></table></div>
      <form action={confirmAction} className="request-form p-5"><input type="hidden" name="token" value={preview.token}/><input type="hidden" name="csv" value={csv}/>{prepared && <input type="hidden" name="prepared" value="on"/>}<label className="request-consent"><input type="checkbox" name="confirmed" required/><span>I reviewed these exact codes, packs, specifications, retail prices and tax treatment. Add new products to the public product list and link the existing products.</span></label><button className="admin-primary-button" disabled={saving || pending}>{saving ? "Importing catalogue…" : "Confirm and import products"}</button></form>
    </section>}
    {result.error && <p role="alert">{result.error}</p>}{result.message && <p role="status">{result.message}</p>}
  </div>;
}
