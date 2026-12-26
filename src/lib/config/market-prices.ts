/** Public central database, refreshed by the scheduled retailer collector. */
export const PUBLIC_MARKET_PRICE_FEED_URL = "https://raw.githubusercontent.com/Sanithu-99/oilmart/market-price-data/prices.json";

/** An explicit empty override disables comparisons; an absent override uses the approved feed. */
export function marketPriceFeedUrl(override = process.env.MARKET_PRICE_FEED_URL) {
  return override === undefined ? PUBLIC_MARKET_PRICE_FEED_URL : override.trim();
}
