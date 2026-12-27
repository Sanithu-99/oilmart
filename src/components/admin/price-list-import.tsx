"use client";

import { useActionState, useState } from "react";

import { importPriceList, previewPriceList } from "@/features/admin/price-list-actions";
import { readWorkbook } from "@/lib/files/read-xlsx";

const lkr = (minor: string) => `LKR ${(Number(minor) / 100).toLocaleString("en-LK", { minimumFractionDigits: 2 })}`;

export function PriceListImport({ brands, today }: { brands: string[]; today: string }) {
  const [list, setList] = useState(""), [sheets, setSheets] = useState<Array<{ name: string; text: string }>>([]);
  const [brand, setBrand] = useState(""), [date, setDate] = useState(today), [vat, setVat] = useState(true), [fileError, setFileError] = useState("");
  const [revision, setRevision] = useState(0), [checkedRevision, setCheckedRevision] = useState(-1);
  const [preview, check, checking] = useActionState(previewPriceList, {});
  const [result, save, saving] = useActionState(importPriceList, {});
  const change = (update: () => void) => { update(); setRevision((value) => value + 1); };
  const current = checkedRevision === revision;
  async function open(file: File | undefined) {
    if (!file) return;
    setFileError(""); setSheets([]);
    if (/\.pdf$/i.test(file.name)) return setFileError("A PDF can't be read here. Open the list in Excel, or copy the table and paste it below.");
    if (/\.xls$/i.test(file.name)) return setFileError("This is an old Excel file. In Excel, choose Save As, pick .xlsx, then upload it again.");
    if (file.size > 5_000_000) return setFileError("Choose a file under 5 MB.");
    try {
      const found = /\.xlsx$/i.test(file.name) ? await readWorkbook(await file.arrayBuffer()) : [{ name: file.name, text: await file.text() }];
      if (!found.length) return setFileError("That file looks empty.");
      setSheets(found); change(() => setList(found[0]!.text));
    } catch { setFileError("We couldn't read that file. Save it as CSV and try again, or paste the rows below."); }
  }
  return <div className="admin-list-import">
    <form action={check} onSubmit={() => setCheckedRevision(revision)} onReset={(event) => event.preventDefault()} className="admin-form-card admin-login-fields">
      <h2 className="admin-login-title">1. Choose the price list</h2>
      <div className="admin-list-fields">
        <label className="admin-field">Brand<input name="brand" list="price-list-brands" autoComplete="off" value={brand} onChange={(event) => change(() => setBrand(event.target.value))} placeholder="e.g. Mobil"/></label>
        <label className="admin-field">Price list date<input name="date" type="date" value={date} onChange={(event) => change(() => setDate(event.target.value))}/></label>
      </div>
      <datalist id="price-list-brands">{brands.map((name) => <option key={name} value={name}/>)}</datalist>
      <p className="admin-form-help">Leave the brand empty if the list has its own Brand column.</p>
      <label className="admin-field">Excel or CSV file<input type="file" accept=".xlsx,.csv,.tsv,.txt,text/csv" onChange={(event) => void open(event.target.files?.[0])}/></label>
      {sheets.length > 1 && <label className="admin-field">Sheet<select onChange={(event) => change(() => setList(sheets[Number(event.target.value)]!.text))}>{sheets.map((sheet, index) => <option key={sheet.name} value={index}>{sheet.name}</option>)}</select></label>}
      <label className="admin-field">Or paste the rows, with their headings<textarea name="list" rows={6} spellCheck={false} value={list} onChange={(event) => change(() => setList(event.target.value))}/></label>
      <label className="admin-login-show"><input type="checkbox" name="vat" checked={vat} onChange={(event) => change(() => setVat(event.target.checked))}/>Prices include VAT</label>
      <p className="admin-form-help">Only a product name column is needed. Code, pack size, price, category, API grade, SAE grade and any other columns are optional. Cost, wholesale and dealer columns are never saved.</p>
      {(fileError || current && preview.error) && <p className="admin-form-error" role="alert">{fileError || preview.error}</p>}
      <button className="admin-primary-button" disabled={checking || saving || !list.trim()}>{checking ? "Checking…" : "Check the list"}</button>
    </form>
    {current && preview.rows && !result.message && <form action={save} onReset={(event) => event.preventDefault()} className="admin-table-card" key={preview.token}>
      <div className="admin-list-summary"><h2 className="admin-login-title">2. Check {preview.rows.length} {preview.rows.length === 1 ? "product" : "products"}</h2>
        <p>{preview.rows.filter((row) => !row.match).length} look new. {preview.rows.filter((row) => row.match).length} look like products you already have, which keep their own name, price and stock.</p>
        {!!preview.newBrands?.length && <p>New brand: <strong>{preview.newBrands.join(", ")}</strong>. Check the spelling.</p>}
        {!!preview.sections?.length && <p>Read as group titles, not products: {preview.sections.join(", ")}. If one of these is a product, give it a price or pack size.</p>}
        {!!preview.ignoredColumns?.length && <p>Left out: {preview.ignoredColumns.join(", ")}.</p>}</div>
      <input type="hidden" name="token" value={preview.token}/><input type="hidden" name="brand" value={brand}/><input type="hidden" name="list" value={list}/>{vat && <input type="hidden" name="vat" value="on"/>}
      <div className="admin-table-scroll"><table className="admin-product-table"><thead><tr><th>On the list</th><th>Price</th><th>What to do</th><th>Category</th></tr></thead><tbody>{preview.rows.map((row, index) => <PreviewLine key={index} row={row} index={index} products={preview.products ?? []} categories={preview.categories ?? []}/>)}</tbody></table></div>
      <div className="admin-list-summary">{result.error && <p className="admin-form-error" role="alert">{result.error}</p>}<button className="admin-primary-button" disabled={saving || checking}>{saving ? "Importing…" : "Import to the website"}</button></div>
    </form>}
    {current && result.message && <p className="admin-stock-saved" role="status">{result.message}</p>}
  </div>;
}

type Preview = Awaited<ReturnType<typeof previewPriceList>>;
function PreviewLine({ row, index, products, categories }: { row: NonNullable<Preview["rows"]>[number]; index: number; products: NonNullable<Preview["products"]>; categories: NonNullable<Preview["categories"]> }) {
  const [choice, setChoice] = useState(row.match ?? "new"), [category, setCategory] = useState(row.category);
  const existing = products.find((product) => product.id === choice);
  return <tr>
    <td><strong>{row.name}</strong><small>{[row.section, ...row.details.map(([label, value]) => `${label}: ${value.slice(0, 80)}`)].filter(Boolean).join(" · ")}</small></td>
    <td data-label="Price">{row.priceMinor ? lkr(row.priceMinor) : "No price: stays hidden"}</td>
    <td data-label="What to do"><select name={`choice-${index}`} aria-label={`What to do with ${row.name}`} value={choice} onChange={(event) => setChoice(event.target.value)}>
      <option value="new">Add as a new product</option><option value="skip">Skip</option>
      <optgroup label="Already on the website as">{products.map((product) => <option key={product.id} value={product.id}>{product.name}</option>)}</optgroup></select>
      {existing && <small>{choice === row.match && !row.certain ? "Our best guess. " : ""}{existing.priceMinor === row.priceMinor ? "Same price." : `Website price: ${lkr(existing.priceMinor)}.`}{existing.hidden ? " Hidden now." : ""}</small>}</td>
    <td data-label="Category">{choice === "new" ? <select name={`category-${index}`} aria-label={`Category for ${row.name}`} value={category} onChange={(event) => setCategory(event.target.value)}><option value="">Choose…</option>{categories.map((item) => <option key={item.slug} value={item.slug}>{item.name}</option>)}</select> : <small>No change</small>}</td>
  </tr>;
}
