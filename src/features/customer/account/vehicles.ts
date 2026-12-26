"use server";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { requireCustomer } from "@/features/customer/auth/authorization";
import { db } from "@/lib/db/client";
import { assertPersistentRateLimit } from "@/lib/security/admin-rate-limit";
const vehicle=z.object({label:z.string().trim().min(1).max(100),make:z.string().trim().min(1).max(80),model:z.string().trim().min(1).max(100),year:z.string().regex(/^\d{4}$/),engine:z.string().trim().max(100),fuel:z.string().trim().max(80),transmission:z.string().trim().max(100)});
export async function saveVehicle(form:FormData){
 const customer=await requireCustomer();
 await assertPersistentRateLimit("vehicle-save",customer.id,20,60*60_000);
 const input=vehicle.parse(Object.fromEntries(form));
 if(Number(input.year)<1900||Number(input.year)>new Date().getUTCFullYear()+1)throw new Error("Enter a valid manufacturing year");
 const key=`customer.vehicle.${customer.id}.${crypto.randomUUID()}`;
 const count=await db.storeSetting.count({where:{key:{startsWith:`customer.vehicle.${customer.id}.`}}});
 if(count>=20)throw new Error("Maximum 20 saved vehicles");
 await db.storeSetting.create({data:{key,locale:"EN",public:false,value:input}});
 revalidatePath("/","layout");
}
export async function deleteVehicle(form:FormData){
 const customer=await requireCustomer(),key=String(form.get("key"));
 if(!key.startsWith(`customer.vehicle.${customer.id}.`))throw new Error("Vehicle not found");
 await db.storeSetting.deleteMany({where:{key,locale:"EN"}});
 revalidatePath("/","layout");
}
