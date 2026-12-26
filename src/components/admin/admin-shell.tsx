import Link from "next/link";
import { MobileNavigation } from "@/components/admin/mobile-navigation";
import { Droplets, ExternalLink, Search } from "lucide-react";
import { AdminNavigation, AdminSectionNavigation } from "@/components/admin/admin-navigation";
import { visibleAdminMenu } from "@/lib/admin/navigation";

import type { AwaitedAdminActor } from "@/components/admin/types";
import { LogoutButton } from "@/components/admin/logout-button";
import { ThemeToggle } from "@/components/theme-toggle";

export function AdminShell({ actor, children }: { actor: AwaitedAdminActor; children: React.ReactNode }) {
  const groups = visibleAdminMenu(actor.permissions);
  return <div className="admin-shell">
    <aside className="admin-sidebar"><Link className="admin-brand" href="/admin"><span><Droplets size={22}/></span><div><strong>Saranankara</strong><small>Oil Mart</small></div></Link><nav aria-label="Admin navigation"><AdminNavigation groups={groups}/></nav><Link href="/en" className="admin-view-shop"><ExternalLink size={16}/> View shop</Link></aside>
    <section className="admin-workspace"><header className="admin-topbar"><MobileNavigation><AdminNavigation groups={groups}/></MobileNavigation>{actor.permissions.has("catalog.read") && <form noValidate className="admin-global-search" action="/admin/products"><Search size={17}/><input name="q" placeholder="Search products, SKU or brand…" aria-label="Search catalogue"/></form>}<div className="admin-user"><ThemeToggle/><span>{actor.name.slice(0, 1).toUpperCase()}</span><div><strong>{actor.name}</strong><small>{actor.roles.join(" · ")}</small></div><LogoutButton/></div></header><main className="admin-main"><AdminSectionNavigation groups={groups}/>{children}</main></section>
  </div>;
}
