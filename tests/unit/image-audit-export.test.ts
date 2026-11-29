// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({ auth: vi.fn(), audit: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/features/admin/auth/authorization", () => ({ getAuthorizedAdmin: m.auth }));
vi.mock("@/features/admin/image-audit", () => ({ getProductImageAudit: m.audit }));
import { GET } from "@/app/admin/(dashboard)/products/images/export/route";
import { auditPhoto } from "@/lib/catalog/image-audit";
beforeEach(() => { vi.resetAllMocks(); });
describe("image upload CSV authorization", () => {
  it("checks catalogue access before querying products", async () => {
    m.auth.mockResolvedValue(null);
    const result = await GET(new Request("https://shop.example.com/admin/products/images/export"));
    expect(result.status).toBe(401); expect(m.auth).toHaveBeenCalledWith("catalog.read"); expect(m.audit).not.toHaveBeenCalled();
  });
  it("returns only filtered rows as a private downloadable CSV", async () => {
    m.auth.mockResolvedValue({ id: "admin1" });
    m.audit.mockResolvedValue({ rows: [auditPhoto({ id: "p1", sku: "SKU1", name: "Velomatic ATF Dexron III 4 L", slug: "velomatic", brand: { name: "Laugfs", slug: "laugfs" }, images: [] }, null)] });
    const result = await GET(new Request("https://shop.example.com/admin/products/images/export?issue=missing&brand=Laugfs&q=Velomatic"));
    expect(result.status).toBe(200); expect(result.headers.get("Cache-Control")).toBe("private, no-store");
    expect(result.headers.get("Content-Disposition")).toContain("attachment;");
    expect(await result.text()).toContain("Velomatic ATF Dexron III 4 L");
  });
});
