"use client";

import { useEffect, type ReactNode } from "react";
import { syncTheme, THEME_STORAGE_KEY } from "@/lib/theme";

export function ThemeProvider({ children }: { children: ReactNode }) {
  useEffect(() => {
    syncTheme();
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const followSystem = () => syncTheme();
    const followStorage = (event: StorageEvent) => {
      if (event.key === THEME_STORAGE_KEY || event.key === null) syncTheme(event.newValue);
    };
    media.addEventListener("change", followSystem);
    window.addEventListener("storage", followStorage);
    return () => {
      media.removeEventListener("change", followSystem);
      window.removeEventListener("storage", followStorage);
    };
  }, []);
  return children;
}
