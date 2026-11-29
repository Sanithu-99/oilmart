"use server";

import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/features/admin/auth/authorization";
import { writeAudit } from "@/features/admin/audit";
import { db } from "@/lib/db/client";
import { getEnv } from "@/lib/env";
import { assertPersistentRateLimit } from "@/lib/security/admin-rate-limit";
import { buildPriceImportPlan, parseRetailCsv, priceImportVersionMaterial, PriceImportError, type ImportPlanRow, type ImportProduct } from "./price-import-rules";

export type RetailImportState = {csv?:string;token?:string;rows?:ImportPlanRow[];expiresAt?:string;error?:string;message?:string};
const include={variants:{orderBy:{id:"asc" as const}}};
const fingerprint=(csv:string,products:ImportProduct[])=>createHash("sha256").update(JSON.stringify({csv,versions:priceImportVersionMaterial(products)})).digest("hex");
const sign=(payload:string)=>createHmac("sha256",getEnv().AUTH_SECRET).update(`retail-price-import|${payload}`).digest("base64url");
type Preview={actorId:string;expires:number;fingerprint:string};
function validateToken(token:string,actorId:string):Preview {
  const [payload,signature,...extra]=token.split(".");
  if(!payload||!signature||extra.length||token.length>2000)throw new PriceImportError("Preview is invalid. Preview the CSV again.");
  const actual=Buffer.from(signature),expected=Buffer.from(sign(payload));
  if(actual.length!==expected.length||!timingSafeEqual(actual,expected))throw new PriceImportError("Preview is invalid. Preview the CSV again.");
  let parsed:Preview;
  try{parsed=JSON.parse(Buffer.from(payload,"base64url").toString("utf8")) as Preview;}catch{throw new PriceImportError("Preview is invalid. Preview the CSV again.");}
  if(parsed.actorId!==actorId||!Number.isFinite(parsed.expires)||parsed.expires<Date.now()||typeof parsed.fingerprint!=="string")throw new PriceImportError("Preview expired or belongs to another administrator. Preview the CSV again.");
  return parsed;
}

export async function previewRetailImportAction(_previous:RetailImportState,form:FormData):Promise<RetailImportState> {
  try{
    const actor=await requireAdmin("catalog.write");
    await assertPersistentRateLimit("retail-import-preview",actor.id,20,15*60_000);
    const csv=String(form.get("csv")??"");
    const rows=parseRetailCsv(csv);
    const products=await db.product.findMany({where:{sku:{in:rows.map(row=>row.sku)}},include});
    const plans=buildPriceImportPlan(rows,products);
    const expires=Date.now()+15*60_000;
    const payload=Buffer.from(JSON.stringify({actorId:actor.id,expires,fingerprint:fingerprint(csv,products)})).toString("base64url");
    return {csv,token:`${payload}.${sign(payload)}`,rows:plans,expiresAt:new Date(expires).toISOString()};
  }catch(error){return {error:error instanceof PriceImportError?error.message:"Could not preview prices. Check your permission and try again."};}
}

export async function confirmRetailImportAction(_previous:RetailImportState,form:FormData):Promise<RetailImportState> {
  try{
    const actor=await requireAdmin("catalog.write");
    await assertPersistentRateLimit("retail-import-confirm",actor.id,10,15*60_000);
    const preview=validateToken(String(form.get("token")??""),actor.id);
    const csv=String(form.get("csv")??"");
    const rows=parseRetailCsv(csv);
    const reason=String(form.get("reason")??"").trim();
    if(reason.length<3||reason.length>240)throw new PriceImportError("Enter a price-change reason between 3 and 240 characters.");
    if(form.get("confirmed")!=="on")throw new PriceImportError("Confirm that these current retail prices and source dates were reviewed.");
    const result=await db.$transaction(async tx=>{
      const products=await tx.product.findMany({where:{sku:{in:rows.map(row=>row.sku)}},include});
      if(fingerprint(csv,products)!==preview.fingerprint)throw new PriceImportError("CSV, product or variant prices changed after preview. Preview again before importing.");
      const plans=buildPriceImportPlan(rows,products);
      if(plans.some(plan=>plan.preservedVariantOverrides>0)&&form.get("overridesAcknowledged")!=="on")throw new PriceImportError("Acknowledge that existing variant retail overrides are preserved. Include explicit variant rows to change them.");
      const changed=plans.filter(plan=>plan.beforeRetailMinor!==plan.afterRetailMinor||(plan.loyaltyChanged&&plan.beforeLoyaltyMinor!==plan.afterLoyaltyMinor));
      for(const plan of changed){
        const product=products.find(item=>item.id===plan.productId)!;
        const loyalty=plan.loyaltyChanged?{loyaltyPriceMinor:plan.afterLoyaltyMinor===null?null:BigInt(plan.afterLoyaltyMinor)}:{};
        if(plan.variantId){
          const variant=product.variants.find(item=>item.id===plan.variantId)!;
          const updated=await tx.productVariant.updateMany({where:{id:variant.id,updatedAt:variant.updatedAt},data:{priceOverrideMinor:BigInt(plan.afterRetailMinor),...loyalty}});
          if(updated.count!==1)throw new PriceImportError("A variant changed during import. No prices were saved; preview again.");
        }else{
          const updated=await tx.product.updateMany({where:{id:product.id,updatedAt:product.updatedAt},data:{standardPriceMinor:BigInt(plan.afterRetailMinor),...loyalty}});
          if(updated.count!==1)throw new PriceImportError("A product changed during import. No prices were saved; preview again.");
        }
      }
      if(changed.length){
        await tx.priceHistory.createMany({data:changed.map(plan=>({productId:plan.productId,actorId:actor.id,standardPriceMinor:BigInt(plan.afterRetailMinor),loyaltyPriceMinor:plan.afterLoyaltyMinor===null?null:BigInt(plan.afterLoyaltyMinor),reason:[reason,plan.variantSku?`variant ${plan.variantSku}`:"product base",plan.sourceDate,plan.sourceReference].filter(Boolean).join(" | ")}))});
        await writeAudit(tx,actor,{action:"RETAIL_CSV_IMPORTED",entityType:"Product",before:changed.map(plan=>({sku:plan.sku,variantSku:plan.variantSku,retailMinor:plan.beforeRetailMinor,loyaltyMinor:plan.beforeLoyaltyMinor})),after:changed.map(plan=>({sku:plan.sku,variantSku:plan.variantSku,retailMinor:plan.afterRetailMinor,loyaltyMinor:plan.afterLoyaltyMinor})),metadata:{reason,retailOnly:true,variantOverridesPreserved:true,sources:changed.map(plan=>({sku:plan.sku,variantSku:plan.variantSku,date:plan.sourceDate,reference:plan.sourceReference}))}});
      }
      return {count:changed.length,slugs:products.map(product=>product.slug)};
    },{isolationLevel:"Serializable",maxWait:10000,timeout:60000});
    for(const locale of ["en","si","ta"]){revalidatePath(`/${locale}`);revalidatePath(`/${locale}/products`);revalidatePath(`/${locale}/cart`);for(const slug of result.slugs)revalidatePath(`/${locale}/products/${slug}`);}
    revalidatePath("/admin","layout");
    return {message:result.count?`${result.count} retail/loyalty price rows saved atomically. Variant overrides changed only where explicitly listed.`:"No price values changed. Nothing was written."};
  }catch(error){return {error:error instanceof PriceImportError?error.message:"Import failed. No partial batch was saved. Preview again and check the prices."};}
}
