import { requireAdmin } from "@/features/admin/auth/authorization";
import { csvCell, lkrText, retailCsvHeader } from "@/features/admin/price-import-rules";
import { db } from "@/lib/db/client";
import { resolveSourceRetailPrice } from "@/lib/catalog/source-retail-prices";

export async function GET(){
  try{await requireAdmin("catalog.write");}catch{return Response.json({error:"Administrator permission required."},{status:403});}
  const products=await db.product.findMany({include:{variants:{orderBy:{sku:"asc"}}},orderBy:{sku:"asc"}});
  const lines=products.flatMap(product=>{
    const price=resolveSourceRetailPrice(product);
    const base=[product.sku,"",lkrText(price.priceMinor),"",price.reference?.sourceDate??"",price.reference?.sourceReference??"Owner entered retail price"].map(csvCell).join(",");
    return [base,...product.variants.filter(variant=>variant.priceOverrideMinor!==null).map(variant=>[product.sku,variant.sku,lkrText(variant.priceOverrideMinor!),"","","Existing explicit variant retail override"].map(csvCell).join(","))];
  });
  return new Response("\uFEFF"+retailCsvHeader+"\r\n"+lines.join("\r\n")+"\r\n",{headers:{"Content-Type":"text/csv; charset=utf-8","Content-Disposition":'attachment; filename="oilmart-retail-prices.csv"',"Cache-Control":"private, no-store"}});
}
