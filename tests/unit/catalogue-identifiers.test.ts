import { describe, expect, it } from "vitest";
import { availableCatalogueSlug, catalogueSku, catalogueSlug } from "@/lib/catalog/identifiers";

describe("automatic catalogue identifiers", () => {
  it("normalizes names and keeps long slugs within the limit", () => {
    expect(catalogueSlug("  Mobil Super 10W-40 / 1 L  ")).toBe("mobil-super-10w-40-1-l");
    expect(catalogueSlug("Café oils")).toBe("cafe-oils");
    expect(catalogueSlug("Long oil name ".repeat(40)).length).toBeLessThanOrEqual(100);
    expect(catalogueSlug("තෙල්")).toMatch(/^item-[a-f0-9-]+$/);
  });

  it("chooses another URL when a product, category or redirect uses the name", async () => {
    const seen: string[] = [];
    const result = await availableCatalogueSlug("Engine Oils", async (candidate) => {
      seen.push(candidate);
      return seen.length <= 2;
    });
    expect(result).toMatch(/^engine-oils-[a-f0-9]{8}$/);
    expect(seen).toHaveLength(3);
    expect(new Set(seen).size).toBe(3);
  });

  it("generates distinct SKUs for products with identical names", () => {
    expect(catalogueSku()).toMatch(/^OM-[A-F0-9-]+$/);
    expect(catalogueSku()).not.toBe(catalogueSku());
  });
});
