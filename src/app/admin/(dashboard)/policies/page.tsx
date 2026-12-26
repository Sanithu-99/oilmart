import { OperationalForm } from "@/components/operational-form";
import { requireAdminPage } from "@/features/admin/auth/authorization";
import { savePolicy } from "@/features/business/policy-actions";
import { db } from "@/lib/db/client";
import drafts from "../../../../../docs/update-2026-12-01/legal-drafts.json";
export default async function Page({searchParams}:{searchParams:Promise<{locale?:string}>}){
 const requested = (await searchParams).locale;
 const locale = requested === "SI" || requested === "TA" ? requested : "EN";
 await requireAdminPage("content.manage");
 const rows=await db.contentEntry.findMany({where:{key:{startsWith:"policy."},locale}});
 return <><header className="admin-page-heading"><div><h1>Shop policies</h1><p>Drafts stay private. Customers see a policy only after you approve the wording and set it to Published.</p></div></header><nav className="admin-language-tabs" aria-label="Policy language">{[["EN","English"],["SI","Sinhala"],["TA","Tamil"]].map(([value,label])=><a key={value} href={`?locale=${value}`} aria-current={locale===value?"page":undefined}>{label}</a>)}</nav>{Object.entries(drafts).map(([key,draft])=>{const row=rows.find(r=>r.key===`policy.${key}`);return <section className="admin-panel my-6" key={key}><h2>{draft.title}</h2><OperationalForm action={savePolicy} className="request-form"><input type="hidden" name="key" value={key}/><input type="hidden" name="locale" value={locale}/><input type="hidden" name="version" value={row?.updatedAt.toISOString()??""}/><label>Title<input name="title" defaultValue={row?.title??draft.title} required/></label><label>Policy text<textarea name="body" rows={14} defaultValue={row?.body??draft.body} required/></label><label>Publication<select name="status" defaultValue={row?.status==="ACTIVE"?"ACTIVE":"DRAFT"}><option value="DRAFT">Draft (private)</option><option value="ACTIVE">Published</option></select></label><label><input type="checkbox" name="approved"/> Management approved this exact wording for publication</label><button className="button-primary">Save policy</button></OperationalForm></section>})}</>;
}
