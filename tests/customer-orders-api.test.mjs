import test from "node:test";
import assert from "node:assert/strict";

import { ApiRequestError, orderApi } from "../lib/api.ts";

const ORDER_ID = "507f1f77bcf86cd799439011";

function makeOrder() {
  return {
    id: ORDER_ID,
    orderNumber: "GB-20261222-AB12CD34",
    customerId: "507f1f77bcf86cd799439012",
    storeId: "507f1f77bcf86cd799439013",
    items: [],
    deliveryInfo: { name: null, phone: null, address: null },
    subtotal: 10,
    discountAmount: 0,
    deliveryFee: 0,
    totalAmount: 10,
    paymentMethod: "cod",
    paymentStatus: "unpaid",
    transactionId: null,
    paidAt: null,
    status: "pending",
    statusHistory: [],
    createdAt: "2026-12-22T00:00:00.000Z",
    updatedAt: "2026-12-22T00:00:00.000Z",
    store: null,
  };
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

test("customer order list requests only supported pagination fields", async () => {
  const calls = [];
  const data = {
    orders: [],
    pagination: {
      page: 2,
      limit: 10,
      total: 0,
      totalPages: 0,
      hasNextPage: false,
      hasPreviousPage: true,
    },
  };

  await withFetch(
    async (url, options) => {
      calls.push({ url: String(url), options });
      return Response.json({ success: true, data });
    },
    async () => {
      assert.deepEqual(await orderApi.getMyOrders(2, 10), data);
    }
  );

  assert.match(calls[0].url, /\/api\/orders\/my\?page=2&limit=10$/);
  assert.equal(calls[0].options.method, undefined);
  assert.equal(calls[0].options.credentials, "include");
  assert.equal(calls[0].options.cache, "no-store");
});

test("customer order details use the scoped order-id route", async () => {
  const calls = [];
  const data = { order: makeOrder() };

  await withFetch(
    async (url, options) => {
      calls.push({ url: String(url), options });
      return Response.json({ success: true, data });
    },
    async () => {
      assert.deepEqual(await orderApi.getMyById(ORDER_ID), data);
    }
  );

  assert.match(calls[0].url, new RegExp(`/api/orders/my/${ORDER_ID}$`));
  assert.equal(calls[0].options.credentials, "include");
});

test("customer cancellation sends an authenticated bodyless POST", async () => {
  const calls = [];
  const data = { order: { ...makeOrder(), status: "cancelled" } };

  await withFetch(
    async (url, options) => {
      calls.push({ url: String(url), options });
      return Response.json({ success: true, data });
    },
    async () => {
      assert.deepEqual(await orderApi.cancelMyOrder(ORDER_ID), data);
    }
  );

  assert.match(calls[0].url, new RegExp(`/api/orders/my/${ORDER_ID}/cancel$`));
  assert.equal(calls[0].options.method, "POST");
  assert.equal(calls[0].options.body, undefined);
  assert.equal(calls[0].options.credentials, "include");
});

test("customer cancellation preserves backend conflict errors", async () => {
  await withFetch(
    async () =>
      Response.json(
        {
          success: false,
          message: "Order status changed before it could be cancelled.",
        },
        { status: 409 }
      ),
    async () => {
      await assert.rejects(
        orderApi.cancelMyOrder(ORDER_ID),
        (error) =>
          error instanceof ApiRequestError &&
          error.status === 409 &&
          error.message.includes("status changed")
      );
    }
  );
});
