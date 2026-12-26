import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ThemeProvider } from "@/components/theme-provider";
import { ThemeToggle } from "@/components/theme-toggle";
import { getThemeSnapshot, setTheme, syncTheme, themeInitializationScript, THEME_STORAGE_KEY } from "@/lib/theme";

let systemDark = false;
let mediaListeners: Set<() => void>;

beforeEach(() => {
  mediaListeners = new Set();
  systemDark = false;
  vi.stubGlobal("matchMedia", () => ({
    get matches() { return systemDark; },
    addEventListener: (_type: string, listener: () => void) => mediaListeners.add(listener),
    removeEventListener: (_type: string, listener: () => void) => mediaListeners.delete(listener),
  }));
  localStorage.clear();
  document.documentElement.classList.remove("dark");
  delete document.documentElement.dataset.theme;
  delete document.documentElement.dataset.themePreference;
});

afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

describe("site-wide theme preference", () => {
  it("applies the system appearance before hydration", () => {
    systemDark = true;
    window.eval(themeInitializationScript);
    expect(getThemeSnapshot()).toBe("dark");
    expect(document.documentElement.style.colorScheme).toBe("dark");
    expect(document.documentElement.dataset.themePreference).toBe("system");
  });

  it("keeps a saved light preference on a dark device", () => {
    systemDark = true;
    localStorage.setItem(THEME_STORAGE_KEY, "light");
    window.eval(themeInitializationScript);
    expect(getThemeSnapshot()).toBe("light");
    expect(document.documentElement.classList.contains("dark")).toBe(false);
  });

  it("ignores invalid saved values", () => {
    localStorage.setItem(THEME_STORAGE_KEY, "invalid");
    systemDark = true;
    window.eval(themeInitializationScript);
    expect(getThemeSnapshot()).toBe("dark");
    expect(document.documentElement.dataset.themePreference).toBe("system");
  });

  it("still switches and keeps the in-session choice when storage is unavailable", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => { throw new Error("Storage disabled"); });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new Error("Storage disabled"); });
    window.eval(themeInitializationScript);
    expect(() => setTheme("dark")).not.toThrow();
    syncTheme();
    expect(getThemeSnapshot()).toBe("dark");
  });

  it("synchronizes every toggle, follows system changes, and persists an explicit choice", () => {
    window.eval(themeInitializationScript);
    const view = render(<ThemeProvider><ThemeToggle/><ThemeToggle placement="fallback"/></ThemeProvider>);
    act(() => { systemDark = true; mediaListeners.forEach(listener => listener()); });
    const buttons = screen.getAllByRole("button", { name: "Toggle light and dark mode" });
    expect(buttons[0]).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(buttons[0]);
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe("light");
    buttons.forEach(button => expect(button).toHaveAttribute("aria-pressed", "false"));
    act(() => mediaListeners.forEach(listener => listener()));
    expect(getThemeSnapshot()).toBe("light");
    view.unmount();
    expect(mediaListeners.size).toBe(0);
  });

  it("follows another tab's choice and returns to system appearance when it is cleared", () => {
    window.eval(themeInitializationScript);
    render(<ThemeProvider><ThemeToggle/></ThemeProvider>);
    act(() => window.dispatchEvent(new StorageEvent("storage", { key: THEME_STORAGE_KEY, newValue: "dark" })));
    expect(getThemeSnapshot()).toBe("dark");
    act(() => window.dispatchEvent(new StorageEvent("storage", { key: THEME_STORAGE_KEY, newValue: null })));
    expect(getThemeSnapshot()).toBe("light");
    expect(document.documentElement.dataset.themePreference).toBe("system");
  });
});
