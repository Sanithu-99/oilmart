import { partNumberTokens, productPartNumbers, supplierSearchAliases } from "./part-number-identifiers";

import { parseItemCode } from "./item-code";

type SearchProduct = {name:string;sku:string;itemCode?:string|null;brand?:string|{name:string}|null;searchText?:string};
const normalize=(value:string)=>value.toLowerCase().replace(/[^a-z0-9]+/g," ").trim();

/** -1 means excluded. Smaller nonnegative scores rank exact identifiers first. */
export function catalogueSearchScore(query:string,product:SearchProduct) {
  const trimmed=query.trim();
  if (!trimmed) return 3;
  if (trimmed.toLowerCase()===product.sku.toLowerCase()) return 0;
  if (product.itemCode && parseItemCode(trimmed)===product.itemCode) return 0;
  const brand=typeof product.brand==="string"?product.brand:product.brand?.name;
  const partTokens=partNumberTokens(trimmed);
  const haystack=normalize(product.searchText??`${product.name} ${product.sku} ${brand??""}`);
  if (!partTokens.length) return normalize(trimmed).split(" ").every(token=>haystack.includes(token))?3:-1;
  const own=productPartNumbers(product.name);
  const aliases=supplierSearchAliases(brand,product.name,product.sku);
  if (!partTokens.every(token=>aliases.includes(token.normalized))) return -1;
  let context=trimmed;
  for (const raw of new Set(partTokens.map(token=>token.raw))) context=context.replace(raw, " ");
  if (!normalize(context).split(" ").filter(Boolean).every(token=>haystack.includes(token))) return -1;
  return partTokens.every(token=>own.includes(token.normalized))?1:2;
}
