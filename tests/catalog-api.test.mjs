import test from "node:test";
import assert from "node:assert/strict";

import { ApiRequestError, cartApi, productApi, storeApi } from "../lib/api.ts";
import {
  buildProductListQuery,
  buildShopQueryString,
  formatProductPrice,
  getCategoryOptions,
  getCartMutationErrorMessage,
  getNextProductPage,
  getPreviousProductPage,
  getProductPrice,
  mapStoresById,
  parseShopQuery,
  updateShopQuery,
} from "../lib/catalog-utils.ts";

const PRODUCT_ID = "507f1f77bcf86cd799439011";
const STORE_ID = "507f1f77bcf86cd799439012";

function successfulResponse(data) {
  return new Response(JSON.stringify({ success: true, data }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
}

test("product API builds the verified list query and uses the shared request conventions", async () => {
  const originalFetch = globalThis.fetch;
  let requestUrl;
  let requestOptions;
  globalThis.fetch = async (url, options) => {
    requestUrl = String(url);
    requestOptions = options;
    return successfulResponse({
      products: [],
      pagination: {
        page: 2,
        limit: 24,
        total: 0,
        totalPages: 0,
        hasNextPage: false,
        hasPreviousPage: true,
      },
    });
  };

  try {
    const result = await productApi.list({
      page: 2,
      limit: 24,
      search: "green apple",
      category: "fresh fruit",
      storeId: STORE_ID,
      sort: "price_asc",
    });

    const url = new URL(requestUrl);
    assert.equal(url.pathname, "/api/products");
    assert.deepEqual(Object.fromEntries(url.searchParams), {
      page: "2",
      limit: "24",
      search: "green apple",
      category: "fresh fruit",
      storeId: STORE_ID,
      sort: "price_asc",
    });
    assert.equal(requestOptions.credentials, "include");
    assert.equal(requestOptions.cache, "no-store");
    assert.equal(result.pagination.page, 2);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("product and store detail methods use their verified resource paths", async () => {
  const originalFetch = globalThis.fetch;
  const paths = [];
  globalThis.fetch = async (url) => {
    paths.push(new URL(String(url)).pathname);
    return successfulResponse({
      product: { id: PRODUCT_ID },
      store: { id: STORE_ID },
      stores: [],
    });
  };

  try {
    await productApi.getById(PRODUCT_ID);
    await storeApi.list();
    await storeApi.getById(STORE_ID);
    assert.deepEqual(paths, [
      `/api/products/${PRODUCT_ID}`,
      "/api/stores",
      `/api/stores/${STORE_ID}`,
    ]);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("cart API posts only the product identifier and requested quantity", async () => {
  const originalFetch = globalThis.fetch;
  let requestUrl;
  let requestOptions;
  globalThis.fetch = async (url, options) => {
    requestUrl = String(url);
    requestOptions = options;
    return successfulResponse({ cart: { itemCount: 3, items: [] } });
  };

  try {
    const result = await cartApi.addItem({
      productId: PRODUCT_ID,
      quantity: 2,
    });
    assert.equal(new URL(requestUrl).pathname, "/api/cart/items");
    assert.equal(requestOptions.method, "POST");
    assert.deepEqual(JSON.parse(requestOptions.body), {
      productId: PRODUCT_ID,
      quantity: 2,
    });
    assert.equal(result.cart.itemCount, 3);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("cart quantity requests accept only positive safe integers", async () => {
  const originalFetch = globalThis.fetch;
  let requestCount = 0;
  globalThis.fetch = async () => {
    requestCount += 1;
    return successfulResponse({ cart: { items: [] } });
  };

  try {
    await cartApi.updateItem(PRODUCT_ID, {
      quantity: Number.MAX_SAFE_INTEGER,
    });
    assert.equal(requestCount, 1);
    assert.throws(
      () => cartApi.updateItem(PRODUCT_ID, { quantity: 0 }),
      RangeError
    );
    assert.throws(
      () => cartApi.addItem({ productId: PRODUCT_ID, quantity: -1 }),
      RangeError
    );
    assert.throws(
      () =>
        cartApi.addItem({
          productId: PRODUCT_ID,
          quantity: Number.MAX_SAFE_INTEGER + 1,
        }),
      RangeError
    );
    assert.equal(requestCount, 1);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("cart update, item removal, and clear use only their documented payloads", async () => {
  const originalFetch = globalThis.fetch;
  const requests = [];
  globalThis.fetch = async (url, options) => {
    requests.push({
      path: new URL(String(url)).pathname,
      method: options.method ?? "GET",
      body: options.body === undefined ? undefined : JSON.parse(options.body),
    });
    return successfulResponse({ cart: { items: [] } });
  };

  try {
    await cartApi.updateItem(PRODUCT_ID, { quantity: 3 });
    await cartApi.removeItem(PRODUCT_ID);
    await cartApi.clear();
    assert.deepEqual(requests, [
      {
        path: `/api/cart/items/${PRODUCT_ID}`,
        method: "PATCH",
        body: { quantity: 3 },
      },
      {
        path: `/api/cart/items/${PRODUCT_ID}`,
        method: "DELETE",
        body: undefined,
      },
      {
        path: "/api/cart",
        method: "DELETE",
        body: undefined,
      },
    ]);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("cart API preserves 409 errors and explains the single-store restriction", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () =>
    new Response(
      JSON.stringify({
        success: false,
        message: "Your cart can contain products from one store at a time.",
      }),
      {
        status: 409,
        headers: { "Content-Type": "application/json" },
      }
    );

  try {
    await assert.rejects(
      cartApi.addItem({ productId: PRODUCT_ID, quantity: 1 }),
      (error) => {
        assert.ok(error instanceof ApiRequestError);
        assert.equal(error.status, 409);
        assert.match(getCartMutationErrorMessage(error), /another store/);
        return true;
      }
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("cart stock conflicts retain the backend's availability message", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () =>
    new Response(
      JSON.stringify({
        success: false,
        message: "Requested quantity exceeds the available stock.",
      }),
      {
        status: 409,
        headers: { "Content-Type": "application/json" },
      }
    );

  try {
    await assert.rejects(
      cartApi.addItem({ productId: PRODUCT_ID, quantity: 4 }),
      (error) => {
        assert.ok(error instanceof ApiRequestError);
        assert.equal(error.status, 409);
        assert.equal(
          getCartMutationErrorMessage(error),
          "Requested quantity exceeds the available stock."
        );
        return true;
      }
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("shop query parsing, URL construction, filters, and pagination stay bounded", () => {
  const query = parseShopQuery(
    new URLSearchParams(
      `search=green%20apple&category=Fresh%20Fruit&storeId=${STORE_ID}&sort=price_desc&page=4`
    )
  );

  assert.deepEqual(query, {
    page: 4,
    search: "green apple",
    category: "fresh fruit",
    storeId: STORE_ID,
    sort: "price_desc",
  });
  assert.equal(
    buildShopQueryString(query),
    `search=green+apple&category=fresh+fruit&storeId=${STORE_ID}&sort=price_desc&page=4`
  );
  assert.deepEqual(buildProductListQuery(query), {
    page: 4,
    limit: 12,
    search: "green apple",
    category: "fresh fruit",
    storeId: STORE_ID,
    sort: "price_desc",
  });

  assert.deepEqual(
    updateShopQuery(query, { category: "vegetables" }),
    {
      ...query,
      category: "vegetables",
      page: 1,
    }
  );

  const invalidQuery = parseShopQuery(
    new URLSearchParams(
      "page=1000001&storeId=bad-id&sort=random&page=2"
    )
  );
  assert.deepEqual(invalidQuery, {
    page: 1,
    search: "",
    category: "",
    storeId: "",
    sort: "newest",
  });

  const pagination = {
    page: 2,
    limit: 12,
    total: 36,
    totalPages: 3,
    hasNextPage: true,
    hasPreviousPage: true,
  };
  assert.equal(getPreviousProductPage(pagination), 1);
  assert.equal(getNextProductPage(pagination), 3);
  assert.equal(
    getNextProductPage({ ...pagination, hasNextPage: false }),
    null
  );
});

test("store mapping and prices use returned catalog data without fabricating values", () => {
  const stores = [
    { id: STORE_ID, name: "Market One" },
    { id: "507f1f77bcf86cd799439013", name: "Market Two" },
  ];
  const byId = mapStoresById(stores);
  assert.equal(byId.get(STORE_ID).name, "Market One");
  assert.equal(byId.get("missing"), undefined);

  const product = {
    price: 5.5,
    discountPrice: 4.75,
    category: "fresh fruit",
  };
  assert.equal(getProductPrice(product), 4.75);
  assert.equal(
    getProductPrice({ ...product, discountPrice: 6 }),
    product.price
  );
  assert.equal(formatProductPrice(4.75), "$4.75");
  assert.deepEqual(
    getCategoryOptions([
      { category: "vegetables" },
      { category: "fresh fruit" },
      { category: "vegetables" },
    ]),
    ["fresh fruit", "vegetables"]
  );
});
