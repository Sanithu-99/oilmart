import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { homepageComparisonRows, localCompetitorPrices, type ComparisonProduct } from "@/lib/catalog/local-price-comparisons";
import { HomepagePriceComparison } from "@/components/storefront/homepage-price-comparison";

const now = Date.parse("2026-12-05T12:00:00Z");
const registry = {
  "local.example": { name: "Test Local Shop", city: "Dehiwala-Mount Lavinia", address: "Test street, Dehiwala", locationSource: "https://local.example/contact" },
  "colombo.example": { name: "Other City Shop", city: "Colombo", address: "Test street, Colombo", locationSource: "https://colombo.example/contact" },
  "unknown.example": { name: "Unverified Shop", city: null, address: null, locationSource: null },
};
const sample = (host = "local.example", changes = {}) => ({ priceLkr: "17200", checkedAt: "2026-12-05T11:00:00Z", sourceUrl: `https://${host}/exact-4l`, ...changes });
const input = (observations = [sample()]) => [{ sku: "EXACT-4L", currency: "LKR", observations }];
const product: ComparisonProduct = { sku: "EXACT-4L", slug: "exact-4l", name: "Test Oil 4 L", priceMinor: "1550000", currency: "LKR", variantCount: 1, inStock: true, packSize: "4 L" };

describe("homepage same-city comparison", () => {
  it("excludes out-of-city, unverified, stale, future and nonpositive observations", () => {
    const prices = localCompetitorPrices(input([sample(), sample("colombo.example"), sample("unknown.example"), sample("evil.example")]), "Dehiwala–Mount Lavinia", now, registry);
    expect(prices.get("EXACT-4L")).toHaveLength(1);
    expect(prices.get("EXACT-4L")?.[0].name).toBe("Test Local Shop");
    for (const change of [{ checkedAt: "2026-12-04T12:00:00Z" }, { checkedAt: "2026-12-05T13:00:00Z" }, { priceLkr: "0" }, { sourceUrl: "http://local.example/exact-4l" }]) expect(localCompetitorPrices(input([sample("local.example", change)]), "Dehiwala-Mount Lavinia", now, registry).size).toBe(0);
  });
  it("shows individual named comparisons even when our price is higher, without asserting savings", () => {
    const prices = localCompetitorPrices(input(), "Dehiwala-Mount Lavinia", now, registry);
    render(<HomepagePriceComparison products={[{ ...product, priceMinor: "1800000" }]} competitors={prices} locale="en"/>);
    expect(screen.getByRole("link", { name: /Test Local Shop/ })).toHaveAttribute("href", "https://local.example/exact-4l");
    expect(screen.getByText("Dehiwala-Mount Lavinia")).toBeInTheDocument();
    expect(screen.getByText(/18,000/)).toBeInTheDocument();
    expect(screen.getAllByText(/17,200/)).toHaveLength(2);
    expect(screen.queryByText(/you save|lower than|market average/i)).not.toBeInTheDocument();
  });
  it("keeps the featured section and our prices visible when local data is missing", () => {
    render(<HomepagePriceComparison products={[product]} competitors={new Map()} locale="en"/>);
    expect(screen.getByRole("heading", { name: "Compare before you buy." })).toBeInTheDocument();
    expect(screen.getByText(/15,500/)).toBeInTheDocument();
    expect(screen.getByText("No verified same-city listing yet.")).toBeInTheDocument();
    expect(screen.getByRole("img")).toHaveAttribute("aria-label", expect.stringContaining("No verified same-city listing yet."));
  });
  it("omits price-on-request, non-LKR, multiple-pack and unavailable products", () => {
    const products = [product, { ...product, sku: "POR", priceMinor: "0" }, { ...product, sku: "USD", currency: "USD" }, { ...product, sku: "PACKS", variantCount: 2 }, { ...product, sku: "OOS", inStock: false }];
    expect(homepageComparisonRows(products, new Map()).map(p => p.sku)).toEqual(["EXACT-4L"]);
  });
  it("never relabels the existing national sources as same-city retailers", () => {
    const rows = ["oilmart.lk", "cartek.lk", "greasemonkey.lk", "lubricant.lk"].map(host => sample(host));
    expect(localCompetitorPrices(input(rows), "Dehiwala-Mount Lavinia", now).size).toBe(0);
  });
});
