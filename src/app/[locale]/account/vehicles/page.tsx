import { OperationalForm } from "@/components/operational-form";
import { requireCustomerPage } from "@/features/customer/auth/authorization";
import { requireLocale } from "@/lib/i18n/config";
import { db } from "@/lib/db/client";
import { saveVehicle,deleteVehicle } from "@/features/customer/account/vehicles";
export default async function Page({params}:{params:Promise<{locale:string}>}){
 const customer=await requireCustomerPage(requireLocale((await params).locale));
 const rows=await db.storeSetting.findMany({where:{key:{startsWith:`customer.vehicle.${customer.id}.`},locale:"EN"},take:20});
 return <section className="account-panel"><h1 className="text-3xl">Saved vehicles</h1><p>Optional information for future product inquiries. Chassis details are not required.</p>{rows.map(row=><article className="detail-panel my-4" key={row.id}><p>{Object.entries(row.value as Record<string,string>).map(([key,value])=>`${key}: ${value}`).join(" · ")}</p><OperationalForm action={deleteVehicle}><input type="hidden" name="key" value={row.key}/><button className="text-link">Delete vehicle</button></OperationalForm></article>)}<OperationalForm action={saveVehicle} className="request-form mt-6">{[["label","Vehicle label"],["make","Make"],["model","Model"],["year","Manufacturing year"],["engine","Engine model (optional)"],["fuel","Fuel type (optional)"],["transmission","Transmission (optional)"]].map(([name,label])=><label key={name}>{label}<input name={name} maxLength={100} required={["label","make","model","year"].includes(name)} inputMode={name==="year"?"numeric":"text"}/></label>)}<button className="button-primary">Save vehicle</button></OperationalForm></section>;
}
