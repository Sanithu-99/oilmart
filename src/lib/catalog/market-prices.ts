export const MARKET_MAX_AGE_MS = 24 * 60 * 60 * 1000;
export type MarketPrice = { averageMinor: string; checkedAt: string; sourceCount: number };
export type MarketPrices = ReadonlyMap<string, MarketPrice>;

export function canCompareMarketPrice(price: bigint, currency: string, market?: MarketPrice | null, now = Date.now()) {
  if (!market || currency !== "LKR" || price <= 0n || !/^\d+$/.test(market.averageMinor)) return false;
  const age = now - Date.parse(market.checkedAt);
  return Number.isFinite(age) && age >= 0 && age < MARKET_MAX_AGE_MS && market.sourceCount >= 3 && BigInt(market.averageMinor) > price;
}
