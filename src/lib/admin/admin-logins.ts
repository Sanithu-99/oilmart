/** Owners and admins may manage logins. Checked on the server, not only in the menu. */
export function canManageAdminLogins(roles: readonly string[]) {
  return roles.includes("owner") || roles.includes("admin");
}
