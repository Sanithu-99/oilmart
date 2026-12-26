"use server";

import { hash } from "bcryptjs";
import { revalidatePath } from "next/cache";
import { z } from "zod";

import { writeAudit } from "@/features/admin/audit";
import { AuthorizationError, requireAdmin } from "@/features/admin/auth/authorization";
import { Prisma, UserStatus } from "@/generated/prisma/client";
import { canManageAdminLogins } from "@/lib/admin/admin-logins";
import { db } from "@/lib/db/client";
import { assertPersistentRateLimit, RateLimitError } from "@/lib/security/admin-rate-limit";

export type AdminLoginState = { created?: string; error?: string; name?: string; email?: string };

const newAdminSchema = z.object({
  name: z.string().trim().min(2, "Enter their name.").max(100, "That name is too long."),
  email: z.email("Enter a valid email address."),
  // bcrypt ignores everything after 72 bytes.
  password: z.string().min(14, "Use at least 14 characters for the password.").refine((value) => Buffer.byteLength(value) <= 72, "Use a shorter password (72 characters at most)."),
});

async function requireAdminManager() {
  const actor = await requireAdmin("admin.dashboard.read");
  if (!canManageAdminLogins(actor.roles)) throw new AuthorizationError();
  return actor;
}

export async function createAdminLoginAction(_previous: AdminLoginState, form: FormData): Promise<AdminLoginState> {
  const actor = await requireAdminManager();
  const entered = { name: String(form.get("name") ?? "").trim(), email: String(form.get("email") ?? "").trim().toLowerCase() };
  const parsed = newAdminSchema.safeParse({ ...entered, password: String(form.get("password") ?? "") });
  if (!parsed.success) return { ...entered, error: parsed.error.issues[0].message };
  const { name, email, password } = parsed.data;

  try {
    await assertPersistentRateLimit("admin-login-create", actor.id, 20, 60 * 60_000);
    const passwordHash = await hash(password, 12);
    await db.$transaction(async (tx) => {
      const role = await tx.role.findUniqueOrThrow({ where: { key: "admin" } });
      // Existing accounts are never changed here: the unique email makes this fail instead.
      const user = await tx.user.create({ data: { name, email, passwordHash, roles: { create: { roleId: role.id } } } });
      await writeAudit(tx, actor, { action: "ADMIN_LOGIN_CREATED", entityType: "User", entityId: user.id, after: { name, email, role: "admin" } });
    });
  } catch (error) {
    if (error instanceof RateLimitError) return { ...entered, error: error.message };
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") return { ...entered, error: "That email already has an account. Use a different email address." };
    throw error;
  }
  revalidatePath("/admin/admins");
  return { created: email };
}

export async function setAdminLoginAccessAction(form: FormData) {
  const actor = await requireAdminManager();
  const userId = z.string().min(1).parse(form.get("userId"));
  const allow = z.enum(["on", "off"]).parse(form.get("access")) === "on";
  if (userId === actor.id) throw new AuthorizationError("You cannot turn off your own login.");

  await db.$transaction(async (tx) => {
    const user = await tx.user.findUniqueOrThrow({ where: { id: userId }, include: { roles: { include: { role: true } } } });
    const roles = user.roles.map(({ role }) => role.key);
    if (!roles.includes("admin") || roles.includes("owner")) throw new AuthorizationError();
    const status = allow ? UserStatus.ACTIVE : UserStatus.DISABLED;
    if (user.status === status) return;
    await tx.user.update({ where: { id: userId }, data: { status, sessionVersion: { increment: 1 } } });
    await writeAudit(tx, actor, { action: allow ? "ADMIN_LOGIN_ENABLED" : "ADMIN_LOGIN_DISABLED", entityType: "User", entityId: userId, before: { status: user.status }, after: { status } });
  });
  revalidatePath("/admin/admins");
}
