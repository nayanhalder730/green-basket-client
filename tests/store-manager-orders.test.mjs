import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { ApiRequestError, orderApi } from "../lib/api.ts";
import { getAllowedStoreOrderTransitions } from "../lib/store-manager-order-utils.ts";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (relative) => readFileSync(path.join(root, relative), "utf8");
const ORDER_ID = "507f1f77bcf86cd799439011";

function successfulResponse(data) {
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

test("manager order list sends only supported pagination and status query fields", async () => {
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
      return successfulResponse(data);
    },
    async () => {
      assert.deepEqual(
        await orderApi.getStoreOrders(2, 10, "ready_for_delivery"),
        data
      );
    }
  );

  const url = new URL(calls[0].url);
  assert.equal(url.pathname, "/api/orders/store");
  assert.deepEqual(Object.fromEntries(url.searchParams), {
    page: "2",
    limit: "10",
    status: "ready_for_delivery",
  });
  assert.equal(calls[0].options.credentials, "include");
  assert.equal(calls[0].options.cache, "no-store");
});

test("manager order detail and status update use the scoped routes and exact payload", async () => {
  const calls = [];
  const detail = { order: { id: ORDER_ID, status: "pending" } };

  await withFetch(
    async (url, options) => {
      calls.push({ url: String(url), options });
      return successfulResponse(detail);
    },
    async () => {
      assert.deepEqual(await orderApi.getStoreOrderDetails(ORDER_ID), detail);
      assert.deepEqual(
        await orderApi.updateStoreOrderStatus(ORDER_ID, {
          status: "confirmed",
        }),
        detail
      );
    }
  );

  assert.equal(new URL(calls[0].url).pathname, `/api/orders/store/${ORDER_ID}`);
  assert.equal(calls[0].options.method, undefined);
  assert.equal(
    new URL(calls[1].url).pathname,
    `/api/orders/store/${ORDER_ID}/status`
  );
  assert.equal(calls[1].options.method, "PATCH");
  assert.deepEqual(JSON.parse(calls[1].options.body), {
    status: "confirmed",
  });
  assert.equal(calls[1].options.credentials, "include");
});

test("manager status API preserves backend conflict details", async () => {
  await withFetch(
    async () =>
      Response.json(
        {
          success: false,
          message: "Stripe payment must be confirmed before fulfillment.",
        },
        { status: 409 }
      ),
    async () => {
      await assert.rejects(
        orderApi.updateStoreOrderStatus(ORDER_ID, {
          status: "ready_for_delivery",
        }),
        (error) =>
          error instanceof ApiRequestError &&
          error.status === 409 &&
          error.message.includes("payment must be confirmed")
      );
    }
  );
});

test("manager transitions honor lifecycle and Stripe payment restrictions", () => {
  const order = (status, paymentMethod = "cod", paymentStatus = "unpaid") => ({
    status,
    paymentMethod,
    paymentStatus,
  });

  assert.deepEqual(
    getAllowedStoreOrderTransitions(order("pending")),
    ["confirmed", "cancelled"]
  );
  assert.deepEqual(
    getAllowedStoreOrderTransitions(order("confirmed", "cod", "refunded")),
    ["ready_for_delivery", "cancelled"]
  );
  assert.deepEqual(
    getAllowedStoreOrderTransitions(order("pending", "stripe", "paid")),
    ["confirmed"]
  );
  assert.deepEqual(
    getAllowedStoreOrderTransitions(order("confirmed", "stripe", "paid")),
    ["ready_for_delivery"]
  );
  for (const paymentStatus of ["unpaid", "failed", "refunded"]) {
    assert.deepEqual(
      getAllowedStoreOrderTransitions(
        order("pending", "stripe", paymentStatus)
      ),
      ["cancelled"]
    );
    assert.deepEqual(
      getAllowedStoreOrderTransitions(
        order("confirmed", "stripe", paymentStatus)
      ),
      ["cancelled"]
    );
    assert.deepEqual(
      getAllowedStoreOrderTransitions(
        order("ready_for_delivery", "stripe", paymentStatus)
      ),
      []
    );
  }
  assert.deepEqual(
    getAllowedStoreOrderTransitions(
      order("ready_for_delivery", "stripe", "paid")
    ),
    ["out_for_delivery"]
  );
  assert.deepEqual(
    getAllowedStoreOrderTransitions(
      order("out_for_delivery", "stripe", "paid")
    ),
    ["delivered"]
  );
  assert.deepEqual(getAllowedStoreOrderTransitions(order("delivered")), []);
  assert.deepEqual(getAllowedStoreOrderTransitions(order("cancelled")), []);
});

test("manager order routes stay under the protected layout and use scoped data", () => {
  const layout = read("app/dashboard/store-manager/layout.tsx");
  const navigation = read(
    "components/store-manager/StoreManagerNavigation.tsx"
  );
  const list = read(
    "components/store-manager/StoreManagerOrdersExperience.tsx"
  );
  const detail = read(
    "components/store-manager/StoreManagerOrderDetailExperience.tsx"
  );

  assert.match(layout, /STORE_MANAGER_ONLY/);
  assert.match(navigation, /\/dashboard\/store-manager\/orders/);
  assert.match(navigation, /pathname\.startsWith\(`\$\{href\}\/`\)/);
  assert.match(list, /STORE_ORDER_PAGE_SIZE/);
  assert.match(list, /getStoreOrders/);
  assert.match(list, /hasPreviousPage/);
  assert.match(list, /hasNextPage/);
  assert.match(detail, /getStoreOrderDetails/);
  assert.match(detail, /updateStoreOrderStatus/);
  assert.match(detail, /getAllowedStoreOrderTransitions/);
  assert.match(detail, /Delivery contact/);
  assert.match(detail, /retryable=\{false\}/);
  assert.doesNotMatch(detail, /getMyById|customerId/);
});
