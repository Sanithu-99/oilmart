import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { canCompareMarketPrice, MARKET_MAX_AGE_MS } from "@/lib/catalog/market-prices";
import { parseMarketPrices } from "@/lib/catalog/market-price-feed";
import { MarketPriceComparison } from "@/components/storefront/market-price-comparison";

const now = Date.parse("2026-12-02T10:00:00Z");
const row = () => ({ sku: "OIL-4L", currency: "LKR", observations: [16000, 17200, 18400].map((price, i) => ({ priceLkr: String(price), checkedAt: new Date(now - 60000).toISOString(), sourceUrl: `https://retailer${i}.lk/oil-4l` })) });
afterEach(() => { cleanup(); vi.useRealTimers(); });

describe("market comparison", () => {
  it("averages real observations in minor units and uses the oldest check", () => {
    expect(parseMarketPrices([row()], now).get("OIL-4L")).toEqual({ averageMinor: "1720000", checkedAt: new Date(now - 60000).toISOString(), sourceCount: 3 });
  });
  it("rejects stale, future, duplicate retailers, missing sources and bad currencies", () => {
    const stale = row(); stale.observations[0]!.checkedAt = new Date(now - MARKET_MAX_AGE_MS).toISOString();
    const future = row(); future.observations[0]!.checkedAt = new Date(now + 1).toISOString();
    const duplicate = row(); duplicate.observations[1]!.sourceUrl = duplicate.observations[0]!.sourceUrl;
    for (const value of [stale, future, duplicate, { ...row(), currency: "USD" }, { ...row(), observations: row().observations.slice(1) }]) expect(parseMarketPrices([value], now).size).toBe(0);
    expect(parseMarketPrices([row(), row()], now).size).toBe(0);
  });
  it("hides request prices, equal/higher prices, non-LKR and expired data", () => {
    const market = parseMarketPrices([row()], now).get("OIL-4L")!;
    expect(canCompareMarketPrice(1550000n, "LKR", market, now)).toBe(true);
    for (const price of [0n, 1720000n, 1800000n]) expect(canCompareMarketPrice(price, "LKR", market, now)).toBe(false);
    expect(canCompareMarketPrice(1550000n, "USD", market, now)).toBe(false);
    expect(canCompareMarketPrice(1550000n, "LKR", market, now + MARKET_MAX_AGE_MS)).toBe(false);
  });
  it("renders a compact labelled comparison and removes it when our price rises", () => {
    vi.useFakeTimers(); vi.setSystemTime(now);
    const market = parseMarketPrices([row()], now).get("OIL-4L")!;
    const { rerender } = render(<MarketPriceComparison priceMinor="1550000" currency="LKR" market={market}/>);
    expect(screen.getByText("SL Market Avg")).toBeInTheDocument();
    expect(screen.getByText("Our Price")).toBeInTheDocument();
    expect(screen.getByText(/updated daily/)).toBeInTheDocument();
    rerender(<MarketPriceComparison priceMinor="1800000" currency="LKR" market={market}/>);
    expect(screen.queryByRole("complementary")).toBeNull();
  });
});
