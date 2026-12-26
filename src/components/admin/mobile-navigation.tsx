"use client";

import { useRef } from "react";
import { Menu, X } from "lucide-react";

export function MobileNavigation({ children }: { children: React.ReactNode }) {
  const menu = useRef<HTMLDetailsElement>(null);
  const close = () => menu.current?.removeAttribute("open");
  return <details ref={menu} className="admin-mobile-menu" onKeyDown={(event) => {
    if (event.key === "Escape") { close(); menu.current?.querySelector("summary")?.focus(); }
  }}>
    <summary aria-label="Toggle navigation"><Menu size={20}/></summary>
    <div><button type="button" className="admin-mobile-menu-title" onClick={close} aria-label="Close navigation">Navigation <X size={16}/></button>
      <nav aria-label="Mobile admin navigation" onClick={(event) => { if ((event.target as HTMLElement).closest("a")) close(); }}>{children}</nav>
    </div>
  </details>;
}
