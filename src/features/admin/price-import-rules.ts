export class PriceImportError extends Error {}
export type RetailCsvRow = {sku:string;variantSku:string;retailMinor:bigint;loyaltyMinor:bigint|null|undefined;sourceDate:string;sourceReference:string;line:number};
export type ImportVariant = {id:string;sku:string;priceOverrideMinor:bigint|null;loyaltyPriceMinor:bigint|null;updatedAt:Date};
export type ImportProduct = {id:string;sku:string;name:string;slug:string;standardPriceMinor:bigint;loyaltyPriceMinor:bigint|null;updatedAt:Date;variants:ImportVariant[]};
export type ImportPlanRow = {productId:string;variantId:string|null;sku:string;variantSku:string;name:string;beforeRetailMinor:string;afterRetailMinor:string;beforeLoyaltyMinor:string|null;afterLoyaltyMinor:string|null;loyaltyChanged:boolean;preservedVariantOverrides:number;sourceDate:string;sourceReference:string};
export const retailCsvHeader="sku,variant_sku,retail_price_lkr,loyalty_price_lkr,source_date,source_reference";

export function csvCell(value:unknown) {
  const text=String(value??"");
  // Spreadsheet formula protection also applies to data exported from product names/SKUs.
  const safe=/^[=+@\-\t\r]/.test(text)?`'${text}`:text;
  return `"${safe.replaceAll('"','""')}"`;
}
export function lkrText(minor:bigint) { return `${minor/100n}.${(minor%100n).toString().padStart(2,"0")}`; }
function money(value:string,line:number) {
  if(!/^(?:0|[1-9]\d*|[1-9]\d{0,2}(?:,\d{3})+)(?:\.\d{1,2})?$/.test(value)) throw new PriceImportError(`Row ${line}: enter an ordinary LKR amount with at most two decimals.`);
  const [whole,cents=""]=value.replaceAll(",","").split(".");
  const amount=BigInt(whole!)*100n+BigInt(cents.padEnd(2,"0"));
  if(amount>100000000000n)throw new PriceImportError(`Row ${line}: retail amount is too large.`);
  return amount;
}

/** RFC4180-style quoted fields, including escaped quotes and embedded newlines. */
export function parseCsvTable(input:string):string[][] {
  if(input.length>250000)throw new PriceImportError("CSV must be at most 250,000 characters.");
  const csv=input.replace(/^\uFEFF/,"");
  const table:string[][]=[];let row:string[]=[],value="",quoted=false,closed=false;
  for(let index=0;index<=csv.length;index++){
    const char=csv[index];
    if(quoted){if(char===undefined)throw new PriceImportError("CSV has an unclosed quoted field.");if(char==='"'){if(csv[index+1]==='"'){value+='"';index++;}else{quoted=false;closed=true;}}else value+=char;continue;}
    if(char==='"'){if(value.trim()||closed)throw new PriceImportError("CSV contains a misplaced quote.");value="";quoted=true;continue;}
    if(char===","||char==="\n"||char==="\r"||char===undefined){row.push(value.trim());value="";closed=false;if(char!==","){if(row.some(cell=>cell!==""))table.push(row);row=[];if(char==="\r"&&csv[index+1]==="\n")index++;}continue;}
    if(closed&&!/\s/.test(char))throw new PriceImportError("CSV has text after a closing quote.");
    value+=char;
  }
  return table;
}

export function parseRetailCsv(input:string):RetailCsvRow[] {
  const table=parseCsvTable(input);
  const header=table.shift()?.map(cell=>cell.toLowerCase().replace(/\s+/g,"_"));
  const allowed=retailCsvHeader.split(",");
  if(!header||!header.includes("sku")||!header.includes("retail_price_lkr")||new Set(header).size!==header.length||header.some(key=>!allowed.includes(key)))throw new PriceImportError(`Use only these columns: ${retailCsvHeader}. SKU and retail_price_lkr are required; costs and wholesale columns are not accepted.`);
  if(!table.length||table.length>500)throw new PriceImportError("Include between 1 and 500 data rows.");
  const targets=new Set<string>();
  return table.map((cells,index)=>{
    const line=index+2;
    if(cells.length!==header.length)throw new PriceImportError(`Row ${line}: column count differs from the header.`);
    const record=Object.fromEntries(header.map((key,column)=>[key,cells[column]??""]));
    const sku=record.sku!,variantSku=record.variant_sku??"";
    if(!sku||sku.length>100||variantSku.length>100||/[\r\n\x00]/.test(sku+variantSku))throw new PriceImportError(`Row ${line}: enter an exact product SKU and optional variant SKU.`);
    const target=`${sku.toUpperCase()}|${variantSku.toUpperCase()}`;
    if(targets.has(target))throw new PriceImportError(`Row ${line}: duplicate product/variant target.`);targets.add(target);
    const loyalty=record.loyalty_price_lkr??"";
    const sourceDate=record.source_date??"",sourceReference=record.source_reference??"";
    if(sourceDate&&(!/^\d{4}-\d{2}-\d{2}$/.test(sourceDate)||!Number.isFinite(new Date(`${sourceDate}T00:00:00Z`).getTime())||new Date(`${sourceDate}T00:00:00Z`).toISOString().slice(0,10)!==sourceDate))throw new PriceImportError(`Row ${line}: source_date must be a real YYYY-MM-DD date.`);
    if(sourceReference.length>240||/[\r\n\x00]/.test(sourceReference))throw new PriceImportError(`Row ${line}: source_reference must be a single line up to 240 characters.`);
    return {sku,variantSku,retailMinor:money(record.retail_price_lkr!,line),loyaltyMinor:!loyalty?undefined:loyalty.toUpperCase()==="CLEAR"?null:money(loyalty,line),sourceDate,sourceReference,line};
  });
}

export function buildPriceImportPlan(rows:RetailCsvRow[],products:ImportProduct[]):ImportPlanRow[] {
  const bySku=new Map(products.map(product=>[product.sku,product]));
  const plans=rows.map(row=>{
    const product=bySku.get(row.sku);
    if(!product)throw new PriceImportError(`Row ${row.line}: product SKU ${row.sku} was not found. Names and partial SKUs are not used for imports.`);
    const variant=row.variantSku?product.variants.find(item=>item.sku===row.variantSku):null;
    if(row.variantSku&&!variant)throw new PriceImportError(`Row ${row.line}: variant SKU does not belong to this product.`);
    const beforeRetail=variant?.priceOverrideMinor??product.standardPriceMinor;
    const beforeLoyalty=variant?variant.loyaltyPriceMinor:product.loyaltyPriceMinor;
    return {productId:product.id,variantId:variant?.id??null,sku:product.sku,variantSku:variant?.sku??"",name:product.name,beforeRetailMinor:beforeRetail.toString(),afterRetailMinor:row.retailMinor.toString(),beforeLoyaltyMinor:beforeLoyalty?.toString()??null,afterLoyaltyMinor:row.loyaltyMinor===undefined?beforeLoyalty?.toString()??null:row.loyaltyMinor?.toString()??null,loyaltyChanged:row.loyaltyMinor!==undefined,preservedVariantOverrides:variant?0:product.variants.filter(item=>item.priceOverrideMinor!==null).length,sourceDate:row.sourceDate,sourceReference:row.sourceReference};
  });
  for(const product of products){
    const base=plans.find(plan=>plan.productId===product.id&&!plan.variantId);
    const retail=base?BigInt(base.afterRetailMinor):product.standardPriceMinor;
    const loyalty=base?.loyaltyChanged?(base.afterLoyaltyMinor===null?null:BigInt(base.afterLoyaltyMinor)):product.loyaltyPriceMinor;
    if(loyalty!==null&&(loyalty<=0n||loyalty>=retail))throw new PriceImportError(`${product.sku}: loyalty must remain positive and lower than retail. Set it explicitly or enter CLEAR.`);
    for(const variant of product.variants){
      const change=plans.find(plan=>plan.variantId===variant.id);
      const effectiveRetail=change?BigInt(change.afterRetailMinor):variant.priceOverrideMinor??retail;
      const variantLoyalty=change?.loyaltyChanged?(change.afterLoyaltyMinor===null?null:BigInt(change.afterLoyaltyMinor)):variant.loyaltyPriceMinor;
      const effectiveLoyalty=variantLoyalty??loyalty;
      if(effectiveLoyalty!==null&&(effectiveLoyalty<=0n||effectiveLoyalty>=effectiveRetail))throw new PriceImportError(`${variant.sku}: the resulting effective loyalty price must be lower than its retail price. Include an explicit variant row or adjust the parent loyalty price.`);
    }
  }
  return plans;
}

export function priceImportVersionMaterial(products:ImportProduct[]) {
  return products.slice().sort((a,b)=>a.id.localeCompare(b.id)).map(product=>[product.id,product.updatedAt.toISOString(),product.standardPriceMinor.toString(),product.loyaltyPriceMinor?.toString()??null,product.variants.slice().sort((a,b)=>a.id.localeCompare(b.id)).map(variant=>[variant.id,variant.updatedAt.toISOString(),variant.priceOverrideMinor?.toString()??null,variant.loyaltyPriceMinor?.toString()??null])]);
}
