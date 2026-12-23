import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { adminApi, ApiRequestError } from "../lib/api.ts";
import {
  ADMIN_CONTACT_MESSAGE_PAGE_SIZE,
  formatAdminContactDate,
} from "../lib/admin-contact-utils.ts";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (relative) => readFileSync(path.join(root, relative), "utf8");

function success(data) {
  return Response.json({ success: true, data });
}

const DATA = {
  messages: [
    {
      id: "message-1",
      name: "Ayesha Rahman",
      email: "ayesha@example.com",
      subject: "Delivery question",
      message: "Do you deliver to Uttara on Fridays?",
      createdAt: "2026-12-24T10:00:00.000Z",
    },
  ],
  pagination: {
    page: 1,
    limit: 10,
    total: 1,
    totalPages: 1,
    hasNextPage: false,
    hasPreviousPage: false,
  },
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

test("Admin contact messages API fetches the real admin endpoint with pagination and credentials", async () => {
  const calls = [];
  const controller = new AbortController();
  await withFetch(
    async (url, options) => {
      calls.push({ url: String(url), options });
      return success(DATA);
    },
    async () => {
      assert.deepEqual(
        await adminApi.getContactMessages(
          { page: 2, limit: 10 },
          controller.signal
        ),
        DATA
      );
    }
  );

  const url = new URL(calls[0].url);
  assert.equal(url.pathname, "/api/admin/contact-messages");
  assert.deepEqual(Object.fromEntries(url.searchParams), {
    page: "2",
    limit: "10",
  });
  assert.equal(calls[0].options.method, undefined);
  assert.equal(calls[0].options.credentials, "include");
  assert.equal(calls[0].options.cache, "no-store");
  assert.equal(calls[0].options.signal, controller.signal);
});

test("Admin contact messages API omits empty query values and preserves auth errors", async () => {
  let requestUrl = "";
  await withFetch(
    async (url) => {
      requestUrl = String(url);
      return Response.json(
        { success: false, message: "Forbidden: insufficient role permissions." },
        { status: 403 }
      );
    },
    async () => {
      await assert.rejects(
        adminApi.getContactMessages(),
        (error) => {
          assert.ok(error instanceof ApiRequestError);
          assert.equal(error.status, 403);
          assert.match(error.message, /insufficient role permissions/i);
          return true;
        }
      );
    }
  );

  const url = new URL(requestUrl);
  assert.equal(url.pathname, "/api/admin/contact-messages");
  assert.equal(url.search, "");
});

test("Admin contact message date formatting is deterministic and has safe fallbacks", () => {
  assert.equal(ADMIN_CONTACT_MESSAGE_PAGE_SIZE, 10);
  const formatted = formatAdminContactDate("2026-12-24T10:00:00.000Z");
  assert.match(formatted, /Dec 24, 2026/);
  assert.match(formatted, /UTC/);
  assert.equal(formatAdminContactDate(null), "Date unavailable");
  assert.equal(formatAdminContactDate("not-a-date"), "Date unavailable");
});

test("Admin contact messages route is role-protected, navigable, and uses the shared admin API", () => {
  const page = read("app/dashboard/admin/contact-messages/page.tsx");
  const layout = read("app/dashboard/admin/layout.tsx");
  const navigation = read("components/admin/AdminNavigation.tsx");
  const experience = read(
    "components/admin/AdminContactMessagesExperience.tsx"
  );

  assert.match(page, /AdminContactMessagesExperience/);
  assert.match(layout, /RoleGuard allow=\{ADMIN_ONLY\}/);
  assert.match(navigation, /\/dashboard\/admin\/contact-messages/);
  assert.match(experience, /adminApi[\s\S]*?getContactMessages/);
  assert.match(
    experience,
    /getContactMessages\(\s*\{ page, limit: ADMIN_CONTACT_MESSAGE_PAGE_SIZE \},\s*controller\.signal\s*\)/
  );
  assert.match(experience, /controller\.abort\(\)/);
  assert.doesNotMatch(
    experience,
    /mock|dummy|createContact|updateContact|deleteContact|contactApi\.submit|method:\s*"(POST|PATCH|PUT|DELETE)"/i
  );
});

test("Admin contact message view displays real message fields with loading, error, retry, empty, and pagination states", () => {
  const experience = read(
    "components/admin/AdminContactMessagesExperience.tsx"
  );

  assert.match(experience, /role="status"/);
  assert.match(experience, /aria-busy="true"/);
  assert.match(experience, /LoadingContactMessages/);
  assert.match(experience, /role="alert"/);
  assert.match(experience, /setRetry\(\(value\) => value \+ 1\)/);
  assert.match(experience, /No contact messages yet/);
  assert.match(experience, /data\.pagination\.hasPreviousPage/);
  assert.match(experience, /data\.pagination\.hasNextPage/);
  assert.match(experience, /setPage\(data\.pagination\.page - 1\)/);
  assert.match(experience, /setPage\(data\.pagination\.page \+ 1\)/);

  assert.match(experience, /data\.messages\.map/);
  assert.match(experience, /message\.name/);
  assert.match(experience, /message\.email/);
  assert.match(experience, /message\.subject/);
  assert.match(experience, /message\.message/);
  assert.match(experience, /formatAdminContactDate\(message\.createdAt\)/);
  assert.match(experience, /<time dateTime=\{message\.createdAt\}>/);
  assert.match(experience, /whitespace-pre-wrap break-words/);
  assert.match(experience, /read-only/i);
});
