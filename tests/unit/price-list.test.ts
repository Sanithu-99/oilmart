import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { displayName, guessCategory, listSku, matchProducts, packSize, parsePriceList } from "@/lib/catalog/price-list";

const mobil = readFileSync("tests/fixtures/mobil-price-list-2026-05-08.csv", "utf8");
const parse = (text: string, brand = "Test") => parsePriceList(text, { brand, pricesIncludeVat: false });

describe("brand price lists", () => {
  it("reads the Mobil layout: 83 packs, group titles and VAT from the heading", () => {
    const { rows, sections } = parse(mobil, "Mobil");
    expect(rows).toHaveLength(83);
    expect(sections).toHaveLength(7);
    expect(rows.every((row) => row.priceMinor && row.pricesIncludeVat && guessCategory(row))).toBe(true);
    expect(rows[2]).toMatchObject({ section: "FULLY SYNTHETIC", pack: "208 L", priceMinor: "149250000", details: { "API grade": "SQ/CF/ACEA A3/B4", "SAE grade": "0W-40", "Engine type": "Petrol/Diesel" } });
    expect(displayName(rows[2]!)).toBe("Mobil 1 0W-40 (208 L)");
  });
  it("reads the Caltex layout with a separate unit column and never keeps wholesale prices", () => {
    const { rows, ignoredColumns } = parse(',"Price List\nEffective 26 Oct 2026",,,,,,\n,Material Code,Material Description,Product Specification,Pack Size,,Gross Wholesale Price Rs./Pack,Gross Retail Price Rs./Pack\n1,Caltex - Engine Oils,,,,,,\n,500002LPL,Oil 4L,"API SP\nACEA C3",4,Ltr.,999999,"26,500.00"', "Caltex");
    expect(rows).toEqual([expect.objectContaining({ code: "500002LPL", section: "Caltex - Engine Oils", pack: "4 L", priceMinor: "2650000", details: { "Product specification": "API SP ACEA C3" } })]);
    expect(ignoredColumns).toEqual(["Gross Wholesale Price Rs./Pack"]);
    expect(JSON.stringify(rows)).not.toContain("999999");
    expect(listSku(rows[0]!)).toBe("CALTEX-500002LPL");
  });
  it("needs only a product name and keeps unknown columns", () => {
    expect(parse("Product\nWiper blade\nHorn").rows.map((row) => [row.name, row.priceMinor])).toEqual([["Wiper blade", null], ["Horn", null]]);
    expect(parse("Item\tBrand\tThread size\tMRP\tDealer price\nFilter A\tSakura\tM20\t1500\t900", "").rows[0]).toMatchObject({ brand: "Sakura", priceMinor: "150000", details: { "Thread size": "M20" } });
  });
  it("reads part lists with no name column, main groups and repeated parts", () => {
    const { rows } = parse("PART NO,VEHICLE APPLICATIONS,Price\nOIL FILTERS,,\nTOYOTA,,\nC-101,Hiace,\"2,370\"\nMAZDA,,\nC-307,Familia,1870\nISUZU,,\nC-307,Fargo,1870\nC-208,,-\nF-244,Navara,\nAIR FILTERS TOYOTA,,\nA-108,Crown,3325\nNISSAN,,\nA-206AV,Pickup,3115", "VIC");
    expect(rows.map((row) => [displayName(row), row.priceMinor])).toEqual([["VIC C-101 Oil Filter", "237000"], ["VIC C-307 Oil Filter", "187000"], ["VIC C-208 Oil Filter", null], ["VIC F-244 Oil Filter", null], ["VIC A-108 Air Filter", "332500"], ["VIC A-206AV Air Filter", "311500"]]);
    expect(rows[1]!.details).toEqual({ "VEHICLE APPLICATIONS": "Familia; Fargo" });
    expect(rows.every((row) => guessCategory(row) === "filters")).toBe(true);
    const found = matchProducts(rows, [{ id: "own", sku: "INV-9", name: "VIC C101 — Toyota", brand: "VIC", priceMinor: "239000", listKeys: [] }]);
    expect([...found]).toEqual([["vic|c-101", { productId: "own", certain: true }]]);
    expect(() => parse("Part No,Price\nC-1,100\nC-1,200")).toThrow("same product");
  });
  it("explains what is wrong instead of guessing", () => {
    expect(() => parse("a,b\n1,2")).toThrow("column headings");
    expect(() => parse("Product,Price\nOil,12O0")).toThrow("Row 2 (Oil)");
    expect(() => parse("Product,Price\nOil,100\nOil,200")).toThrow("same product");
    expect(() => parse("Product\nOil", "")).toThrow("no brand");
    expect(() => parse("Product,Price\n,100")).toThrow("no product name");
  });
  it("suggests renamed products by pack, grade and price, but never across grades or sizes", () => {
    const { rows } = parse(mobil, "Mobil");
    const product = (id: string, name: string, price: number) => ({ id, sku: id, name, brand: "Mobil", priceMinor: String(price * 100), listKeys: [] });
    const found = matchProducts(rows, [product("mx", "Mobil Delvac MX 15W40 5 L", 22850), product("moto", "Mobil Super 4T 20W50 1 L", 2500), product("grease", "Mobil grease XHP 222 390g", 3820), product("loose", "Mobil Super 4T 20W50 (loose oil per litre)", 2320), product("five", "Mobil 1 0W20 5 L", 45000), product("atf", "Mobil Dexron VI ATF 1 L", 5750)]);
    const names = Object.fromEntries([...found].map(([key, match]) => [match.productId, [displayName(rows.find((row) => key === `mobil|${row.key}`)!), match.certain]]));
    expect(names).toEqual({ mx: ["Mobil Delvac Modern 15W40 Super Defense (5 L)", false], moto: ["Mobil Super Moto 20W-50 (1 L)", false], grease: ["Mobil Grease XHP222 (0.4 kg)", false], atf: ["Mobil Dexron VI ATF (1 L)", true] });
    expect(packSize("0.5 Ltr")).toBe(packSize("500ml"));
  });
});
