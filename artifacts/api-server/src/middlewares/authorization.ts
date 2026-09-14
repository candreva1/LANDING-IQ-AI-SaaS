import type { User } from "@workspace/db";

export function isRoleAllowed(
  currentRole: User["role"],
  allowedRoles: User["role"][],
): boolean {
  return allowedRoles.includes(currentRole);
}