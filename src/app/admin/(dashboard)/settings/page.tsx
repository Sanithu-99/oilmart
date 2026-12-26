import { OperationalForm } from "@/components/operational-form";
import { requireAdminPage } from "@/features/admin/auth/authorization";
import { getBusinessSettings } from "@/features/business/settings";
import { saveBusinessSettings } from "@/features/business/actions";
import { db } from "@/lib/db/client";
import { ShopDetailsForm } from "@/components/admin/shop-details-form";
export default async function Page() {
  await requireAdminPage("settings.manage");
  const settings = await getBusinessSettings();
  const row = await db.storeSetting.findUnique({ where: { key_locale: { key: "business.settings", locale: "EN" } } });
  return <><header className="admin-page-heading"><div><h1>Shop details</h1><p>Update your contact details, opening hours and closure message.</p></div></header>
    <ShopDetailsForm settings={settings} version={row?.updatedAt.toISOString() ?? ""}/>
    <details className="admin-form-card admin-optional-section mt-6"><summary>Advanced calendar & integrations</summary><p className="admin-form-help">For technical setup only. Your holidays, special hours and integration settings are kept when you save shop details above.</p><OperationalForm key={row?.updatedAt.toISOString() ?? "new"} action={saveBusinessSettings} className="request-form"><input type="hidden" name="version" value={row?.updatedAt.toISOString() ?? ""}/><label>Advanced settings (JSON)<textarea name="settings" rows={18} defaultValue={JSON.stringify(settings, null, 2)} required spellCheck={false}/></label><button className="button-primary">Save advanced settings</button></OperationalForm></details></>;
}
