import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const forgotPage = readFileSync(
  path.join(root, "app/forgot-password/page.tsx"),
  "utf8"
);
const resetPage = readFileSync(
  path.join(root, "components/auth/ResetPasswordForm.tsx"),
  "utf8"
);
const loginPage = readFileSync(
  path.join(root, "app/login/page.tsx"),
  "utf8"
);
const types = readFileSync(path.join(root, "lib/auth-types.ts"), "utf8");
const validation = readFileSync(
  path.join(root, "lib/auth-validation.ts"),
  "utf8"
);

import { ApiRequestError, authApi } from "../lib/api.ts";

const ORIGINAL_FETCH = globalThis.fetch;

function jsonResponse(payload, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

test.beforeEach(() => {
  globalThis.fetch = ORIGINAL_FETCH;
});

test.afterEach(() => {
  globalThis.fetch = ORIGINAL_FETCH;
});

test("auth-types declares forgot/reset password payload and response types", () => {
  assert.ok(types.includes("interface ForgotPasswordPayload"));
  assert.ok(types.includes("interface ResetPasswordPayload"));
  assert.ok(types.includes("interface PasswordResetResponseData"));
  const forgotPayload = types.match(
    /interface ForgotPasswordPayload \{[\s\S]*?\}/
  );
  assert.ok(forgotPayload);
  assert.match(forgotPayload[0], /\bemail\b/);
  const resetPayload = types.match(/interface ResetPasswordPayload \{[\s\S]*?\}/);
  assert.ok(resetPayload);
  assert.match(resetPayload[0], /\btoken\b/);
  assert.match(resetPayload[0], /\bpassword\b/);
  assert.match(types, /message: string;/);
});

test("authApi exposes forgotPassword and resetPassword methods", () => {
  assert.ok(authApi.forgotPassword, "authApi.forgotPassword should exist");
  assert.ok(authApi.resetPassword, "authApi.resetPassword should exist");
});

test("forgotPassword sends credentials and correct body", async () => {
  const requests = [];
  globalThis.fetch = async (url, options) => {
    requests.push({
      path: new URL(String(url)).pathname,
      method: options.method,
      body: JSON.parse(options.body),
      credentials: options.credentials,
      cache: options.cache,
    });
    return jsonResponse({ success: true, message: "reset link sent" });
  };

  try {
    await authApi.forgotPassword({ email: "User@Example.com" });
    assert.deepEqual(requests, [
      {
        path: "/api/auth/forgot-password",
        method: "POST",
        body: { email: "User@Example.com" },
        credentials: "include",
        cache: "no-store",
      },
    ]);
  } finally {
    globalThis.fetch = ORIGINAL_FETCH;
  }
});

test("resetPassword sends credentials and correct body", async () => {
  const requests = [];
  globalThis.fetch = async (url, options) => {
    requests.push({
      path: new URL(String(url)).pathname,
      method: options.method,
      body: JSON.parse(options.body),
      credentials: options.credentials,
    });
    return jsonResponse({ success: true, message: "password updated" });
  };

  try {
    await authApi.resetPassword({ token: "reset-token-123", password: "NewPassword1" });
    assert.deepEqual(requests, [
      {
        path: "/api/auth/reset-password",
        method: "POST",
        body: { token: "reset-token-123", password: "NewPassword1" },
        credentials: "include",
      },
    ]);
  } finally {
    globalThis.fetch = ORIGINAL_FETCH;
  }
});

test("forgotPassword propagates ApiRequestError on network failure", async () => {
  globalThis.fetch = async () => {
    throw new Error("network down");
  };

  try {
    await authApi.forgotPassword({ email: "a@example.com" });
    assert.fail("expected ApiRequestError");
  } catch (error) {
    assert.ok(error instanceof ApiRequestError);
    assert.equal(error.status, 0);
  } finally {
    globalThis.fetch = ORIGINAL_FETCH;
  }
});

test("forgotPassword propagates backend 503 message", async () => {
  globalThis.fetch = async () =>
    jsonResponse(
      {
        success: false,
        message: "Password reset is temporarily unavailable. Please try again later.",
      },
      503
    );

  try {
    await authApi.forgotPassword({ email: "a@example.com" });
    assert.fail("expected ApiRequestError");
  } catch (error) {
    assert.ok(error instanceof ApiRequestError);
    assert.equal(error.status, 503);
    assert.match(error.message, /temporarily unavailable/);
  } finally {
    globalThis.fetch = ORIGINAL_FETCH;
  }
});

test("forgotPassword propagates backend 429 message", async () => {
  globalThis.fetch = async () =>
    jsonResponse(
      { success: false, message: "Too many password reset requests. Please try again later." },
      429
    );

  try {
    await authApi.forgotPassword({ email: "a@example.com" });
    assert.fail("expected ApiRequestError");
  } catch (error) {
    assert.ok(error instanceof ApiRequestError);
    assert.equal(error.status, 429);
    assert.match(error.message, /Too many password reset requests/);
  } finally {
    globalThis.fetch = ORIGINAL_FETCH;
  }
});

test("resetPassword propagates invalid/expired/used token 400", async () => {
  globalThis.fetch = async () =>
    jsonResponse(
      { success: false, message: "Password reset is invalid or has expired." },
      400
    );

  try {
    await authApi.resetPassword({ token: "bad-token", password: "NewPassword1" });
    assert.fail("expected ApiRequestError");
  } catch (error) {
    assert.ok(error instanceof ApiRequestError);
    assert.equal(error.status, 400);
    assert.match(error.message, /invalid or has expired/);
  } finally {
    globalThis.fetch = ORIGINAL_FETCH;
  }
});

test("resetPassword success resolves without throwing", async () => {
  globalThis.fetch = async () =>
    jsonResponse({
      success: true,
      message: "Your password has been updated. Please log in again.",
    });

  try {
    await authApi.resetPassword({
      token: "valid-token",
      password: "NewPassword1",
    });
  } finally {
    globalThis.fetch = ORIGINAL_FETCH;
  }
});

test("forgot-password page reuses validateEmail and shows inline errors", () => {
  assert.ok(forgotPage.includes("validateEmail"));
  assert.ok(forgotPage.includes('id="forgot-email"'));
  assert.ok(forgotPage.includes('role="alert"'));
  assert.ok(forgotPage.includes("text-destructive"));
});

test("forgot-password page disables controls while submitting", () => {
  assert.ok(forgotPage.includes("disabled={isDisabled}"));
  assert.ok(forgotPage.includes("const isDisabled = isSubmitting || submitting"));
});

test("forgot-password page never claims email delivery is confirmed", () => {
  assert.doesNotMatch(forgotPage, /email (has|was|will be) (delivered|sent|confirmed)/i);
  assert.doesNotMatch(forgotPage, /reset link has definitely been sent/);
  assert.match(
    forgotPage,
    /If an account exists for this email, a password reset link has been sent/
  );
});

test("forgot-password page links back to login", () => {
  assert.ok(forgotPage.includes('href="/login"'));
  assert.ok(forgotPage.includes("Sign in"));
});

test("forgot-password page uses AuthShell and Card layout", () => {
  assert.ok(forgotPage.includes("<AuthShell>"));
  assert.ok(forgotPage.includes("<Card"));
  assert.ok(forgotPage.includes("bg-emerald-600"));
});

test("reset-password page reads token from useSearchParams", () => {
  assert.ok(resetPage.includes("useSearchParams"));
  assert.ok(resetPage.includes('get("token")'));
});

test("reset-password page never stores token in browser storage", () => {
  assert.doesNotMatch(resetPage, /localStorage/);
  assert.doesNotMatch(resetPage, /sessionStorage/);
});

test("reset-password page uses PasswordField for password and confirm", () => {
  assert.ok(resetPage.includes("<PasswordField"));
  assert.ok(resetPage.includes('id="reset-password"'));
  assert.ok(resetPage.includes('id="confirm-reset-password"'));
});

test("reset-password page reuses validatePassword and validateConfirmPassword", () => {
  assert.ok(resetPage.includes("validatePassword"));
  assert.ok(resetPage.includes("validateConfirmPassword"));
});

test("reset-password page disables controls while submitting", () => {
  assert.ok(resetPage.includes("disabled={isDisabled}"));
  assert.ok(resetPage.includes("const isDisabled = isSubmitting || submitting"));
});

test("reset-password page redirects to /login on success and does not auto-login", () => {
  assert.ok(resetPage.includes('router.replace("/login")'));
  assert.doesNotMatch(resetPage, /signIn|auto.?login|setUser|login\(/);
});

test("reset-password page handles missing/malformed token", () => {
  assert.ok(resetPage.includes("missingToken"));
  assert.ok(resetPage.includes("Invalid reset link"));
  assert.ok(resetPage.includes("/forgot-password"));
});

test("login page replaced placeholder dialog with link to /forgot-password", () => {
  assert.doesNotMatch(loginPage, /Automated password reset is not available yet/);
  assert.doesNotMatch(loginPage, /DialogTrigger/);
  assert.match(loginPage, /href="\/forgot-password"/);
  assert.match(loginPage, /Forgot password\?/);
});

test("login page preserved Dialog imports removed", () => {
  assert.doesNotMatch(loginPage, /from "@\/components\/ui\/dialog"/);
});

test("validation reuses existing password rules", () => {
  assert.match(validation, /Password must be at least 6 characters long/);
  assert.match(validation, /uppercase letter/);
  assert.match(validation, /lowercase letter/);
  assert.ok(validation.includes("validateConfirmPassword"));
});

test("pages use responsive single-column layout", () => {
  assert.ok(forgotPage.includes("grid gap-4"));
  assert.ok(resetPage.includes("grid gap-4"));
  assert.ok(forgotPage.includes("h-11"));
  assert.ok(resetPage.includes("h-11"));
});
