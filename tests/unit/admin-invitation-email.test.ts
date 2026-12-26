import { describe, expect, it } from "vitest";
import { buildAdminInvitationEmail } from "@/features/admin/auth/invitation-email";

describe("admin invitation email", () => {
  it("includes the same one-time setup link and expiry in HTML and plain text", () => {
    const url = "https://shop.example.com/admin/reset-password?token=example&source=invite";
    const email = buildAdminInvitationEmail(url);
    expect(email.text).toContain(url);
    expect(email.text).toContain("30 minutes");
    expect(email.html).toContain('href="https://shop.example.com/admin/reset-password?token=example&amp;source=invite"');
    expect(email.html).toContain("Set my password &amp; get started");
    expect(email.html).toContain("30 minutes");
    expect(email.html).toContain("https://shop.example.com/admin/login");
  });
  it("rejects insecure and credential-bearing links", () => {
    expect(() => buildAdminInvitationEmail("http://shop.example.com/reset")).toThrow();
    expect(() => buildAdminInvitationEmail("https://user:secret@shop.example.com/reset")).toThrow();
  });
});
