const MAX_SIDE = 2_000;
const MIN_SIDE = 320;

export class PhotoError extends Error {}

/** Shrinks a camera photo in the browser. Phone photos are often larger than the upload limit. */
export async function resizePhoto(file: File): Promise<File> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    throw new PhotoError(`${file.name} can't be opened here. Save it as a JPEG or PNG and try again.`);
  }
  try {
    if (Math.min(bitmap.width, bitmap.height) < MIN_SIDE) throw new PhotoError(`${file.name} is too small. Use a photo at least ${MIN_SIDE} pixels wide and tall.`);
    const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(MIN_SIDE, Math.round(bitmap.width * scale));
    canvas.height = Math.max(MIN_SIDE, Math.round(bitmap.height * scale));
    const context = canvas.getContext("2d");
    if (!context) throw new PhotoError("This browser can't prepare photos. Try another browser.");
    // Transparent areas become white, matching the shop's product cards.
    context.fillStyle = "#fff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.88));
    if (!blob) throw new PhotoError(`${file.name} couldn't be prepared. Try another photo.`);
    return new File([blob], "photo.jpg", { type: "image/jpeg" });
  } finally {
    bitmap.close();
  }
}
