import { getBusinessSettings } from "@/features/business/settings";
import { resolveAppUrl } from "@/lib/config/app-url";
import { llmsText } from "@/lib/seo/llms";

export async function GET() {
  return new Response(llmsText(resolveAppUrl(), await getBusinessSettings()), {
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=300", "X-Content-Type-Options": "nosniff" },
  });
}
