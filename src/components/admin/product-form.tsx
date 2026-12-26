"use client";

import { useActionState, useEffect, useRef } from "react";

import { saveProductFormAction } from "@/features/admin/catalog-actions";

export function ProductForm({ children }: { children: React.ReactNode }) {
  const [state, action, pending] = useActionState(saveProductFormAction, {});
  const error = useRef<HTMLDivElement>(null);
  useEffect(() => { if (state.error) error.current?.focus(); }, [state]);

  return <form action={action} className="admin-editor-form" aria-busy={pending} onReset={(event) => event.preventDefault()}>
    {state.error && <div ref={error} role="alert" tabIndex={-1} className="admin-form-card admin-price-warning">{state.error}</div>}
    {pending && <p role="status">Saving product…</p>}
    <fieldset disabled={pending} className="contents">{children}</fieldset>
  </form>;
}
