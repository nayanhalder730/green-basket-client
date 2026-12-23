import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { ApiRequestError, contactApi } from "../lib/api.ts";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (relative) => readFileSync(path.join(root, relative), "utf8");
const MESSAGE = {
  name: "Customer Name",
  email: "customer@example.com",
  subject: "Product question",
  message: "Please tell me more about this product.",
};

async function withFetch(mock, callback) {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = mock;
  try {
    await callback();
  } finally {
    globalThis.fetch = originalFetch;
  }
}

test("contact API posts the exact message through the shared request wrapper", async () => {
  const calls = [];
  const controller = new AbortController();
  await withFetch(async (url, options) => {
    calls.push({ url: String(url), options });
    return Response.json({
      success: true,
      message: "Your message has been saved.",
      data: { id: "message-id", createdAt: "2026-12-24T10:00:00.000Z" },
    }, { status: 201 });
  }, async () => {
    assert.deepEqual(await contactApi.submit(MESSAGE, controller.signal), {
      id: "message-id",
      createdAt: "2026-12-24T10:00:00.000Z",
    });
  });

  assert.equal(new URL(calls[0].url).pathname, "/api/contact");
  assert.equal(calls[0].options.method, "POST");
  assert.deepEqual(JSON.parse(calls[0].options.body), MESSAGE);
  assert.equal(calls[0].options.credentials, "include");
  assert.equal(calls[0].options.signal, controller.signal);
});

test("contact API preserves useful backend errors", async () => {
  await withFetch(async () => Response.json({
    success: false,
    message: "Too many contact messages. Please try again later.",
  }, { status: 429 }), async () => {
    await assert.rejects(contactApi.submit(MESSAGE), (error) => {
      assert.ok(error instanceof ApiRequestError);
      assert.equal(error.status, 429);
      assert.match(error.message, /too many contact messages/i);
      return true;
    });
  });
});

test("contact page enables a validated form and waits for the backend before success", () => {
  const page = read("app/(storefront)/contact/page.tsx");
  const form = read("components/storefront/ContactMessageForm.tsx");
  assert.match(page, /<ContactMessageForm\s*\/>/);
  assert.match(form, /await contactApi\.submit\(payload\)/);
  assert.match(form, /setSuccess\("Your message has been saved\."\)/);
  assert.match(form, /submitLock\.current/);
  assert.match(form, /aria-invalid=\{Boolean\(errors\./);
  assert.match(form, /setValues\(EMPTY_FORM\)/);
  assert.doesNotMatch(form, /status="success"|mock/i);
});
