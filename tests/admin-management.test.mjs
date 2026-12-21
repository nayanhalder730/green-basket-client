import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { adminApi, ApiRequestError } from "../lib/api.ts";
import {
  isValidAdminManagerId,
  validateAdminManagerForm,
} from "../lib/admin-utils.ts";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (relative) => readFileSync(path.join(root, relative), "utf8");
const MANAGER_ID = "507f1f77bcf86cd799439011";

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

test("admin dashboard stats return the backend data without inferred fields", async () => {
  const stats = {
    users: { totalCustomers: 12, totalStoreManagers: 3, totalAdmins: 1 },
    stores: { totalStores: 4 },
    products: { totalProducts: 22 },
    orders: {
      totalOrders: 9,
      pendingOrders: 2,
      confirmedOrders: 1,
      deliveredOrders: 5,
      cancelledOrders: 1,
    },
    revenue: { totalRevenue: 315.5, successfulPaymentCount: 6 },
  };

  await withFetch(
    async (url, options) => {
      assert.equal(new URL(String(url)).pathname, "/api/admin/dashboard/stats");
      assert.equal(options.credentials, "include");
      return successfulResponse(stats);
    },
    async () => assert.deepEqual(await adminApi.getDashboardStats(), stats)
  );
});

test("dashboard loading, error, and retry behavior stays available", () => {
  const dashboard = read("components/admin/AdminDashboardExperience.tsx");
  assert.match(dashboard, /kind: "loading"/);
  assert.match(dashboard, /kind: "error"/);
  assert.match(dashboard, /getDashboardStats/);
  assert.match(dashboard, /Try again/);
  assert.match(dashboard, /setRetry\(\(value\) => value \+ 1\)/);
});

test("manager list sends server pagination and active/inactive filters", async () => {
  const calls = [];
  const listData = {
    managers: [],
    pagination: {
      page: 2,
      limit: 10,
      total: 13,
      totalPages: 2,
      hasNextPage: false,
      hasPreviousPage: true,
    },
  };

  await withFetch(
    async (url) => {
      calls.push(String(url));
      return successfulResponse(listData);
    },
    async () => {
      assert.deepEqual(
        await adminApi.getManagers({ page: 2, limit: 10, isActive: false }),
        listData
      );
      assert.deepEqual(
        await adminApi.getManagers({ page: 1, limit: 10, isActive: true }),
        listData
      );
    }
  );

  assert.deepEqual(
    calls.map((url) => Object.fromEntries(new URL(url).searchParams)),
    [
      { page: "2", limit: "10", isActive: "false" },
      { page: "1", limit: "10", isActive: "true" },
    ]
  );
});

test("manager form validation matches backend name, email, and password rules", () => {
  assert.deepEqual(validateAdminManagerForm({
    name: " A ",
    email: "not-an-email",
    password: "short",
  }).errors, {
    name: "Name must be between 2 and 80 characters.",
    email: "Enter a valid email address.",
    password: "Password must be at least 6 characters.",
  });

  assert.deepEqual(
    validateAdminManagerForm({
      name: "  Alex Manager  ",
      email: "ALEX@EXAMPLE.COM",
      password: "Secure1",
    }).payload,
    {
      name: "Alex Manager",
      email: "alex@example.com",
      password: "Secure1",
    }
  );
});

test("manager creation sends only supported fields and surfaces duplicate email errors", async () => {
  const calls = [];

  await withFetch(
    async (url, options) => {
      calls.push({ url: String(url), options });
      return successfulResponse({
        manager: { id: MANAGER_ID, name: "Alex Manager" },
      });
    },
    async () => {
      await adminApi.createManager({
        name: "Alex Manager",
        email: "alex@example.com",
        password: "Secure1",
      });
    }
  );

  assert.equal(new URL(calls[0].url).pathname, "/api/admin/managers");
  assert.equal(calls[0].options.method, "POST");
  assert.deepEqual(JSON.parse(calls[0].options.body), {
    name: "Alex Manager",
    email: "alex@example.com",
    password: "Secure1",
  });

  await withFetch(
    async () =>
      Response.json(
        { success: false, message: "A user with this email already exists." },
        { status: 409 }
      ),
    async () => {
      await assert.rejects(
        adminApi.createManager({
          name: "Alex Manager",
          email: "alex@example.com",
          password: "Secure1",
        }),
        (error) =>
          error instanceof ApiRequestError &&
          error.status === 409 &&
          error.message === "A user with this email already exists."
      );
    }
  );
});

test("manager detail response preserves both assigned and null Store summaries", async () => {
  const responses = [
    {
      manager: {
        id: MANAGER_ID,
        assignedStoreId: "507f191e810c19729de860ea",
        assignedStore: {
          id: "507f191e810c19729de860ea",
          name: "Market Garden",
          slug: "market-garden",
          logo: null,
          isActive: true,
        },
      },
    },
    {
      manager: {
        id: MANAGER_ID,
        assignedStoreId: null,
        assignedStore: null,
      },
    },
  ];
  const urls = [];

  await withFetch(
    async (url) => {
      urls.push(String(url));
      return successfulResponse(responses.shift());
    },
    async () => {
      assert.equal(
        (await adminApi.getManagerById(MANAGER_ID)).manager.assignedStore.name,
        "Market Garden"
      );
      assert.equal(
        (await adminApi.getManagerById(MANAGER_ID)).manager.assignedStore,
        null
      );
    }
  );

  assert.ok(
    urls.every((url) => new URL(url).pathname === `/api/admin/managers/${MANAGER_ID}`)
  );
  assert.equal(isValidAdminManagerId(MANAGER_ID), true);
  assert.equal(isValidAdminManagerId("not-an-id"), false);
});

test("status update sends the exact boolean payload and keeps API conflicts", async () => {
  const calls = [];

  await withFetch(
    async (url, options) => {
      calls.push({ url: String(url), options });
      return successfulResponse({
        manager: { id: MANAGER_ID, isActive: false },
      });
    },
    async () => {
      await adminApi.updateManagerStatus(MANAGER_ID, { isActive: false });
    }
  );

  assert.equal(
    new URL(calls[0].url).pathname,
    `/api/admin/managers/${MANAGER_ID}/status`
  );
  assert.equal(calls[0].options.method, "PATCH");
  assert.deepEqual(JSON.parse(calls[0].options.body), { isActive: false });

  await withFetch(
    async () =>
      Response.json(
        { success: false, message: "Manager status cannot be changed." },
        { status: 409 }
      ),
    async () => {
      await assert.rejects(
        adminApi.updateManagerStatus(MANAGER_ID, { isActive: true }),
        (error) =>
          error instanceof ApiRequestError &&
          error.status === 409 &&
          error.message === "Manager status cannot be changed."
      );
    }
  );
});

test("admin manager screens expose loading, retry, confirmation, and protected navigation", () => {
  const layout = read("app/dashboard/admin/layout.tsx");
  const navigation = read("components/admin/AdminNavigation.tsx");
  const list = read("components/admin/AdminManagersExperience.tsx");
  const createForm = read("components/admin/AdminManagerCreateForm.tsx");
  const detail = read("components/admin/AdminManagerDetailExperience.tsx");

  assert.match(layout, /ADMIN_ONLY/);
  assert.match(navigation, /\/dashboard\/admin\/managers/);
  assert.match(list, /isActive/);
  assert.doesNotMatch(list, /search/i);
  assert.match(list, /hasPreviousPage/);
  assert.match(list, /hasNextPage/);
  assert.match(list, /disabled=\{isUpdatingStatus\s*\|\|\s*targetManager\s*===\s*null\}/);
  assert.match(list, /setTargetManager\(manager\)/);
  assert.match(list, /statusLock\.current/);
  assert.match(list, /Try again/);
  assert.match(createForm, /validateAdminManagerForm\(values\)/);
  assert.match(createForm, /submitLock\.current/);
  assert.match(createForm, /role="alert"/);
  assert.match(detail, /getManagerById/);
  assert.match(detail, /assignedStoreId/);
  assert.match(detail, /Try again/);
});
