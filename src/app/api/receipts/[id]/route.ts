import { getCurrentCustomer } from "@/features/customer/auth/authorization";
import { getAuthorizedAdmin } from "@/features/admin/auth/authorization";
import { db } from "@/lib/db/client";
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[a-f0-9-]{36}$/.test(id)) return new Response(null, { status: 404 });
  const [customer, admin] = await Promise.all([getCurrentCustomer(), getAuthorizedAdmin("orders.read")]);
  if (!customer && !admin) return new Response(null, { status: 404 });
  const row = await db.storeSetting.findUnique({ where: { key_locale: { key: `payment.receipt.${id}`, locale: "EN" } } });
  const value = row?.value as { customerId?: string; base64?: string; extension?: string } | undefined;
  if (!value?.base64 || (!admin && value.customerId !== customer?.id)) return new Response(null, { status: 404 });
  return new Response(Buffer.from(value.base64, "base64"), { headers: { "content-type": "application/octet-stream", "content-disposition": `attachment; filename="receipt-${id}.${value.extension === "pdf" ? "pdf" : "jpg"}"`, "cache-control": "private, no-store", "x-content-type-options": "nosniff", "x-robots-tag": "noindex, nofollow", "content-security-policy": "sandbox; default-src 'none'" } });
}
