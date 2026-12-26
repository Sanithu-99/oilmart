import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { catalogueSpecifications, parseCatalogueCsv, preparedCaltexRows } from "@/features/admin/catalogue-import-rules";
import { publicSpecifications } from "@/lib/catalog/product-options";
import { catalogueDetails } from "@/lib/catalog/catalogue-details";

describe("complete Caltex public catalogue", () => {
  it("retains all 205 exact packs, including the PDF-only final page", () => {
    const rows = preparedCaltexRows();
    expect(rows).toHaveLength(205);
    expect(new Set(rows.map(row => row.materialCode)).size).toBe(205);
    expect(rows.find(row => row.materialCode === "579162PBE")).toMatchObject({ retailMinor: "150000", sourceDate: "2026-10-26", pricesIncludeVat: true });
    expect(rows.find(row => row.materialCode === "510880RRF")).toBeTruthy();
    expect(rows.find(row => row.materialCode === "500676XGE/20")).toBeTruthy();
    expect(rows.find(row => row.materialCode === "500291LXL/1")?.specification).toContain("GF-7B");
    expect(rows.find(row => row.materialCode === "520210DBE")?.specification).toContain("Bosch Rexroth");
  });
  it("round-trips the entire downloadable CSV without wholesale data", () => {
    const csv = readFileSync("public/templates/caltex-catalogue-2026-10-26.csv", "utf8");
    expect(parseCatalogueCsv(csv)).toEqual(preparedCaltexRows());
    expect(csv.toLowerCase()).not.toContain("wholesale");
    expect(csv).not.toContain("\ufffd");
  });
  it("accepts the original supplier layout and ignores wholesale values", () => {
    const csv = ',"Price List\nEffective 26 Oct 2026 (Prices are inclusive of VAT)",,,,,,\n,Material Code,Material Description,Product Specification,Pack Size,,Gross Wholesale Price Rs./Pack,Gross Retail Price Rs./Pack\n1,Caltex - Engine Oils,,,,,,\n,500002LPL,Oil 4L,"API SP\nACEA C3",4,Ltr.,999999,"26,500.00"';
    const rows = parseCatalogueCsv(csv);
    expect(rows[0]).toMatchObject({ materialCode: "500002LPL", specification: "API SP\nACEA C3", packSize: "4 Ltr.", retailMinor: "2650000", pricesIncludeVat: true });
    expect(JSON.stringify(rows)).not.toContain("999999");
    expect(() => parseCatalogueCsv(csv.replace('"26,500.00"', ""))).toThrow("Missing retail");
  });
  it("rejects duplicate targets, invalid dates and extra cost columns", () => {
    const csv = readFileSync("public/templates/caltex-catalogue-2026-10-26.csv", "utf8");
    expect(() => parseCatalogueCsv(csv.replaceAll("2026-10-26", "2026-02-30"))).toThrow("date");
    expect(() => parseCatalogueCsv(csv + csv.split(/\r?\n/)[1] + "\n")).toThrow("Duplicate");
    expect(() => parseCatalogueCsv(csv.replace("material_code,", "cost,material_code,"))).toThrow("excluded");
  });
  it("shows the requested public fields while hiding internal and wholesale fields", () => {
    const specs = catalogueSpecifications(preparedCaltexRows()[0]);
    const publicFields = Object.fromEntries(publicSpecifications({ ...specs, "Wholesale price": "999", "Cost": "100", "Warehouse notes": "private" }));
    expect(publicFields).toHaveProperty("Material code", "500002LPL");
    expect(publicFields).toHaveProperty("Product specification");
    expect(publicFields).not.toHaveProperty("Wholesale price");
    expect(publicFields).not.toHaveProperty("Cost");
    expect(catalogueDetails(specs)).toMatchObject({ materialCode: "500002LPL", packSize: "4 L", pricesIncludeVat: true });
  });
});
