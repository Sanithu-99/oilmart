/** Public, owner-approved JSON export. No credentials or private Sheet data are embedded. */
export const PUBLIC_MARKET_PRICE_FEED_URL = "https://script.google.com/macros/s/AKfycbzwtZVIFCFXBr4oWs2Mlnh_DUFbFlnhyj014eLGtRIdQG0HIoN7g3SagA3pmxOgt7Fy/exec";

/** An explicit empty override disables comparisons; an absent override uses the approved feed. */
export function marketPriceFeedUrl(override = process.env.MARKET_PRICE_FEED_URL) {
  return override === undefined ? PUBLIC_MARKET_PRICE_FEED_URL : override.trim();
}
