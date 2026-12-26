"use client";

import { Camera, ImagePlus, LoaderCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState, type DragEvent, type ReactNode } from "react";

import { addProductPhotoAction } from "@/features/admin/image-actions";
import { PhotoError, resizePhoto } from "@/lib/images/resize-photo";

function usePhotoUpload(productId: string, makeMain: boolean) {
  const router = useRouter();
  const [progress, setProgress] = useState("");
  const [message, setMessage] = useState<{ error: boolean; text: string } | null>(null);

  async function upload(files: File[]) {
    if (!files.length || progress) return;
    setMessage(null);
    let saved = 0;
    const errors: string[] = [];
    for (const [index, file] of files.entries()) {
      setProgress(files.length > 1 ? `Uploading ${index + 1} of ${files.length}…` : "Uploading…");
      try {
        const form = new FormData();
        form.set("productId", productId);
        form.set("photo", await resizePhoto(file));
        form.set("makeMain", String(makeMain && index === 0));
        const result = await addProductPhotoAction(form);
        if (result.error) errors.push(result.error); else saved += 1;
      } catch (error) {
        errors.push(error instanceof PhotoError ? error.message : "The upload was interrupted. Check your connection and try again.");
      }
    }
    setProgress("");
    if (errors.length) setMessage({ error: true, text: [...new Set(errors)].join(" ") });
    else setMessage({ error: false, text: saved === 1 ? "Photo saved." : `${saved} photos saved.` });
    if (saved) router.refresh();
  }
  return { progress, message, upload };
}

/** One tap on a product row: choose a photo and it becomes the product's main picture. */
export function QuickPhotoUpload({ productId, name, hasPhoto, children }: { productId: string; name: string; hasPhoto: boolean; children?: ReactNode }) {
  const input = useRef<HTMLInputElement>(null);
  const { progress, message, upload } = usePhotoUpload(productId, true);
  const label = hasPhoto ? "Change photo" : "Add photo";
  return <div className="admin-quick-photo">
    <button type="button" onClick={() => input.current?.click()} disabled={Boolean(progress)} aria-label={`${label} for ${name}`} title={label} className={hasPhoto ? "" : "is-empty"}>
      {children ?? <ImagePlus size={20} aria-hidden="true"/>}
      <span aria-hidden="true">{progress ? <LoaderCircle size={13} className="animate-spin"/> : <Camera size={13}/>}</span>
    </button>
    <input ref={input} type="file" accept="image/*" hidden aria-label={`Photo file for ${name}`} onChange={(event) => { void upload([...event.target.files ?? []]); event.target.value = ""; }}/>
    {(progress || message) && <small role={message?.error ? "alert" : "status"} className={message?.error ? "is-error" : ""}>{progress || message?.text}</small>}
  </div>;
}

export function ProductPhotoUpload({ productId }: { productId: string }) {
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const { progress, message, upload } = usePhotoUpload(productId, false);
  const drop = (event: DragEvent) => { event.preventDefault(); setOver(false); void upload([...event.dataTransfer.files]); };
  return <div className={`admin-photo-drop ${over ? "is-over" : ""}`} onDragOver={(event) => { event.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={drop}>
    <ImagePlus size={26} aria-hidden="true"/>
    <strong>{progress || "Add photos"}</strong>
    <p>Drag photos here, or choose them from your phone or computer. Large photos are resized for you.</p>
    <button type="button" className="admin-primary-button" disabled={Boolean(progress)} onClick={() => input.current?.click()}><Camera size={16}/>Choose photos</button>
    <input ref={input} type="file" accept="image/*" multiple hidden aria-label="Choose photos" onChange={(event) => { void upload([...event.target.files ?? []]); event.target.value = ""; }}/>
    {message && <p role={message.error ? "alert" : "status"} className={message.error ? "is-error" : "is-saved"}>{message.text}</p>}
  </div>;
}

/** Used while creating a product. The photo is sent with the rest of the form. */
export function NewProductPhoto() {
  const [preview, setPreview] = useState("");
  return <label className="admin-photo-drop admin-new-photo">
    {/* A local preview of the chosen file; next/image cannot optimise blob URLs. */}
    {/* eslint-disable-next-line @next/next/no-img-element */}
    {preview ? <img src={preview} alt="Chosen product photo"/> : <ImagePlus size={26} aria-hidden="true"/>}
    <strong>{preview ? "Change photo" : "Choose a photo"}</strong>
    <p>Use a clear photo of the front label. You can add more after saving.</p>
    <input name="photo" type="file" accept="image/*" className="sr-only" onChange={(event) => { const file = event.target.files?.[0]; if (preview) URL.revokeObjectURL(preview); setPreview(file ? URL.createObjectURL(file) : ""); }}/>
  </label>;
}
