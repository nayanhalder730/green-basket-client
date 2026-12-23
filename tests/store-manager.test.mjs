import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { ApiRequestError, orderApi, productApi, storeApi } from "../lib/api.ts";
import {
  calculateOrderStatistics,
  calculateProductStatistics,
  fetchAllPages,
  ORDER_STATS_PAGE_SIZE,
  PRODUCT_STATS_PAGE_SIZE,
  storeProfileValuesFromStore,
  validateStoreProfile,
  validateProductForm,
} from "../lib/store-manager-utils.ts";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (relative) => readFileSync(path.join(root, relative), "utf8");

const PRODUCT_ID = "507f1f77bcf86cd799439011";
const STORE_ID = "507f1f77bcf86cd799439012";

const validStoreProfile = {
  name: "Green Basket Market",
  description: "Fresh groceries for the neighborhood every day.",
  logo: "https://images.example.test/logo.png",
  banner: "https://images.example.test/banner.png",
  address: "12 Market Road, Dhaka",
  phone: "+880 1712-345678",
  email: "SHOP@GREENBASKET.TEST",
};

function successfulResponse(data) {
  return new Response(JSON.stringify({ success: true, data }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
}

function pagination(page, limit, total) {
  const totalPages = Math.ceil(total / limit);
  return {
    page,
    limit,
    total,
    totalPages,
    hasNextPage: page < totalPages,
    hasPreviousPage: page > 1,
  };
}

test("manager APIs use only the verified routes, query fields, payloads, and cookies", async () => {
  const originalFetch = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (url, options = {}) => {
    calls.push({ url: String(url), options });
    return successfulResponse({
      store: { id: STORE_ID },
      products: [],
      orders: [],
      pagination: pagination(2, 12, 0),
      product: { id: PRODUCT_ID },
    });
  };

  const payload = {
    name: "Green apples",
    description: "Fresh, crisp apples from the local harvest.",
    price: 4.5,
    category: "fruit",
    brand: null,
    images: ["https://images.example.test/apple.jpg"],
    stock: 6,
    unit: "1 kg",
  };

  try {
    await storeApi.getMyStore();
    await productApi.getMyStoreProducts({
      page: 2,
      limit: 12,
      search: "apple",
      category: "fruit",
      sort: "price_asc",
    });
    await productApi.createProduct(payload);
    await productApi.updateProduct(PRODUCT_ID, { stock: 4 });
    await productApi.deactivateProduct(PRODUCT_ID);
    await orderApi.getStoreOrders(2, 50, "delivered");

    assert.equal(new URL(calls[0].url).pathname, "/api/stores/my-store");
    const listUrl = new URL(calls[1].url);
    assert.equal(listUrl.pathname, "/api/products/my-store");
    assert.deepEqual(Object.fromEntries(listUrl.searchParams), {
      page: "2",
      limit: "12",
      search: "apple",
      category: "fruit",
      sort: "price_asc",
    });
    assert.equal(calls[2].url.endsWith("/api/products"), true);
    assert.equal(calls[2].options.method, "POST");
    assert.deepEqual(JSON.parse(calls[2].options.body), payload);
    assert.equal(new URL(calls[3].url).pathname, `/api/products/${PRODUCT_ID}`);
    assert.equal(calls[3].options.method, "PATCH");
    assert.deepEqual(JSON.parse(calls[3].options.body), { stock: 4 });
    assert.equal(new URL(calls[4].url).pathname, `/api/products/${PRODUCT_ID}`);
    assert.equal(calls[4].options.method, "DELETE");
    assert.equal(calls[4].options.body, undefined);
    const ordersUrl = new URL(calls[5].url);
    assert.equal(ordersUrl.pathname, "/api/orders/store");
    assert.deepEqual(Object.fromEntries(ordersUrl.searchParams), {
      page: "2",
      limit: "50",
      status: "delivered",
    });
    for (const { options } of calls) {
      assert.equal(options.credentials, "include");
      assert.equal(options.cache, "no-store");
    }
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("manager API preserves backend error details", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () =>
    new Response(
      JSON.stringify({ success: false, message: "Store is inactive." }),
      {
        status: 403,
        headers: { "Content-Type": "application/json" },
      }
    );

  try {
    await assert.rejects(storeApi.getMyStore(), (error) => {
      assert.ok(error instanceof ApiRequestError);
      assert.equal(error.status, 403);
      assert.equal(error.message, "Store is inactive.");
      return true;
    });
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("store profile update sends only editable fields through the authenticated PATCH API", async () => {
  const originalFetch = globalThis.fetch;
  const calls = [];
  const returnedStore = {
    id: STORE_ID,
    ...validStoreProfile,
    email: validStoreProfile.email.toLowerCase(),
    slug: "green-basket-market",
    managerId: "507f1f77bcf86cd799439013",
    isActive: true,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-02T00:00:00.000Z",
  };
  globalThis.fetch = async (url, options = {}) => {
    calls.push({ url: String(url), options });
    return successfulResponse({ store: returnedStore });
  };

  try {
    const result = await storeApi.updateMyStore({
      ...validStoreProfile,
      email: validStoreProfile.email.toLowerCase(),
    });
    assert.deepEqual(result.store, returnedStore);
    assert.equal(new URL(calls[0].url).pathname, "/api/stores/my-store");
    assert.equal(calls[0].options.method, "PATCH");
    assert.equal(calls[0].options.credentials, "include");
    assert.equal(calls[0].options.cache, "no-store");
    const body = JSON.parse(calls[0].options.body);
    assert.deepEqual(Object.keys(body).sort(), [
      "address",
      "banner",
      "description",
      "email",
      "logo",
      "name",
      "phone",
    ]);
    for (const forbidden of [
      "slug",
      "managerId",
      "isActive",
      "assignedStoreId",
      "role",
      "id",
      "createdAt",
      "updatedAt",
    ]) {
      assert.equal(Object.hasOwn(body, forbidden), false);
    }
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("store profile form validates backend rules and returns normalized editable fields", () => {
  const result = validateStoreProfile(validStoreProfile);
  assert.deepEqual(result.errors, {});
  assert.deepEqual(result.payload, {
    name: "Green Basket Market",
    description: "Fresh groceries for the neighborhood every day.",
    logo: "https://images.example.test/logo.png",
    banner: "https://images.example.test/banner.png",
    address: "12 Market Road, Dhaka",
    phone: "+880 1712-345678",
    email: "shop@greenbasket.test",
  });

  const invalid = validateStoreProfile({
    ...validStoreProfile,
    name: "X",
    description: "short",
    logo: "javascript:alert(1)",
    banner: "//images.example.test/banner.png",
    address: "road",
    phone: "abc",
    email: "not-an-email",
  });
  assert.deepEqual(Object.keys(invalid.errors).sort(), [
    "address",
    "banner",
    "description",
    "email",
    "logo",
    "name",
    "phone",
  ]);
  assert.equal(invalid.payload, undefined);
});

test("store profile form preserves current values and reports update API failures", async () => {
  const store = {
    ...validStoreProfile,
    email: "shop@greenbasket.test",
    logo: null,
    banner: null,
    id: STORE_ID,
    slug: "green-basket-market",
    managerId: "507f1f77bcf86cd799439013",
    isActive: true,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-02T00:00:00.000Z",
  };
  assert.deepEqual(storeProfileValuesFromStore(store), {
    name: store.name,
    description: store.description,
    logo: "",
    banner: "",
    address: store.address,
    phone: store.phone,
    email: store.email,
  });

  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () =>
    new Response(
      JSON.stringify({ success: false, message: "Store profile is unavailable." }),
      { status: 403, headers: { "Content-Type": "application/json" } }
    );
  try {
    await assert.rejects(
      storeApi.updateMyStore({ ...validStoreProfile, logo: null, banner: null }),
      (error) => {
        assert.ok(error instanceof ApiRequestError);
        assert.equal(error.status, 403);
        assert.equal(error.message, "Store profile is unavailable.");
        return true;
      }
    );
  } finally {
    globalThis.fetch = originalFetch;
  }

  const profile = read("components/store-manager/StoreManagerProfileExperience.tsx");
  assert.match(profile, /storeApi\.updateMyStore/);
  assert.match(profile, /toast\.success/);
  assert.match(profile, /toast\.error/);
  assert.match(profile, /if \(submitLock\.current \|\| !values\) return/);
  assert.match(profile, /setValues\(storeProfileValuesFromStore\(page\.store\)\)/);
});

test("deactivation API preserves 409 conflict responses", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () =>
    new Response(
      JSON.stringify({
        success: false,
        message: "This product cannot be deactivated right now.",
      }),
      {
        status: 409,
        headers: { "Content-Type": "application/json" },
      }
    );

  try {
    await assert.rejects(productApi.deactivateProduct(PRODUCT_ID), (error) => {
      assert.ok(error instanceof ApiRequestError);
      assert.equal(error.status, 409);
      assert.equal(
        error.message,
        "This product cannot be deactivated right now."
      );
      return true;
    });
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("all-page retrieval honors limits, requests each page once, and rejects partial data", async () => {
  const calls = [];
  const firstPage = Array.from({ length: 60 }, (_, index) => ({
    id: `product-${index}`,
  }));
  const result = await fetchAllPages(async (page, limit) => {
    calls.push([page, limit]);
    const entries = page === 1 ? firstPage : [{ id: "product-60" }];
    return { items: entries, pagination: pagination(page, limit, 61) };
  }, PRODUCT_STATS_PAGE_SIZE);

  assert.deepEqual(calls, [[1, 60], [2, 60]]);
  assert.equal(result.items.length, 61);
  assert.equal(result.items[60].id, "product-60");
  assert.equal(result.total, 61);

  await assert.rejects(
    fetchAllPages(
      async (page, limit) => ({
        items: page === 1 ? [{ id: "a" }] : [],
        pagination: pagination(page, limit, 2),
      }),
      PRODUCT_STATS_PAGE_SIZE
    ),
    /Some records could not be loaded/
  );

  assert.equal(ORDER_STATS_PAGE_SIZE, 50);
});

test("order statistics scan every manager-order page at the backend maximum", async () => {
  const calls = [];
  const statuses = [
    "pending",
    "confirmed",
    "ready_for_delivery",
    "out_for_delivery",
    "delivered",
    "cancelled",
  ];
  const allOrders = Array.from({ length: 51 }, (_, index) => ({
    id: `order-${index}`,
    status: statuses[index % statuses.length],
  }));
  const result = await fetchAllPages(async (page, limit) => {
    calls.push([page, limit]);
    return {
      items: allOrders.slice((page - 1) * limit, page * limit),
      pagination: pagination(page, limit, allOrders.length),
    };
  }, ORDER_STATS_PAGE_SIZE);

  assert.deepEqual(calls, [[1, 50], [2, 50]]);
  assert.deepEqual(calculateOrderStatistics(result.items, result.total), {
    total: 51,
    pending: 9,
    inProgress: 26,
    delivered: 8,
    cancelled: 8,
  });
});

test("stock statistics use all pages and the 1–5 low-stock range", () => {
  const pages = [
    [
      { id: "1", isActive: true, stock: 1 },
      { id: "2", isActive: true, stock: 5 },
      { id: "3", isActive: true, stock: 6 },
    ],
    [
      { id: "4", isActive: true, stock: 0 },
      { id: "5", isActive: false, stock: 0 },
      { id: "6", isActive: false, stock: 2 },
    ],
  ];
  const products = pages.flat();

  assert.deepEqual(calculateProductStatistics(products, 6), {
    total: 6,
    available: 3,
    lowStock: 2,
    outOfStock: 1,
  });
});

test("order statistics count every backend status and in-progress states", () => {
  const orders = [
    { status: "pending" },
    { status: "confirmed" },
    { status: "ready_for_delivery" },
    { status: "out_for_delivery" },
    { status: "delivered" },
    { status: "cancelled" },
  ];

  assert.deepEqual(calculateOrderStatistics(orders, 6), {
    total: 6,
    pending: 1,
    inProgress: 3,
    delivered: 1,
    cancelled: 1,
  });
});

test("product form validation builds only manager-editable fields", () => {
  const result = validateProductForm({
    name: "  Green apples ",
    slug: "",
    description: "Fresh, crisp apples from the local harvest.",
    price: "5.5",
    discountPrice: "4.25",
    category: " Fresh Fruit ",
    brand: "",
    images: "https://images.example.test/apple.jpg\n",
    stock: "4",
    unit: "1 KG",
  });

  assert.deepEqual(result.errors, {});
  assert.deepEqual(result.payload, {
    name: "Green apples",
    description: "Fresh, crisp apples from the local harvest.",
    price: 5.5,
    discountPrice: 4.25,
    category: "fresh fruit",
    brand: null,
    images: ["https://images.example.test/apple.jpg"],
    stock: 4,
    unit: "1 kg",
  });
  for (const forbidden of [
    "storeId",
    "managerId",
    "assignedStoreId",
    "isActive",
    "isFeatured",
    "role",
    "id",
    "createdAt",
    "updatedAt",
  ]) {
    assert.equal(Object.hasOwn(result.payload, forbidden), false);
  }
});

test("product form rejects invalid prices, stock, slug, units, and image URLs", () => {
  const result = validateProductForm({
    name: "A",
    slug: "Upper--case",
    description: "short",
    price: "5",
    discountPrice: "5",
    category: "x",
    brand: "b".repeat(101),
    images: "data:image/png;base64,abc",
    stock: "-1.2",
    unit: "bad/unit",
  });

  assert.deepEqual(
    Object.keys(result.errors).sort(),
    [
      "brand",
      "category",
      "description",
      "discountPrice",
      "images",
      "name",
      "slug",
      "stock",
      "unit",
    ]
  );
  assert.equal(result.payload, undefined);

  const emptyStock = validateProductForm({
    name: "Green apples",
    slug: "",
    description: "Fresh, crisp apples from the local harvest.",
    price: "5",
    discountPrice: "",
    category: "fruit",
    brand: "",
    images: "",
    stock: "",
    unit: "1 kg",
  });
  assert.equal(emptyStock.errors.stock, "Stock must be a whole number of zero or more.");
});

test("manager routes keep role protection, navigation scope, and active states", () => {
  const layout = read("app/dashboard/store-manager/layout.tsx");
  const navigation = read("components/store-manager/StoreManagerNavigation.tsx");
  assert.match(layout, /STORE_MANAGER_ONLY/);
  assert.match(layout, /StoreManagerNavigation/);
  assert.match(navigation, /usePathname/);
  assert.match(navigation, /aria-current=\{isActive \? "page" : undefined\}/);
  assert.match(navigation, /products\/new/);
  assert.match(navigation, /dashboard\/store-manager\/profile/);
});

test("inactive products load from the manager list and cannot be reactivated", () => {
  const editPage = read(
    "app/dashboard/store-manager/products/[id]/edit/page.tsx"
  );
  const form = read("components/store-manager/ManagerProductForm.tsx");
  const list = read("components/store-manager/StoreManagerProductsExperience.tsx");
  assert.match(editPage, /fetchAllPages/);
  assert.match(editPage, /getMyStoreProducts/);
  assert.doesNotMatch(editPage, /getById/);
  assert.match(editPage, /product\.isActive/);
  assert.match(editPage, /does not provide a reactivation action/);
  assert.doesNotMatch(form, /isActive|isFeatured|storeId|managerId/);
  assert.match(list, /productApi\.deactivateProduct/);
  assert.match(list, /updatedProduct/);
  assert.match(list, /if \(!product \|\| deactivatingId\) return/);
  assert.match(list, /open=\{deactivationProduct !== null\}/);
  assert.match(list, /Deactivate this product\?/);
  assert.match(list, /product\.isActive/);
});

test("inactive stores cannot create products and the dashboard has honest states", () => {
  const createPage = read(
    "app/dashboard/store-manager/products/new/page.tsx"
  );
  const dashboard = read(
    "components/store-manager/StoreManagerDashboardExperience.tsx"
  );
  const list = read("components/store-manager/StoreManagerProductsExperience.tsx");
  assert.match(createPage, /!state\.store\.isActive/);
  assert.match(createPage, /Product creation is unavailable/);
  assert.match(dashboard, /getStoreDashboardStats/);
  assert.match(dashboard, /Paid completed orders/);
  assert.match(dashboard, /lowStockThreshold/);
  assert.match(dashboard, /currentOrders\.value\.orders\.length === 0/);
  assert.match(list, /Products could not be loaded/);
  assert.match(list, /No matching products/);
});

test("manager dashboard stats API uses the assigned-store server endpoint and cookies", async () => {
  const stats = {
    products: { total: 8, available: 6, lowStock: 2, outOfStock: 1, lowStockThreshold: 5 },
    orders: { total: 10, pending: 2, completed: 4 },
    sales: { total: 875.5, successfulOrderCount: 4 },
  };
  const originalFetch = globalThis.fetch;
  let calledUrl;
  let calledOptions;
  globalThis.fetch = async (url, options) => {
    calledUrl = String(url);
    calledOptions = options;
    return successfulResponse(stats);
  };
  try {
    assert.deepEqual(await orderApi.getStoreDashboardStats(), stats);
    assert.equal(new URL(calledUrl).pathname, "/api/orders/store/dashboard-stats");
    assert.equal(calledOptions.credentials, "include");
  } finally {
    globalThis.fetch = originalFetch;
  }
});
