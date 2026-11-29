import Link from "next/link";
import { requireAdminPage } from "@/features/admin/auth/authorization";
import { RetailPriceImport } from "@/components/admin/retail-price-import";
import { csvCell, lkrText, retailCsvHeader } from "@/features/admin/price-import-rules";
import { db } from "@/lib/db/client";
import { exactRetailReference, explainRetailSourceMatch } from "@/lib/catalog/retail-price-sources";

const sources=[{key:"vic-2024-04-25",label:"VIC - 25 April 2024"},{key:"sakura-2024-04-25",label:"Sakura - 25 April 2024"},{key:"castrol-amw-2026-08-13",label:"Castrol RSP WV - 13 August 2026"}];

export default async function RetailPricesPage({searchParams}:{searchParams:Promise<{source?:string;includePriced?:string}>}){
  await requireAdminPage("catalog.write");
  const params=await searchParams;
  const source=sources.find(item=>item.key===params.source);
  const products=source?await db.product.findMany({include:{brand:true},orderBy:{sku:"asc"}}):[];
  const selected=products.flatMap(product=>{const ref=exactRetailReference(product.brand?.name,product.name);return ref && source && ref.sourceKey===source.key&&(params.includePriced==="on"||product.standardPriceMinor===0n)?[{product,ref}]:[];});
  const initialCsv=source?retailCsvHeader+"\n"+selected.map(({product,ref})=>[product.sku,"",lkrText(BigInt(ref.retailPriceMinor)),"",ref.sourceDate,ref.sourceReference].map(csvCell).join(",")).join("\n"):"";
  const held=source?products.filter(product=>product.brand?.name.toLowerCase()===(source.key.startsWith("vic")?"vic":source.key.startsWith("sakura")?"sakura":"castrol")&&explainRetailSourceMatch(product.brand?.name,product.name).status!=="EXACT_REFERENCE"):[];
  return <>
    <div className="admin-page-heading"><div><p className="admin-eyebrow">Reviewed retail prices</p><h1>Bulk price import</h1><p>Preview exact SKU changes, then confirm one audited transaction. Costs and wholesale prices are excluded.</p></div><Link className="admin-primary-button" href="/admin/products/prices/template">Download editable CSV</Link></div>
    <section className="detail-panel mb-8"><h2>Prepare a supplied retail list</h2><form className="admin-filterbar"><label>Reference source<select name="source" defaultValue={source?.key??""}><option value="">Choose source</option>{sources.map(item=><option key={item.key} value={item.key}>{item.label}</option>)}</select></label><label className="admin-check"><input type="checkbox" name="includePriced" defaultChecked={params.includePriced==="on"}/><span>Also review products with owner-entered retail prices</span></label><button>Load exact matches</button></form><p className="text-sm">Owner-entered nonzero prices remain authoritative. By default, a supplied list prepares only zero-priced products. The source dates are retained; verify historical prices before saving them.</p>{source&&<p className="mt-3 text-sm">{selected.length} exact source matches prepared. {held.length} products in this brand remain unmatched or ambiguous and were excluded.</p>}{held.length>0&&<details className="mt-3"><summary>Review excluded product identifiers</summary><ul>{held.map(product=><li key={product.id}>{product.sku} - {product.name}: {explainRetailSourceMatch(product.brand?.name,product.name).reason}</li>)}</ul></details>}</section>
    <RetailPriceImport key={initialCsv} initialCsv={initialCsv}/><Link className="text-link mt-6" href="/admin/products">Back to products</Link>
  </>;
}
