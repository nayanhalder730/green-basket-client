import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { adminApi, ApiRequestError } from "../lib/api.ts";
import {
  ADMIN_ORDER_PAYMENT_STATUSES,
  formatAdminOrderAmount,
} from "../lib/admin-order-utils.ts";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (relative) => readFileSync(path.join(root, relative), "utf8");

function success(data) {
  return Response.json({ success: true, data });
}

test("Admin transactions API sends only payment status and server pagination with credentials", async () => {
  const originalFetch = globalThis.fetch;
  const calls = [];
  const data = {
    transactions: [],
    pagination: {
      page: 2,
      limit: 10,
      total: 15,
      totalPages: 2,
      hasNextPage: false,
      hasPreviousPage: true,
    },
  };
  globalThis.fetch = async (url, options) => {
    calls.push({ url: String(url), options });
    return success(data);
  };

  try {
    assert.deepEqual(
      await adminApi.getTransactions({ page: 2, limit: 10, paymentStatus: "paid" }),
      data
    );
  } finally {
    globalThis.fetch = originalFetch;
  }

  const url = new URL(calls[0].url);
  assert.equal(url.pathname, "/api/admin/transactions");
  assert.deepEqual(Object.fromEntries(url.searchParams), {
    page: "2",
    limit: "10",
    paymentStatus: "paid",
  });
  assert.equal(calls[0].options.credentials, "include");
  assert.equal(calls[0].options.cache, "no-store");
});

test("Admin transactions API omits an unset filter and preserves server errors", async () => {
  const originalFetch = globalThis.fetch;
  let requestUrl = "";
  globalThis.fetch = async (url) => {
    requestUrl = String(url);
    return Response.json(
      { success: false, message: "Transactions could not be loaded." },
      { status: 500 }
    );
  };
  try {
    await assert.rejects(
      adminApi.getTransactions({ page: 1, limit: 10 }),
      (error) => error instanceof ApiRequestError && error.status === 500
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
  assert.deepEqual(Object.fromEntries(new URL(requestUrl).searchParams), {
    page: "1",
    limit: "10",
  });
});

test("transaction payment statuses and amount formatting do not invent currency", () => {
  assert.deepEqual(ADMIN_ORDER_PAYMENT_STATUSES, ["unpaid", "paid", "failed", "refunded"]);
  assert.match(formatAdminOrderAmount(326.5, "usd"), /\$/);
  assert.equal(formatAdminOrderAmount(326.5, null), "326.50");
});

test("Admin transaction page is role-protected, navigable, and renders mobile and desktop states", () => {
  const page = read("app/dashboard/admin/transactions/page.tsx");
  const navigation = read("components/admin/AdminNavigation.tsx");
  const layout = read("app/dashboard/admin/layout.tsx");
  const experience = read("components/admin/AdminTransactionsExperience.tsx");

  assert.match(page, /AdminTransactionsExperience/);
  assert.match(navigation, /\/dashboard\/admin\/transactions/);
  assert.match(layout, /ADMIN_ONLY/);
  assert.match(experience, /className="hidden overflow-x-auto[\s\S]*?md:block"/);
  assert.match(experience, /className="divide-y[\s\S]*?md:hidden"/);
  assert.match(experience, /adminApi[\s\S]*?getTransactions/);
});

test("transaction view has payment-status filtering, pagination, loading, error, retry, and empty states", () => {
  const experience = read("components/admin/AdminTransactionsExperience.tsx");

  assert.match(experience, /admin-transaction-payment-status/);
  assert.match(experience, /ADMIN_ORDER_PAYMENT_STATUSES\.map/);
  assert.match(experience, /data\.pagination\.hasPreviousPage/);
  assert.match(experience, /data\.pagination\.hasNextPage/);
  assert.match(experience, /LoadingTransactions/);
  assert.match(experience, /role="alert"/);
  assert.match(experience, /setRetry\(\(value\) => value \+ 1\)/);
  assert.match(experience, /No transactions match this status/);
});

test("transaction view shows persisted ID/date only and offers explicit missing-data fallbacks", () => {
  const experience = read("components/admin/AdminTransactionsExperience.tsx");

  assert.match(experience, /transaction\.transactionId \?\? "Transaction ID unavailable"/);
  assert.match(experience, /transaction\.paidAt \?\? transaction\.refundedAt/);
  assert.match(experience, /Not available/);
  assert.match(experience, /Currency not supplied/);
  assert.match(experience, /PaymentStatusBadge/);
  assert.match(experience, /formatPaymentMethod/);
});
