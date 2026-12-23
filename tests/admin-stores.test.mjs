import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { adminApi, ApiRequestError } from "../lib/api.ts";
import {
  ADMIN_STORE_PAGE_SIZE,
  filterEligibleStoreManagers,
  getAdminStoreFormValues,
  isValidAdminStoreId,
  requiresStoreManagerReplacement,
  toCreateAdminStorePayload,
  validateAdminStoreForm,
} from "../lib/admin-store-utils.ts";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (relative) => readFileSync(path.join(root, relative), "utf8");
const STORE_ID = "507f1f77bcf86cd799439011";
const MANAGER_ID = "507f191e810c19729de860ea";
const OTHER_MANAGER_ID = "507f191e810c19729de860eb";
const THIRD_MANAGER_ID = "507f191e810c19729de860ec";
const FOURTH_MANAGER_ID = "507f191e810c19729de860ed";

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

function managerFixture(overrides) {
  return {
    id: MANAGER_ID,
    name: "Alex Manager",
    email: "alex@example.com",
    authProvider: "local",
    avatarUrl: null,
    phone: null,
    role: "store_manager",
    isActive: true,
    assignedStoreId: null,
    assignedStore: null,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    ...overrides,
  };
}

test("Admin store list sends only supported pagination, search, filter, and sort parameters", async () => {
  const calls = [];
  const data = {
    stores: [],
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
      return success(data);
    },
    async () => {
      assert.deepEqual(
        await adminApi.getStores({
          page: 2,
          limit: ADMIN_STORE_PAGE_SIZE,
          search: "  green market  ",
          isActive: false,
          managerId: ` ${MANAGER_ID} `,
          sort: "name_asc",
        }),
        data
      );
      assert.deepEqual(
        await adminApi.getStores({ search: "   ", managerId: "   " }),
        data
      );
    }
  );

  const filtered = new URL(calls[0].url);
  assert.equal(filtered.pathname, "/api/admin/stores");
  assert.deepEqual(Object.fromEntries(filtered.searchParams), {
    page: "2",
    limit: "10",
    search: "green market",
    isActive: "false",
    managerId: MANAGER_ID,
    sort: "name_asc",
  });

  const minimal = new URL(calls[1].url);
  assert.equal(minimal.pathname, "/api/admin/stores");
  assert.equal(minimal.search, "");

  for (const call of calls) {
    assert.equal(call.options.method, undefined);
    assert.equal(call.options.body, undefined);
    assert.equal(call.options.credentials, "include");
    assert.equal(call.options.cache, "no-store");
  }
});

test("Admin store detail, create, update, and deactivate use the verified endpoints", async () => {
  const calls = [];
  const storeResponse = {
    store: {
      id: STORE_ID,
      name: "Green Market",
      slug: "green-market",
      isActive: true,
    },
  };
  const createPayload = {
    name: "Green Market",
    slug: "green-market",
    description: "Fresh produce every morning.",
    logo: null,
    banner: null,
    address: "12 Market Street",
    phone: "+1 (555) 010-2000",
    email: "store@example.com",
    managerId: MANAGER_ID,
  };

  await withFetch(
    async (url, options) => {
      calls.push({ url: String(url), options });
      return success(storeResponse);
    },
    async () => {
      assert.deepEqual(await adminApi.getStoreById(STORE_ID), storeResponse);
      assert.deepEqual(
        await adminApi.createStore(createPayload),
        storeResponse
      );
      assert.deepEqual(
        await adminApi.updateStore(STORE_ID, {
          name: "Green Market",
          isActive: true,
        }),
        storeResponse
      );
      assert.deepEqual(
        await adminApi.updateStore(STORE_ID, {
          isActive: true,
          managerId: OTHER_MANAGER_ID,
        }),
        storeResponse
      );
      assert.deepEqual(
        await adminApi.deactivateStore(STORE_ID),
        storeResponse
      );
    }
  );

  assert.equal(
    new URL(calls[0].url).pathname,
    `/api/admin/stores/${STORE_ID}`
  );
  assert.equal(calls[0].options.method, undefined);

  assert.equal(new URL(calls[1].url).pathname, "/api/stores");
  assert.equal(calls[1].options.method, "POST");
  assert.deepEqual(JSON.parse(calls[1].options.body), createPayload);

  assert.equal(new URL(calls[2].url).pathname, `/api/stores/${STORE_ID}`);
  assert.equal(calls[2].options.method, "PATCH");
  assert.deepEqual(JSON.parse(calls[2].options.body), {
    name: "Green Market",
    isActive: true,
  });

  assert.equal(new URL(calls[3].url).pathname, `/api/stores/${STORE_ID}`);
  assert.equal(calls[3].options.method, "PATCH");
  assert.deepEqual(JSON.parse(calls[3].options.body), {
    isActive: true,
    managerId: OTHER_MANAGER_ID,
  });

  assert.equal(new URL(calls[4].url).pathname, `/api/stores/${STORE_ID}`);
  assert.equal(calls[4].options.method, "DELETE");
  assert.equal(calls[4].options.body, undefined);

  for (const call of calls) {
    assert.equal(call.options.credentials, "include");
    assert.equal(call.options.cache, "no-store");
  }
});

test("Admin store mutations preserve backend validation and conflict messages", async () => {
  await withFetch(
    async () =>
      Response.json(
        {
          success: false,
          message: "This store manager is already assigned to another store.",
        },
        { status: 409 }
      ),
    async () => {
      await assert.rejects(
        adminApi.updateStore(STORE_ID, { managerId: MANAGER_ID }),
        (error) =>
          error instanceof ApiRequestError &&
          error.status === 409 &&
          error.message ===
            "This store manager is already assigned to another store."
      );
    }
  );

  await withFetch(
    async () =>
      Response.json(
        {
          success: false,
          message: "Assigned store manager account is inactive.",
        },
        { status: 400 }
      ),
    async () => {
      await assert.rejects(
        adminApi.createStore({
          name: "Green Market",
          description: "Fresh produce every morning.",
          address: "12 Market Street",
          phone: "+1 (555) 010-2000",
          email: "store@example.com",
          managerId: MANAGER_ID,
        }),
        (error) =>
          error instanceof ApiRequestError &&
          error.status === 400 &&
          error.message === "Assigned store manager account is inactive."
      );
    }
  );
});

test("Eligible manager lookup scans every active page and excludes inactive or assigned managers", async () => {
  const eligibleA = managerFixture({ id: MANAGER_ID, name: "Alex" });
  const inactiveB = managerFixture({
    id: OTHER_MANAGER_ID,
    name: "Blair",
    isActive: false,
  });
  const assignedC = managerFixture({
    id: THIRD_MANAGER_ID,
    name: "Casey",
    assignedStoreId: STORE_ID,
  });
  const eligibleD = managerFixture({
    id: FOURTH_MANAGER_ID,
    name: "Drew",
  });
  const calls = [];

  await withFetch(
    async (url) => {
      calls.push(String(url));
      const page = new URL(String(url)).searchParams.get("page");
      if (page === "1") {
        return success({
          managers: [eligibleA, inactiveB],
          pagination: {
            page: 1,
            limit: 50,
            total: 4,
            totalPages: 2,
            hasNextPage: true,
            hasPreviousPage: false,
          },
        });
      }
      return success({
        managers: [assignedC, eligibleD],
        pagination: {
          page: 2,
          limit: 50,
          total: 4,
          totalPages: 2,
          hasNextPage: false,
          hasPreviousPage: true,
        },
      });
    },
    async () => {
      assert.deepEqual(await adminApi.getEligibleManagers(), [
        eligibleA,
        eligibleD,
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
        path: "/api/admin/managers",
        params: { page: "1", limit: "50", isActive: "true" },
      },
      {
        path: "/api/admin/managers",
        params: { page: "2", limit: "50", isActive: "true" },
      },
    ]
  );
});

test("Manager filter lookup reads all managers and rejects broken pagination", async () => {
  const active = managerFixture({ id: MANAGER_ID });
  const inactive = managerFixture({
    id: OTHER_MANAGER_ID,
    isActive: false,
  });
  const calls = [];

  await withFetch(
    async (url) => {
      calls.push(String(url));
      return success({
        managers: [active, inactive],
        pagination: {
          page: 1,
          limit: 50,
          total: 2,
          totalPages: 1,
          hasNextPage: false,
          hasPreviousPage: false,
        },
      });
    },
    async () => {
      assert.deepEqual(await adminApi.getManagersAcrossPages(), [
        active,
        inactive,
      ]);
    }
  );

  assert.deepEqual(
    Object.fromEntries(new URL(calls[0]).searchParams),
    { page: "1", limit: "50" }
  );

  await withFetch(
    async () =>
      success({
        managers: [active],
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
        adminApi.getEligibleManagers(),
        (error) =>
          error instanceof ApiRequestError &&
          error.status === 502 &&
          error.message ===
            "Store Manager pages could not be loaded. Please try again."
      );
    }
  );
});

test("Store form validation matches backend rules and omits untouched manager assignments", () => {
  const invalid = validateAdminStoreForm(
    {
      name: " A ",
      slug: "Bad Slug",
      description: "short",
      address: "123",
      phone: "abc",
      email: "not-an-email",
      logo: "ftp://example.com/logo.png",
      banner: "not-a-url",
      managerId: "",
    },
    { requireManager: true }
  );

  assert.deepEqual(Object.keys(invalid.errors).sort(), [
    "address",
    "banner",
    "description",
    "email",
    "logo",
    "managerId",
    "name",
    "phone",
    "slug",
  ]);
  assert.equal(invalid.payload, undefined);

  const editValues = {
    name: "  Green Market  ",
    slug: "Green-Market",
    description: "  Fresh produce every morning.  ",
    address: "  12 Market Street  ",
    phone: " +1 (555) 010-2000 ",
    email: "  STORE@EXAMPLE.COM  ",
    logo: "https://example.com/logo.png",
    banner: "   ",
    managerId: "",
  };
  const edit = validateAdminStoreForm(editValues);

  assert.deepEqual(edit.errors, {});
  assert.deepEqual(edit.payload, {
    name: "Green Market",
    description: "Fresh produce every morning.",
    address: "12 Market Street",
    phone: "+1 (555) 010-2000",
    email: "store@example.com",
    logo: "https://example.com/logo.png",
    banner: null,
    slug: "green-market",
  });
  assert.equal("managerId" in edit.payload, false);

  const create = validateAdminStoreForm(
    { ...editValues, slug: "   ", managerId: MANAGER_ID },
    { requireManager: true }
  );

  assert.deepEqual(create.errors, {});
  assert.equal("slug" in create.payload, false);
  assert.equal(create.payload.managerId, MANAGER_ID);
  assert.deepEqual(toCreateAdminStorePayload(create.payload, MANAGER_ID), {
    name: "Green Market",
    description: "Fresh produce every morning.",
    address: "12 Market Street",
    phone: "+1 (555) 010-2000",
    email: "store@example.com",
    logo: "https://example.com/logo.png",
    banner: null,
    managerId: MANAGER_ID,
  });

  assert.equal(
    validateAdminStoreForm({ ...editValues, managerId: "not-an-id" }).errors
      .managerId,
    "Choose a valid Store Manager."
  );
  assert.equal(
    validateAdminStoreForm(
      { ...editValues, managerId: "" },
      { requireManager: true }
    ).errors.managerId,
    "Choose an active, unassigned Store Manager."
  );
});

test("Store form values retain the current assignment unless a replacement is selected", () => {
  const store = {
    id: STORE_ID,
    name: "Green Market",
    slug: "green-market",
    description: "Fresh produce every morning.",
    logo: null,
    banner: "https://example.com/banner.jpg",
    address: "12 Market Street",
    phone: "+1 (555) 010-2000",
    email: "store@example.com",
    managerId: MANAGER_ID,
    manager: managerFixture({ id: MANAGER_ID, assignedStoreId: STORE_ID }),
    isActive: true,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-02T00:00:00.000Z",
  };

  assert.deepEqual(getAdminStoreFormValues(store), {
    name: "Green Market",
    slug: "green-market",
    description: "Fresh produce every morning.",
    address: "12 Market Street",
    phone: "+1 (555) 010-2000",
    email: "store@example.com",
    logo: "",
    banner: "https://example.com/banner.jpg",
    managerId: "",
  });
  assert.deepEqual(getAdminStoreFormValues(), {
    name: "",
    slug: "",
    description: "",
    address: "",
    phone: "",
    email: "",
    logo: "",
    banner: "",
    managerId: "",
  });

  assert.equal(ADMIN_STORE_PAGE_SIZE, 10);
  assert.equal(isValidAdminStoreId(STORE_ID), true);
  assert.equal(isValidAdminStoreId("not-an-id"), false);

  const eligible = managerFixture({ id: MANAGER_ID });
  const inactive = managerFixture({
    id: OTHER_MANAGER_ID,
    isActive: false,
  });
  const assigned = managerFixture({
    id: THIRD_MANAGER_ID,
    assignedStoreId: STORE_ID,
  });
  const secondEligible = managerFixture({ id: FOURTH_MANAGER_ID });

  assert.deepEqual(
    filterEligibleStoreManagers([eligible, inactive, assigned, secondEligible]),
    [eligible, secondEligible]
  );
  assert.equal(requiresStoreManagerReplacement(null), true);
  assert.equal(
    requiresStoreManagerReplacement({ isActive: true }),
    false
  );
  assert.equal(
    requiresStoreManagerReplacement({ isActive: false }),
    true
  );
});

test("Admin store routes stay admin-only with responsive list, detail, and form states", () => {
  const layout = read("app/dashboard/admin/layout.tsx");
  const navigation = read("components/admin/AdminNavigation.tsx");
  const listPage = read("app/dashboard/admin/stores/page.tsx");
  const newPage = read("app/dashboard/admin/stores/new/page.tsx");
  const detailPage = read("app/dashboard/admin/stores/[id]/page.tsx");
  const editPage = read("app/dashboard/admin/stores/[id]/edit/page.tsx");
  const list = read("components/admin/AdminStoresExperience.tsx");
  const detail = read("components/admin/AdminStoreDetailExperience.tsx");
  const form = read("components/admin/AdminStoreFormExperience.tsx");
  const statusActions = read("components/admin/AdminStoreStatusActions.tsx");
  const api = read("lib/api.ts");

  assert.match(layout, /ADMIN_ONLY/);
  assert.match(layout, /RoleGuard/);
  assert.match(navigation, /\/dashboard\/admin\/stores/);
  assert.match(navigation, /pathname\.startsWith\(`\$\{href\}\/`\)/);
  assert.match(listPage, /AdminStoresExperience/);
  assert.match(newPage, /AdminStoreFormExperience\s+mode="create"/);
  assert.match(newPage, /export const instant = false/);
  assert.match(detailPage, /AdminStoreDetailExperience/);
  assert.match(detailPage, /await params/);
  assert.match(detailPage, /storeId=\{id\}/);
  assert.match(editPage, /AdminStoreFormExperience/);
  assert.match(editPage, /mode="edit"/);
  assert.match(editPage, /await params/);
  assert.match(editPage, /storeId=\{id\}/);

  assert.doesNotMatch(api, /from\s+["']@\/lib\/admin-store-utils["']/);

  assert.match(list, /adminApi\s*\.getStores/);
  assert.match(list, /ADMIN_STORE_PAGE_SIZE/);
  assert.match(list, /getManagersAcrossPages\(undefined/);
  assert.match(list, /kind: "loading"/);
  assert.match(list, /kind: "error"/);
  assert.match(list, /Try again/);
  assert.match(list, /No Stores match these filters/);
  assert.match(list, /No Stores yet/);
  assert.match(list, /This page no longer has Stores/);
  assert.match(list, /hasPreviousPage/);
  assert.match(list, /hasNextPage/);
  assert.match(list, /setPage\(1\)/);
  assert.match(list, /md:block/);
  assert.match(list, /md:hidden/);
  assert.match(list, /AdminStoreStatusActions/);

  assert.match(detail, /adminApi\s*\.getStoreById/);
  assert.match(detail, /requestKey = `\$\{storeId\}:\$\{retry\}`/);
  assert.match(detail, /formatAdminDate/);
  assert.match(detail, /store\.manager/);
  assert.match(detail, /assignedStoreId/);
  assert.match(detail, /Try again/);
  assert.match(detail, /Edit Store/);
  assert.match(detail, /AdminStoreStatusActions/);

  assert.match(form, /validateAdminStoreForm/);
  assert.match(form, /requireManager:\s*mode === "create"/);
  assert.match(form, /getEligibleManagers/);
  assert.match(form, /filterEligibleStoreManagers/);
  assert.match(form, /getAdminStoreFormValues\(store\)/);
  assert.match(form, /toCreateAdminStorePayload/);
  assert.match(form, /submitLock\.current/);
  assert.match(form, /role="alert"/);
  assert.match(form, /Confirm Store reassignment/);
  assert.match(form, /Keep current assignment/);
  assert.match(form, /await saveUpdatedStore\(profilePayload\)/);
  assert.match(form, /Leave unchanged to keep the current slug/);

  assert.match(statusActions, /requiresStoreManagerReplacement/);
  assert.match(statusActions, /adminApi\s*\.getEligibleManagers/);
  assert.match(statusActions, /adminApi\.deactivateStore\(store\.id\)/);
  assert.match(statusActions, /adminApi\.updateStore\(store\.id/);
  assert.match(statusActions, /isActive: true/);
  assert.match(statusActions, /managerId: selectedManager\.id/);
  assert.match(statusActions, /Deactivate this Store\?/);
  assert.match(statusActions, /Activate this Store\?/);
  assert.match(statusActions, /actionLock\.current/);
  assert.match(statusActions, /disabled=\{isSaving\}/);

  for (const file of [
    list,
    detail,
    form,
    statusActions,
  ]) {
    assert.doesNotMatch(file, /localStorage|sessionStorage/);
  }
});
