import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import report from "@/data/inventory-stock-list.json";
import { StockList } from "@/components/storefront/stock-list";
import { emptyStockFilters, filterStockRows, publicStockRow, stockListQuery, type StockListRow } from "@/lib/catalog/stock-list";

vi.mock("next/link", () => ({ default: ({ children, href, ...props }: React.AnchorHTMLAttributes<HTMLAnchorElement>) => <a href={href} {...props}>{children}</a> }));
const { refresh } = vi.hoisted(() => ({ refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));
const rows = report.records.flatMap(record => { const row = publicStockRow(record); return row ? [row] : []; });
afterEach(() => { cleanup(); window.history.replaceState(null, "", "/"); });

describe("customer stock list source and filters", () => {
  it("preserves report prices and fractional loose quantities without publishing internal rows or notes", () => {
    expect(report.records).toHaveLength(374);
    expect(rows).toHaveLength(369);
    expect(rows.find(row => row.name === "Diesel Injector Cleaner 354ml")).toMatchObject({ quantity: "1", priceMinor: "268000", unit: "bottles" });
    expect(rows.find(row => row.name.includes("Super Plus 40") && row.name.includes("Loose"))).toMatchObject({ quantity: "19.75", unit: "L" });
    expect(JSON.stringify(rows)).not.toMatch(/internalNotes|originalText|PRIVATE_NOTE_REVIEW|purchasing|Paybel|--/);
    expect(rows.every(row => !/^\d+$/.test(row.category))).toBe(true);
  });

  it("marks ambiguous prices and pack quantities for confirmation", () => {
    expect(rows.find(row => row.name === "Mob Super 4T 20W50 Loose")?.priceMinor).toBeNull();
    expect(rows.find(row => row.name === "Mobil 1 0W20 5Lt")).toMatchObject({ quantity: null, availability: "confirm" });
    expect(rows.find(row => row.name === "Ultra 15W40 CI4 5Lt")).toMatchObject({ quantity: null, availability: "confirm" });
    expect(rows.find(row => row.quantity === "0")?.availability).toBe("unavailable");
  });

  it("combines name, category and availability filters and keeps unknown prices last in either sort", () => {
    const result = filterStockRows(rows, { ...emptyStockFilters, q: "Mobil", category: "Mobil", availability: "available", sort: "price-desc" });
    expect(result.length).toBeGreaterThan(0);
    expect(result.every(row => row.category === "Mobil" && row.availability === "available")).toBe(true);
    const sample: StockListRow[] = ["100", null, "500"].map((priceMinor, i) => ({ id: String(i), name: `Oil ${i}`, category: "Oil", brand: null, unit: "L", quantity: "1", priceMinor, availability: "available" }));
    expect(filterStockRows(sample, { ...emptyStockFilters, sort: "price-desc" }).map(row => row.priceMinor)).toEqual(["500", "100", null]);
    expect(filterStockRows(sample, { ...emptyStockFilters, sort: "price-asc" }).map(row => row.priceMinor)).toEqual(["100", "500", null]);
  });

  it("keeps exact filter identifiers distinct and round-trips share filters", () => {
    const result = filterStockRows(rows, { ...emptyStockFilters, q: "C-110" });
    expect(result.length).toBeGreaterThan(0);
    expect(result.every(row => !/C[- ]?1109/i.test(row.name))).toBe(true);
    const filters = { q: "10W-30", category: "VIC Filters", brand: "VIC", availability: "available", sort: "price-desc" };
    expect(Object.fromEntries(new URLSearchParams(stockListQuery(filters)))).toEqual(filters);
  });
});

describe("stock list customer interactions", () => {
  it("restores shared filters, clears an empty search, and prints all matching rows", () => {
    render(<StockList rows={rows} locale="en" initialFilters={{ ...emptyStockFilters, q: "not-a-real-product-xyz" }}/>);
    expect(screen.getByRole("heading", { name: "No products match your search." })).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole("button", { name: "Clear filters" })[0]);
    const region = screen.getByRole("region", { name: "Stock & prices" });
    expect(within(region).getAllByRole("row")).toHaveLength(51);
    expect(document.querySelectorAll(".stock-list-print-table tbody tr")).toHaveLength(369);
    fireEvent.change(screen.getByLabelText("Category"), { target: { value: "ABRO" } });
    expect(within(region).getAllByRole("row")).toHaveLength(15);
    expect(window.location.search).toContain("category=ABRO");
    expect(screen.queryByText(/Inventory report|dated report|not live stock/)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Refresh stock" }));
    expect(refresh).toHaveBeenCalled();
    const link = screen.getAllByRole("link", { name: /^Ask on WhatsApp:/ })[0];
    expect(link.getAttribute("href")).toContain("/api/contact/whatsapp?text=");
  }, 15000);

  it("copies a filtered link and provides a manual fallback when clipboard access fails", async () => {
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: vi.fn().mockRejectedValue(new Error("denied")) } });
    render(<StockList rows={rows} locale="en" initialFilters={{ ...emptyStockFilters, category: "ABRO" }}/>);
    fireEvent.click(screen.getByRole("button", { name: "Copy link" }));
    expect(await screen.findByDisplayValue(/category=ABRO/)).toBeInTheDocument();
    expect(screen.getByText("Copy the link below to share this view.")).toBeInTheDocument();
  });
});
