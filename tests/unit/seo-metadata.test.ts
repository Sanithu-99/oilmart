// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { hasCatalogFilters, languageAlternates, pageMetadata, plainDescription, productMetaDescription, publicPageMetadata, type PublicPage } from "@/lib/seo/metadata";
import { sitemapEntries } from "@/lib/seo/sitemap";
import { llmsText } from "@/lib/seo/llms";
import robots from "@/app/robots";

const base = "https://www.saranankaraoilmart.com";
beforeEach(() => vi.stubEnv("APP_URL", base));
afterEach(() => vi.unstubAllEnvs());

describe("public page search metadata", () => {
  it.each(["en", "si", "ta"] as const)("gives every %s page its own canonical and reciprocal language links", locale => {
    const pages: PublicPage[] = ["home", "about", "contact", "collection", "payment-information", "products", "stock-list"];
    const canonicals = pages.map(page => {
      const data = publicPageMetadata(locale, page);
      const suffix = page === "home" ? "" : `/${page}`;
      expect(data.alternates?.canonical).toBe(`${base}/${locale}${suffix}`);
      expect(data.alternates?.languages).toEqual(languageAlternates(suffix, base));
      expect(data.description?.length).toBeGreaterThan(40);
      expect(data.description!.length).toBeLessThanOrEqual(160);
      expect(data.openGraph).toMatchObject({ url: `${base}/${locale}${suffix}`, siteName: "Saranankara Oil Mart" });
      expect(data.twitter).toMatchObject({ card: "summary_large_image" });
      return data.alternates?.canonical;
    });
    expect(new Set(canonicals).size).toBe(pages.length);
    expect(publicPageMetadata(locale, "stock-list").title).not.toContain("Saranankara Oil Mart");
  });
  it("normalizes descriptions and gives sparse products a factual nonempty fallback", () => {
    expect(plainDescription("<p>Oil</p>\n  <b>1 L</b>")).toBe("Oil 1 L");
    const product = { name: "C932", description: null, shortDescription: null };
    expect(productMetaDescription(product, "en")).toContain("C932");
    expect(productMetaDescription(product, "en")).toContain("Dehiwala");
    expect(productMetaDescription({ ...product, seoDescription: "Owner-reviewed description" }, "en")).toBe("Owner-reviewed description");
    expect(productMetaDescription({ ...product, description: "Detailed product description. ".repeat(30) }, "en").length).toBeLessThanOrEqual(160);
  });
  it("marks search/facet combinations noindex without blocking the main catalogue or tracking URLs", () => {
    expect(hasCatalogFilters({ q: "oil" })).toBe(true);
    expect(hasCatalogFilters({ brand: ["mobil"] })).toBe(true);
    expect(hasCatalogFilters({ utm_source: "chatgpt", q: " " })).toBe(false);
    expect(publicPageMetadata("en", "products", true).robots).toMatchObject({ index: false, follow: true });
    expect(publicPageMetadata("en", "products").robots).toMatchObject({ index: true, follow: true });
  });
  it("uses real product images for previews when supplied", () => {
    const data = pageMetadata("en", "/products/example", { title: "Engine oil", description: "Description", images: ["/images/exact.webp"] });
    expect(data.openGraph?.images).toEqual(["/images/exact.webp"]);
  });
});

describe("sitemap and crawler access", () => {
  it("lists canonical product translations with true modification dates and only approved policy routes", () => {
    const updatedAt = new Date("2026-12-27T12:00:00Z");
    const entries = sitemapEntries(base, [{ slug: "oil-1l", updatedAt }], [
      { key: "policy.privacy", locale: "EN", updatedAt, data: { approvedAt: "2026-12-27" } },
      { key: "policy.privacy", locale: "SI", updatedAt, data: null },
      { key: "policy.not-a-route", locale: "EN", updatedAt, data: { approvedAt: "2026-12-27" } },
    ]);
    expect(entries).toHaveLength(25);
    expect(entries.find(row => row.url.endsWith("/en/contact"))).not.toHaveProperty("lastModified");
    expect(entries.find(row => row.url.endsWith("/ta/products/oil-1l"))).toMatchObject({ lastModified: updatedAt, alternates: { languages: languageAlternates("/products/oil-1l", base) } });
    expect(entries.find(row => row.url.endsWith("/en/privacy"))?.alternates?.languages).toEqual({ en: `${base}/en/privacy`, "x-default": `${base}/en/privacy` });
    expect(entries.some(row => /admin|checkout|account|\?/.test(row.url))).toBe(false);
  });
  it("permits search assistants while preserving private-route exclusions for every agent", () => {
    const data = robots();
    const rules = Array.isArray(data.rules) ? data.rules : [data.rules];
    expect(rules).toHaveLength(1);
    expect(rules[0]!.userAgent).toEqual(expect.arrayContaining(["*", "OAI-SearchBot", "PerplexityBot", "Claude-SearchBot"]));
    expect(rules[0]!.disallow).toEqual(expect.arrayContaining(["/admin", "/api/", "/*/checkout", "/*/reset-password"]));
    expect(data.sitemap).toBe(`${base}/sitemap.xml`);
  });
  it("publishes only the selected public business facts in the optional AI summary", () => {
    const business = { name: "Saranankara Oil Mart", address: "Hill Street, Dehiwala", phone: "+94715716717", email: "info@saranankaraoilmart.com", internalNote: "PRIVATE_TEST_NOTE" };
    const text = llmsText(base, business);
    expect(text).toContain(`${base}/sitemap.xml`);
    expect(text).toContain(business.address);
    expect(text).toContain("does not mean the product is free");
    expect(text).not.toContain("PRIVATE_TEST_NOTE");
    expect(text).not.toMatch(/stock count|quantityOnHand|training|rank guaranteed/i);
  });
});
