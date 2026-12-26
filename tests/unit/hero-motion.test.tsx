import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { HeroMotion } from "@/components/storefront/hero-motion";

let reduced = false;
let motionChanged: () => void;
let observerChanged: (entries: { isIntersecting: boolean }[]) => void;
const disconnect = vi.fn();
beforeEach(() => {
  reduced = false;
  vi.stubGlobal("matchMedia", (query: string) => ({
    get matches() { return query.includes("reduced-motion") ? reduced : true; },
    addEventListener: (_: string, listener: () => void) => { if (query.includes("reduced-motion")) motionChanged = listener; },
    removeEventListener: vi.fn(),
  }));
  vi.stubGlobal("IntersectionObserver", class {
    constructor(callback: typeof observerChanged) { observerChanged = callback; }
    observe = vi.fn();
    disconnect = disconnect;
  });
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.clearAllMocks(); });

describe("hero motion accessibility and lifecycle", () => {
  it("keeps the server copy accessible and lets the visitor pause and resume", () => {
    const { container } = render(<HeroMotion locale="en"><h1 id="om-drive-title">Engine oils</h1><a href="/en/products">Shop oils</a></HeroMotion>);
    const hero = container.querySelector("section")!;
    expect(screen.getByRole("heading", { name: "Engine oils" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Shop oils" })).toHaveAttribute("href", "/en/products");
    expect(hero.dataset.motion).toBe("running");
    hero.style.setProperty("--hero-x", ".8");
    fireEvent.click(screen.getByRole("button", { name: "Pause hero animation" }));
    expect(hero.dataset.motion).toBe("paused");
    expect(hero.style.getPropertyValue("--hero-x")).toBe("0");
    fireEvent.click(screen.getByRole("button", { name: "Play hero animation" }));
    expect(hero.dataset.motion).toBe("running");
  });

  it("responds to a reduced-motion preference change and clears pointer depth", () => {
    const { container } = render(<HeroMotion locale="en"><h1 id="om-drive-title">Engine oils</h1></HeroMotion>);
    const hero = container.querySelector("section")!;
    hero.style.setProperty("--hero-x", ".7");
    act(() => { reduced = true; motionChanged(); });
    expect(hero.dataset.motion).toBe("reduced");
    expect(hero.style.getPropertyValue("--hero-x")).toBe("0");
    act(() => { reduced = false; motionChanged(); });
    expect(hero.dataset.motion).toBe("running");
  });

  it("pauses work outside the viewport and disconnects its observer on unmount", () => {
    const { container, unmount } = render(<HeroMotion locale="ta"><h1 id="om-drive-title">Engine oils</h1></HeroMotion>);
    const hero = container.querySelector("section")!;
    act(() => observerChanged([{ isIntersecting: false }]));
    expect(hero.dataset.active).toBe("false");
    act(() => observerChanged([{ isIntersecting: true }]));
    expect(hero.dataset.active).toBe("true");
    unmount();
    expect(disconnect).toHaveBeenCalled();
  });
});
