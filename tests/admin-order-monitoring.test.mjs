import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { adminApi, ApiRequestError } from "../lib/api.ts";
import {
  ADMIN_ORDER_MAX_PAGE_SIZE,
  ADMIN_ORDER_PAGE_SIZE,
  ADMIN_ORDER_PAYMENT_METHODS,
  ADMIN_ORDER_PAYMENT_STATUSES,
  ADMIN_ORDER_STATUSES,
  formatAdminOrderAmount,
  isValidAdminOrderId,
} from "../lib/admin-order-utils.ts";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (relative) => readFileSync(path.join(root, relative), "utf8");
const ORDER_ID = "507f1f77bcf86cd799439011";
const STORE_ID = "507f191e810c19729de860ea";
const CUSTOMER_ID = "507f191e810c19729de860eb";

function success(data) {
  return Response.json({ success: true, data });
}

async function withFetch(mock, callback) {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = mock;
  try {
    await callback();
  } finally {
    globalThis.fetch = originalFetch;
  }
}

function emptyList(page = 1, limit = 10) {
  return {
    orders: [],
    pagination: {
      page,
      limit,
      total: 0,
      totalPages: 0,
      hasNextPage: false,
      hasPreviousPage: page > 1,
    },
  };
}

test("Admin order list sends only supported pagination and filter parameters", async () => {
  const calls = [];
  const data = emptyList(2, 10);

  await withFetch(
    async (url, options) => {
      calls.push({ url: String(url), options });
      return success(data);
    },
    async () => {
      assert.deepEqual(
        await adminApi.getOrders({
          page: 2,
          limit: 10,
          status: "ready_for_delivery",
          paymentStatus: "refunded",
          paymentMethod: "stripe",
          storeId: ` ${STORE_ID} `,
          customerId: CUSTOMER_ID,
        }),
        data
      );
    }
  );

  const url = new URL(calls[0].url);
  assert.equal(url.pathname, "/api/admin/orders");
  assert.deepEqual(Object.fromEntries(url.searchParams), {
    page: "2",
    limit: "10",
    status: "ready_for_delivery",
    paymentStatus: "refunded",
    paymentMethod: "stripe",
    storeId: STORE_ID,
    customerId: CUSTOMER_ID,
  });
  assert.equal(calls[0].options.method, undefined);
  assert.equal(calls[0].options.body, undefined);
  assert.equal(calls[0].options.credentials, "include");
  assert.equal(calls[0].options.cache, "no-store");
});

test("supported values and pagination defaults/maximum match the backend contract", async () => {
  assert.deepEqual(ADMIN_ORDER_STATUSES, [
    "pending",
    "confirmed",
    "ready_for_delivery",
    "out_for_delivery",
    "delivered",
    "cancelled",
  ]);
  assert.deepEqual(ADMIN_ORDER_PAYMENT_STATUSES, [
    "unpaid",
    "paid",
    "failed",
    "refunded",
  ]);
  assert.deepEqual(ADMIN_ORDER_PAYMENT_METHODS, ["cod", "stripe"]);
  assert.equal(ADMIN_ORDER_PAGE_SIZE, 10);
  assert.equal(ADMIN_ORDER_MAX_PAGE_SIZE, 50);

  const calls = [];
  await withFetch(
    async (url) => {
      calls.push(String(url));
      const query = new URL(String(url)).searchParams;
      return success(
        emptyList(
          Number(query.get("page") ?? 1),
          Number(query.get("limit") ?? 10)
        )
      );
    },
    async () => {
      assert.equal(
        (await adminApi.getOrders()).pagination.limit,
        ADMIN_ORDER_PAGE_SIZE
      );
      assert.equal(
        (await adminApi.getOrders({ page: 1, limit: ADMIN_ORDER_PAGE_SIZE }))
          .pagination.limit,
        10
      );
      assert.equal(
        (
          await adminApi.getOrders({
            page: 1,
            limit: ADMIN_ORDER_MAX_PAGE_SIZE,
          })
        ).pagination.limit,
        50
      );
    }
  );

  assert.deepEqual(
    calls.map((value) => Object.fromEntries(new URL(value).searchParams)),
    [
      {},
      { page: "1", limit: "10" },
      { page: "1", limit: "50" },
    ]
  );
});

test("empty optional filters are omitted and server validation errors are preserved", async () => {
  let requestUrl = "";

  await withFetch(
    async (url) => {
      requestUrl = String(url);
      return success(emptyList());
    },
    async () => {
      await adminApi.getOrders({
        page: 1,
        limit: 10,
        storeId: " ",
        customerId: "",
      });
    }
  );

  assert.deepEqual(
    Object.fromEntries(new URL(requestUrl).searchParams),
    { page: "1", limit: "10" }
  );

  await withFetch(
    async () =>
      Response.json(
        { success: false, message: "limit cannot exceed 50." },
        { status: 400 }
      ),
    async () => {
      await assert.rejects(
        adminApi.getOrders({ page: 1, limit: 51 }),
        (error) =>
          error instanceof ApiRequestError &&
          error.status === 400 &&
          error.message === "limit cannot exceed 50."
      );
    }
  );
});

test("Admin order detail GET preserves null related summaries and optional payment values", async () => {
  const calls = [];
  const data = {
    order: {
      id: ORDER_ID,
      orderNumber: "GB-20250101-ABCDEF12",
      customerId: CUSTOMER_ID,
      storeId: STORE_ID,
      items: [],
      deliveryInfo: { name: null, phone: null, address: null },
      subtotal: 12,
      discountAmount: 0,
      deliveryFee: 0,
      totalAmount: 12,
      paymentMethod: "stripe",
      paymentStatus: "unpaid",
      transactionId: null,
      paidAt: null,
      status: "pending",
      statusHistory: [],
      createdAt: "2025-01-01T00:00:00.000Z",
      updatedAt: "2025-01-01T00:00:00.000Z",
      store: null,
      customer: null,
    },
  };

  await withFetch(
    async (url, options) => {
      calls.push({ url: String(url), options });
      return success(data);
    },
    async () => {
      assert.deepEqual(await adminApi.getOrderById(ORDER_ID), data);
    }
  );

  assert.equal(
    new URL(calls[0].url).pathname,
    `/api/admin/orders/${ORDER_ID}`
  );
  assert.equal(calls[0].options.method, undefined);
  assert.equal(calls[0].options.body, undefined);
  assert.equal(data.order.store, null);
  assert.equal(data.order.customer, null);
  assert.equal(data.order.currency, undefined);
  assert.equal(data.order.refundedAt, undefined);
  assert.equal(data.order.transactionId, null);
  assert.equal(data.order.paidAt, null);
});

test("Admin order details accept available transaction, currency, and refund data", async () => {
  const order = {
    id: ORDER_ID,
    orderNumber: "GB-20250101-ABCDEF12",
    customerId: null,
    storeId: null,
    items: [],
    deliveryInfo: { name: null, phone: null, address: null },
    subtotal: 100,
    discountAmount: 0,
    deliveryFee: 0,
    totalAmount: 100,
    paymentMethod: "stripe",
    paymentStatus: "refunded",
    transactionId: "payment-intent-reference",
    paidAt: "2025-01-01T01:00:00.000Z",
    currency: "usd",
    refundedAt: "2025-01-02T01:00:00.000Z",
    status: "cancelled",
    statusHistory: [],
    createdAt: "2025-01-01T00:00:00.000Z",
    updatedAt: "2025-01-02T01:00:00.000Z",
    store: null,
    customer: null,
  };

  await withFetch(
    async () => success({ order }),
    async () => {
      const result = await adminApi.getOrderById(ORDER_ID);
      assert.equal(result.order.transactionId, "payment-intent-reference");
      assert.equal(result.order.paidAt, "2025-01-01T01:00:00.000Z");
      assert.equal(result.order.currency, "usd");
      assert.equal(result.order.refundedAt, "2025-01-02T01:00:00.000Z");
    }
  );
});

test("order totals do not invent a currency when the API omits it", () => {
  const amountWithoutCurrency = formatAdminOrderAmount(1234.5);
  assert.equal(amountWithoutCurrency, "1,234.50");
  assert.doesNotMatch(amountWithoutCurrency, /[$€£]/);
  assert.equal(formatAdminOrderAmount(1234.5, "usd"), "$1,234.50");
});

test("order list handles loading, errors, empty results, and stale pages", () => {
  const list = read("components/admin/AdminOrdersExperience.tsx");
  assert.match(list, /kind: "loading"/);
  assert.match(list, /kind: "error"/);
  assert.match(list, /Try again/);
  assert.match(list, /No orders match these filters/);
  assert.match(list, /This page is outside the current results/);
  assert.match(list, /Go to the last available page/);
  assert.match(list, /hasPreviousPage/);
  assert.match(list, /hasNextPage/);
  assert.match(list, /setPage\(1\)/);
  assert.match(list, /Customer contact unavailable/);
  assert.match(list, /Store unavailable/);
  assert.equal(isValidAdminOrderId(ORDER_ID), true);
  assert.equal(isValidAdminOrderId("not-an-id"), false);
});

test("order details render conditional payment fields and no mutating controls", () => {
  const list = read("components/admin/AdminOrdersExperience.tsx");
  const details = read("components/admin/AdminOrderDetailExperience.tsx");
  const api = read("lib/api.ts");
  const orderMethods = api.slice(
    api.indexOf("  getOrders:"),
    api.indexOf("  getManagers:")
  );

  assert.match(details, /order\.transactionId/);
  assert.match(details, /order\.paidAt/);
  assert.match(details, /order\.currency/);
  assert.match(details, /order\.refundedAt/);
  assert.match(details, /order\.statusHistory/);
  assert.match(details, /MissingRelatedRecord/);
  assert.doesNotMatch(
    details,
    /stripeCheckoutKey|stripeCheckoutSessionId|stripeCartId|stripeRefundId/
  );
  assert.doesNotMatch(orderMethods, /method:\s*"(POST|PATCH|PUT|DELETE)"/);
  assert.doesNotMatch(
    `${list}\n${details}`,
    /Cancel order|Refund payment|Update status/
  );
});

test("Admin order routes stay under the protected Admin layout and navigation", () => {
  const layout = read("app/dashboard/admin/layout.tsx");
  const navigation = read("components/admin/AdminNavigation.tsx");
  const listPage = read("app/dashboard/admin/orders/page.tsx");
  const detailPage = read("app/dashboard/admin/orders/[id]/page.tsx");

  assert.match(layout, /ADMIN_ONLY/);
  assert.match(layout, /RoleGuard/);
  assert.match(navigation, /\/dashboard\/admin\/orders/);
  assert.match(navigation, /pathname\.startsWith\(`\$\{href\}\/`\)/);
  assert.match(listPage, /AdminOrdersExperience/);
  assert.match(detailPage, /AdminOrderDetailExperience/);
  assert.match(detailPage, /await params/);
});
