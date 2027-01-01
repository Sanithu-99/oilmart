import "@/components/storefront/editorial-storefront.css";

import { CartProvider } from "@/components/storefront/cart-provider";
import { SiteFooter } from "@/components/storefront/site-footer";
import { SiteHeader } from "@/components/storefront/site-header";
import { WhatsAppAssistant } from "@/components/storefront/whatsapp-assistant";
import { locales, requireLocale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { getBusinessSettings } from "@/features/business/settings";
import { resolveAppUrl } from "@/lib/config/app-url";
import { storefrontSchema } from "@/lib/seo/structured-data";

export function generateStaticParams() { return locales.map((locale) => ({ locale })); }

export default async function StorefrontLayout({ children, params }: { children: React.ReactNode; params: Promise<{ locale: string }> }) {
  const locale = requireLocale((await params).locale);
  const dictionary = getDictionary(locale);
  const schema = storefrontSchema(resolveAppUrl(), await getBusinessSettings());
  return <CartProvider><script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema).replace(/</g, "\\u003c") }}/><div className="storefront-shell oilmart-refresh"><SiteHeader locale={locale} dictionary={dictionary}/><main>{children}</main><SiteFooter locale={locale} dictionary={dictionary}/><WhatsAppAssistant dictionary={dictionary}/></div></CartProvider>;
}
