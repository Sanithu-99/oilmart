import { db } from "@/lib/db/client";
import { requireLocale } from "@/lib/i18n/config";
import { pageMetadata } from "@/lib/seo/metadata";
export async function policyMetadata(policy:string,locale:string,title:string){
 const valid=requireLocale(locale);
 const row=await db.contentEntry.findUnique({where:{key_locale:{key:`policy.${policy}`,locale:valid.toUpperCase() as "EN"|"SI"|"TA"}}});
 const approved=row?.status==="ACTIVE"&&!!(row.data as {approvedAt?:string}|null)?.approvedAt;
 const metadata=pageMetadata(valid,`/${policy}`,{title,description:approved && row.body ? row.body : `${title} for Saranankara Oil Mart. Contact the store for the current approved policy.`,noIndex:!approved});
 // Translations may have different approval states; avoid language links to unapproved policies.
 return {...metadata,alternates:{canonical:metadata.alternates?.canonical}};
}
export async function ManagedPolicy({policy,locale,title}:{policy:string;locale:string;title:string}){
 const valid=requireLocale(locale);
 const row=await db.contentEntry.findUnique({where:{key_locale:{key:`policy.${policy}`,locale:valid.toUpperCase() as "EN"|"SI"|"TA"}}});
 const approved=row?.status==="ACTIVE"&&!!(row.data as {approvedAt?:string}|null)?.approvedAt;
 return <section className="site-container py-12"><h1 className="font-display text-4xl">{approved?row.title:title}</h1><div className="detail-panel my-8">{approved?<div className="whitespace-pre-wrap leading-8">{row.body}</div>:<><p>This policy is awaiting management approval. Contact the store for assistance. Applicable statutory consumer rights remain unaffected.</p><a className="text-link mt-4" href="mailto:info@saranankaraoilmart.com">info@saranankaraoilmart.com</a></>}</div></section>;
}
