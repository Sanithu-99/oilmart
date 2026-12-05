import "server-only";
import { cache } from "react";
import { localCompetitorPrices, type LocalCompetitorPrice } from "@/lib/catalog/local-price-comparisons";
import retailers from "@/lib/catalog/market-retailers.json";
import { storeConfig } from "@/lib/config/store";

export const getLocalCompetitorPrices = cache(async (): Promise<ReadonlyMap<string, LocalCompetitorPrice[]>> => {
  // Avoid a network request until at least one same-city source has a verified address.
  if (!Object.values(retailers).some(retailer => retailer.city === storeConfig.address.city && retailer.address && retailer.locationSource)) return new Map();
  try {
    const response = await fetch("https://raw.githubusercontent.com/Sanithu-99/oilmart/market-price-data/comparisons.json", { next: { revalidate: 3600 }, signal: AbortSignal.timeout(4000) });
    if (!response.ok) return new Map();
    return localCompetitorPrices(await response.json(), storeConfig.address.city);
  } catch { return new Map(); }
});
