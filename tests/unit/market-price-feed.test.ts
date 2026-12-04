import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("react", () => ({ cache: (fn: unknown) => fn }));
import { getMarketPrices } from "@/features/catalog/market-prices";
import { PUBLIC_MARKET_PRICE_FEED_URL } from "@/lib/config/market-prices";

const fetchMock = vi.fn();
beforeEach(() => { vi.stubGlobal("fetch", fetchMock); fetchMock.mockReset(); vi.stubEnv("MARKET_PRICE_FEED_URL", "https://example.test/prices"); });
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); vi.restoreAllMocks(); });

describe("optional market feed", () => {
  it("uses the approved public export when no environment override is configured", async () => {
    vi.stubEnv("MARKET_PRICE_FEED_URL", undefined);
    fetchMock.mockResolvedValueOnce({ ok: true, json: async () => [] });
    expect((await getMarketPrices()).size).toBe(0);
    expect(fetchMock).toHaveBeenCalledWith(PUBLIC_MARKET_PRICE_FEED_URL, expect.any(Object));
  });
  it("does no networking when disabled or non-HTTPS", async () => {
    for (const value of ["", "http://example.test/prices", "invalid"]) {
      vi.stubEnv("MARKET_PRICE_FEED_URL", value);
      expect((await getMarketPrices()).size).toBe(0);
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it("hides comparisons on timeout, bad HTTP or malformed responses", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    fetchMock.mockRejectedValueOnce(new Error("timeout"));
    expect((await getMarketPrices()).size).toBe(0);
    fetchMock.mockResolvedValueOnce({ ok: false });
    expect((await getMarketPrices()).size).toBe(0);
    fetchMock.mockResolvedValueOnce({ ok: true, json: async () => ({ invalid: true }) });
    expect((await getMarketPrices()).size).toBe(0);
  });
  it("reads a daily feed with an hourly cache and only returns validated observations", async () => {
    const checkedAt = new Date(Date.now() - 60000).toISOString();
    fetchMock.mockResolvedValueOnce({ ok: true, json: async () => [{ sku: "EXACT-4L", currency: "LKR", observations: [1, 2, 3].map(i => ({ sourceUrl: `https://retailer${i}.lk/product`, priceLkr: "17200", checkedAt })) }] });
    expect((await getMarketPrices()).get("EXACT-4L")?.averageMinor).toBe("1720000");
    expect(fetchMock).toHaveBeenCalledWith("https://example.test/prices", expect.objectContaining({ next: { revalidate: 3600 }, signal: expect.any(AbortSignal) }));
  });
});
