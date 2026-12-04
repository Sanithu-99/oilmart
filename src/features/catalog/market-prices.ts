import "server-only";
import { cache } from "react";
import type { MarketPrices } from "@/lib/catalog/market-prices";
import { parseMarketPrices } from "@/lib/catalog/market-price-feed";
import { marketPriceFeedUrl } from "@/lib/config/market-prices";

/** Daily source observations; hourly reads avoid waiting another day for a newly published feed. */
export const getMarketPrices = cache(async (): Promise<MarketPrices> => {
  const endpoint = marketPriceFeedUrl();
  if (!endpoint) return new Map();
  try {
    if (new URL(endpoint).protocol !== "https:") return new Map();
    const response = await fetch(endpoint, {
      next: { revalidate: 3600 },
      signal: AbortSignal.timeout(4000),
    });
    if (!response.ok) throw new Error("Market feed unavailable");
    return parseMarketPrices(await response.json());
  } catch {
    // Optional comparison must never prevent shopping or expose the private feed URL.
    console.warn("Market price feed unavailable; comparisons hidden.");
    return new Map();
  }
});
