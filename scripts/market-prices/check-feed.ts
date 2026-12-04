import { config } from "dotenv";
import { parseMarketPrices } from "../../src/lib/catalog/market-price-feed";
import { marketPriceFeedUrl } from "../../src/lib/config/market-prices";

config({ path: [".env.local", ".env"], quiet: true });

async function main() {
  const endpoint = marketPriceFeedUrl();
  if (!endpoint || new URL(endpoint).protocol !== "https:") throw new Error("Configure MARKET_PRICE_FEED_URL with the HTTPS /exec URL.");
  const started = Date.now();
  const response = await fetch(endpoint, { signal: AbortSignal.timeout(20000) });
  if (!response.ok || !response.headers.get("content-type")?.includes("application/json")) throw new Error(`Feed returned HTTP ${response.status} without valid JSON content type.`);
  const rows: unknown = await response.json();
  if (!Array.isArray(rows)) throw new Error("Feed must return a JSON array.");
  const prices = parseMarketPrices(rows);
  console.log(JSON.stringify({ status: response.status, responseMs: Date.now() - started, feedProducts: rows.length, validFreshProducts: prices.size, state: rows.length === 0 ? "CONNECTED_NO_OBSERVATIONS" : prices.size === rows.length ? "CONNECTED_VALID" : "CONNECTED_WITH_REJECTED_DATA" }, null, 2));
  if (prices.size !== rows.length) process.exitCode = 1;
}

main().catch(() => {
  // Do not log endpoint URLs: another environment's endpoint may contain private access parameters.
  console.error("Market feed check failed. Verify the configured HTTPS URL, public deployment access and JSON contract.");
  process.exitCode = 1;
});
