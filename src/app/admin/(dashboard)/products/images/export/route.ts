import { getAuthorizedAdmin } from "@/features/admin/auth/authorization";
import { getProductImageAudit } from "@/features/admin/image-audit";
import { filterImageAudit, imageAuditCsv, imageAuditFilters } from "@/lib/catalog/image-audit";

export async function GET(request: Request) {
  if (!await getAuthorizedAdmin("catalog.read")) return new Response("Administrator catalogue access required", { status: 401, headers: { "Cache-Control": "private, no-store" } });
  const params = new URL(request.url).searchParams;
  const issue = imageAuditFilters.find(value => value === params.get("issue")) ?? "missing";
  const audit = await getProductImageAudit();
  const rows = filterImageAudit(audit.rows, issue, (params.get("q") ?? "").slice(0, 200), params.get("brand") ?? "");
  return new Response(imageAuditCsv(rows), { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="oilmart-product-photos-${issue}.csv"`, "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" } });
}
