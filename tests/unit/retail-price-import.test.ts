import { describe, expect, it } from "vitest";
import { buildPriceImportPlan, parseRetailCsv, priceImportVersionMaterial, type ImportProduct } from "@/features/admin/price-import-rules";
import { catalogueSearchScore } from "@/lib/catalog/part-number-search";
import { normalizePartNumber, partNumberTokens } from "@/lib/catalog/part-number-identifiers";
import { supplierPriceForProduct } from "@/lib/catalog/supplier-prices";
import { resolveSourceRetailPrice, sourceRetailReferenceForSku } from "@/lib/catalog/source-retail-prices";
import matches from "@/lib/catalog/supplier-retail-matches.json";
import aliases from "@/lib/catalog/supplier-part-aliases.json";

const product:ImportProduct={id:"p",sku:"OIL-1",name:"Oil",slug:"oil",standardPriceMinor:100000n,loyaltyPriceMinor:90000n,updatedAt:new Date("2026-11-27T12:00:00Z"),variants:[{id:"v",sku:"OIL-1-4L",priceOverrideMinor:150000n,loyaltyPriceMinor:140000n,updatedAt:new Date("2026-11-27T12:00:00Z")}]};
const vicSku=Object.entries(matches).find(([,entry])=>entry.sourceKey==="vic-2024-04-25"&&entry.aliases.includes("C-110"))![0];
const sakura=aliases.find(entry=>entry.brand==="Sakura"&&entry.aliases.includes("SC-110"))!;

describe("reviewed retail CSV import rules",()=>{
  it("parses quoted LKR commas and escaped source quotes exactly",()=>{
    const rows=parseRetailCsv('sku,retail_price_lkr,source_reference\r\nOIL-1,"1,240.50","Owner ""retail"" list"\r\n');
    expect(rows[0]!.retailMinor).toBe(124050n);expect(rows[0]!.sourceReference).toBe('Owner "retail" list');
  });
  it.each(["sku,retail_price_lkr,cost\nOIL-1,10,4","sku,retail_price_lkr\nOIL-1,1e4","sku,retail_price_lkr\nOIL-1,-1","sku,retail_price_lkr\nOIL-1,1.001","sku,retail_price_lkr\nOIL-1,1\nOIL-1,2","sku,retail_price_lkr\nOIL-1,\"20"])("rejects unsafe or ambiguous CSV %s",csv=>expect(()=>parseRetailCsv(csv)).toThrow());
  it("distinguishes preserved loyalty from explicitly clearing it",()=>{
    expect(parseRetailCsv('sku,retail_price_lkr,loyalty_price_lkr\nOIL-1,1200,')[0]!.loyaltyMinor).toBeUndefined();
    expect(parseRetailCsv('sku,retail_price_lkr,loyalty_price_lkr\nOIL-1,1200,CLEAR')[0]!.loyaltyMinor).toBeNull();
  });
  it("previews preserved variant overrides and requires explicit variant targets",()=>{
    const plan=buildPriceImportPlan(parseRetailCsv('sku,retail_price_lkr\nOIL-1,1200'),[product]);
    expect(plan[0]).toMatchObject({variantId:null,afterRetailMinor:"120000",preservedVariantOverrides:1,afterLoyaltyMinor:"90000",loyaltyChanged:false});
    expect(()=>buildPriceImportPlan(parseRetailCsv('sku,variant_sku,retail_price_lkr\nOIL-1,WRONG,1200'),[product])).toThrow("does not belong");
  });
  it("rejects inherited loyalty that would exceed a projected product or variant price",()=>{
    expect(()=>buildPriceImportPlan(parseRetailCsv('sku,retail_price_lkr\nOIL-1,800'),[product])).toThrow("loyalty");
    expect(()=>buildPriceImportPlan(parseRetailCsv('sku,variant_sku,retail_price_lkr\nOIL-1,OIL-1-4L,1300'),[product])).toThrow("loyalty");
  });
  it("includes variant versions in the stale-preview material",()=>{
    expect(priceImportVersionMaterial([product])).not.toEqual(priceImportVersionMaterial([{...product,variants:[{...product.variants[0]!,updatedAt:new Date("2026-11-27T12:01:00Z")}]}]));
  });
});

describe("exact source identifiers and authoritative retail prices",()=>{
  it("matches supplier and manufacturer Sakura aliases without cross-brand guessing",()=>{
    expect(supplierPriceForProduct("VIC","VIC C-110")?.retailPriceMinor).toBe("187000");
    expect(supplierPriceForProduct("Sakura","C110 — Toyota")?.retailPriceMinor).toBe("124000");
    expect(supplierPriceForProduct("Fuji","C110")).toBeNull();
  });
  it("does not confuse full suffixes or longer identifiers",()=>{
    expect(normalizePartNumber("C-1111-1")).toBe("C1111-1");
    expect(normalizePartNumber("C-1111-1")).not.toBe(normalizePartNumber("C-11111"));
    expect(catalogueSearchScore("C-110",{sku:"unknown",name:"VIC C-1100",brand:"VIC"})).toBe(-1);
    expect(catalogueSearchScore("C-1111-1",{sku:"unknown",name:"C-1111",brand:"Sakura"})).toBe(-1);
  });
  it.each(["SFO-1670","SFF-0167","SFA-0434P","SFH-1234","SFS-0118","SFR-4130FW","SF-1911-30"])("preserves complete manufacturer prefix/suffix %s",part=>{
    expect(partNumberTokens(part)[0]?.normalized).toBe(normalizePartNumber(part));
    expect(catalogueSearchScore(part,{sku:"new",name:part,brand:"Sakura"})).toBe(1);
  });
  it("finds the actual stocked legacy Sakura code from its manufacturer identifier",()=>{
    expect(catalogueSearchScore("C-1132",{sku:sakura.sku,name:"C110 — Toyota",brand:"Sakura"})).toBe(2);
    expect(catalogueSearchScore("C-11320",{sku:sakura.sku,name:"C110 — Toyota",brand:"Sakura"})).toBe(-1);
  });
  it("applies the exact dated SKU reference only when no owner price exists",()=>{
    expect(resolveSourceRetailPrice({sku:vicSku,standardPriceMinor:0n},null,"Default").priceMinor).toBe(187000n);
    expect(sourceRetailReferenceForSku(vicSku)?.sourceDate).toBe("2024-04-25");
    expect(resolveSourceRetailPrice({sku:vicSku,standardPriceMinor:200000n},null,"Default").priceMinor).toBe(200000n);
    expect(resolveSourceRetailPrice({sku:vicSku,standardPriceMinor:0n},250000n,"Default").priceMinor).toBe(250000n);
    expect(resolveSourceRetailPrice({sku:vicSku,standardPriceMinor:0n},0n,"Default").priceMinor).toBe(0n);
    expect(resolveSourceRetailPrice({sku:vicSku,standardPriceMinor:0n},null,"2-pack").priceMinor).toBe(0n);
    expect(resolveSourceRetailPrice({sku:"unknown",standardPriceMinor:0n},null,"Default").priceMinor).toBe(0n);
  });
});
