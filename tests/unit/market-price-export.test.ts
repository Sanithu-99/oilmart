import { readFileSync } from "node:fs";
import { createContext, runInContext } from "node:vm";
import { describe, expect, it, vi } from "vitest";
import { parseMarketPrices } from "@/lib/catalog/market-price-feed";

const source = readFileSync("scripts/market-prices/Code.gs", "utf8");
const now = Date.parse("2026-12-03T10:00:00Z");
const headers = ["sku", "priceLkr", "checkedAt", "sourceUrl"];
const rows = () => [headers, ...[16000, 17200, 18400].map((price, i) => ["OIL-4L", price, new Date(now - 60000), `https://retailer${i}.lk/product`])];

function script(extra: Record<string, unknown> = {}) {
  const context = createContext({ Date, console, ...extra });
  runInContext(source, context);
  return context;
}

describe("Google Sheet market export", () => {
  it("produces the real storefront contract without exposing extra columns", () => {
    const context = script();
    const data = rows().map(row => [...row, "INTERNAL-NOT-EXPORTED"]);
    const feed = context.marketFeedFromRows_(data, now);
    expect(JSON.stringify(feed)).not.toContain("INTERNAL");
    expect(parseMarketPrices(feed, now).get("OIL-4L")?.averageMinor).toBe("1720000");
  });
  it("omits blank starter slots, incomplete, stale and duplicated retailer data", () => {
    const context = script();
    expect(context.marketFeedFromRows_([headers, ["STARTER", "", "", ""]], now)).toHaveLength(0);
    const partial = rows(); partial[1]![1] = "";
    const stale = rows(); stale[1]![2] = new Date(now - 86400000);
    const duplicate = rows(); duplicate[2]![3] = "https://www.retailer0.lk/another-page";
    for (const data of [partial, stale, duplicate]) expect(context.marketFeedFromRows_(data, now)).toHaveLength(0);
  });
  it("refuses unexpected headers and invalid prices or retailer URLs", () => {
    const context = script();
    expect(() => context.marketFeedFromRows_([["wrong"]], now)).toThrow("Expected headers");
    for (const price of [0, -1, 12.345, "LKR 17200", "17,200", Infinity]) expect(context.marketPriceLkr_(price)).toBeNull();
    for (const url of ["http://retailer.lk/item", "https://user@retailer.lk/item", "javascript:alert(1)"]) expect(context.marketSourceHost_(url)).toBeNull();
  });
  it("returns an empty JSON feed if the Sheet cannot be read", () => {
    const output = { setMimeType: vi.fn().mockReturnThis() };
    const content = { createTextOutput: vi.fn().mockReturnValue(output), MimeType: { JSON: "application/json" } };
    const context = script({ SpreadsheetApp: { openById: () => { throw new Error("unavailable"); } }, ContentService: content, console: { error: vi.fn() } });
    expect(context.doGet()).toBe(output);
    expect(content.createTextOutput).toHaveBeenCalledWith("[]");
  });
});
