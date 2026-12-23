import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { adminApi, ApiRequestError } from "../lib/api.ts";
import {
  ADMIN_PRODUCT_MAX_IMAGES,
  ADMIN_PRODUCT_MAX_IMAGE_URL_LENGTH,
  ADMIN_PRODUCT_PAGE_SIZE,
  ADMIN_PRODUCT_SORT_OPTIONS,
  INITIAL_ADMIN_PRODUCT_FILTERS,
  buildAdminProductListQuery,
  buildCreateAdminProductPayload,
  buildUpdateAdminProductPayload,
  canActivateAdminProduct,
  getAdminProductCategories,
  getAdminProductFormValues,
  getAdminProductStoreOptions,
  hasActiveAdminProductFilters,
  isValidAdminProductId,
  isValidAdminProductImageUrl,
  normalizeAdminProductCategory,
  parseAdminProductImages,
  validateAdminProductForm,
} from "../lib/admin-product-utils.ts";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (relative) => readFileSync(path.join(root, relative), "utf8");
const PRODUCT_ID = "507f1f77bcf86cd799439021";
const STORE_ID = "507f1f77bcf86cd799439011";
const OTHER_STORE_ID = "507f1f77bcf86cd799439012";
const INACTIVE_STORE_ID = "507f1f77bcf86cd799439013";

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

function storeFixture(overrides) {
  return {
    id: STORE_ID,
    name: "Green Market",
    slug: "green-market",
    description: "Fresh produce every morning.",
    logo: null,
    banner: null,
    address: "12 Market Street",
    phone: "+1 (555) 010-2000",
    email: "store@example.com",
    managerId: null,
    isActive: true,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    ...overrides,
  };
}

function storeSummaryFixture(overrides) {
  return {
    id: STORE_ID,
    name: "Green Market",
    slug: "green-market",
    logo: null,
    isActive: true,
    ...overrides,
  };
}

function productFixture(overrides) {
  return {
    id: PRODUCT_ID,
    name: "Organic Apples",
    slug: "organic-apples",
    description: "Crisp organic apples picked fresh every morning.",
    price: 4.5,
    discountPrice: 3.75,
    category: "fresh produce",
    brand: "Orchard Co",
    images: ["https://example.com/apples.jpg"],
    stock: 24,
    unit: "1 kg",
    storeId: STORE_ID,
    isActive: true,
    isFeatured: false,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-02T00:00:00.000Z",
    store: storeSummaryFixture(),
    ...overrides,
  };
}

function validFormValues(overrides) {
  return {
    name: "Organic Apples",
    slug: "organic-apples",
    description: "Crisp organic apples picked fresh every morning.",
    price: "4.5",
    discountPrice: "3.75",
    category: "Fresh Produce",
    brand: "Orchard Co",
    images: "https://example.com/apples.jpg",
    stock: "24",
    unit: "1 KG",
    storeId: STORE_ID,
    isFeatured: false,
    ...overrides,
  };
}

test("Admin product list sends only supported pagination, search, filter, and sort parameters", async () => {
  const calls = [];
  const data = {
    products: [],
    pagination: {
      page: 2,
      limit: 12,
      total: 0,
      totalPages: 0,
      hasNextPage: false,
      hasPreviousPage: true,
    },
  };

  await withFetch(
    async (url, options) => {
      calls.push({ url: String(url), options });
      return success(data);
    },
    async () => {
      assert.deepEqual(
        await adminApi.getProducts({
          page: 2,
          limit: ADMIN_PRODUCT_PAGE_SIZE,
          search: "  green apples  ",
          category: "  Fresh   Produce  ",
          storeId: ` ${STORE_ID} `,
          isActive: false,
          isFeatured: true,
          sort: "price_desc",
        }),
        data
      );
      assert.deepEqual(
        await adminApi.getProducts({
          search: "   ",
          category: "   ",
          storeId: "   ",
        }),
        data
      );
      assert.deepEqual(await adminApi.getProducts(), data);
    }
  );

  const filtered = new URL(calls[0].url);
  assert.equal(filtered.pathname, "/api/admin/products");
  assert.deepEqual(Object.fromEntries(filtered.searchParams), {
    page: "2",
    limit: "12",
    search: "green apples",
    category: "fresh produce",
    storeId: STORE_ID,
    isActive: "false",
    isFeatured: "true",
    sort: "price_desc",
  });

  for (const call of calls.slice(1)) {
    const url = new URL(call.url);
    assert.equal(url.pathname, "/api/admin/products");
    assert.equal(url.search, "");
  }

  for (const call of calls) {
    assert.equal(call.options.method, undefined);
    assert.equal(call.options.body, undefined);
    assert.equal(call.options.credentials, "include");
    assert.equal(call.options.cache, "no-store");
  }
});

test("Admin product detail, create, update, and deactivate use verified admin endpoints", async () => {
  const calls = [];
  const mutationResponse = {
    product: {
      id: PRODUCT_ID,
      name: "Organic Apples",
      slug: "organic-apples",
      isActive: true,
      isFeatured: false,
    },
  };
  const detailResponse = { product: productFixture() };
  const createPayload = {
    storeId: STORE_ID,
    name: "Organic Apples",
    slug: "organic-apples",
    description: "Crisp organic apples picked fresh every morning.",
    price: 4.5,
    discountPrice: null,
    category: "fresh produce",
    brand: "Orchard Co",
    images: ["https://example.com/apples.jpg"],
    stock: 24,
    unit: "1 kg",
    isFeatured: false,
  };

  await withFetch(
    async (url, options) => {
      calls.push({ url: String(url), options });
      if (options.method === undefined) return success(detailResponse);
      return success(mutationResponse);
    },
    async () => {
      assert.deepEqual(
        await adminApi.getProductById(PRODUCT_ID),
        detailResponse
      );
      assert.deepEqual(
        await adminApi.createProduct(createPayload),
        mutationResponse
      );
      assert.deepEqual(
        await adminApi.updateProduct(PRODUCT_ID, {
          price: 5,
          discountPrice: null,
        }),
        mutationResponse
      );
      assert.deepEqual(
        await adminApi.updateProduct(PRODUCT_ID, { isActive: true }),
        mutationResponse
      );
      assert.deepEqual(
        await adminApi.updateProduct(PRODUCT_ID, { isFeatured: true }),
        mutationResponse
      );
      assert.deepEqual(
        await adminApi.deactivateProduct(PRODUCT_ID),
        mutationResponse
      );
    }
  );

  assert.equal(
    new URL(calls[0].url).pathname,
    `/api/admin/products/${PRODUCT_ID}`
  );
  assert.equal(calls[0].options.method, undefined);
  assert.equal(calls[0].options.body, undefined);

  assert.equal(new URL(calls[1].url).pathname, "/api/products/admin");
  assert.equal(calls[1].options.method, "POST");
  assert.deepEqual(JSON.parse(calls[1].options.body), createPayload);

  assert.equal(
    new URL(calls[2].url).pathname,
    `/api/products/admin/${PRODUCT_ID}`
  );
  assert.equal(calls[2].options.method, "PATCH");
  assert.deepEqual(JSON.parse(calls[2].options.body), {
    price: 5,
    discountPrice: null,
  });

  assert.equal(calls[3].options.method, "PATCH");
  assert.deepEqual(JSON.parse(calls[3].options.body), { isActive: true });

  assert.equal(calls[4].options.method, "PATCH");
  assert.deepEqual(JSON.parse(calls[4].options.body), { isFeatured: true });

  assert.equal(
    new URL(calls[5].url).pathname,
    `/api/products/admin/${PRODUCT_ID}`
  );
  assert.equal(calls[5].options.method, "DELETE");
  assert.equal(calls[5].options.body, undefined);

  for (const call of calls) {
    assert.equal(call.options.credentials, "include");
    assert.equal(call.options.cache, "no-store");
  }
});

test("Admin product endpoints encode path identifiers", async () => {
  const calls = [];
  const data = { product: productFixture() };

  await withFetch(
    async (url, options) => {
      calls.push({ url: String(url), options });
      return success(data);
    },
    async () => {
      await adminApi.getProductById("bad/id?x=1");
      await adminApi.updateProduct("bad/id?x=1", { stock: 1 });
      await adminApi.deactivateProduct("bad/id?x=1");
    }
  );

  assert.equal(
    new URL(calls[0].url).pathname,
    `/api/admin/products/${encodeURIComponent("bad/id?x=1")}`
  );
  assert.equal(
    new URL(calls[1].url).pathname,
    `/api/products/admin/${encodeURIComponent("bad/id?x=1")}`
  );
  assert.equal(
    new URL(calls[2].url).pathname,
    `/api/products/admin/${encodeURIComponent("bad/id?x=1")}`
  );
});

test("Admin product mutations preserve backend validation and conflict messages", async () => {
  await withFetch(
    async () =>
      Response.json(
        {
          success: false,
          message: "Products can only be assigned to an active store.",
        },
        { status: 400 }
      ),
    async () => {
      await assert.rejects(
        adminApi.createProduct({
          storeId: STORE_ID,
          name: "Organic Apples",
          description: "Crisp organic apples picked fresh every morning.",
          price: 4.5,
          category: "fresh produce",
          stock: 24,
          unit: "1 kg",
        }),
        (error) =>
          error instanceof ApiRequestError &&
          error.status === 400 &&
          error.message ===
            "Products can only be assigned to an active store."
      );
    }
  );

  await withFetch(
    async () =>
      Response.json(
        {
          success: false,
          message: "A product with this slug already exists.",
        },
        { status: 409 }
      ),
    async () => {
      await assert.rejects(
        adminApi.updateProduct(PRODUCT_ID, { slug: "taken-slug" }),
        (error) =>
          error instanceof ApiRequestError &&
          error.status === 409 &&
          error.message === "A product with this slug already exists."
      );
    }
  );

  await withFetch(
    async () =>
      Response.json(
        { success: false, message: "Product not found." },
        { status: 404 }
      ),
    async () => {
      await assert.rejects(
        adminApi.getProductById(PRODUCT_ID),
        (error) =>
          error instanceof ApiRequestError &&
          error.status === 404 &&
          error.message === "Product not found."
      );
    }
  );
});

test("Store options scan every admin store page and keep inactive Stores for context", async () => {
  const active = storeFixture({ id: STORE_ID, name: "Green Market" });
  const inactive = storeFixture({
    id: INACTIVE_STORE_ID,
    name: "Closed Corner",
    isActive: false,
  });
  const secondActive = storeFixture({
    id: OTHER_STORE_ID,
    name: "Harbor Foods",
  });
  const calls = [];

  await withFetch(
    async (url) => {
      calls.push(String(url));
      const page = new URL(String(url)).searchParams.get("page");
      if (page === "1") {
        return success({
          stores: [active, inactive],
          pagination: {
            page: 1,
            limit: 50,
            total: 3,
            totalPages: 2,
            hasNextPage: true,
            hasPreviousPage: false,
          },
        });
      }
      return success({
        stores: [secondActive],
        pagination: {
          page: 2,
          limit: 50,
          total: 3,
          totalPages: 2,
          hasNextPage: false,
          hasPreviousPage: true,
        },
      });
    },
    async () => {
      assert.deepEqual(await adminApi.getStoresAcrossPages(), [
        active,
        inactive,
        secondActive,
      ]);
    }
  );

  assert.deepEqual(
    calls.map((url) => ({
      path: new URL(url).pathname,
      params: Object.fromEntries(new URL(url).searchParams),
    })),
    [
      {
        path: "/api/admin/stores",
        params: { page: "1", limit: "50" },
      },
      {
        path: "/api/admin/stores",
        params: { page: "2", limit: "50" },
      },
    ]
  );

  await withFetch(
    async () =>
      success({
        stores: [active],
        pagination: {
          page: 1,
          limit: 50,
          total: 2,
          totalPages: 1,
          hasNextPage: true,
          hasPreviousPage: false,
        },
      }),
    async () => {
      await assert.rejects(
        adminApi.getStoresAcrossPages(),
        (error) =>
          error instanceof ApiRequestError &&
          error.status === 502 &&
          error.message === "Store pages could not be loaded. Please try again."
      );
    }
  );
});

test("Product filter helpers build only supported query fields and ground category suggestions", () => {
  assert.equal(ADMIN_PRODUCT_PAGE_SIZE, 12);
  assert.deepEqual([...ADMIN_PRODUCT_SORT_OPTIONS], [
    "newest",
    "featured",
    "price_asc",
    "price_desc",
    "name_asc",
    "name_desc",
  ]);
  assert.deepEqual(
    buildAdminProductListQuery(
      {
        search: "  apples ",
        category: "  Fresh   Produce ",
        storeId: ` ${STORE_ID} `,
        status: "inactive",
        featured: "featured",
        sort: "name_desc",
      },
      3
    ),
    {
      page: 3,
      limit: 12,
      search: "apples",
      category: "fresh produce",
      storeId: STORE_ID,
      isActive: false,
      isFeatured: true,
      sort: "name_desc",
    }
  );
  assert.deepEqual(
    buildAdminProductListQuery(INITIAL_ADMIN_PRODUCT_FILTERS, 1, 20),
    { page: 1, limit: 20, sort: "newest" }
  );
  assert.deepEqual(
    buildAdminProductListQuery(
      {
        search: " ",
        category: "",
        storeId: "",
        status: "active",
        featured: "not_featured",
        sort: "featured",
      },
      1
    ),
    {
      page: 1,
      limit: 12,
      isActive: true,
      isFeatured: false,
      sort: "featured",
    }
  );

  assert.equal(
    hasActiveAdminProductFilters(INITIAL_ADMIN_PRODUCT_FILTERS),
    false
  );
  assert.equal(
    hasActiveAdminProductFilters({
      ...INITIAL_ADMIN_PRODUCT_FILTERS,
      sort: "price_asc",
    }),
    false
  );
  assert.equal(
    hasActiveAdminProductFilters({
      ...INITIAL_ADMIN_PRODUCT_FILTERS,
      search: " apples ",
    }),
    true
  );
  assert.equal(
    hasActiveAdminProductFilters({
      ...INITIAL_ADMIN_PRODUCT_FILTERS,
      featured: "featured",
    }),
    true
  );

  assert.deepEqual(
    getAdminProductCategories([
      { category: "pantry" },
      { category: "fresh produce" },
      { category: "pantry" },
      { category: "  bakery  " },
    ]),
    ["bakery", "fresh produce", "pantry"]
  );
});

test("Product form validation matches backend rules without silently converting invalid values", () => {
  const invalid = validateAdminProductForm({
    name: " A ",
    slug: "Bad Slug",
    description: "too short",
    price: "abc",
    discountPrice: "0",
    category: " x ",
    brand: "b".repeat(101),
    images: ["ftp://example.com/a.jpg", "not-a-url", "https://example.com/b.jpg"].join("\n"),
    stock: "1.5",
    unit: "bad/unit!",
    storeId: "not-an-id",
    isFeatured: false,
  });

  assert.deepEqual(Object.keys(invalid.errors).sort(), [
    "brand",
    "category",
    "description",
    "discountPrice",
    "images",
    "name",
    "price",
    "slug",
    "stock",
    "storeId",
    "unit",
  ]);
  assert.equal(invalid.values, undefined);

  const tooManyImages = validateAdminProductForm(
    validFormValues({
      images: Array.from(
        { length: ADMIN_PRODUCT_MAX_IMAGES + 1 },
        (_, index) => `https://example.com/${index}.jpg`
      ).join("\n"),
    })
  );
  assert.match(tooManyImages.errors.images, /no more than 10/);

  const longImage = `https://example.com/${"a".repeat(
    ADMIN_PRODUCT_MAX_IMAGE_URL_LENGTH
  )}.jpg`;
  assert.equal(isValidAdminProductImageUrl(longImage), false);
  assert.equal(
    validateAdminProductForm(validFormValues({ images: longImage })).errors
      .images,
    "Each image must be a valid HTTP or HTTPS URL up to 2048 characters."
  );

  for (const [field, value] of [
    ["price", "0"],
    ["price", "-2"],
    ["price", "1e3"],
    ["discountPrice", "4.5"],
    ["discountPrice", "5"],
    ["stock", "-1"],
    ["stock", "2.5"],
    ["stock", "1e2"],
    ["slug", "double--hyphen"],
    ["slug", "Uppercase"],
    ["unit", "  "],
  ]) {
    const result = validateAdminProductForm(validFormValues({ [field]: value }));
    assert.ok(result.errors[field], `Expected ${field}=${value} to fail`);
    assert.equal(result.values, undefined);
  }

  assert.equal(
    validateAdminProductForm(validFormValues({ storeId: OTHER_STORE_ID }), {
      mode: "create",
      activeStoreIds: [STORE_ID],
    }).errors.storeId,
    "Choose an active Store."
  );
});

test("Product form validation normalizes valid values and preserves create/update payload boundaries", () => {
  const validation = validateAdminProductForm(
    validFormValues({
      name: "  Organic Apples  ",
      slug: "  organic-apples  ",
      description: "  Crisp organic apples picked fresh every morning.  ",
      price: "4.5",
      discountPrice: "3.75",
      category: "  Fresh   Produce ",
      brand: "  Orchard Co  ",
      images:
        "  https://example.com/apples.jpg  \r\n\nhttps://example.com/apples-2.jpg\n",
      stock: "24",
      unit: "  1   KG ",
      isFeatured: true,
    })
  );

  assert.deepEqual(validation.errors, {});
  assert.deepEqual(validation.values, {
    name: "Organic Apples",
    slug: "organic-apples",
    description: "Crisp organic apples picked fresh every morning.",
    price: 4.5,
    discountPrice: 3.75,
    category: "fresh produce",
    brand: "Orchard Co",
    images: [
      "https://example.com/apples.jpg",
      "https://example.com/apples-2.jpg",
    ],
    stock: 24,
    unit: "1 kg",
    storeId: STORE_ID,
    isFeatured: true,
  });

  const createPayload = buildCreateAdminProductPayload(validation.values);
  assert.deepEqual(createPayload, {
    storeId: STORE_ID,
    name: "Organic Apples",
    slug: "organic-apples",
    description: "Crisp organic apples picked fresh every morning.",
    price: 4.5,
    discountPrice: 3.75,
    category: "fresh produce",
    brand: "Orchard Co",
    images: [
      "https://example.com/apples.jpg",
      "https://example.com/apples-2.jpg",
    ],
    stock: 24,
    unit: "1 kg",
    isFeatured: true,
  });
  assert.equal("isActive" in createPayload, false);

  const noSlugValidation = validateAdminProductForm(
    validFormValues({
      slug: "   ",
      discountPrice: "",
      brand: "   ",
      images: "",
      stock: "0",
      unit: "bunch",
    })
  );
  assert.deepEqual(noSlugValidation.errors, {});
  const noSlugPayload = buildCreateAdminProductPayload(noSlugValidation.values);
  assert.equal("slug" in noSlugPayload, false);
  assert.equal(noSlugPayload.discountPrice, null);
  assert.equal(noSlugPayload.brand, null);
  assert.deepEqual(noSlugPayload.images, []);
  assert.equal(noSlugPayload.stock, 0);
  assert.equal("isActive" in noSlugPayload, false);
});

test("Update payload sends only changed fields, omits unchanged storeId, and clears discounts with null", () => {
  const product = productFixture({
    storeId: INACTIVE_STORE_ID,
    store: storeSummaryFixture({
      id: INACTIVE_STORE_ID,
      name: "Closed Corner",
      slug: "closed-corner",
      isActive: false,
    }),
  });

  assert.deepEqual(getAdminProductFormValues(product), {
    name: "Organic Apples",
    slug: "organic-apples",
    description: "Crisp organic apples picked fresh every morning.",
    price: "4.5",
    discountPrice: "3.75",
    category: "fresh produce",
    brand: "Orchard Co",
    images: "https://example.com/apples.jpg",
    stock: "24",
    unit: "1 kg",
    storeId: INACTIVE_STORE_ID,
    isFeatured: false,
  });
  assert.deepEqual(getAdminProductFormValues(), {
    name: "",
    slug: "",
    description: "",
    price: "",
    discountPrice: "",
    category: "",
    brand: "",
    images: "",
    stock: "0",
    unit: "",
    storeId: "",
    isFeatured: false,
  });

  const unchanged = validateAdminProductForm(
    getAdminProductFormValues(product),
    {
      mode: "edit",
      activeStoreIds: [STORE_ID],
      currentStoreId: product.storeId,
    }
  );
  assert.deepEqual(unchanged.errors, {});
  assert.deepEqual(buildUpdateAdminProductPayload(product, unchanged.values), {});

  const unchangedInactiveStore = validateAdminProductForm(
    validFormValues({
      storeId: INACTIVE_STORE_ID,
      discountPrice: "3.75",
      isFeatured: false,
    }),
    {
      mode: "edit",
      activeStoreIds: [STORE_ID],
      currentStoreId: product.storeId,
    }
  );
  assert.deepEqual(unchangedInactiveStore.errors, {});
  const inactiveStorePayload = buildUpdateAdminProductPayload(
    product,
    unchangedInactiveStore.values
  );
  assert.equal("storeId" in inactiveStorePayload, false);
  assert.equal("isActive" in inactiveStorePayload, false);

  const clearedDiscount = validateAdminProductForm(
    getAdminProductFormValues(product),
    {
      mode: "edit",
      activeStoreIds: [STORE_ID],
      currentStoreId: product.storeId,
    }
  );
  assert.deepEqual(clearedDiscount.errors, {});
  assert.deepEqual(
    buildUpdateAdminProductPayload(product, {
      ...clearedDiscount.values,
      discountPrice: null,
      price: 5,
      brand: null,
      images: ["https://example.com/apples.jpg", "https://example.com/new.jpg"],
      isFeatured: true,
      storeId: STORE_ID,
    }),
    {
      price: 5,
      discountPrice: null,
      brand: null,
      images: [
        "https://example.com/apples.jpg",
        "https://example.com/new.jpg",
      ],
      isFeatured: true,
      storeId: STORE_ID,
    }
  );

  assert.equal(
    validateAdminProductForm(
      validFormValues({ storeId: OTHER_STORE_ID }),
      {
        mode: "edit",
        activeStoreIds: [STORE_ID],
        currentStoreId: product.storeId,
      }
    ).errors.storeId,
    "Reassign only to an active Store, or keep the current assignment."
  );

  assert.equal(
    validateAdminProductForm(
      validFormValues({ storeId: STORE_ID }),
      {
        mode: "edit",
        activeStoreIds: [STORE_ID],
        currentStoreId: product.storeId,
      }
    ).errors.storeId,
    undefined
  );
});

test("Store option eligibility hides inactive Stores on create and preserves the current edit Store", () => {
  const active = storeFixture({ id: STORE_ID, name: "Green Market" });
  const inactive = storeFixture({
    id: INACTIVE_STORE_ID,
    name: "Closed Corner",
    isActive: false,
  });
  const secondActive = storeFixture({
    id: OTHER_STORE_ID,
    name: "Harbor Foods",
  });

  assert.deepEqual(
    getAdminProductStoreOptions([active, inactive, secondActive], {
      mode: "create",
    }),
    [
      { id: STORE_ID, name: "Green Market", isActive: true, isCurrent: false },
      { id: OTHER_STORE_ID, name: "Harbor Foods", isActive: true, isCurrent: false },
    ]
  );

  assert.deepEqual(
    getAdminProductStoreOptions([active, inactive, secondActive], {
      mode: "edit",
      currentStoreId: INACTIVE_STORE_ID,
    }),
    [
      {
        id: INACTIVE_STORE_ID,
        name: "Closed Corner",
        isActive: false,
        isCurrent: true,
      },
      { id: STORE_ID, name: "Green Market", isActive: true, isCurrent: false },
      { id: OTHER_STORE_ID, name: "Harbor Foods", isActive: true, isCurrent: false },
    ]
  );

  assert.deepEqual(
    getAdminProductStoreOptions([active, inactive, secondActive], {
      mode: "edit",
      currentStoreId: OTHER_STORE_ID,
    }),
    [
      { id: OTHER_STORE_ID, name: "Harbor Foods", isActive: true, isCurrent: true },
      { id: STORE_ID, name: "Green Market", isActive: true, isCurrent: false },
    ]
  );

  assert.deepEqual(
    getAdminProductStoreOptions([active, secondActive], {
      mode: "edit",
      currentStoreId: INACTIVE_STORE_ID,
    }),
    [
      {
        id: INACTIVE_STORE_ID,
        name: "Current Store unavailable",
        isActive: false,
        isCurrent: true,
      },
      { id: STORE_ID, name: "Green Market", isActive: true, isCurrent: false },
      { id: OTHER_STORE_ID, name: "Harbor Foods", isActive: true, isCurrent: false },
    ]
  );

  assert.equal(
    canActivateAdminProduct(
      productFixture({
        isActive: false,
        storeId: INACTIVE_STORE_ID,
        store: storeSummaryFixture({ id: INACTIVE_STORE_ID, isActive: false }),
      })
    ),
    false
  );
  assert.equal(
    canActivateAdminProduct(
      productFixture({ isActive: false, storeId: STORE_ID, store: null })
    ),
    false
  );
  assert.equal(
    canActivateAdminProduct(productFixture({ isActive: false, storeId: null, store: null })),
    false
  );
  assert.equal(
    canActivateAdminProduct(productFixture({ isActive: false })),
    true
  );

  assert.equal(isValidAdminProductId(PRODUCT_ID), true);
  assert.equal(isValidAdminProductId("not-an-id"), false);
  assert.equal(normalizeAdminProductCategory("  Fresh   Produce "), "fresh produce");
  assert.deepEqual(parseAdminProductImages(" a \n\n b \r\n"), ["a", "b"]);
});

test("Admin product routes stay admin-only with responsive list, detail, form, and status states", () => {
  const layout = read("app/dashboard/admin/layout.tsx");
  const navigation = read("components/admin/AdminNavigation.tsx");
  const listPage = read("app/dashboard/admin/products/page.tsx");
  const newPage = read("app/dashboard/admin/products/new/page.tsx");
  const detailPage = read("app/dashboard/admin/products/[id]/page.tsx");
  const editPage = read("app/dashboard/admin/products/[id]/edit/page.tsx");
  const list = read("components/admin/AdminProductsExperience.tsx");
  const detail = read("components/admin/AdminProductDetailExperience.tsx");
  const form = read("components/admin/AdminProductFormExperience.tsx");
  const statusActions = read("components/admin/AdminProductStatusActions.tsx");
  const utils = read("lib/admin-product-utils.ts");
  const api = read("lib/api.ts");

  assert.match(layout, /ADMIN_ONLY/);
  assert.match(layout, /RoleGuard/);
  assert.match(navigation, /\/dashboard\/admin\/products/);
  assert.match(navigation, /label: "Products"/);
  assert.match(navigation, /pathname\.startsWith\(`\$\{href\}\/`\)/);

  assert.match(listPage, /AdminProductsExperience/);
  assert.match(newPage, /AdminProductFormExperience\s+mode="create"/);
  assert.match(detailPage, /AdminProductDetailExperience/);
  assert.match(detailPage, /await params/);
  assert.match(detailPage, /productId=\{id\}/);
  assert.match(editPage, /AdminProductFormExperience/);
  assert.match(editPage, /mode="edit"/);
  assert.match(editPage, /await params/);
  assert.match(editPage, /productId=\{id\}/);

  assert.doesNotMatch(api, /from\s+["']@\/lib\/admin-product-utils["']/);
  assert.doesNotMatch(utils, /from\s+["']@\/lib\/(?!admin-types|product-types)/);
  assert.match(api, /getStoreOrderDetails/);
  assert.match(api, /updateStoreOrderStatus/);

  assert.match(list, /adminApi\s*\.getProducts/);
  assert.match(list, /adminApi\s*\.getStoresAcrossPages/);
  assert.match(list, /ADMIN_PRODUCT_PAGE_SIZE/);
  assert.match(list, /buildAdminProductListQuery/);
  assert.match(list, /kind: "loading"/);
  assert.match(list, /kind: "error"/);
  assert.match(list, /Try again/);
  assert.match(list, /No Products match these filters/);
  assert.match(list, /No Products yet/);
  assert.match(list, /This page no longer has Products/);
  assert.match(list, /hasPreviousPage/);
  assert.match(list, /hasNextPage/);
  assert.match(list, /setPage\(1\)/);
  assert.match(list, /md:block/);
  assert.match(list, /md:hidden/);
  assert.match(list, /AdminProductStatusActions/);
  assert.match(list, /MongoDB indexed full-text search/);
  assert.match(list, /not arbitrary substring matching/);
  assert.match(list, /getAdminProductCategories/);
  assert.match(list, /store\.isActive/);

  assert.match(detail, /adminApi\s*\.getProductById/);
  assert.match(detail, /requestKey = `\$\{productId\}:\$\{retry\}`/);
  assert.match(detail, /isValidAdminProductId/);
  assert.match(detail, /notFound/);
  assert.match(detail, /Product not found/);
  assert.match(detail, /formatAdminDate/);
  assert.match(detail, /ProductImage/);
  assert.match(detail, /Try again/);
  assert.match(detail, /Edit Product/);
  assert.match(detail, /\/dashboard\/admin\/stores\//);
  assert.match(detail, /AdminProductStatusActions/);
  assert.match(detail, /onSaved=/);

  assert.match(form, /validateAdminProductForm/);
  assert.match(form, /getAdminProductStoreOptions/);
  assert.match(form, /getAdminProductFormValues\(product\)/);
  assert.match(form, /buildCreateAdminProductPayload/);
  assert.match(form, /buildUpdateAdminProductPayload/);
  assert.match(form, /No changes to save/);
  assert.match(form, /submitLock\.current/);
  assert.match(form, /role="alert"/);
  assert.match(form, /ProductImage/);
  assert.match(form, /ImageUploader/);
  assert.match(form, /imageUrls/);
  assert.match(form, /uploadsPending/);
  assert.match(form, /activeStoreIds/);
  assert.match(form, /isSubmitting/);
  assert.match(form, /No active Stores are available/);
  assert.doesNotMatch(form, /ManagerProductForm/);
  assert.doesNotMatch(form, /isActive:/);
  assert.doesNotMatch(form, /FormData|type="file"/);

  assert.match(statusActions, /canActivateAdminProduct/);
  assert.match(statusActions, /adminApi\.deactivateProduct\(product\.id\)/);
  assert.match(statusActions, /adminApi\.updateProduct\(product\.id, \{ isActive: true \}\)/);
  assert.match(statusActions, /isFeatured: nextFeatured/);
  assert.match(statusActions, /const nextFeatured = !product\.isFeatured/);
  assert.match(statusActions, /soft deactivation/i);
  assert.match(statusActions, /Deactivate this Product\?/);
  assert.match(statusActions, /Activate this Product\?/);
  assert.match(statusActions, /disabled=\{isSaving \|\| activationBlocked\}/);
  assert.match(statusActions, /actionLock\.current/);
  assert.match(statusActions, /disabled=\{isSaving\}/);
  assert.match(statusActions, /onSaved\(\)/);

  for (const file of [list, detail, form, statusActions]) {
    assert.doesNotMatch(file, /localStorage|sessionStorage/);
  }
});
