// @vitest-environment node
import { describe, expect, it } from "vitest";
import { localBusinessSchema, parseOpeningHours, productSchema } from "@/lib/seo/structured-data";
import { publicBrandName } from "@/lib/catalog/brand-names";
import { officialProductImage } from "@/lib/catalog/official-images";
import { manufacturerContent } from "@/lib/catalog/manufacturer-content";

const product = {
  slug: "oil-1l", sku: "OIL-1L", name: "Engine oil 1 L", shortDescription: "A multigrade engine oil.", description: null,
  brand: { name: "Caltex" }, currency: "LKR", priceMinor: 1059050n, inStock: true,
  images: [{ url: "/images/exact.webp" }, { url: "/images/example.webp", representative: true }],
};

describe("store and product structured data", () => {
  it("publishes the current address and phone without inventing unconfirmed hours", () => {
    const schema = localBusinessSchema("https://www.saranankaraoilmart.com/en");
    expect(schema["@type"]).toContain("LocalBusiness");
    expect(schema.address.streetAddress).toBe("70/5B, Dhammalankara Mawatha, Hill Street");
    expect(schema.telephone).toBe("+94715716717");
    expect(schema["@id"]).toBe("https://www.saranankaraoilmart.com/#store");
    expect(schema).not.toHaveProperty("openingHoursSpecification");
  });
  it("accepts explicit schedules, including overnight hours, and rejects malformed rows", () => {
    const hours = parseOpeningHours([
      { dayOfWeek: ["Monday", "Tuesday"], opens: "07:00", closes: "19:00" },
      { dayOfWeek: "https://schema.org/Saturday", opens: "19:00", closes: "03:00" },
      { dayOfWeek: "Funday", opens: "07:00", closes: "19:00" },
      { dayOfWeek: "Sunday", opens: "25:00", closes: "19:00" },
    ]);
    expect(hours).toHaveLength(2);
    expect(hours[1]?.dayOfWeek).toEqual(["Saturday"]);
    expect(localBusinessSchema("https://example.com", hours).openingHoursSpecification).toHaveLength(2);
    expect(parseOpeningHours(null)).toEqual([]);
  });
  it("publishes the displayed price exactly and only exact product photos with absolute URLs", () => {
    const schema = productSchema(product, "en", "https://example.com");
    expect(schema.offers?.price).toBe("10590.50");
    expect(schema.offers?.priceCurrency).toBe("LKR");
    expect(schema.offers?.url).toBe("https://example.com/en/products/oil-1l");
    expect(schema.image).toEqual(["https://example.com/images/exact.webp"]);
    expect(schema.sku).toBe("OIL-1L");
    expect(schema.brand?.name).toBe("Caltex");
  });
  it("does not advertise price-on-request products as free and retains large-price precision", () => {
    expect(productSchema({ ...product, priceMinor: 0n }, "en", "https://example.com")).not.toHaveProperty("offers");
    const schema = productSchema({ ...product, priceMinor: 9007199254740993n, inStock: false }, "en", "https://example.com");
    expect(schema.offers?.price).toBe("90071992547409.93");
    expect(schema.offers?.availability).toBe("https://schema.org/OutOfStock");
  });
});

describe("customer-facing catalogue copy", () => {
  it("corrects the imported brand spelling without changing Petromin", () => {
    expect(publicBrandName("Petrons")).toBe("Petronas");
    expect(publicBrandName("Petromin")).toBe("Petromin");
    expect(manufacturerContent(publicBrandName("Petrons"), "Grease MR3 NLGI3 Loose")?.description).toContain("lithium-based");
  });
  it("uses descriptive alt text without campaign or file-review notes", () => {
    expect(officialProductImage("INV-21CAF07E53")?.alt).toBe("Caltex Delo Gold Ultra SAE 15W-40, 6 litre container");
  });
});
