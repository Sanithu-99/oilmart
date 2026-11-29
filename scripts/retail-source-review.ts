import "dotenv/config";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { csvCell, lkrText, retailCsvHeader } from "../src/features/admin/price-import-rules";
import { exactRetailReference, explainRetailSourceMatch } from "../src/lib/catalog/retail-price-sources";

type Row={sku:string;name:string;brand:string|null;standardPriceMinor:bigint};
let products:Row[];
if(process.argv.includes("--database")){
  if(!process.env.DATABASE_URL)throw new Error("DATABASE_URL is required for read-only audit");
  const db=new PrismaClient({adapter:new PrismaPg({connectionString:process.env.DATABASE_URL})});
  try{const records=await db.product.findMany({select:{sku:true,name:true,brand:{select:{name:true}},standardPriceMinor:true},orderBy:{sku:"asc"}});products=records.map(row=>({...row,brand:row.brand?.name??null}));}finally{await db.$disconnect();}
}else{
  const inventory=JSON.parse(await readFile("prisma/data/inventory-products.json","utf8")) as Array<{sku:string;name:string;brand:string|null;priceMinor:number}>;
  products=inventory.map(row=>({...row,standardPriceMinor:BigInt(row.priceMinor)}));
}
if(process.argv.includes("--refresh-maps")){
  const references=products.flatMap(product=>{const reference=exactRetailReference(product.brand??undefined,product.name);return reference?[[product.sku,{...reference,packLabel:product.brand==="Castrol"?"4 L":null}]]:[];});
  await writeFile("src/lib/catalog/supplier-retail-matches.json",JSON.stringify(Object.fromEntries(references),null,2)+"\n");
  const aliasRows=products.flatMap(product=>{const reference=exactRetailReference(product.brand??undefined,product.name);return reference&&["Sakura","VIC"].includes(product.brand??"")?[{sku:product.sku,brand:product.brand,aliases:reference.aliases}]:[];});
  await writeFile("src/lib/catalog/supplier-part-aliases.json",JSON.stringify(aliasRows)+"\n");
}
const rows=products.map(product=>{
  const match=explainRetailSourceMatch(product.brand??undefined,product.name);
  const effective=product.standardPriceMinor>0n?product.standardPriceMinor:match.reference?BigInt(match.reference.retailPriceMinor):0n;
  return {sku:product.sku,name:product.name,brand:product.brand,ownerRetailLkr:lkrText(product.standardPriceMinor),referenceRetailLkr:match.reference?lkrText(BigInt(match.reference.retailPriceMinor)):null,selectedRetailLkr:lkrText(effective),status:product.standardPriceMinor>0n?"OWNER_PRICE_WINS":match.status,sourceDate:match.reference?.sourceDate??null,sourceReference:match.reference?.sourceReference??null,aliases:match.reference?.aliases??[],reason:match.reason};
});
const report={checkedAt:"2026-11-27",input:process.argv.includes("--database")?"Read-only current product database":"Local imported inventory snapshot",databaseWrites:false,total:rows.length,exactSourceMatches:rows.filter(row=>row.referenceRetailLkr!==null).length,zeroPricesFilledByReference:rows.filter(row=>row.status==="EXACT_REFERENCE").length,ownerPricesPreserved:rows.filter(row=>row.status==="OWNER_PRICE_WINS").length,ambiguous:rows.filter(row=>row.status==="AMBIGUOUS").length,unmatched:rows.filter(row=>row.status==="UNMATCHED").length,rows};
await mkdir("docs/assets",{recursive:true});
await writeFile("docs/assets/retail-source-review-2026-11-27.json",JSON.stringify(report,null,2)+"\n");
const columns=["sku","name","brand","ownerRetailLkr","referenceRetailLkr","selectedRetailLkr","status","sourceDate","sourceReference","aliases","reason"] as const;
await writeFile("docs/assets/retail-source-review-2026-11-27.csv",columns.join(",")+"\n"+rows.map(row=>columns.map(key=>csvCell(Array.isArray(row[key])?(row[key] as string[]).join(" | "):row[key])).join(",")).join("\n")+"\n");
const importRows=products.flatMap(product=>{const ref=exactRetailReference(product.brand??undefined,product.name);return product.standardPriceMinor===0n&&ref?[[product.sku,"",lkrText(BigInt(ref.retailPriceMinor)),"",ref.sourceDate,ref.sourceReference].map(csvCell).join(",")]:[];});
await writeFile("docs/assets/retail-source-import-preview-2026-11-27.csv",retailCsvHeader+"\n"+importRows.join("\n")+"\n");
console.log(JSON.stringify({...report,rows:undefined},null,2));
