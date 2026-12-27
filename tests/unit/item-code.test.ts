import { readdir, readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { describe, expect, it } from "vitest";
import { parseItemCode, withItemCode } from "@/lib/catalog/item-code";
import { catalogueSearchScore } from "@/lib/catalog/part-number-search";
import { publicRetailPrice, showsPrice, withoutPriceDetails } from "@/lib/catalog/public-price";

describe("shop item codes", () => {
  it("accepts the ways a customer writes a code", () => {
    for (const text of ["royal001", "Royal 001", "ROYAL-001", " royal001 "]) expect(parseItemCode(text)).toBe("ROYAL001");
    expect(parseItemCode("vic1012")).toBe("VIC1012");
  });
  it("does not mistake ordinary searches for a code", () => {
    for (const text of ["Mobil 1", "10W-30", "C-110", "royal", "", "Dot 4"]) expect(parseItemCode(text)).toBeNull();
  });
  it("ranks the exact code first in search", () => {
    const product = { name: "Royal Bolt SN 15W-40 (1 L)", sku: "ROYAL-SUPER-LB001", itemCode: "ROYAL001", brand: "Royal Super" };
    expect(catalogueSearchScore("royal 001", product)).toBe(0);
    expect(catalogueSearchScore("royal002", product)).toBe(-1);
    expect(withItemCode("Oil", "ROYAL001")).toBe("[ROYAL001] Oil");
  });
});

describe("prices shown to customers", () => {
  const item = { sku: "X", name: "Oil 1 L", standardPriceMinor: 500n };
  it("shows prices only for switched-on brands and Lockheed", () => {
    expect(publicRetailPrice({ ...item, brand: { showPrices: true } }).priceMinor).toBe(500n);
    expect(publicRetailPrice({ ...item, brand: { showPrices: false } }, 900n).priceMinor).toBe(0n);
    expect(publicRetailPrice({ ...item, brand: null }).priceMinor).toBe(0n);
    expect(showsPrice({ name: "Brake Fluid DOT3 250 ml Lockheed", brand: { showPrices: false } })).toBe(true);
  });
  it("removes price facts from public specifications", () => {
    expect(withoutPriceDetails({ "SAE grade": "10W-30", VAT: "Included", "Price effective date": "2026", "Retail price includes VAT": true })).toEqual({ "SAE grade": "10W-30" });
  });
});

describe("item code database rules", () => {
  it("numbers existing products and continues for new ones", async () => {
    const db = await PGlite.create(), folder = "prisma/migrations", latest = "20261227200000_item_codes_and_brand_prices";
    const names = (await readdir(folder, { withFileTypes: true })).filter((entry) => entry.isDirectory()).map((entry) => entry.name).sort();
    const run = async (name: string) => db.exec(await readFile(`${folder}/${name}/migration.sql`, "utf8"));
    for (const name of names.filter((name) => name < latest)) await run(name);
    const add = (id: string, name: string, brand: string | null) => db.query(`INSERT INTO "Product" (id,sku,slug,name,"categoryId","brandId","standardPriceMinor",status,"updatedAt") VALUES ($1,$1,$1,$2,'c',$3,1,'ACTIVE',now()) RETURNING "itemCode"`, [id, name, brand]);
    await db.exec(`INSERT INTO "Category" (id,slug,name,"updatedAt") VALUES ('c','c','C',now()); INSERT INTO "Brand" (id,slug,name,"updatedAt") VALUES ('r','royal-super','Royal Super',now()),('v','vic','VIC',now()),('p1','petromin','Petromin',now()),('p2','petrons','Petrons',now())`);
    for (const [id, name, brand] of [["a", "Oil 10 L", "r"], ["b", "Oil 2 L", "r"], ["d", "C-110", "v"], ["e", "Super Glue", null], ["f", "Oil", "p1"], ["g", "Grease", "p2"]] as const) await db.query(`INSERT INTO "Product" (id,sku,slug,name,"categoryId","brandId","standardPriceMinor",status,"updatedAt") VALUES ($1,$1,$1,$2,'c',$3,1,'ACTIVE',now())`, [id, name, brand]);
    await run(latest);
    const codes = Object.fromEntries((await db.query<{ id: string; itemCode: string }>(`SELECT id,"itemCode" FROM "Product"`)).rows.map((row) => [row.id, row.itemCode]));
    expect(codes).toEqual({ b: "ROYAL001", a: "ROYAL002", d: "VIC001", e: "ITEM001", f: "PETRO001", g: "PTRNS001" });
    expect((await db.query<{ slug: string }>(`SELECT slug FROM "Brand" WHERE "showPrices"`)).rows).toEqual([{ slug: "vic" }]);
    expect((await add("h", "New oil", "r")).rows).toEqual([{ itemCode: "ROYAL003" }]);
    await db.query(`DELETE FROM "Product" WHERE id='h'`);
    expect((await add("i", "Newer oil", "r")).rows).toEqual([{ itemCode: "ROYAL004" }]);
    await db.exec(`INSERT INTO "Brand" (id,slug,name,"updatedAt") VALUES ('p3','petro','Petro',now()),('n','3-7','37',now())`);
    expect((await add("j", "X", "p3")).rows).toEqual([{ itemCode: "PETROX001" }]);
    expect((await add("k", "Y", "n")).rows).toEqual([{ itemCode: "BRAND001" }]);
    await db.exec(`UPDATE "ItemCodeSeries" SET "lastNumber"=999 WHERE prefix='VIC'`);
    expect((await add("l", "Z", "v")).rows).toEqual([{ itemCode: "VIC1000" }]);
    await db.exec(`INSERT INTO "Product" (id,sku,slug,name,"categoryId","brandId","standardPriceMinor","updatedAt") SELECT 'm'||n,'m'||n,'m'||n,'M','c','r',1,now() FROM generate_series(1,20) n`);
    expect((await db.query<{ n: number }>(`SELECT count(DISTINCT "itemCode")::int n FROM "Product" WHERE id LIKE 'm%'`)).rows[0]!.n).toBe(20);
    await db.close();
  }, 60_000);
});
