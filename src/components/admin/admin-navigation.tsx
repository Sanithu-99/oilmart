"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Boxes, ChevronRight, ClipboardList, Gauge, PackageSearch, Settings, Users } from "lucide-react";
import { activeAdminItem, type AdminMenuGroup } from "@/lib/admin/navigation";

const icons = { home: Gauge, orders: ClipboardList, products: PackageSearch, stock: Boxes, customers: Users, settings: Settings };

export function AdminNavigation({ groups }: { groups: AdminMenuGroup[] }) {
  const active = activeAdminItem(usePathname(), groups);
  return <>{groups.map((group) => {
    const Icon = icons[group.id as keyof typeof icons];
    return <Link key={group.id} href={group.items[0].href} aria-current={active?.group.id === group.id ? "page" : undefined}><Icon size={18}/><span>{group.label}</span><ChevronRight className="admin-nav-chevron" size={14}/></Link>;
  })}</>;
}

export function AdminSectionNavigation({ groups }: { groups: AdminMenuGroup[] }) {
  const active = activeAdminItem(usePathname(), groups);
  if (!active || active.group.id === "home") return null;
  const renderLink = (item: AdminMenuGroup["items"][number]) => <Link key={item.href} href={item.href} aria-current={active.item.href === item.href ? "page" : undefined}>{item.label}</Link>;
  const more = active.group.items.filter((item) => item.advanced);
  return <section className="admin-section-navigation" aria-label={`${active.group.label} tools`}>
    <nav aria-label={`${active.group.label} pages`}>{active.group.items.filter((item) => !item.advanced).map(renderLink)}</nav>
    {more.length > 0 && <details key={active.group.id} open={active.item.advanced || undefined}><summary>More tools</summary><nav aria-label={`More ${active.group.label.toLowerCase()} tools`}>{more.map(renderLink)}</nav></details>}
  </section>;
}
