import { Webhook } from "svix";
import { z } from "zod";
import { db } from "@/lib/db/client";
export async function POST(request:Request){
 const secret=process.env.RESEND_WEBHOOK_SECRET;
 if(!secret)return new Response("Unavailable",{status:503});
 if(Number(request.headers.get("content-length")??0)>100000)return new Response("Too large",{status:413});
 const raw=await request.text();if(Buffer.byteLength(raw)>100000)return new Response("Too large",{status:413});
 const id=request.headers.get("svix-id")??"";
 let payload:unknown;
 try{new Webhook(secret).verify(raw,{"svix-id":id,"svix-timestamp":request.headers.get("svix-timestamp")??"","svix-signature":request.headers.get("svix-signature")??""});payload=JSON.parse(raw);}catch{return new Response("Invalid signature",{status:400});}
 const parsed=z.object({type:z.string(),created_at:z.iso.datetime({offset:true}),data:z.object({email_id:z.string().min(1).max(160)})}).safeParse(payload);
 if(!parsed.success)return new Response("Invalid event",{status:400});
 const event=parsed.data;
 if(!["email.delivered","email.bounced","email.complained","email.failed","email.suppressed","email.delivery_delayed"].includes(event.type))return new Response("Ignored");
 try{
  await db.$transaction(async tx=>{
   const where={key_locale:{key:`notification.webhook.${id}`,locale:"EN" as const}};
   if(await tx.storeSetting.findUnique({where}))return;
   const rows=await tx.notification.findMany({where:{channel:"EMAIL",payload:{path:["providerMessageId"],equals:event.data.email_id}}});
   if(!rows.length)throw new Error("Provider acknowledgement is not yet persisted");
   await tx.storeSetting.create({data:{key:`notification.webhook.${id}`,locale:"EN",public:false,value:{type:event.type,emailId:event.data.email_id,at:event.created_at}}});
   for(const row of rows){
    const value=row.payload as Record<string,unknown>;
    if(typeof value.providerEventAt==="string"&&value.providerEventAt>event.created_at)continue;
    const failed=["email.bounced","email.complained","email.failed","email.suppressed"].includes(event.type);
    await tx.notification.update({where:{id:row.id},data:{status:failed?"FAILED":"SENT",...(failed?{attempts:row.maxAttempts,lastError:`Provider reported ${event.type}; reconcile before resending.`}:{lastError:null}),payload:{...value,providerState:event.type,providerEventAt:event.created_at}}});
   }
  },{isolationLevel:"Serializable"});
  return new Response("Acknowledged");
 }catch{return new Response("Retry later",{status:503});}
}
