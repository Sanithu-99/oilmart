import "server-only";
import { randomUUID } from "node:crypto";
import sharp from "sharp";
import { CommerceError } from "@/features/orders/rules";
/** Stored only in private database settings. Never use public image storage for receipts. */
export async function prepareReceipt(file: FormDataEntryValue | null) {
  if (!(file instanceof File) || !file.size) return null;
  if (file.size > 3*1024*1024) throw new CommerceError("Receipt must be at most 3 MB");
  const input = Buffer.from(await file.arrayBuffer());
  let buffer: Buffer, contentType: string, extension: string;
  if (input.subarray(0,5).toString() === "%PDF-") {
    if (file.type !== "application/pdf" || !input.subarray(-2048).includes(Buffer.from("%%EOF"))) throw new CommerceError("Upload a complete PDF receipt");
    buffer = input; contentType = "application/pdf"; extension = "pdf";
  } else {
    try {
      const image = sharp(input, { limitInputPixels: 20_000_000 });
      const meta = await image.metadata();
      if (!["jpeg","png","webp"].includes(meta.format ?? "")) throw new Error("format");
      buffer = await image.rotate().resize({ width: 1800, height: 1800, fit: "inside", withoutEnlargement: true }).jpeg({ quality: 85 }).toBuffer();
      contentType = "image/jpeg"; extension = "jpg";
    } catch { throw new CommerceError("Upload a valid PDF, JPEG, PNG or WebP receipt"); }
  }
  return { id: randomUUID(), contentType, extension, base64: buffer.toString("base64"), size: buffer.length };
}
