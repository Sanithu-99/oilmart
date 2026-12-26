"use client";

import Link from "next/link";
import { Copy, MessageCircle, Printer, RefreshCw, Search, Share2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";

import { emptyStockFilters, filterStockRows, stockListQuery, type StockListFilters, type StockListRow } from "@/lib/catalog/stock-list";
import { productConfirmationWhatsAppUrl } from "@/lib/contact/whatsapp";
import { localeToIntl, type StoreLocale } from "@/lib/i18n/config";
import { stockListCopy } from "@/lib/i18n/stock-list";
import "./stock-list.css";

const pageSize = 50;

export function StockList({ rows, locale, initialFilters }: {
  rows: StockListRow[]; locale: StoreLocale; initialFilters: StockListFilters;
}) {
  const router = useRouter();
  const copy = stockListCopy(locale);
  const [filters, setFilters] = useState(initialFilters);
  const [page, setPage] = useState(1);
  const [message, setMessage] = useState("");
  const [fallbackUrl, setFallbackUrl] = useState("");
  const resultsRef = useRef<HTMLDivElement>(null);
  const deferredQuery = useDeferredValue(filters.q);
  const categories = useMemo(() => [...new Set(rows.map(row => row.category))].sort((a, b) => a.localeCompare(b)), [rows]);
  const brands = useMemo(() => [...new Set(rows.flatMap(row => row.brand ? [row.brand] : []))].sort((a, b) => a.localeCompare(b)), [rows]);
  const filtered = useMemo(() => filterStockRows(rows, { ...filters, q: deferredQuery }), [rows, filters, deferredQuery]);
  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentPage = Math.min(page, pageCount);
  const start = (currentPage - 1) * pageSize;
  const visible = filtered.slice(start, start + pageSize);
  const money = useMemo(() => new Intl.NumberFormat(localeToIntl[locale], { minimumFractionDigits: 2, maximumFractionDigits: 2 }), [locale]);
  const quantity = useMemo(() => new Intl.NumberFormat(localeToIntl[locale], { maximumFractionDigits: 6 }), [locale]);
  const labels = { available: copy.available, unavailable: copy.unavailable, confirm: copy.confirm };

  // Back/forward navigation restores the URL's server-provided filter state.
  useEffect(() => {
    const query = stockListQuery(filters);
    const url = `${window.location.pathname}${query ? `?${query}` : ""}`;
    if (`${window.location.pathname}${window.location.search}` !== url) window.history.replaceState(null, "", url);
  }, [filters]);

  useEffect(() => {
    const refresh = () => { if (document.visibilityState === "visible") router.refresh(); };
    const interval = window.setInterval(refresh, 60_000);
    document.addEventListener("visibilitychange", refresh);
    return () => { window.clearInterval(interval); document.removeEventListener("visibilitychange", refresh); };
  }, [router]);

  function update(next: Partial<StockListFilters>) {
    setFilters(previous => ({ ...previous, ...next }));
    setPage(1);
    setMessage("");
    setFallbackUrl("");
  }

  function shareUrl() {
    const url = new URL(window.location.href);
    url.search = stockListQuery(filters);
    url.hash = "";
    return url.href;
  }

  async function copyLink() {
    const url = shareUrl();
    try { await navigator.clipboard.writeText(url); setMessage(copy.copied); setFallbackUrl(""); }
    catch { setMessage(copy.copyFailed); setFallbackUrl(url); }
  }

  async function share() {
    if (!navigator.share) { await copyLink(); return; }
    try { await navigator.share({ title: `Saranankara Oil Mart · ${copy.nav}`, text: copy.intro, url: shareUrl() }); }
    catch (error) { if (!(error instanceof Error && error.name === "AbortError")) { setMessage(copy.shareFailed); setFallbackUrl(shareUrl()); } }
  }

  function changePage(next: number) {
    setPage(next);
    resultsRef.current?.focus({ preventScroll: true });
    resultsRef.current?.scrollIntoView({ behavior: "instant", block: "start" });
  }

  function table(items: StockListRow[], print = false) {
    return <table>
      <caption className="sr-only">{copy.nav} · Saranankara Oil Mart</caption>
      <thead><tr><th scope="col">{copy.product}</th><th scope="col">{copy.group}</th><th scope="col">{copy.quantity}</th><th scope="col">{copy.availability}</th><th scope="col" className="stock-list-price">{copy.price}</th>{!print && <th scope="col"><span className="sr-only">{copy.action}</span></th>}</tr></thead>
      <tbody>{items.map(row => <tr key={row.id}>
        <th scope="row"><span className="stock-list-product">{row.name}</span>{row.materialCode && <small className="block">{row.materialCode}{row.packSize ? ` · ${row.packSize}` : ""}</small>}{row.materialDescription && row.materialDescription !== row.name && <small className="block">{row.materialDescription}</small>}{row.specification && <p className="mt-2 whitespace-pre-line text-xs font-normal">{row.specification}</p>}</th>
        <td>{row.brand && <><strong className="stock-list-brand">{row.brand}</strong>{" "}</>}{row.category}{row.sourceCategory && row.sourceCategory !== row.category && <small className="block">{row.sourceCategory}</small>}</td>
        <td className="stock-list-quantity" data-label={copy.quantity}>{row.quantity !== null ? `${quantity.format(Number(row.quantity))} ${row.unit}` : copy.unknownQuantity}</td>
        <td><span className={`stock-list-status stock-list-status-${row.availability}`}><span aria-hidden="true"/>{labels[row.availability]}</span></td>
        <td className="stock-list-price" data-label={copy.price}>{row.priceMinor !== null ? <><strong>{money.format(Number(row.priceMinor) / 100)}</strong><small> / {row.packSize || row.unit || copy.confirm}</small></> : <span className="stock-list-confirm">{copy.confirm}</span>}{row.sourceRetailMinor && <small className="block">Gross retail / {row.packSize || "pack"}: LKR {money.format(Number(row.sourceRetailMinor) / 100)}{row.effectiveDate ? ` · ${row.effectiveDate}` : ""}{row.pricesIncludeVat === true ? " · VAT included" : row.pricesIncludeVat === false ? " · VAT excluded" : ""}</small>}</td>
        {!print && <td><a className="stock-list-enquire" href={productConfirmationWhatsAppUrl({ name: row.name, brand: row.brand })} target="_blank" rel="noreferrer" aria-label={`${copy.ask}: ${row.name}`}><MessageCircle size={17}/><span>{copy.action}</span></a></td>}
      </tr>)}</tbody>
    </table>;
  }

  return <section className="stock-list-page">
    <div className="site-container">
      <header className="stock-list-heading">
        <div><p className="stock-list-eyebrow">{copy.eyebrow}</p><h1>{copy.title}</h1><p className="stock-list-intro">{copy.intro}</p></div>
        <Link className="stock-list-shop" href={`/${locale}/products`}>{copy.catalogue} <span aria-hidden="true">↗</span></Link>
      </header>
      <div className="stock-list-controls">
        <label className="stock-list-search"><span>{copy.search}</span><div><Search size={19} aria-hidden="true"/><input type="search" value={filters.q} onChange={event => update({ q: event.target.value })} placeholder={copy.placeholder}/></div></label>
        <label><span>{copy.category}</span><select aria-label={copy.category} value={filters.category} onChange={event => update({ category: event.target.value })}><option value="">{copy.allCategories}</option>{categories.map(category => <option key={category}>{category}</option>)}</select></label>
        <label><span>{copy.brand}</span><select aria-label={copy.brand} value={filters.brand} onChange={event => update({ brand: event.target.value })}><option value="">{copy.allBrands}</option>{brands.map(brand => <option key={brand}>{brand}</option>)}</select></label>
        <label><span>{copy.availability}</span><select aria-label={copy.availability} value={filters.availability} onChange={event => update({ availability: event.target.value })}><option value="">{copy.allAvailability}</option>{Object.entries(labels).map(([value, label]) => <option value={value} key={value}>{label}</option>)}</select></label>
        <label><span>{copy.sort}</span><select aria-label={copy.sort} value={filters.sort} onChange={event => update({ sort: event.target.value })}><option value="name">{copy.name}</option><option value="price-asc">{copy.low}</option><option value="price-desc">{copy.high}</option></select></label>
      </div>
      <div className="stock-list-toolbar">
        <p role="status" aria-live="polite">{filtered.length} {copy.results} <span> / {rows.length}</span></p>
        <div><button onClick={() => update(emptyStockFilters)} disabled={!filters.q && !filters.category && !filters.brand && !filters.availability && filters.sort === "name"}>{copy.reset}</button><button onClick={() => router.refresh()}><RefreshCw size={15}/>{copy.refresh}</button><button onClick={copyLink}><Copy size={15}/>{copy.copy}</button><button onClick={() => window.print()}><Printer size={15}/>{copy.print}</button><button className="stock-list-share" onClick={share}><Share2 size={15}/>{copy.share}</button></div>
      </div>
      <div className="stock-list-feedback" role="status" aria-live="polite">{message}{fallbackUrl && <input aria-label={copy.copy} readOnly value={fallbackUrl} onFocus={event => event.target.select()}/>}</div>
      <div className="stock-list-results" ref={resultsRef} tabIndex={-1} aria-busy={filters.q !== deferredQuery}>
        {filtered.length ? <div className="stock-list-table-wrap" role="region" aria-label={copy.nav} tabIndex={0}>{table(visible)}</div> : <div className="stock-list-empty"><Search size={28} aria-hidden="true"/><h2>{copy.empty}</h2><p>{copy.emptyBody}</p><button onClick={() => update(emptyStockFilters)}>{copy.reset}</button></div>}
      </div>
      <div className="stock-list-print-table">{table(filtered, true)}</div>
      <div className="stock-list-bottom"><p>{filtered.length ? `${copy.showing} ${start + 1}–${Math.min(start + pageSize, filtered.length)} ${copy.of} ${filtered.length}` : `0 ${copy.results}`}</p><nav aria-label={copy.page}><button disabled={currentPage === 1} onClick={() => changePage(currentPage - 1)}>{copy.previous}</button><span>{copy.page} {currentPage} / {pageCount}</span><button disabled={currentPage === pageCount} onClick={() => changePage(currentPage + 1)}>{copy.next}</button></nav></div>
      <p className="stock-list-footnote">{copy.note}</p><p className="stock-list-print-note">{copy.printNote}</p>
    </div>
  </section>;
}
