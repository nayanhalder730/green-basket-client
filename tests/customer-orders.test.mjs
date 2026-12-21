import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  acquireSingleSubmitLock,
  releaseSingleSubmitLock,
} from "../lib/checkout-utils.ts";
import {
  canCancelCustomerOrder,
  countCustomerOrderStatuses,
  CUSTOMER_ORDER_STATS_PAGE_SIZE,
  loadCustomerOrderOverview,
} from "../lib/customer-order-utils.ts";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (relative) => readFileSync(path.join(root, relative), "utf8");

function makeSummary(id, status) {
  return {
    id: String(id).padStart(24, "0"),
    orderNumber: `GB-20261222-${String(id).padStart(8, "0")}`,
    storeId: "507f1f77bcf86cd799439011",
    storeName: "GreenBasket Market",
    status,
    paymentMethod: "cod",
    paymentStatus: "unpaid",
    totalAmount: 12,
    itemCount: 2,
    createdAt: "2026-12-22T00:00:00.000Z",
    updatedAt: "2026-12-22T00:00:00.000Z",
  };
}

function makePage(page, total, orders, limit = CUSTOMER_ORDER_STATS_PAGE_SIZE) {
  return {
    orders,
    pagination: {
      page,
      limit,
      total,
      totalPages: total === 0 ? 0 : Math.ceil(total / limit),
      hasNextPage: page * limit < total,
      hasPreviousPage: page > 1,
    },
  };
}

test("status counts map every backend status into the requested buckets", () => {
  const statuses = [
    "pending",
    "confirmed",
    "ready_for_delivery",
    "out_for_delivery",
    "delivered",
    "cancelled",
  ];
  const counts = countCustomerOrderStatuses(
    statuses.map((status) => ({ status }))
  );

  assert.deepEqual(counts, {
    pending: 1,
    inProgress: 3,
    completed: 1,
    cancelled: 1,
  });
});

test("dashboard stats fetch every page at the backend maximum and keep recent orders", async () => {
  const calls = [];
  const pageOneOrders = Array.from({ length: 50 }, (_, index) =>
    makeSummary(index + 1, index === 0 ? "delivered" : "pending")
  );
  const pageTwoOrders = Array.from({ length: 50 }, (_, index) =>
    makeSummary(index + 51, index === 0 ? "confirmed" : "cancelled")
  );
  const lastPageOrders = [makeSummary(101, "out_for_delivery")];
  const pages = [
    makePage(1, 101, pageOneOrders),
    makePage(2, 101, pageTwoOrders),
    makePage(3, 101, lastPageOrders),
  ];
  let independentlyVerifiedTotal = null;
  const controller = new AbortController();

  const overview = await loadCustomerOrderOverview(
    async (page, limit) => {
      calls.push({ page, limit });
      return pages[page - 1];
    },
    (total, recent) => {
      independentlyVerifiedTotal = total;
      assert.equal(recent.length, 5);
    },
    controller.signal
  );

  assert.deepEqual(calls, [
    { page: 1, limit: 50 },
    { page: 2, limit: 50 },
    { page: 3, limit: 50 },
  ]);
  assert.equal(independentlyVerifiedTotal, 101);
  assert.equal(overview.total, 101);
  assert.equal(overview.recentOrders.length, 5);
  assert.deepEqual(overview.counts, {
    pending: 49,
    inProgress: 2,
    completed: 1,
    cancelled: 49,
  });
});

test("statistics failures keep the verified server total but do not return partial counts", async () => {
  let verifiedTotal = null;
  const orders = Array.from({ length: 50 }, (_, index) =>
    makeSummary(index + 1, "pending")
  );

  await assert.rejects(
    loadCustomerOrderOverview(
      async (page) => {
        if (page === 1) return makePage(1, 80, orders);
        throw new Error("Page two unavailable");
      },
      (total) => {
        verifiedTotal = total;
      },
      new AbortController().signal
    ),
    /Page two unavailable/
  );

  assert.equal(verifiedTotal, 80);
});

test("aborting an overview request prevents fetching later pages", async () => {
  const controller = new AbortController();
  const calls = [];

  await assert.rejects(
    loadCustomerOrderOverview(
      async (page) => {
        calls.push(page);
        return makePage(
          page,
          51,
          page === 1
            ? Array.from({ length: 50 }, (_, index) =>
                makeSummary(index + 1, "pending")
              )
            : [makeSummary(51, "delivered")]
        );
      },
      () => controller.abort(),
      controller.signal
    ),
    (error) => error.name === "AbortError"
  );

  assert.deepEqual(calls, [1]);
});

test("empty order history reports zero counts without requesting further pages", async () => {
  const calls = [];
  const overview = await loadCustomerOrderOverview(
    async (page, limit) => {
      calls.push(page);
      return makePage(page, 0, [], limit);
    },
    () => {},
    new AbortController().signal
  );

  assert.deepEqual(calls, [1]);
  assert.equal(overview.total, 0);
  assert.deepEqual(overview.counts, {
    pending: 0,
    inProgress: 0,
    completed: 0,
    cancelled: 0,
  });
});

test("order cancellation is offered only for pending unpaid or eligible COD orders", () => {
  const base = {
    status: "pending",
    paymentMethod: "cod",
    paymentStatus: "unpaid",
  };

  assert.equal(canCancelCustomerOrder(base), true);
  assert.equal(
    canCancelCustomerOrder({ ...base, paymentMethod: "stripe" }),
    true
  );
  assert.equal(
    canCancelCustomerOrder({ ...base, paymentMethod: "stripe", paymentStatus: "paid" }),
    false
  );
  for (const status of [
    "confirmed",
    "ready_for_delivery",
    "out_for_delivery",
    "delivered",
    "cancelled",
  ]) {
    assert.equal(canCancelCustomerOrder({ ...base, status }), false);
  }
});

test("the existing single-submit lock prevents duplicate cancellation requests", () => {
  const lock = { current: false };
  assert.equal(acquireSingleSubmitLock(lock), true);
  assert.equal(acquireSingleSubmitLock(lock), false);
  releaseSingleSubmitLock(lock);
  assert.equal(acquireSingleSubmitLock(lock), true);
});

test("customer order routes remain role guarded with customer-scoped navigation", () => {
  const layout = read("app/dashboard/customer/layout.tsx");
  const navigation = read("components/customer/CustomerDashboardNav.tsx");
  assert.match(layout, /allow=\{CUSTOMER_ONLY\}/);
  assert.match(layout, /<CustomerDashboardNav\s*\/>/);
  assert.match(navigation, /pathname === href \|\| pathname\.startsWith/);
  assert.match(navigation, /aria-current=\{active \? "page" : undefined\}/);
});

test("order detail presents server snapshots and guards cancellation in the UI", () => {
  const detail = read("components/customer/CustomerOrderDetailExperience.tsx");
  for (const field of [
    "order.orderNumber",
    "order.items",
    "item.image",
    "item.effectiveUnitPrice",
    "order.subtotal",
    "order.discountAmount",
    "order.deliveryFee",
    "order.totalAmount",
    "order.deliveryInfo",
    "order.paymentStatus",
    "order.transactionId",
    "order.paidAt",
    "order.statusHistory",
  ]) {
    assert.ok(detail.includes(field), `${field} is rendered from backend order data`);
  }
  assert.match(detail, /canCancelCustomerOrder\(order\)/);
  assert.match(detail, /acquireSingleSubmitLock\(cancelLock\)/);
  assert.match(detail, /orderApi\.cancelMyOrder\(visibleState\.order\.id\)/);
  assert.match(detail, /<Dialog/);
  assert.match(detail, /response\.order/);
  assert.match(detail, /error\.status === 404/);
  assert.match(detail, /This order is unavailable in your customer account/);
  assert.match(detail, /disabled=\{isCancelling \|\| currentCancelError !== null\}/);
  assert.match(
    read("lib/customer-order-utils.ts"),
    /order\.paymentMethod === "stripe" && order\.paymentStatus === "paid"/
  );
});

test("dashboard treats incomplete status pagination as unavailable, not zero", () => {
  const dashboard = read("components/customer/CustomerDashboardExperience.tsx");
  const utils = read("lib/customer-order-utils.ts");
  assert.match(dashboard, /counts: null/);
  assert.match(dashboard, /Order status counts are unavailable/);
  assert.match(dashboard, /visibleState\.error \? "Unavailable" : "Calculating"/);
  assert.match(utils, /result\.pagination\.total !== total/);
  assert.match(utils, /new Set\(orders\.map\(\(order\) => order\.id\)\)\.size !== total/);
});

test("order list renders server pagination, empty state, and detail links", () => {
  const orders = read("components/customer/CustomerOrdersExperience.tsx");
  assert.match(orders, /hasPreviousPage/);
  assert.match(orders, /hasNextPage/);
  assert.match(orders, /Page \{data\.pagination\.page\}/);
  assert.match(orders, /No orders just yet/);
  assert.match(orders, /CustomerOrderSummaryRow/);
});
