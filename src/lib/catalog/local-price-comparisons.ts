import { z } from "zod";
import retailers from "./market-retailers.json";
import { MARKET_MAX_AGE_MS } from "./market-prices";

type Retailer = { name: string; city: string | null; address: string | null; locationSource: string | null };
export type LocalCompetitorPrice = { name: string; city: string; address: string; locationSource: string; sourceUrl: string; priceMinor: string; checkedAt: string };
export type ComparisonProduct = { sku: string; slug: string; name: string; priceMinor: string; currency: string; variantCount: number; inStock: boolean; packSize?: string | null };
export type LocalComparisonRow = ComparisonProduct & { competitors: LocalCompetitorPrice[] };
const observation = z.object({ priceLkr: z.string().regex(/^\d{1,9}(?:\.\d{1,2})?$/), checkedAt: z.iso.datetime({ offset: true }), sourceUrl: z.url() });
const product = z.object({ sku: z.string().trim().min(1), currency: z.literal("LKR"), observations: z.array(observation).min(1).max(30) });
const cityKey = (value: string) => value.normalize("NFKC").toLowerCase().replace(/[^a-z0-9]/g, "");

/** Only independently verified addresses in the shop's actual city qualify as local. */
export function localCompetitorPrices(input: unknown, city: string, now = Date.now(), registry: Record<string, Retailer> = retailers): Map<string, LocalCompetitorPrice[]> {
  const result = new Map<string, LocalCompetitorPrice[]>();
  if (!Array.isArray(input) || input.length > 10000) return result;
  const seen = new Set<string>();
  for (const value of input) {
    const parsed = product.safeParse(value);
    if (!parsed.success) continue;
    const { sku, observations } = parsed.data;
    if (seen.has(sku)) { result.delete(sku); continue; }
    seen.add(sku);
    const prices: LocalCompetitorPrice[] = [];
    const hosts = new Set<string>();
    for (const item of observations) {
      const source = new URL(item.sourceUrl);
      const host = source.hostname.toLowerCase().replace(/^www\./, "");
      const retailer = registry[host];
      const checkedAt = Date.parse(item.checkedAt);
      const [rupees, cents = ""] = item.priceLkr.split(".");
      const minor = BigInt(rupees) * 100n + BigInt(cents.padEnd(2, "0"));
      if (source.protocol !== "https:" || source.username || source.password || source.port || !retailer?.city || !retailer.address || !retailer.locationSource || cityKey(retailer.city) !== cityKey(city) || hosts.has(host) || minor <= 0n || checkedAt > now || now - checkedAt >= MARKET_MAX_AGE_MS) continue;
      hosts.add(host);
      prices.push({ ...retailer, city: retailer.city, address: retailer.address, locationSource: retailer.locationSource, sourceUrl: source.href, priceMinor: minor.toString(), checkedAt: item.checkedAt });
    }
    if (prices.length) result.set(sku, prices.sort((a, b) => Number(BigInt(a.priceMinor) - BigInt(b.priceMinor))));
  }
  return result;
}

/** Individual named prices do not imply a market average or a savings claim. */
export function homepageComparisonRows(products: ComparisonProduct[], competitors: ReadonlyMap<string, LocalCompetitorPrice[]>, limit = 4): LocalComparisonRow[] {
  return products.filter(p => p.currency === "LKR" && /^\d+$/.test(p.priceMinor) && BigInt(p.priceMinor) > 0n && p.variantCount === 1 && p.inStock)
    .map(p => ({ ...p, competitors: competitors.get(p.sku) ?? [] }))
    .sort((a, b) => Number(b.competitors.length > 0) - Number(a.competitors.length > 0) || Number(b.sku === "INV-B4856AD3C4") - Number(a.sku === "INV-B4856AD3C4") || a.name.localeCompare(b.name))
    .slice(0, limit);
}
