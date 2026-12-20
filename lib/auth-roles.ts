import type { UserRole } from "./auth-types";

// Mirrored from auth-types with type-only imports so this pure helper can also
// be loaded directly by the Node test runner.
const ROLES = {
  CUSTOMER: "customer",
  STORE_MANAGER: "store_manager",
  ADMIN: "admin",
} as const;

export const CUSTOMER_DASHBOARD = "/dashboard/customer";
export const STORE_MANAGER_DASHBOARD = "/dashboard/store-manager";
export const ADMIN_DASHBOARD = "/dashboard/admin";

export const DASHBOARD_PATHS: Readonly<Record<UserRole, string>> = Object.freeze({
  [ROLES.CUSTOMER]: CUSTOMER_DASHBOARD,
  [ROLES.STORE_MANAGER]: STORE_MANAGER_DASHBOARD,
  [ROLES.ADMIN]: ADMIN_DASHBOARD,
});

export const CUSTOMER_ONLY: readonly UserRole[] = Object.freeze([ROLES.CUSTOMER]);
export const STORE_MANAGER_ONLY: readonly UserRole[] = Object.freeze([
  ROLES.STORE_MANAGER,
]);
export const ADMIN_ONLY: readonly UserRole[] = Object.freeze([ROLES.ADMIN]);

export function getDashboardPath(role: UserRole): string {
  return DASHBOARD_PATHS[role] ?? CUSTOMER_DASHBOARD;
}

export function isRoleAllowed(
  role: UserRole,
  allowed: readonly UserRole[]
): boolean {
  return allowed.includes(role);
}

/** Only allow internal dashboard paths as post-login destinations. */
export function sanitizeRedirectPath(value: string | null | undefined): string | null {
  if (typeof value !== "string" || !value) return null;
  if (value === "/dashboard" || value.startsWith("/dashboard/")) {
    if (value.startsWith("//") || value.includes("\\") || value.includes("..")) {
      return null;
    }
    return value;
  }
  return null;
}
