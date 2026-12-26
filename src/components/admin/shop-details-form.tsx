"use client";

import { useActionState, useState } from "react";
import { saveShopDetails } from "@/features/business/actions";
import type { BusinessSettings } from "@/features/business/rules";

const days = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export function ShopDetailsForm({ settings, version }: { settings: BusinessSettings; version: string }) {
  const [state, action, pending] = useActionState(saveShopDetails, {});
  const [open, setOpen] = useState(settings.hours.map(Boolean));
  return <form action={action} aria-label="Shop details" className="admin-editor-form" aria-busy={pending} onReset={(event) => event.preventDefault()}>
    <input type="hidden" name="version" value={state.version ?? version}/>
    <fieldset disabled={pending} className="contents">
      <section className="admin-form-card"><h2>Contact details</h2><p className="admin-form-help">Fields marked * are required.</p><div className="admin-form-grid">
        <label className="admin-field">Shop name *<input name="name" defaultValue={settings.name} maxLength={120} required/></label>
        <label className="admin-field">Phone number *<input name="phone" type="tel" defaultValue={settings.phone} placeholder="+94 71 571 6717" required/></label>
        <label className="admin-field span-2">Email address *<input name="email" type="email" defaultValue={settings.email} required/></label>
        <label className="admin-field span-2">Shop address *<textarea name="address" defaultValue={settings.address} maxLength={500} rows={3} required/></label>
      </div></section>
      <section className="admin-form-card"><h2>Opening hours</h2><p className="admin-form-help">Tick the days you open. Times are Sri Lanka time.</p>{days.map((day, index) => <div className="admin-hours-row" key={day}>
        <label className="admin-check"><input name={`open-${index}`} type="checkbox" checked={open[index]} onChange={(event) => setOpen(open.map((value, i) => i === index ? event.target.checked : value))}/><span>{day}</span></label>
        <label className="admin-field">Opens<input aria-label={`${day} opens`} name={`opens-${index}`} type="time" defaultValue={settings.hours[index]?.opens ?? "09:00"} disabled={!open[index]} required={open[index]}/></label>
        <label className="admin-field">Closes<input aria-label={`${day} closes`} name={`closes-${index}`} type="time" defaultValue={settings.hours[index]?.closes ?? "19:30"} disabled={!open[index]} required={open[index]}/></label>
      </div>)}</section>
      <section className="admin-form-card"><h2>Temporary closure</h2><label className="admin-check"><input name="temporarilyClosed" type="checkbox" defaultChecked={settings.temporarilyClosed}/><span>Shop temporarily closed</span></label><label className="admin-field">Message for customers<textarea name="closureNotice" rows={2} maxLength={1000} defaultValue={settings.closureNotice} placeholder="For example: Closed today. We reopen tomorrow."/></label></section>
      <details className="admin-form-card admin-optional-section"><summary>Courier collection hours</summary><div className="admin-form-grid"><label className="admin-field">Collection starts *<input type="time" name="courierOpens" defaultValue={settings.courier.opens} required/></label><label className="admin-field">Collection ends *<input type="time" name="courierCloses" defaultValue={settings.courier.closes} required/></label></div></details>
      <div className="admin-sticky-save"><button className="admin-primary-button">{pending ? "Saving…" : "Save shop details"}</button></div>
    </fieldset>
    {state.error && <p role="alert" className="admin-form-card admin-price-warning">{state.error}</p>}
    {state.message && <p role="status" className="admin-form-card">{state.message}</p>}
  </form>;
}
