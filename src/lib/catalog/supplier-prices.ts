import sourceData from "./supplier-price-data.json";
import { normalizePartNumber, productPartNumbers } from "./part-number-identifiers";
export { normalizePartNumber, productPartNumbers, supplierSearchAliases } from "./part-number-identifiers";

export type SupplierPriceRow = {
  sourceKey: string; brand: string; supplierPartNumber: string; manufacturerPartNumber: string;
  aliases: string[]; retailPriceMinor: string; currency: string; sourceDate: string; page: number;
};
export type SupplierPriceSource = {key:string;brand:string;filename:string;effectiveDate:string;pageCount:number;priceColumn:string;taxTreatment:string;rows:SupplierPriceRow[]};
export const supplierPriceSources = sourceData as SupplierPriceSource[];

export function supplierRowsForProduct(brand:string|undefined,name:string,sourceKey?:string) {
  if (!brand) return [];
  const parts=productPartNumbers(name);
  if (!parts.length) return [];
  return supplierPriceSources
    .filter(source=>source.brand.toLowerCase()===brand.toLowerCase()&&(!sourceKey||source.key===sourceKey))
    .flatMap(source=>source.rows)
    .filter(row=>row.aliases.some(alias=>parts.includes(normalizePartNumber(alias))));
}

export function supplierPriceForProduct(brand:string|undefined,name:string,sourceKey?:string) {
  const rows=supplierRowsForProduct(brand,name,sourceKey);
  const prices=new Set(rows.map(row=>row.retailPriceMinor));
  // Combined or ambiguous inventory identifiers never receive a guessed amount.
  return prices.size===1?rows[0]??null:null;
}
