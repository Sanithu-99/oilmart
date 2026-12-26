import { redirect } from "next/navigation";

import { AdminLoginForm } from "@/components/admin/admin-login-form";
import { setAdminLoginAccessAction } from "@/features/admin/auth/admin-login-actions";
import { requireAdminPage } from "@/features/admin/auth/authorization";
import { UserStatus } from "@/generated/prisma/client";
import { canManageAdminLogins } from "@/lib/admin/admin-logins";
import { db } from "@/lib/db/client";

export default async function AdminLoginsPage() {
  const actor = await requireAdminPage("admin.dashboard.read");
  if (!canManageAdminLogins(actor.roles)) redirect("/admin?forbidden=1");
  const people = await db.user.findMany({
    where: { roles: { some: { role: { key: { in: ["owner", "admin"] } } } } },
    select: { id: true, name: true, email: true, status: true, roles: { select: { role: { select: { key: true } } } } },
    orderBy: { createdAt: "asc" },
  });

  return <>
    <div className="admin-page-heading"><div><h1>Admin logins</h1><p>Add family members who help run the shop. Everyone here can use the admin pages.</p></div></div>
    <div className="admin-management-grid">
      <section className="admin-form-card"><h2 className="admin-login-title">Add a person</h2><AdminLoginForm/></section>
      <section className="admin-stock-table" aria-label="People with admin logins">{people.map((person) => {
        const owner = person.roles.some(({ role }) => role.key === "owner");
        const active = person.status === UserStatus.ACTIVE;
        return <div className="admin-login-row" key={person.id}>
          <div><strong>{person.name ?? "No name"}</strong><small>{person.email}</small></div>
          <em className={`admin-stock-badge is-${active ? "in" : "inactive"}`}>{!active ? "Turned off" : owner ? "Owner" : "Active"}</em>
          {person.id === actor.id ? <span>You</span> : !owner && <form action={setAdminLoginAccessAction}><input type="hidden" name="userId" value={person.id}/><input type="hidden" name="access" value={active ? "off" : "on"}/><button className="admin-secondary-button" aria-label={`${active ? "Turn off" : "Turn on"} login for ${person.name ?? person.email}`}>{active ? "Turn off" : "Turn on"}</button></form>}
        </div>;
      })}</section>
    </div>
  </>;
}
