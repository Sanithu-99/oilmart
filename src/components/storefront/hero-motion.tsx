"use client";

import { Pause, Play } from "lucide-react";
import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from "react";
import type { StoreLocale } from "@/lib/i18n/config";

const labels = {
  en: { pause: "Pause hero animation", play: "Play hero animation" },
  si: { pause: "සජීවිකරණය නවත්වන්න", play: "සජීවිකරණය ක්‍රියාත්මක කරන්න" },
  ta: { pause: "அசைவூட்டத்தை நிறுத்து", play: "அசைவூட்டத்தை இயக்கு" },
};

/** Keep the copy server-rendered; only the motion boundary needs client JavaScript. */
export function HeroMotion({ children, locale }: { children: ReactNode; locale: StoreLocale }) {
  const root = useRef<HTMLElement>(null);
  const frame = useRef<number | null>(null);
  const [paused, setPaused] = useState(false);

  function resetDepth() {
    if (frame.current !== null) cancelAnimationFrame(frame.current);
    frame.current = null;
    root.current?.style.setProperty("--hero-x", "0");
    root.current?.style.setProperty("--hero-y", "0");
  }

  useEffect(() => {
    const element = root.current;
    if (!element) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    let inView = true;
    const syncVisibility = () => { element.dataset.active = String(inView && !document.hidden); };
    const syncMotion = () => {
      element.dataset.motion = reduced.matches ? "reduced" : paused ? "paused" : "running";
      if (reduced.matches || paused) resetDepth();
    };
    const observer = typeof IntersectionObserver !== "undefined" ? new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      syncVisibility();
      if (!inView) resetDepth();
    }, { threshold: 0 }) : null;
    observer?.observe(element);
    reduced.addEventListener("change", syncMotion);
    document.addEventListener("visibilitychange", syncVisibility);
    syncMotion();
    syncVisibility();
    return () => {
      observer?.disconnect();
      reduced.removeEventListener("change", syncMotion);
      document.removeEventListener("visibilitychange", syncVisibility);
      resetDepth();
    };
  }, [paused]);

  function move(event: PointerEvent<HTMLElement>) {
    const element = root.current;
    if (!element || element.dataset.motion !== "running" || element.dataset.active !== "true" || event.pointerType === "touch" || !window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    const bounds = element.getBoundingClientRect();
    const x = Math.max(-1, Math.min(1, (event.clientX - bounds.left) / bounds.width * 2 - 1));
    const y = Math.max(-1, Math.min(1, (event.clientY - bounds.top) / bounds.height * 2 - 1));
    if (frame.current !== null) cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => {
      element.style.setProperty("--hero-x", x.toFixed(3));
      element.style.setProperty("--hero-y", y.toFixed(3));
      frame.current = null;
    });
  }

  const label = paused ? labels[locale].play : labels[locale].pause;
  return <section ref={root} className="om-drive-hero" aria-labelledby="om-drive-title" data-motion="idle" onPointerMove={move} onPointerLeave={resetDepth}>
    {children}
    <button className="om-drive-motion-toggle" type="button" aria-label={label} title={label} onClick={() => setPaused(value => !value)}>{paused ? <Play size={16} aria-hidden="true"/> : <Pause size={16} aria-hidden="true"/>}</button>
  </section>;
}
