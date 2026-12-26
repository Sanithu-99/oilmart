import { requireAdminPage } from "@/features/admin/auth/authorization";
import { detailRows, humanize } from "@/lib/admin/labels";
import { db } from "@/lib/db/client";
export default async function Page({searchParams}:{searchParams:Promise<{q?:string;page?:string}>}){
 await requireAdminPage("customers.read");const query=await searchParams,q=query.q?.slice(0,100)??"",page=Math.max(1,Math.floor(Number(query.page)||1));
 const rows=await db.customerProfile.findMany({where:q?{user:{OR:[{name:{contains:q,mode:"insensitive"}},{email:{contains:q,mode:"insensitive"}},{phone:{contains:q}}]}}:{},include:{user:{select:{name:true,email:true,phone:true,status:true}},_count:{select:{orders:true,quotations:true,preOrders:true}}},orderBy:{createdAt:"desc"},skip:(page-1)*30,take:30});
 const vehicles=await db.storeSetting.findMany({where:{OR:rows.map(row=>({key:{startsWith:`customer.vehicle.${row.id}.`}}))},select:{key:true,value:true}});
 return <>
  <header className="admin-page-heading"><div><h1>Customers</h1><p>Contact details, saved vehicles and past requests.</p></div></header>
  <form className="admin-filterbar"><label>Find customer<input name="q" defaultValue={q} maxLength={100} placeholder="Name, email or phone"/></label><button>Search</button></form>
  <section className="admin-table-card">
    <div className="admin-table-scroll"><table className="admin-product-table">
      <thead><tr><th>Customer</th><th>Contact</th><th>Activity</th><th>Vehicles</th><th>Status</th></tr></thead>
      <tbody>{rows.map(row=>{const cars=vehicles.filter(v=>v.key.startsWith(`customer.vehicle.${row.id}.`));return <tr key={row.id}>
        <td data-label="Customer"><strong>{row.user.name??row.firstName??"Customer"}</strong>{row.deletionRequestedAt&&<small>Asked for deletion {row.deletionRequestedAt.toLocaleDateString("en-LK",{timeZone:"Asia/Colombo"})}</small>}</td>
        <td data-label="Contact">{row.user.email}<small>{row.user.phone??"No phone"}</small></td>
        <td data-label="Activity">{row._count.orders} orders<small>{row._count.preOrders} pre-orders · {row._count.quotations} quotations</small></td>
        <td data-label="Vehicles">{cars.length?cars.map(v=><p key={v.key}>{detailRows(v.value).map(([,value])=>value).join(" · ")}</p>):"None saved"}</td>
        <td data-label="Status"><span className={`admin-stock-badge ${row.user.status==="ACTIVE"?"is-in":""}`}>{humanize(row.user.status)}</span></td>
      </tr>;})}</tbody>
    </table></div>
    {!rows.length&&<div className="admin-empty-state"><strong>No customers found</strong><p>{q?"Try another name, email or phone number.":"Customers appear here once they create an account."}</p></div>}
    <footer className="admin-table-footer"><span>Page {page}</span><div>{page>1&&<a href={`?page=${page-1}&q=${encodeURIComponent(q)}`}>Previous</a>}{rows.length===30&&<a href={`?page=${page+1}&q=${encodeURIComponent(q)}`}>Next</a>}</div></footer>
  </section>
 </>;
}
