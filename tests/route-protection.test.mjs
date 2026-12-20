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
  getDashboardPath,
  isRoleAllowed,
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

test("dashboard layouts use the correct role guard", () => {
  const cases = [
    ["app/dashboard/customer/layout.tsx", "CUSTOMER_ONLY", "CUSTOMER_DASHBOARD"],
    ["app/dashboard/store-manager/layout.tsx", "STORE_MANAGER_ONLY", "STORE_MANAGER_DASHBOARD"],
    ["app/dashboard/admin/layout.tsx", "ADMIN_ONLY", "ADMIN_DASHBOARD"],
  ];

  for (const [file, allowConstant, pathConstant] of cases) {
    const source = read(file);
    assert.match(source, /<RoleGuard/);
    assert.ok(source.includes(allowConstant), `${file} must use ${allowConstant}`);
    assert.ok(source.includes(pathConstant), `${file} must use ${pathConstant}`);
  }

  const guard = read("components/auth/RoleGuard.tsx");
  assert.ok(guard.includes("if (!allowed) return <AccessLoading />;"));
  assert.ok(guard.includes("router.replace(`/login?next="));
  assert.ok(guard.includes("getDashboardPath(user.role)"));
});

test("login preserves a sanitized intended destination", () => {
  const login = read("app/login/page.tsx");
  assert.ok(login.includes("sanitizeRedirectPath"));
  assert.ok(login.includes("router.push(redirectTo ?? \"/\")"));
});

test("session restore refreshes on expired access tokens without token storage", () => {
  const provider = read("components/providers/AuthProvider.tsx");
  assert.ok(provider.includes("error.status === 401"));
  assert.ok(provider.includes("await refreshSession()"));
  assert.ok(provider.includes("refreshPromiseRef"));
  assert.ok(provider.includes("restorePromiseRef"));
  assert.ok(provider.includes("authApi.logout()"));

  const authFiles = [
    "components/providers/AuthProvider.tsx",
    "lib/api.ts",
    "app/login/page.tsx",
    "app/register/page.tsx",
    "app/auth/callback/page.tsx",
    "components/auth/RoleGuard.tsx",
  ];
  for (const file of authFiles) {
    assert.doesNotMatch(read(file), /localStorage|sessionStorage/);
  }
});
