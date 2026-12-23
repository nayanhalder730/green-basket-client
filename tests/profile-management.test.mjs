import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { ApiRequestError, authApi } from "../lib/api.ts";
import {
  profilePayloadFromValues,
  validateProfileForm,
} from "../lib/profile-utils.ts";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (relative) => readFileSync(path.join(root, relative), "utf8");

const validValues = {
  name: "Customer Name",
  avatarUrl: "https://images.example.test/profile.png",
  phone: "+880 1712-345678",
};

function success(data) {
  return new Response(JSON.stringify({ success: true, data }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
}

test("profile validation accepts supported fields and normalizes cleared optional fields", () => {
  assert.deepEqual(validateProfileForm(validValues), {});
  assert.deepEqual(
    profilePayloadFromValues({ name: "  Customer Name ", avatarUrl: " ", phone: " " }),
    { name: "Customer Name", avatarUrl: null, phone: null }
  );
});

test("profile validation rejects invalid names, photo URLs, and phone numbers", () => {
  assert.ok(validateProfileForm({ ...validValues, name: "A" }).name);
  assert.ok(validateProfileForm({ ...validValues, name: "N".repeat(81) }).name);
  assert.ok(validateProfileForm({ ...validValues, avatarUrl: "javascript:alert(1)" }).avatarUrl);
  assert.ok(validateProfileForm({ ...validValues, phone: "not a phone" }).phone);
});

test("authApi updates the authenticated profile with the exact PATCH contract and cookies", async () => {
  const originalFetch = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (url, options) => {
    calls.push({ url: String(url), options });
    return success({ user: { id: "user-1", ...validValues, email: "user@example.test" } });
  };

  try {
    const payload = profilePayloadFromValues(validValues);
    const response = await authApi.updateProfile(payload);
    assert.equal(response.user.name, "Customer Name");
    assert.equal(new URL(calls[0].url).pathname, "/api/auth/me");
    assert.equal(calls[0].options.method, "PATCH");
    assert.equal(calls[0].options.credentials, "include");
    assert.deepEqual(JSON.parse(calls[0].options.body), payload);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("authApi preserves profile update API failures", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () =>
    new Response(JSON.stringify({ success: false, message: "Profile update rejected." }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });

  try {
    await assert.rejects(
      authApi.updateProfile(profilePayloadFromValues(validValues)),
      (error) => error instanceof ApiRequestError && error.status === 400 && error.message === "Profile update rejected."
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("customer, admin, and manager personal profiles use the shared form", () => {
  const form = read("components/account/ProfileFormExperience.tsx");
  const customerPage = read("app/dashboard/customer/profile/page.tsx");
  const adminPage = read("app/dashboard/admin/profile/page.tsx");
  const managerPage = read("app/dashboard/store-manager/account/page.tsx");
  const customerNav = read("components/customer/CustomerDashboardNav.tsx");
  const adminNav = read("components/admin/AdminNavigation.tsx");
  const managerNav = read("components/store-manager/StoreManagerNavigation.tsx");

  assert.match(customerPage, /accountType="Customer"/);
  assert.match(adminPage, /accountType="Admin"/);
  assert.match(managerPage, /accountType="Store Manager"/);
  assert.match(customerNav, /\/dashboard\/customer\/profile/);
  assert.match(adminNav, /\/dashboard\/admin\/profile/);
  assert.match(managerNav, /\/dashboard\/store-manager\/account/);
  assert.match(managerNav, /Store Profile/);
  assert.match(form, /value=\{user\.email\} readOnly disabled/);
  assert.match(form, /authApi\.updateProfile/);
  assert.match(form, /setValues\(updatedValues\)/);
  assert.match(form, /restoreSession\(\)/);
  assert.match(form, /isSaving \? "Saving profile/);
  assert.match(form, /role="alert"/);
  assert.match(form, /toast\.success/);
  assert.match(form, /toast\.error/);
  assert.match(form, /submitLock\.current/);
});
