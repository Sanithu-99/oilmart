import { publicationLabel } from "@/lib/admin/labels";
import { Plus, Tags } from "lucide-react";

import { saveBrandAction } from "@/features/admin/catalog-actions";
import { requireAdminPage } from "@/features/admin/auth/authorization";
import { PublicationStatus } from "@/generated/prisma/client";
import { db } from "@/lib/db/client";

export default async function BrandsPage() {
  await requireAdminPage("catalog.write"); const brands=await db.brand.findMany({include:{_count:{select:{products:true}}},orderBy:[{sortOrder:"asc"},{name:"asc"}]});
  return <><div className="admin-page-heading"><div><p className="admin-eyebrow">Merchandising</p><h1>Brands</h1><p>Control brand identity, ordering, publication and supplier links.</p></div></div><div className="admin-management-grid"><section className="admin-form-card"><div className="admin-form-card-heading"><div><Plus size={17}/><h2>New brand</h2></div></div><BrandForm/></section><section className="admin-list-stack">{brands.map((brand)=><details key={brand.id} className="admin-disclosure"><summary><span><Tags size={17}/></span><div><strong>{brand.name}</strong><small>/{brand.slug} · {brand._count.products} products</small></div><em className={`admin-status admin-status-${brand.status.toLowerCase()}`}>{publicationLabel(brand.status, "group")}</em></summary><BrandForm brand={brand}/></details>)}</section></div></>;
}
type BrandRecord=Awaited<ReturnType<typeof db.brand.findMany<{include:{_count:{select:{products:true}}}}>>>[number];
function BrandForm({brand}:{brand?:BrandRecord}) { return <form noValidate action={saveBrandAction} className="admin-inline-form">{brand&&<input type="hidden" name="id" value={brand.id}/>}<label className="admin-field">Name<input name="name" defaultValue={brand?.name} required/></label><label className="admin-field">Slug<input name="slug" defaultValue={brand?.slug} required/></label><label className="admin-field span-2">Description<textarea className="resize-none" name="description" defaultValue={brand?.description??""}/></label><label className="admin-field">Logo URL<input name="logoUrl" type="url" defaultValue={brand?.logoUrl??""}/></label><label className="admin-field">Website URL<input name="websiteUrl" type="url" defaultValue={brand?.websiteUrl??""}/></label><label className="admin-field">Sort order<input name="sortOrder" type="number" defaultValue={brand?.sortOrder??0}/></label><label className="admin-field">Status<select name="status" defaultValue={brand?.status??PublicationStatus.DRAFT}>{Object.values(PublicationStatus).map((item)=><option key={item} value={item}>{publicationLabel(item, "group")}</option>)}</select></label><button className="admin-primary-button">{brand?"Save brand":"Create brand"}</button></form>; }
