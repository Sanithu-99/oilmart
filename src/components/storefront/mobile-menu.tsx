"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { Menu } from "lucide-react";

export function MobileMenu({ label, children }: { label: string; children: ReactNode }) {
  const menu = useRef<HTMLDetailsElement>(null);
  const pathname = usePathname();
  const previousPathname = useRef(pathname);

  useEffect(() => {
    if (previousPathname.current !== pathname && menu.current) menu.current.open = false;
    previousPathname.current = pathname;
  }, [pathname]);

  useEffect(() => {
    const close = () => { if (menu.current) menu.current.open = false; };
    const outside = (event: PointerEvent) => {
      if (event.target instanceof Node && !menu.current?.contains(event.target)) close();
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape" && menu.current?.open) {
        close();
        menu.current.querySelector("summary")?.focus();
      }
    };
    const resize = () => {
      if (menu.current && getComputedStyle(menu.current).display === "none") close();
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    window.addEventListener("hashchange", close);
    window.addEventListener("popstate", close);
    window.addEventListener("resize", resize);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
      window.removeEventListener("hashchange", close);
      window.removeEventListener("popstate", close);
      window.removeEventListener("resize", resize);
    };
  }, []);

  return <details className="mobile-menu" ref={menu} onBlur={(event) => {
    if (event.relatedTarget instanceof Node && !event.currentTarget.contains(event.relatedTarget)) {
      event.currentTarget.open = false;
    }
  }}>
    <summary className="icon-button"><Menu size={20} aria-hidden="true"/><span className="sr-only">{label}</span></summary>
    <div className="mobile-menu-panel" onClick={(event) => {
      // Includes same-page anchors, the current page, languages and contact links.
      if (event.target instanceof Element && event.target.closest("a[href]")) {
        if (menu.current) menu.current.open = false;
      }
    }} onSubmit={() => { if (menu.current) menu.current.open = false; }}>
      {children}
    </div>
  </details>;
}
