"use client";

import { useActionState, useState } from "react";

import { createAdminLoginAction } from "@/features/admin/auth/admin-login-actions";

export function AdminLoginForm() {
  const [state, action, pending] = useActionState(createAdminLoginAction, {});
  const [visible, setVisible] = useState(false);
  return <form noValidate action={action} className="admin-login-fields">
    <label className="admin-field">Name<input name="name" defaultValue={state.name} autoComplete="off" maxLength={100} required/></label>
    <label className="admin-field">Email address<input name="email" type="email" defaultValue={state.email} autoComplete="off" required/></label>
    <label className="admin-field">Password<input name="password" type={visible ? "text" : "password"} autoComplete="new-password" minLength={14} required aria-describedby="admin-password-help"/></label>
    <p className="admin-form-help" id="admin-password-help">At least 14 characters. A few random words work well.</p>
    <label className="admin-login-show"><input type="checkbox" checked={visible} onChange={(event) => setVisible(event.target.checked)}/>Show password</label>
    {state.error && <p className="admin-form-error" role="alert">{state.error}</p>}
    {state.created && <p className="admin-stock-saved" role="status">Login created for {state.created}. Share the password with them privately.</p>}
    <button className="admin-primary-button" disabled={pending}>{pending ? "Creating…" : "Create admin login"}</button>
  </form>;
}
