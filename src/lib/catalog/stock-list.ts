import { catalogueSearchScore } from "./part-number-search";

export type StockListRow = {
  id: string;
  itemCode?: string | null;
  name: string;
  category: string;
  brand: string | null;
  quantity: string | null;
  unit: string;
  priceMinor: string | null;
  availability: "available" | "unavailable" | "confirm";
  materialCode?: string | null;
  materialDescription?: string | null;
  sourceCategory?: string | null;
  specification?: string | null;
  packSize?: string | null;
  sourceRetailMinor?: string | null;
  effectiveDate?: string | null;
  pricesIncludeVat?: boolean | null;
};

export type StockListFilters = { q: string; category: string; brand: string; availability: string; sort: string };
export const emptyStockFilters: StockListFilters = { q: "", category: "", brand: "", availability: "", sort: "name" };

/** Public fields only: never serialize source notes or the original report text. */
export function publicStockRow(row: {
  sourceKey: string; publicName: string; sourceCategory: string; brand: string | null;
  quantity: string; unit: string; priceMinor: string; flags: string[];
}): StockListRow | null {
  if (row.flags.includes("NON_RETAIL_REVIEW")) return null;
  const units: Record<string, string> = { "pcs.": "pcs", Botls: "bottles", Tub: "tubes", Lt: "L", Ltr: "L", can: "cans", Tin: "tins", Drum: "drums", packs: "packs", ml: "ml", kg: "kg" };
  const quantityKnown = Boolean(row.unit) && !row.flags.some(flag => ["INVALID_DECIMAL", "PACK_UNIT_MISMATCH", "FRACTIONAL_PACKAGED_STOCK"].includes(flag));
  const priceKnown = BigInt(row.priceMinor) > 0n && !row.flags.some(flag => ["INVALID_DECIMAL", "LOOSE_PRICE_REVIEW", "INTERNAL_PRICE_OR_PURCHASING_NOTE"].includes(flag));
  const quantity = Number(row.quantity);
  return {
    id: row.sourceKey,
    name: row.publicName.split("--")[0].trim(),
    category: /^\d+$/.test(row.sourceCategory) ? "Caltex" : row.sourceCategory,
    brand: row.brand,
    quantity: quantityKnown ? row.quantity : null,
    unit: units[row.unit] ?? row.unit,
    priceMinor: priceKnown ? row.priceMinor : null,
    availability: !quantityKnown ? "confirm" : quantity <= 0 ? "unavailable" : "available",
  };
}

export function filterStockRows(rows: readonly StockListRow[], filters: StockListFilters) {
  return rows.map(row => ({ row, score: catalogueSearchScore(filters.q, {
    name: row.name, sku: row.materialCode ?? row.id, itemCode: row.itemCode, brand: row.brand,
    searchText: `${row.name} ${row.itemCode ?? ""} ${row.id} ${row.category} ${row.brand ?? ""} ${row.materialDescription ?? ""} ${row.materialCode ?? ""} ${row.specification ?? ""} ${row.packSize ?? ""}`,
  }) })).filter(({ row, score }) => score >= 0
    && (!filters.category || row.category === filters.category)
    && (!filters.brand || row.brand === filters.brand)
    && (!filters.availability || row.availability === filters.availability))
    .sort((a, b) => {
      if (filters.sort === "price-asc" || filters.sort === "price-desc") {
        // Unconfirmed prices always follow real prices in both directions.
        if (a.row.priceMinor === null) return b.row.priceMinor === null ? a.row.name.localeCompare(b.row.name) : 1;
        if (b.row.priceMinor === null) return -1;
        const left = BigInt(a.row.priceMinor), right = BigInt(b.row.priceMinor);
        const order = left < right ? -1 : left > right ? 1 : 0;
        if (order) return filters.sort === "price-desc" ? -order : order;
      }
      return (filters.q.trim() ? a.score - b.score : 0) || a.row.name.localeCompare(b.row.name) || a.row.id.localeCompare(b.row.id);
    }).map(({ row }) => row);
}

export function stockListQuery(filters: StockListFilters) {
  const query = new URLSearchParams();
  if (filters.q.trim()) query.set("q", filters.q.trim());
  if (filters.category) query.set("category", filters.category);
  if (filters.brand) query.set("brand", filters.brand);
  if (filters.availability) query.set("availability", filters.availability);
  if (filters.sort !== "name") query.set("sort", filters.sort);
  return query.toString();
}
