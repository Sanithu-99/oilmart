import { compare } from "bcryptjs";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  tx: { role: { findUniqueOrThrow: vi.fn() }, user: { create: vi.fn(), findUniqueOrThrow: vi.fn(), update: vi.fn() } },
  admin: vi.fn(), audit: vi.fn(), rate: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/db/client", () => ({ db: { $transaction: (work: (tx: unknown) => unknown) => work(mocks.tx) } }));
vi.mock("@/features/admin/audit", () => ({ writeAudit: mocks.audit }));
vi.mock("@/features/admin/auth/authorization", () => ({ requireAdmin: mocks.admin, AuthorizationError: class extends Error {} }));
vi.mock("@/lib/security/admin-rate-limit", () => ({ assertPersistentRateLimit: mocks.rate, RateLimitError: class extends Error {} }));

import { createAdminLoginAction, setAdminLoginAccessAction } from "@/features/admin/auth/admin-login-actions";
import { Prisma } from "@/generated/prisma/client";

function form(values: Record<string, string>) {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) data.set(key, value);
  return data;
}
const person = { name: "Family Member", email: " New@Example.test ", password: "several-random-words" };
const target = (...keys: string[]) => ({ status: "ACTIVE", roles: keys.map((key) => ({ role: { key } })) });

beforeEach(() => {
  vi.resetAllMocks();
  mocks.admin.mockResolvedValue({ id: "me", roles: ["admin"] });
  mocks.tx.role.findUniqueOrThrow.mockResolvedValue({ id: "admin-role" });
  mocks.tx.user.create.mockResolvedValue({ id: "new" });
});

describe("admin logins", () => {
  it("creates an admin with a hashed password and never logs the password", async () => {
    await expect(createAdminLoginAction({}, form(person))).resolves.toEqual({ created: "new@example.test" });
    const { data } = mocks.tx.user.create.mock.calls[0][0];
    expect(data.roles).toEqual({ create: { roleId: "admin-role" } });
    expect(await compare(person.password, data.passwordHash)).toBe(true);
    expect(JSON.stringify(mocks.audit.mock.calls)).not.toContain(person.password);
  });
  it("rejects staff without an admin role, and short passwords", async () => {
    expect((await createAdminLoginAction({}, form({ ...person, password: "short" }))).error).toMatch(/14/);
    mocks.admin.mockResolvedValue({ id: "me", roles: ["support"] });
    await expect(createAdminLoginAction({}, form(person))).rejects.toThrow();
    await expect(setAdminLoginAccessAction(form({ userId: "x", access: "off" }))).rejects.toThrow();
    expect(mocks.tx.user.create).not.toHaveBeenCalled();
  });
  it("refuses an email that already has an account", async () => {
    mocks.tx.user.create.mockRejectedValue(new Prisma.PrismaClientKnownRequestError("exists", { code: "P2002", clientVersion: "test" }));
    expect((await createAdminLoginAction({}, form(person))).error).toMatch(/already has an account/);
  });
  it("turns another admin off, but not yourself, the owner or a customer", async () => {
    mocks.tx.user.findUniqueOrThrow.mockResolvedValue(target("admin"));
    await setAdminLoginAccessAction(form({ userId: "other", access: "off" }));
    expect(mocks.tx.user.update).toHaveBeenCalledWith({ where: { id: "other" }, data: { status: "DISABLED", sessionVersion: { increment: 1 } } });
    mocks.tx.user.update.mockClear();
    await expect(setAdminLoginAccessAction(form({ userId: "me", access: "off" }))).rejects.toThrow();
    for (const roles of [["owner"], ["owner", "admin"], []]) {
      mocks.tx.user.findUniqueOrThrow.mockResolvedValue(target(...roles));
      await expect(setAdminLoginAccessAction(form({ userId: "other", access: "off" }))).rejects.toThrow();
    }
    expect(mocks.tx.user.update).not.toHaveBeenCalled();
  });
});
