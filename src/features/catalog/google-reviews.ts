import "server-only";
import { z } from "zod";

const httpsUrl = z.url().refine((url) => url.startsWith("https://"));
const reviewSchema = z.object({
  name: z.string().min(1),
  authorAttribution: z.object({ displayName: z.string().min(1), uri: httpsUrl.optional(), photoUri: httpsUrl.optional() }),
  rating: z.number().min(1).max(5),
  publishTime: z.iso.datetime(),
  originalText: z.object({ text: z.string().min(1), languageCode: z.string().optional() }).optional(),
  text: z.object({ text: z.string().min(1), languageCode: z.string().optional() }).optional(),
  googleMapsUri: httpsUrl.optional(),
});
export type GoogleReview = z.infer<typeof reviewSchema>;

export function parseGoogleReviews(value: unknown): GoogleReview[] {
  const result = z.object({ reviews: z.array(z.unknown()).optional() }).safeParse(value);
  if (!result.success) return [];
  const unique = new Map<string, GoogleReview>();
  for (const entry of result.data.reviews ?? []) {
    const review = reviewSchema.safeParse(entry);
    if (review.success && (review.data.originalText || review.data.text)) unique.set(review.data.name, review.data);
  }
  return [...unique.values()].sort((a, b) => Date.parse(b.publishTime) - Date.parse(a.publishTime)).slice(0, 5);
}

/** Google selects up to five reviews by relevance. Do not claim these are the latest five. */
export async function getGoogleReviews(): Promise<GoogleReview[]> {
  const key = process.env.GOOGLE_PLACES_API_KEY?.trim();
  const placeId = process.env.GOOGLE_PLACE_ID?.trim();
  if (!key || !placeId || !/^[\w-]+$/.test(placeId)) return [];
  try {
    const response = await fetch(`https://places.googleapis.com/v1/places/${encodeURIComponent(placeId)}`, {
      headers: { "X-Goog-Api-Key": key, "X-Goog-FieldMask": "reviews" },
      cache: "no-store", signal: AbortSignal.timeout(4000),
    });
    if (!response.ok) return [];
    return parseGoogleReviews(await response.json());
  } catch {
    // Provider errors must not prevent the catalogue from loading or expose credentials.
    return [];
  }
}
