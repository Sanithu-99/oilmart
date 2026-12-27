import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ClientCatalogProduct } from "@/features/catalog/queries";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { normalizeGrade, normalizeGradeSpecifications } from "@/lib/catalog/grades";

vi.mock("@/components/storefront/viewport-video", () => ({ ViewportVideo: () => null }));
vi.mock("@/components/storefront/add-to-cart", () => ({ AddToCart: () => null }));
import { CatalogExperience } from "@/components/storefront/catalog-experience";

beforeEach(() => {
  vi.stubGlobal("IntersectionObserver", class { observe() {} disconnect() {} });
  Object.defineProperty(window, "matchMedia", { configurable: true, value: () => ({ matches: true, addEventListener() {}, removeEventListener() {} }) });
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

const products: ClientCatalogProduct[] = ["DOT3", "DOT 3", "DOT4", "DOT 4"].map((grade, i) => ({
  id: String(i), slug: `brake-${i}`, itemCode: null, sku: `BRAKE-${i}`, name: `Brake fluid ${i}`, shortDescription: null,
  priceMinor: "10000", standardPriceMinor: "10000", priceSource: "STANDARD", currency: "LKR",
  brand: { name: i % 2 ? "Mobil" : "Caltex", slug: i % 2 ? "mobil" : "caltex" },
  category: { name: "Brake Fluids", slug: "brake-fluids" }, catalogueSections: [`${i % 2 ? "Mobil" : "Caltex"} - Brake Fluids`],
  variantCount: 1, images: [], variant: { id: String(i), available: 3 }, available: 3, inStock: true,
  grade, packSize: "1 L", searchText: `brake fluid ${grade.toLowerCase()}`,
}));

describe("catalogue cleanup", () => {
  it("normalizes tags and specification values without combining distinct DOT grades", () => {
    expect(normalizeGrade("dot3")).toBe("DOT 3");
    expect(normalizeGrade(" DOT 4 ")).toBe("DOT 4");
    expect(normalizeGrade("10W-30")).toBe("10W-30");
    expect(normalizeGradeSpecifications({ Grade: "DOT4", Pack: "250 ml" })).toEqual({ Grade: "DOT 4", Pack: "250 ml" });
  });
  it("renders each brand once and retains all products across canonical grade and type filters", () => {
    render(<CatalogExperience products={products} brands={[
      { slug: "caltex", name: "Caltex", count: 2, logoUrl: null },
      { slug: "mobil", name: "Mobil", count: 2, logoUrl: null },
    ]} locale="en" dictionary={getDictionary("en")} showHero/>);
    expect(document.querySelectorAll(".brand-filter-grid button")).toHaveLength(2);
    expect(screen.getAllByRole("button", { name: "Filter by Caltex" })).toHaveLength(1);
    const select = screen.getByRole("combobox", { name: "Preferred Viscosity / Grade" });
    expect(within(select).getAllByRole("option").map((option) => option.textContent)).toEqual(["Any grade", "DOT 3", "DOT 4"]);
    fireEvent.change(select, { target: { value: "DOT 3" } });
    expect(document.querySelector(".catalog-result-heading strong")).toHaveTextContent("2");
    expect(screen.getByRole("heading", { name: "Brake fluid 0" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Brake fluid 1" })).toBeInTheDocument();
    const category = screen.getAllByRole("combobox", { name: "Catalogue section" })[0]!;
    expect(within(category).getAllByRole("option").map((option) => option.textContent)).toEqual(["All catalogue sections", "Brake Fluids"]);
    fireEvent.change(category, { target: { value: "brake-fluids" } });
    expect(document.querySelector(".catalog-result-heading strong")).toHaveTextContent("4");
  });
});
