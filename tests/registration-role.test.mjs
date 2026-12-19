import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const page = readFileSync(path.join(root, "app/register/page.tsx"), "utf8");
const types = readFileSync(path.join(root, "lib/auth-types.ts"), "utf8");

test("registration page no longer offers role selection", () => {
  assert.doesNotMatch(page, /store_manager/);
  assert.doesNotMatch(page, /RegisterRole/);
  assert.doesNotMatch(page, /roleOptions/);
  assert.doesNotMatch(page, /name="role"/);
  assert.doesNotMatch(page, /I am joining as/);
  assert.doesNotMatch(page, /setRole/);
});

test("registration request sends no role field", () => {
  const request = page.match(/await register\(\{[\s\S]*?\}\);/);
  assert.ok(request, "the register() request should be present");

  assert.match(request[0], /name:\s*name\.trim\(\)/);
  assert.match(request[0], /email:\s*email\.trim\(\)/);
  assert.match(request[0], /password,/);
  assert.doesNotMatch(request[0], /\brole\s*:/);

  assert.doesNotMatch(types, /RegisterRole/);
  const payload = types.match(/interface RegisterPayload \{[\s\S]*?\}/);
  assert.ok(payload, "RegisterPayload should be present");
  assert.doesNotMatch(payload[0], /\brole\b/);
});

test("registration form keeps its fields, validation and error handling", () => {
  for (const id of [
    'id="name"',
    'id="register-email"',
    'id="photoUrl"',
    'id="register-password"',
    'id="confirm-password"',
  ]) {
    assert.ok(page.includes(id), `${id} should remain in the form`);
  }

  assert.ok(page.includes("validateConfirmPassword"));
  assert.ok(page.includes("isSubmitting"));
  assert.ok(page.includes("ApiRequestError"));
  assert.ok(page.includes("<GoogleButton />"));
});
