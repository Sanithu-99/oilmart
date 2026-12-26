import { z } from "zod";
import caltex from "../../../prisma/data/caltex-retail-price-list-2026-10-26.json";
import { parseCsvTable, PriceImportError } from "./price-import-rules";

export const catalogueHeader = "material_code,material_description,product_specification,pack_size,category,retail_price_lkr,source_date,prices_include_vat";
const rowSchema = z.object({
  materialCode: z.string().trim().min(1).max(100).regex(/^[A-Za-z0-9/ ._-]+$/),
  description: z.string().trim().min(1).max(240),
  specification: z.string().trim().max(8000),
  packSize: z.string().trim().min(1).max(100),
  category: z.string().trim().min(1).max(200),
  retailMinor: z.string().regex(/^\d{1,12}$/),
  sourceDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(value => {
    const date = new Date(`${value}T00:00:00Z`);
    return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
  }),
  pricesIncludeVat: z.boolean(),
});
export type CatalogueRow = z.infer<typeof rowSchema>;

export function preparedCaltexRows(): CatalogueRow[] {
  return caltex.items.map(item => ({ materialCode: item.materialCode, description: item.description, specification: item.productSpecification ?? "", packSize: item.packSize, category: item.applicationGroup, retailMinor: String(item.retailPriceMinor), sourceDate: caltex.source.effectiveDate, pricesIncludeVat: true }));
}
export function mappedCaltexSku(code: string) {
  return caltex.items.find(item => item.materialCode === code)?.matchedProductSku ?? null;
}
function amount(value: string) {
  if (!/^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{1,2})?$/.test(value)) throw new PriceImportError("Enter an ordinary retail LKR amount with at most two decimals.");
  const [whole, cents = ""] = value.replaceAll(",", "").split(".");
  return (BigInt(whole) * 100n + BigInt(cents.padEnd(2, "0"))).toString();
}
export function parseCatalogueCsv(input: string): CatalogueRow[] {
  const table = parseCsvTable(input);
  const rawHeader = table.findIndex(row => row.includes("Material Code") && row.includes("Material Description"));
  let rows: unknown[];
  if (rawHeader >= 0) {
    const header = table[rawHeader];
    if (header.filter(value => value === "Gross Retail Price Rs./Pack").length !== 1 || header.filter(value => value === "Material Code").length !== 1) throw new PriceImportError("Supplier CSV has ambiguous column headings.");
    const codeIndex = header.indexOf("Material Code"), retailIndex = header.indexOf("Gross Retail Price Rs./Pack"), specIndex = header.indexOf("Product Specification"), packIndex = header.indexOf("Pack Size");
    if (codeIndex < 1 || specIndex < 0 || packIndex < 0 || packIndex + 1 >= retailIndex) throw new PriceImportError("Supplier CSV must include specifications and both pack-size columns.");
    if (!table.slice(0, rawHeader).some(row => row.some(value => /Effective 26 Oct 2026.*inclusive of VAT/s.test(value)))) throw new PriceImportError("Use the normalized template for a different source date or tax treatment.");
    let category = "";
    rows = table.slice(rawHeader + 1).flatMap(cells => {
      if (cells.length !== header.length) throw new PriceImportError("Supplier CSV column count differs from its header.");
      if (cells[codeIndex - 1] && !cells[retailIndex]) { category = cells[codeIndex]; return []; }
      if (!cells[codeIndex]) return [];
      if (!cells[retailIndex]) throw new PriceImportError(`Missing retail price for ${cells[codeIndex]}.`);
      return [{ materialCode: cells[codeIndex], description: cells[header.indexOf("Material Description")], specification: cells[specIndex], packSize: `${cells[packIndex]} ${cells[packIndex + 1]}`.trim(), category, retailMinor: amount(cells[retailIndex]), sourceDate: "2026-10-26", pricesIncludeVat: true }];
    });
  } else {
    const header = table.shift()?.map(value => value.toLowerCase());
    const expected = catalogueHeader.split(",");
    if (!header || header.length !== expected.length || new Set(header).size !== header.length || expected.some(key => !header.includes(key))) throw new PriceImportError(`Use these columns: ${catalogueHeader}. Wholesale and cost columns are excluded.`);
    rows = table.map(cells => {
      if (cells.length !== header.length) throw new PriceImportError("CSV column count differs from its header.");
      const data = Object.fromEntries(header.map((key, index) => [key, cells[index]]));
      if (!["true", "false"].includes(data.prices_include_vat)) throw new PriceImportError("prices_include_vat must be true or false.");
      return { materialCode: data.material_code, description: data.material_description, specification: data.product_specification, packSize: data.pack_size, category: data.category, retailMinor: amount(data.retail_price_lkr), sourceDate: data.source_date, pricesIncludeVat: data.prices_include_vat === "true" };
    });
  }
  if (!rows.length || rows.length > 500) throw new PriceImportError("Include between 1 and 500 product rows.");
  const parsed = rows.map((row, index) => {
    const result = rowSchema.safeParse(row);
    if (!result.success) throw new PriceImportError(`Product row ${index + 1}: check code, description, specifications, pack, category, price and date.`);
    return result.data;
  });
  if (new Set(parsed.map(row => row.materialCode.toUpperCase())).size !== parsed.length) throw new PriceImportError("Duplicate material codes. Each pack must have its own exact code.");
  return parsed;
}

/** Deliberately whitelist the public fields; never spread supplier data into specs. */
export function catalogueSpecifications(row: CatalogueRow) {
  return { "Material code": row.materialCode, "Product specification": row.specification, "Pack size": row.packSize, "Price effective date": row.sourceDate, "VAT": row.pricesIncludeVat ? "Included in gross retail price" : "Not included in gross retail price" };
}
