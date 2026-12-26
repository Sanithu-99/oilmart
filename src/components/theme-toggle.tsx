"use client";

import { useSyncExternalStore } from "react";
import { Moon, Sun } from "lucide-react";
import type { StoreLocale } from "@/lib/i18n/config";
import { getServerThemeSnapshot, getThemeSnapshot, setTheme, subscribeToTheme } from "@/lib/theme";

const labels = {
  en: "Toggle light and dark mode",
  si: "ආලෝක සහ අඳුරු තේමාව මාරු කරන්න",
  ta: "ஒளி மற்றும் இருண்ட பயன்முறையை மாற்று",
};

export function ThemeToggle({ locale = "en", placement = "navigation" }: { locale?: StoreLocale; placement?: "navigation" | "fallback" }) {
  const theme = useSyncExternalStore(subscribeToTheme, getThemeSnapshot, getServerThemeSnapshot);
  return <button type="button" className="theme-toggle" disabled={theme === null} data-theme-control={placement} aria-label={labels[locale]} title={labels[locale]} aria-pressed={theme === "dark"} onClick={() => setTheme(theme === "dark" ? "light" : "dark")}>
    <Moon className="theme-toggle-moon" size={18} aria-hidden="true"/>
    <Sun className="theme-toggle-sun" size={18} aria-hidden="true"/>
  </button>;
}
