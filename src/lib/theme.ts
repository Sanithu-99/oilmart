export type Theme = "light" | "dark";

export const THEME_STORAGE_KEY = "oilmart-theme";
const THEME_EVENT = "oilmart-theme-change";
const validTheme = (value: string | null | undefined): value is Theme => value === "light" || value === "dark";

// Runs before the first paint. Keep this static: no request or user content is interpolated.
export const themeInitializationScript = `(()=>{let p;try{p=localStorage.getItem('${THEME_STORAGE_KEY}')}catch{}const e=document.documentElement;const explicit=p==='light'||p==='dark';const t=explicit?p:window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';e.dataset.themePreference=explicit?p:'system';e.dataset.theme=t;e.classList.toggle('dark',t==='dark');e.style.colorScheme=t})()`;

export function applyTheme(theme: Theme) {
  const root = document.documentElement;
  root.dataset.theme = theme;
  root.classList.toggle("dark", theme === "dark");
  root.style.colorScheme = theme;
  window.dispatchEvent(new Event(THEME_EVENT));
}

export function setTheme(theme: Theme) {
  document.documentElement.dataset.themePreference = theme;
  try { localStorage.setItem(THEME_STORAGE_KEY, theme); } catch { /* Private browsing can disable storage; the toggle still works. */ }
  applyTheme(theme);
}

export function syncTheme(preference?: string | null) {
  if (preference === undefined) {
    preference = document.documentElement.dataset.themePreference;
    if (!preference) {
      try { preference = localStorage.getItem(THEME_STORAGE_KEY); } catch { /* Use the system preference. */ }
    }
  }
  document.documentElement.dataset.themePreference = validTheme(preference) ? preference : "system";
  applyTheme(validTheme(preference) ? preference : window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
}

export function subscribeToTheme(onChange: () => void) {
  window.addEventListener(THEME_EVENT, onChange);
  return () => window.removeEventListener(THEME_EVENT, onChange);
}

export const getThemeSnapshot = (): Theme => document.documentElement.dataset.theme === "dark" ? "dark" : "light";
// A null server snapshot keeps the control disabled until its click handler is hydrated.
export const getServerThemeSnapshot = (): Theme | null => null;
