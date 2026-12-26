"use client";

import { useActionState, useEffect, useRef } from "react";

import { saveProductFormAction, type ProductFormState } from "@/features/admin/catalog-actions";
import { PhotoError, resizePhoto } from "@/lib/images/resize-photo";

async function saveProduct(previous: ProductFormState, form: FormData): Promise<ProductFormState> {
  const photo = form.get("photo");
  if (photo instanceof File && photo.size) {
    try {
      form.set("photo", await resizePhoto(photo));
    } catch (error) {
      return { error: error instanceof PhotoError ? error.message : "The photo couldn't be prepared. Try another one." };
    }
  } else form.delete("photo");
  return saveProductFormAction(previous, form);
}

export function ProductForm({ children }: { children: React.ReactNode }) {
  const [state, action, pending] = useActionState(saveProduct, {});
  const error = useRef<HTMLDivElement>(null);
  useEffect(() => { if (state?.error) error.current?.focus(); }, [state]);

  return <form action={action} className="admin-editor-form" aria-busy={pending} onReset={(event) => event.preventDefault()}>
    {state?.error && <div ref={error} role="alert" tabIndex={-1} className="admin-form-card admin-price-warning">{state.error}</div>}
    {pending && <p role="status">Saving product…</p>}
    <fieldset disabled={pending} className="contents">{children}</fieldset>
  </form>;
}
