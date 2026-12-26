"use server";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db/client";
import { requireAdmin } from "@/features/admin/auth/authorization";
import { writeAudit } from "@/features/admin/audit";
export async function savePolicy(form:FormData){
 const actor=await requireAdmin("content.manage");
 const input=z.object({key:z.enum(["terms","preorder-policy","returns","privacy","photo-credits"]),locale:z.enum(["EN","SI","TA"]),title:z.string().min(3).max(150),body:z.string().min(20).max(50000),version:z.string(),status:z.enum(["DRAFT","ACTIVE"])}).parse(Object.fromEntries(form));
 if(input.status==="ACTIVE"&&form.get("approved")!=="on")throw new Error("Record management approval before publication");
 await db.$transaction(async tx=>{
  const where={key_locale:{key:`policy.${input.key}`,locale:input.locale}};
  const before=await tx.contentEntry.findUnique({where});
  if((before?.updatedAt.toISOString()??"")!==input.version)throw new Error("Policy changed. Reload before saving");
  const data={title:input.title,body:input.body,status:input.status,data:{reviewedBy:actor.id,approvedAt:input.status==="ACTIVE"?new Date().toISOString():null}};
  const after=await tx.contentEntry.upsert({where,create:{key:`policy.${input.key}`,locale:input.locale,...data},update:data});
  await writeAudit(tx,actor,{action:input.status==="ACTIVE"?"POLICY_APPROVED_AND_PUBLISHED":"POLICY_DRAFT_SAVED",entityType:"ContentEntry",entityId:after.id,before,after});
 },{isolationLevel:"Serializable"});
 revalidatePath("/","layout");
}
