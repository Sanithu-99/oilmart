"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import { Bell, Car, ClipboardList, CreditCard, FileText, HeartHandshake, House, LogOut, MapPin, Package, Settings2, ShieldCheck } from "lucide-react";

import { commerceCopy } from "@/lib/i18n/commerce";
import type { StoreLocale } from "@/lib/i18n/config";

export function AccountNavigation({ locale }: { locale: StoreLocale }) {
  const pathname = usePathname();
  const links = [
    ["Overview", `/${locale}/account`, House], ["Orders", `/${locale}/account/orders`, Package], ["Payments & balances", `/${locale}/account/payments`, CreditCard],
    ["My quotations", `/${locale}/account/quotations`, FileText], [commerceCopy(locale).requests, `/${locale}/requests`, ClipboardList],
    ["Saved vehicles", `/${locale}/account/vehicles`, Car], ["Addresses", `/${locale}/account/addresses`, MapPin], ["Loyalty", `/${locale}/account/loyalty`, HeartHandshake],
    ["Notifications", `/${locale}/account/notifications`, Bell], ["Security", `/${locale}/account/security`, ShieldCheck], ["Preferences", `/${locale}/account/preferences`, Settings2],
  ] as const;
  return <aside className="account-nav"><nav aria-label="Account navigation">{links.map(([label, href, Icon]) => <Link key={href} className={pathname === href || (href.endsWith("/orders") && pathname.startsWith(`${href}/`)) ? "active" : ""} href={href}><Icon size={18}/><span>{label}</span></Link>)}</nav><button onClick={() => signOut({ callbackUrl: `/${locale}` })}><LogOut size={18}/>Sign out</button></aside>;
}
