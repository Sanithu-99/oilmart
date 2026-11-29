import matches from "./supplier-retail-matches.json";

export type SourceRetailReference={retailPriceMinor:string;sourceDate:string;sourceKey:string;sourceReference:string;taxTreatment:string;aliases:string[];packLabel:string|null};
const referenceBySku=matches as Record<string,SourceRetailReference>;
export function sourceRetailReferenceForSku(sku:string){return Object.hasOwn(referenceBySku,sku)?referenceBySku[sku]!:null;}

/** Only exact reviewed inventory SKUs receive a dated reference price. Owner prices win. */
export function resolveSourceRetailPrice(product:{sku:string;standardPriceMinor:bigint},variantPriceOverrideMinor?:bigint|null,variantName?:string) {
  if(variantPriceOverrideMinor!==undefined&&variantPriceOverrideMinor!==null)return {priceMinor:variantPriceOverrideMinor,reference:null};
  if(product.standardPriceMinor!==0n)return {priceMinor:product.standardPriceMinor,reference:null};
  const reference=sourceRetailReferenceForSku(product.sku);
  if(!reference)return {priceMinor:0n,reference:null};
  if(variantName!==undefined&&!/^(?:default|standard|single|unit|each)$/i.test(variantName.trim())){
    const normalizePack=(value:string)=>value.toLowerCase().replace(/\s+/g,"").replace(/litres?|liters?|lt/g,"l");
    if(!reference.packLabel||normalizePack(variantName)!==normalizePack(reference.packLabel))return {priceMinor:0n,reference:null};
  }
  return {priceMinor:BigInt(reference.retailPriceMinor),reference};
}
