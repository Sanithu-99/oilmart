import { canCompareMarketPrice, type MarketPrice } from "@/lib/catalog/market-prices";
import { formatLkr } from "@/lib/pricing/money";

export function MarketPriceComparison({ priceMinor, currency, market, locale = "en" }: {
  priceMinor: string | bigint; currency: string; market?: MarketPrice | null; locale?: string;
}) {
  const price = BigInt(priceMinor);
  if (!canCompareMarketPrice(price, currency, market) || !market) return null;
  const checked = new Intl.DateTimeFormat("en-LK", { dateStyle: "medium", timeZone: "Asia/Colombo" }).format(new Date(market.checkedAt));
  return <aside className="mt-3 rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs" aria-label="Sri Lankan market price comparison" lang="en">
    <dl className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-1">
      <dt className="text-slate-500">SL Market Avg</dt><dd className="text-right text-slate-500"><s>{formatLkr(BigInt(market.averageMinor), locale)}</s></dd>
      <dt className="font-semibold text-[var(--store-accent)]">Our Price</dt><dd className="text-right font-semibold text-[var(--store-accent)]">{formatLkr(price, locale)}</dd>
    </dl>
    <p className="mt-1 text-[10px] leading-snug text-slate-500" title={`Average of ${market.sourceCount} sampled retailers for the same pack; checked ${checked}`}>Market avg. updated daily · <time dateTime={market.checkedAt}>{checked}</time></p>
  </aside>;
}
