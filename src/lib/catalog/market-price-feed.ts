import { z } from "zod";
import { MARKET_MAX_AGE_MS, type MarketPrice } from "./market-prices";

const observationSchema = z.object({
  priceLkr: z.string().regex(/^\d{1,9}(?:\.\d{1,2})?$/),
  checkedAt: z.iso.datetime({ offset: true }),
  sourceUrl: z.url().refine((value) => value.startsWith("https://")),
});
const rowSchema = z.object({ sku: z.string().trim().min(1), currency: z.literal("LKR"), observations: z.array(observationSchema).min(3).max(30) });

/** Feed prices must refer to the exact SKU, pack, grade and tax basis. Never infer a markup. */
export function parseMarketPrices(input: unknown, now = Date.now()): Map<string, MarketPrice> {
  const prices = new Map<string, MarketPrice>();
  if (!Array.isArray(input) || input.length > 10000) return prices;
  const seen = new Set<string>();
  for (const value of input) {
    const row = rowSchema.safeParse(value);
    if (!row.success) continue;
    const { sku, observations } = row.data;
    if (seen.has(sku)) { prices.delete(sku); continue; }
    seen.add(sku);
    const retailers = new Set<string>();
    let sum = 0n;
    let oldest = now;
    let valid = true;
    for (const observation of observations) {
      const checkedAt = Date.parse(observation.checkedAt);
      const host = new URL(observation.sourceUrl).hostname.toLowerCase().replace(/^www\./, "");
      const [rupees, cents = ""] = observation.priceLkr.split(".");
      const minor = BigInt(rupees!) * 100n + BigInt(cents.padEnd(2, "0"));
      if (minor <= 0n || checkedAt > now || now - checkedAt >= MARKET_MAX_AGE_MS || retailers.has(host)) { valid = false; break; }
      retailers.add(host);
      sum += minor;
      oldest = Math.min(oldest, checkedAt);
    }
    if (!valid) continue;
    const count = BigInt(observations.length);
    prices.set(sku, { averageMinor: ((sum + count / 2n) / count).toString(), checkedAt: new Date(oldest).toISOString(), sourceCount: observations.length });
  }
  return prices;
}
