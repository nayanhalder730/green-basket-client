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

const PAYMENT_RETURN_PATHS = new Set(["/payment/success", "/payment/cancel"]);
const PRODUCT_DETAIL_PATH_PATTERN = /^\/products\/[0-9a-fA-F]{24}$/;
const ORDER_ID_PATTERN = /^[0-9a-fA-F]{24}$/;
const CUSTOMER_FLOW_PATHS = new Set(["/cart", "/checkout"]);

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

const ROLE_LABELS: Readonly<Record<UserRole, string>> = Object.freeze({
  [ROLES.CUSTOMER]: "Customer",
  [ROLES.STORE_MANAGER]: "Store manager",
  [ROLES.ADMIN]: "Admin",
});

export function getRoleLabel(role: UserRole): string {
  return ROLE_LABELS[role] ?? "Member";
}

export function getDashboardPath(role: UserRole): string {
  return DASHBOARD_PATHS[role] ?? CUSTOMER_DASHBOARD;
}

/**
 * Resolves where to send a user after login. A safe dashboard destination that
 * belongs to the user's own role (or the role-neutral /dashboard index) is
 * preserved; anything invalid, cross-role, or otherwise unsafe falls back to
 * the user's role dashboard.
 */
export function resolvePostLoginDestination(
  role: UserRole,
  requestedPath: string | null | undefined
): string {
  const fallback = getDashboardPath(role);
  const safePath = sanitizeRedirectPath(requestedPath);
  if (!safePath) return fallback;

  const pathname = safePath.split(/[?#]/, 1)[0];
  if (role === "customer" && PRODUCT_DETAIL_PATH_PATTERN.test(pathname)) {
    return safePath;
  }
  if (role === "customer" && PAYMENT_RETURN_PATHS.has(pathname)) {
    return safePath;
  }
  if (role === "customer" && CUSTOMER_FLOW_PATHS.has(pathname)) {
    return safePath;
  }
  if (pathname === "/dashboard" || pathname === fallback) return fallback;
  if (pathname.startsWith(`${fallback}/`)) return safePath;
  return fallback;
}

export function buildPaymentLoginUrl(returnPath: string): string | null {
  const safePath = sanitizeRedirectPath(returnPath);
  if (!safePath) return null;

  const pathname = safePath.split(/[?#]/, 1)[0];
  if (!PAYMENT_RETURN_PATHS.has(pathname)) return null;

  return `/login?next=${encodeURIComponent(safePath)}`;
}

export function buildProductLoginUrl(productId: string): string | null {
  if (!/^[0-9a-fA-F]{24}$/.test(productId)) return null;
  const returnPath = `/products/${productId}`;
  return `/login?next=${encodeURIComponent(returnPath)}`;
}

/** Redirect target for an already-authenticated visitor on the login page. */
export function resolveAuthenticatedLoginRedirect(
  user: { role: UserRole } | null
): string | null {
  return user ? getDashboardPath(user.role) : null;
}

export function isRoleAllowed(
  role: UserRole,
  allowed: readonly UserRole[]
): boolean {
  return allowed.includes(role);
}

/** Only allow internal dashboards and explicitly safe customer return paths. */
export function sanitizeRedirectPath(value: string | null | undefined): string | null {
  if (typeof value !== "string" || !value) return null;

  const pathname = value.split(/[?#]/, 1)[0];
  if (CUSTOMER_FLOW_PATHS.has(pathname)) {
    if (value.startsWith("//") || value.includes("\\") || value.includes("#")) {
      return null;
    }
    if (pathname === "/cart") {
      return value === "/cart" ? value : null;
    }
    if (value === "/checkout") return value;

    if (!value.startsWith("/checkout?")) return null;
    const params = new URLSearchParams(value.slice("/checkout?".length));
    const orderIds = params.getAll("order_id");
    if (
      [...params.keys()].length === 1 &&
      orderIds.length === 1 &&
      ORDER_ID_PATTERN.test(orderIds[0] ?? "")
    ) {
      return value;
    }
    return null;
  }

  if (
    PAYMENT_RETURN_PATHS.has(pathname) &&
    !value.startsWith("//") &&
    !value.includes("\\") &&
    !value.includes("#")
  ) {
    return value;
  }

  if (PRODUCT_DETAIL_PATH_PATTERN.test(value)) {
    return value;
  }

  if (value === "/dashboard" || value.startsWith("/dashboard/")) {
    if (value.startsWith("//") || value.includes("\\") || value.includes("..")) {
      return null;
    }
    return value;
  }
  return null;
}
