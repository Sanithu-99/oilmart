import { afterEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { getGoogleReviews, parseGoogleReviews } from "@/features/catalog/google-reviews";

const review = (name: string, date: string, rating = 5) => ({ name, rating, publishTime: date,
  authorAttribution: { displayName: "Customer", uri: "https://www.google.com/maps/contrib/123" },
  originalText: { text: "An actual review from the configured Google response.", languageCode: "en" },
});
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

describe("live Google reviews", () => {
  it("does not call a paid service without configured credentials", async () => {
    vi.stubEnv("GOOGLE_PLACES_API_KEY", ""); vi.stubEnv("GOOGLE_PLACE_ID", "");
    const fetcher = vi.fn(); vi.stubGlobal("fetch", fetcher);
    expect(await getGoogleReviews()).toEqual([]);
    expect(fetcher).not.toHaveBeenCalled();
  });
  it("preserves original author, text, rating and date; rejects unsafe attributions and deduplicates", () => {
    const old = review("old", "2025-11-01T12:00:00Z", 2);
    const recent = review("recent", "2026-11-01T12:00:00Z");
    const invalid = { ...review("invalid", "2026-11-02T12:00:00Z"), authorAttribution: { displayName: "Unsafe", uri: "javascript:alert(1)" } };
    expect(parseGoogleReviews({ reviews: [old, recent, recent, invalid] })).toEqual([recent, old]);
  });
  it("keeps keys in server headers, disables content caching and survives provider failures", async () => {
    vi.stubEnv("GOOGLE_PLACES_API_KEY", "test-key"); vi.stubEnv("GOOGLE_PLACE_ID", "test-place");
    const fetcher = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ reviews: [review("one", "2026-11-01T12:00:00Z")] }) });
    vi.stubGlobal("fetch", fetcher);
    expect(await getGoogleReviews()).toHaveLength(1);
    expect(fetcher).toHaveBeenCalledWith("https://places.googleapis.com/v1/places/test-place", expect.objectContaining({ cache: "no-store", headers: { "X-Goog-Api-Key": "test-key", "X-Goog-FieldMask": "reviews" } }));
    fetcher.mockRejectedValue(new Error("timeout"));
    expect(await getGoogleReviews()).toEqual([]);
  });
});
