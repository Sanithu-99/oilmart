"use server";
import { headers } from "next/headers";
import { createHash } from "node:crypto";
import { z } from "zod";
import { getBusinessSettings } from "@/features/business/settings";
import { assertPersistentRateLimit } from "@/lib/security/admin-rate-limit";
import { parseGoogleReviews, type GoogleReview } from "./google-reviews";
export type PlaceReviewResult = { error?: string; rating?: number; count?: number; maps?: string; reviews?: GoogleReview[]; attributions?: { displayName: string; uri: string }[] };
/** On-demand only: never persist review/rating content and never bill on ordinary page visits. */
export async function loadGoogleReviewSummary():Promise<PlaceReviewResult>{
 const settings=await getBusinessSettings(),key=process.env.GOOGLE_PLACES_API_KEY;
 if(!settings.googleReviewsEnabled||!key)return {error:"Live review display is not configured. Please open our Google listing."};
 const h=await headers(),ip=createHash("sha256").update(h.get("x-forwarded-for")??"unknown").digest("hex");
 try{
  await assertPersistentRateLimit("google-reviews-ip",ip,3,60*60_000);
  await assertPersistentRateLimit("google-reviews-budget","global",Number(process.env.GOOGLE_REVIEWS_DAILY_LIMIT)||20,24*60*60_000);
  const response=await fetch(`https://places.googleapis.com/v1/places/${encodeURIComponent(process.env.SARANANKARA_PLACE_ID||settings.placeId)}`,{headers:{"X-Goog-Api-Key":key,"X-Goog-FieldMask":"rating,userRatingCount,reviews,googleMapsUri,attributions"},cache:"no-store",redirect:"error",signal:AbortSignal.timeout(4000)});
  if(!response.ok)throw new Error();
  const raw=await response.json();
  const summary=z.object({rating:z.number().min(0).max(5).optional(),userRatingCount:z.number().int().min(0).optional(),googleMapsUri:z.url().startsWith("https://").optional(),attributions:z.array(z.object({displayName:z.string(),uri:z.url().startsWith("https://")})).optional()}).parse(raw);
  return {rating:summary.rating,count:summary.userRatingCount,maps:summary.googleMapsUri,reviews:parseGoogleReviews(raw),attributions:summary.attributions};
 }catch{return {error:"Google reviews are temporarily unavailable. Please open our Google listing."};}
}
