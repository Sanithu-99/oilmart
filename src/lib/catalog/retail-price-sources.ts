import { productFamilyKey } from "./product-options";
import { supplierPriceForProduct, supplierRowsForProduct } from "./supplier-prices";

export type RetailReference = {retailPriceMinor:string;sourceDate:string;sourceKey:string;sourceReference:string;taxTreatment:string;aliases:string[]};
export { resolveSourceRetailPrice } from "./source-retail-prices";

export function exactRetailReference(brand:string|undefined,name:string):RetailReference|null {
  const source=supplierPriceForProduct(brand,name);
  if(source)return {retailPriceMinor:source.retailPriceMinor,sourceDate:source.sourceDate,sourceKey:source.sourceKey,sourceReference:`${source.brand} PRICE LIST 25 APRIL 2024.pdf, page ${source.page}, ${source.supplierPartNumber}${source.manufacturerPartNumber!==source.supplierPartNumber?` / ${source.manufacturerPartNumber}`:""}`,taxTreatment:"Not stated in supplied sheet; listed Price column retained.",aliases:source.aliases};
  const family=productFamilyKey(name).replace(/^castrol\s+/i,"").replace(/[^a-z0-9]/gi,"").toLowerCase();
  if(brand?.toLowerCase()==="castrol"&&family==="gtx20w50slcf"&&/\b4\s*l\b/i.test(name))return {retailPriceMinor:"1780000",sourceDate:"2026-08-13",sourceKey:"castrol-amw-2026-08-13",sourceReference:"User-supplied Associated Motorways Castrol retail list screenshot, 13 August 2026; GTX 20W-50 4L, RSP WV",taxTreatment:"RSP WV (VAT included), as identified in the supplied list.",aliases:["GTX 20W50 SLCF 4 L"]};
  return null;
}

export function explainRetailSourceMatch(brand:string|undefined,name:string) {
  const match=exactRetailReference(brand,name);
  if(match)return {status:"EXACT_REFERENCE" as const,reference:match,reason:"Exact brand and complete part/grade/pack identifier."};
  const candidates=supplierRowsForProduct(brand,name);
  if(candidates.length)return {status:"AMBIGUOUS" as const,reference:null,reason:`Identifier resolves to ${new Set(candidates.map(row=>row.retailPriceMinor)).size} different listed prices; no amount selected.`};
  return {status:"UNMATCHED" as const,reference:null,reason:"No exact supplied retail reference. Do not infer from a similar part, grade or pack."};
}
