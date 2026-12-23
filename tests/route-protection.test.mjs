import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  ADMIN_DASHBOARD,
  ADMIN_ONLY,
  CUSTOMER_DASHBOARD,
  CUSTOMER_ONLY,
  STORE_MANAGER_DASHBOARD,
  STORE_MANAGER_ONLY,
  buildPaymentLoginUrl,
  buildProductLoginUrl,
  getDashboardPath,
  getRoleLabel,
  isRoleAllowed,
  resolveAuthenticatedLoginRedirect,
  resolvePostLoginDestination,
  sanitizeRedirectPath,
} from "../lib/auth-roles.ts";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (relative) => readFileSync(path.join(root, relative), "utf8");

test("each role maps to its own dashboard", () => {
  assert.equal(getDashboardPath("customer"), CUSTOMER_DASHBOARD);
  assert.equal(getDashboardPath("store_manager"), STORE_MANAGER_DASHBOARD);
  assert.equal(getDashboardPath("admin"), ADMIN_DASHBOARD);
});

test("role guards reject cross-role access", () => {
  assert.ok(isRoleAllowed("customer", CUSTOMER_ONLY));
  assert.ok(!isRoleAllowed("customer", STORE_MANAGER_ONLY));
  assert.ok(!isRoleAllowed("customer", ADMIN_ONLY));

  assert.ok(isRoleAllowed("store_manager", STORE_MANAGER_ONLY));
  assert.ok(!isRoleAllowed("store_manager", CUSTOMER_ONLY));
  assert.ok(!isRoleAllowed("store_manager", ADMIN_ONLY));

  assert.ok(isRoleAllowed("admin", ADMIN_ONLY));
  assert.ok(!isRoleAllowed("admin", CUSTOMER_ONLY));
  assert.ok(!isRoleAllowed("admin", STORE_MANAGER_ONLY));
});

test("post-login redirect only accepts internal dashboard paths", () => {
  assert.equal(sanitizeRedirectPath("/dashboard"), "/dashboard");
  assert.equal(sanitizeRedirectPath("/dashboard/customer"), "/dashboard/customer");
  assert.equal(sanitizeRedirectPath("/dashboard/admin"), "/dashboard/admin");
  assert.equal(sanitizeRedirectPath("/dashboard/store-manager"), "/dashboard/store-manager");
  assert.equal(sanitizeRedirectPath(null), null);
  assert.equal(sanitizeRedirectPath(""), null);
  assert.equal(sanitizeRedirectPath("https://evil.example.com"), null);
  assert.equal(sanitizeRedirectPath("//evil.example.com"), null);
  assert.equal(sanitizeRedirectPath("/\\evil"), null);
  assert.equal(sanitizeRedirectPath("/dashboard/../login"), null);
  assert.equal(sanitizeRedirectPath("/login"), null);
});

test("each role gets its own default dashboard redirect", () => {
  assert.equal(resolvePostLoginDestination("customer", null), CUSTOMER_DASHBOARD);
  assert.equal(
    resolvePostLoginDestination("store_manager", undefined),
    STORE_MANAGER_DASHBOARD
  );
  assert.equal(resolvePostLoginDestination("admin", null), ADMIN_DASHBOARD);
  assert.equal(resolvePostLoginDestination("customer", "/dashboard"), CUSTOMER_DASHBOARD);
  assert.equal(
    resolvePostLoginDestination("store_manager", "/dashboard"),
    STORE_MANAGER_DASHBOARD
  );
  assert.equal(resolvePostLoginDestination("admin", "/dashboard"), ADMIN_DASHBOARD);

  assert.equal(getRoleLabel("customer"), "Customer");
  assert.equal(getRoleLabel("store_manager"), "Store manager");
  assert.equal(getRoleLabel("admin"), "Admin");
});

test("an authenticated visitor on login is redirected to their role dashboard", () => {
  assert.equal(
    resolveAuthenticatedLoginRedirect({ role: "customer" }),
    CUSTOMER_DASHBOARD
  );
  assert.equal(
    resolveAuthenticatedLoginRedirect({ role: "store_manager" }),
    STORE_MANAGER_DASHBOARD
  );
  assert.equal(
    resolveAuthenticatedLoginRedirect({ role: "admin" }),
    ADMIN_DASHBOARD
  );
  assert.equal(resolveAuthenticatedLoginRedirect(null), null);
});

test("post-login preserves a safe intended destination for the same role", () => {
  assert.equal(
    resolvePostLoginDestination("customer", "/dashboard/customer/orders"),
    "/dashboard/customer/orders"
  );
  assert.equal(
    resolvePostLoginDestination("customer", "/dashboard/customer/orders?tab=recent"),
    "/dashboard/customer/orders?tab=recent"
  );
  assert.equal(
    resolvePostLoginDestination("store_manager", "/dashboard/store-manager/products"),
    "/dashboard/store-manager/products"
  );
  assert.equal(
    resolvePostLoginDestination("admin", "/dashboard/admin/users"),
    "/dashboard/admin/users"
  );
});

test("customer login preserves safe payment return URLs and their query strings", () => {
  const successReturn = "/payment/success?session_id=cs_test_Abc123";
  const cancelReturn = "/payment/cancel?order_id=507f1f77bcf86cd799439011";

  assert.equal(sanitizeRedirectPath(successReturn), successReturn);
  assert.equal(sanitizeRedirectPath(cancelReturn), cancelReturn);
  assert.equal(
    buildPaymentLoginUrl(successReturn),
    `/login?next=${encodeURIComponent(successReturn)}`
  );
  assert.equal(
    resolvePostLoginDestination("customer", successReturn),
    successReturn
  );
  assert.equal(
    resolvePostLoginDestination("customer", cancelReturn),
    cancelReturn
  );
  assert.equal(
    resolvePostLoginDestination("admin", successReturn),
    ADMIN_DASHBOARD
  );
  assert.equal(
    sanitizeRedirectPath("/payment/success/extra?session_id=cs_test_Abc123"),
    null
  );
  assert.equal(sanitizeRedirectPath("/payment/success#external"), null);
});

test("customer login accepts only valid product detail return paths", () => {
  const productId = "507f1f77bcf86cd799439011";
  const productPath = `/products/${productId}`;

  assert.equal(sanitizeRedirectPath(productPath), productPath);
  assert.equal(
    buildProductLoginUrl(productId),
    `/login?next=${encodeURIComponent(productPath)}`
  );
  assert.equal(
    resolvePostLoginDestination("customer", productPath),
    productPath
  );
  assert.equal(
    resolvePostLoginDestination("admin", productPath),
    ADMIN_DASHBOARD
  );
  assert.equal(buildProductLoginUrl("not-an-id"), null);
  assert.equal(sanitizeRedirectPath("/products/507f1f77bcf86cd799439011/extra"), null);
  assert.equal(sanitizeRedirectPath("/products/507f1f77bcf86cd799439011?next=https://evil.test"), null);
  assert.equal(sanitizeRedirectPath("/products/../dashboard"), null);
});

test("customer cart and checkout redirects are narrowly allowlisted", () => {
  const orderId = "507f1f77bcf86cd799439011";
  const orderPath = `/checkout?order_id=${orderId}`;

  assert.equal(sanitizeRedirectPath("/cart"), "/cart");
  assert.equal(sanitizeRedirectPath("/checkout"), "/checkout");
  assert.equal(sanitizeRedirectPath(orderPath), orderPath);
  assert.equal(resolvePostLoginDestination("customer", "/cart"), "/cart");
  assert.equal(resolvePostLoginDestination("customer", orderPath), orderPath);
  assert.equal(
    resolvePostLoginDestination("admin", orderPath),
    ADMIN_DASHBOARD
  );
  assert.equal(
    resolvePostLoginDestination("store_manager", "/cart"),
    STORE_MANAGER_DASHBOARD
  );

  for (const destination of [
    "/cart?next=https://evil.example",
    "/checkout?order_id=invalid",
    `/checkout?order_id=${orderId}&next=https://evil.example`,
    `/checkout?order_id=${orderId}&order_id=${orderId}`,
    `/checkout?order_id=${orderId}#external`,
    "//evil.example/checkout",
    "/checkout/extra",
  ]) {
    assert.equal(sanitizeRedirectPath(destination), null, destination);
    assert.equal(
      resolvePostLoginDestination("customer", destination),
      CUSTOMER_DASHBOARD,
      `${destination} must fall back to the customer dashboard`
    );
  }
});

test("post-login rejects invalid, unsafe, or cross-role destinations", () => {
  const customerRejected = [
    "https://evil.example.com",
    "//evil.example.com",
    "/login",
    "/dashboard/../login",
    "/\\evil",
    "/dashboard/admin",
    "/dashboard/admin/users",
    "/dashboard/store-manager",
    "/dashboard/unknown",
  ];
  for (const destination of customerRejected) {
    assert.equal(
      resolvePostLoginDestination("customer", destination),
      CUSTOMER_DASHBOARD,
      `${destination} must fall back to the customer dashboard`
    );
  }

  assert.equal(
    resolvePostLoginDestination("store_manager", "/dashboard/admin"),
    STORE_MANAGER_DASHBOARD
  );
  assert.equal(
    resolvePostLoginDestination("admin", "/dashboard/customer/orders"),
    ADMIN_DASHBOARD
  );
});

test("dashboard layouts render the correct role guard and shared dashboard shell", () => {
  const cases = [
    ["app/dashboard/customer/layout.tsx", "CUSTOMER_ONLY", "CUSTOMER_DASHBOARD"],
    ["app/dashboard/store-manager/layout.tsx", "STORE_MANAGER_ONLY", "STORE_MANAGER_DASHBOARD"],
    ["app/dashboard/admin/layout.tsx", "ADMIN_ONLY", "ADMIN_DASHBOARD"],
  ];

  for (const [file, allowConstant, pathConstant] of cases) {
    const source = read(file);
    assert.match(source, /<RoleGuard/);
    assert.match(source, /<DashboardShell\s+sidebar=\{</);
    assert.ok(source.includes(allowConstant), `${file} must use ${allowConstant}`);
    assert.ok(source.includes(pathConstant), `${file} must use ${pathConstant}`);
  }

  const guard = read("components/auth/RoleGuard.tsx");
  assert.ok(guard.includes("if (!allowed) return <AccessLoading />;"));
  assert.ok(guard.includes("router.replace(`/login?next="));
  assert.ok(guard.includes('router.replace("/login")'));
  assert.ok(guard.includes("getDashboardPath(user.role)"));
});

test("login uses role-aware default redirects and preserves a safe destination", () => {
  const login = read("app/login/page.tsx");
  assert.ok(login.includes("sanitizeRedirectPath"));
  assert.ok(login.includes("resolvePostLoginDestination"));
  assert.ok(login.includes("resolveAuthenticatedLoginRedirect"));
  assert.ok(login.includes("router.replace(destination)"));
  assert.ok(login.includes("router.replace(redirectPath)"));
  assert.ok(login.includes('status === "authenticated"'));
  assert.doesNotMatch(login, /router\.push\(redirectTo \?\? "\/"\)/);
});

test("OAuth callback routes authenticated users to their role dashboard", () => {
  const callback = read("app/auth/callback/page.tsx");
  assert.ok(callback.includes("getDashboardPath(authenticatedUser.role)"));
  assert.doesNotMatch(callback, /router\.replace\("\/"\)/);
});

test("dashboard header shows profile info and wires the logout action", () => {
  const header = read("components/auth/DashboardHeader.tsx");
  assert.ok(header.includes("useAuth()"));
  assert.ok(header.includes("logout"));
  assert.ok(header.includes("logoutController.logout()"));
  assert.ok(header.includes('router.replace("/login")'));
  assert.ok(header.includes("disabled={isLoggingOut}"));
  assert.ok(header.includes('role="alert"'));
  assert.ok(header.includes("getRoleLabel(user.role)"));
  assert.ok(header.includes("getDashboardPath(user.role)"));
  assert.ok(header.includes("user.name"));
  assert.ok(header.includes("user.email"));

  const placeholder = read("components/auth/DashboardPlaceholder.tsx");
  assert.ok(placeholder.includes("DashboardPlaceholder"));
  assert.ok(!placeholder.includes("AuthShell"));
});

test("auth code never stores tokens in browser storage", () => {
  const authFiles = [
    "components/providers/AuthProvider.tsx",
    "components/auth/SessionRecovery.tsx",
    "components/auth/DashboardRedirect.tsx",
    "components/auth/RoleGuard.tsx",
    "components/auth/DashboardHeader.tsx",
    "components/auth/DashboardShell.tsx",
    "components/auth/DashboardPlaceholder.tsx",
    "lib/api.ts",
    "lib/auth-session.ts",
    "lib/auth-logout.ts",
    "lib/auth-roles.ts",
    "app/login/page.tsx",
    "app/register/page.tsx",
    "app/auth/callback/page.tsx",
  ];
  for (const file of authFiles) {
    assert.doesNotMatch(read(file), /localStorage|sessionStorage/);
  }
});

test("dashboard access treats a temporary session error as recoverable, not a logout", () => {
  const guard = read("components/auth/RoleGuard.tsx");
  assert.ok(guard.includes('status === "error"'));
  assert.ok(guard.includes("<SessionRecovery />"));

  const redirect = read("components/auth/DashboardRedirect.tsx");
  assert.ok(redirect.includes('status === "error"'));
  assert.ok(redirect.includes("<SessionRecovery />"));

  const recovery = read("components/auth/SessionRecovery.tsx");
  assert.ok(recovery.includes("restoreSession()"));
});
