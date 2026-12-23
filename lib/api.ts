import type {
  ForgotPasswordPayload,
  LoginPayload,
  PasswordResetResponseData,
  RegisterPayload,
  ResetPasswordPayload,
  UpdateProfilePayload,
  UploadImageResponseData,
  UserResponseData,
} from "@/lib/auth-types";
import type { AddCartItemPayload, CartData, UpdateCartItemPayload } from "@/lib/cart-types";
import type { PaymentResult } from "@/lib/payment-types";
import type {
  BuyNowPayload,
  CheckoutQuoteData,
  CreateCodOrderPayload,
  CreateStripeCheckoutPayload,
  CustomerOrderData,
  CustomerOrderListData,
  OrderStatus,
  StoreOrderDetailData,
  StoreOrderListData,
  StripeCheckoutData,
  UpdateStoreOrderStatusPayload,
} from "@/lib/order-types";
import type {
  MyStoreProductListQuery,
  ProductDetailData,
  ProductListData,
  ProductListQuery,
  ProductUpdatePayload,
  ProductWritePayload,
} from "@/lib/product-types";
import type {
  StoreDetailData,
  StoreListData,
  StoreUpdateInput,
} from "@/lib/store-types";
import type {
  AdminDashboardStats,
  AdminManager,
  AdminManagerData,
  AdminManagerListData,
  AdminManagerListQuery,
  AdminProductDetailData,
  AdminProductListData,
  AdminProductListQuery,
  AdminProductMutationData,
  AdminStore,
  AdminStoreData,
  AdminStoreListData,
  AdminStoreListQuery,
  CreateAdminProductPayload,
  CreateAdminStorePayload,
  CreateAdminManagerPayload,
  UpdateAdminProductPayload,
  UpdateAdminStorePayload,
  UpdateAdminManagerStatusPayload,
} from "@/lib/admin-types";
import type {
  AdminOrderData,
  AdminOrderListData,
  AdminOrderListQuery,
} from "@/lib/admin-order-types";
import type {
  AdminTransactionListData,
  AdminTransactionListQuery,
} from "@/lib/admin-transaction-types";
import type {
  AdminContactMessageListData,
  AdminContactMessageListQuery,
} from "@/lib/admin-contact-types";
import type { StoreManagerDashboardStats } from "@/lib/store-manager-dashboard-types";
import type {
  AssistantRequest,
  AssistantResponseData,
} from "@/lib/assistant-types";
import type {
  ContactMessageData,
  ContactMessagePayload,
} from "@/lib/contact-types";

const DEFAULT_API_URL = "http://localhost:5000";

export const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_URL || DEFAULT_API_URL
).replace(/\/+$/, "");

interface ApiEnvelope<T> {
  success: boolean;
  message?: string;
  data?: T;
  code?: string;
  errors?: unknown;
}

export class ApiRequestError extends Error {
  readonly status: number;
  readonly code?: string;
  readonly errors?: unknown;

  constructor(message: string, status: number, code?: string, errors?: unknown) {
    super(message);
    this.name = "ApiRequestError";
    this.status = status;
    this.code = code;
    this.errors = errors;
  }
}

function assertValidCartQuantity(quantity: number): void {
  if (!Number.isSafeInteger(quantity) || quantity <= 0) {
    throw new RangeError("Cart quantity must be a positive safe integer.");
  }
}

/**
 * Small fetch wrapper for the Express backend.
 *
 * `credentials: "include"` is what makes the HTTP-only JWT cookies travel
 * with every request. No tokens are ever read or stored by the browser code.
 */
async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const hasBody = options.body !== undefined && options.body !== null;
  const isFormDataBody =
    typeof FormData !== "undefined" && options.body instanceof FormData;

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...options,
      credentials: "include",
      cache: "no-store",
      headers: {
        Accept: "application/json",
        ...(hasBody && !isFormDataBody
          ? { "Content-Type": "application/json" }
          : {}),
        ...options.headers,
      },
    });
  } catch {
    throw new ApiRequestError(
      "Cannot reach GreenBasket. Check your connection and try again.",
      0
    );
  }

  let payload: ApiEnvelope<T> | null = null;
  try {
    payload = (await response.json()) as ApiEnvelope<T>;
  } catch {
    // Empty or non-JSON responses are reported as a generic API failure below.
  }

  if (!response.ok || !payload?.success) {
    throw new ApiRequestError(
      payload?.message || `Request failed with status ${response.status}.`,
      response.status,
      payload?.code,
      payload?.errors
    );
  }

  return payload.data as T;
}

function buildAdminManagerListPath(query: AdminManagerListQuery): string {
  const params = new URLSearchParams();
  if (query.page !== undefined) params.set("page", String(query.page));
  if (query.limit !== undefined) params.set("limit", String(query.limit));
  if (query.isActive !== undefined) {
    params.set("isActive", String(query.isActive));
  }
  const queryString = params.toString();
  return `/api/admin/managers${queryString ? `?${queryString}` : ""}`;
}

async function getAdminManagersAcrossPages(
  isActive?: boolean,
  signal?: AbortSignal
): Promise<AdminManager[]> {
  const managers: AdminManager[] = [];
  let page = 1;

  while (true) {
    const data = await request<AdminManagerListData>(
      buildAdminManagerListPath({ page, limit: 50, isActive }),
      { signal }
    );
    managers.push(...data.managers);
    if (!data.pagination.hasNextPage) return managers;
    if (
      data.pagination.page < page ||
      data.pagination.page >= data.pagination.totalPages
    ) {
      throw new ApiRequestError(
        "Store Manager pages could not be loaded. Please try again.",
        502
      );
    }
    page = data.pagination.page + 1;
  }
}

async function getAdminStoresAcrossPages(
  signal?: AbortSignal
): Promise<AdminStore[]> {
  const stores: AdminStore[] = [];
  let page = 1;

  while (true) {
    const params = new URLSearchParams({
      page: String(page),
      limit: "50",
    });
    const data = await request<AdminStoreListData>(
      `/api/admin/stores?${params}`,
      { signal }
    );
    stores.push(...data.stores);
    if (!data.pagination.hasNextPage) return stores;
    if (
      data.pagination.page < page ||
      data.pagination.page >= data.pagination.totalPages
    ) {
      throw new ApiRequestError(
        "Store pages could not be loaded. Please try again.",
        502
      );
    }
    page = data.pagination.page + 1;
  }
}

export const authApi = {
  getMe: () => request<UserResponseData>("/api/auth/me"),
  updateProfile: (payload: UpdateProfilePayload) =>
    request<UserResponseData>("/api/auth/me", {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),
  login: (payload: LoginPayload) =>
    request<UserResponseData>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  register: (payload: RegisterPayload) =>
    request<UserResponseData>("/api/auth/register", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  forgotPassword: (payload: ForgotPasswordPayload) =>
    request<PasswordResetResponseData>("/api/auth/forgot-password", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  resetPassword: (payload: ResetPasswordPayload) =>
    request<PasswordResetResponseData>("/api/auth/reset-password", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  refresh: () =>
    request<UserResponseData>("/api/auth/refresh", { method: "POST" }),
  logout: () => request<void>("/api/auth/logout", { method: "POST" }),
};

export const uploadApi = {
  uploadImage: (file: File) => {
    const formData = new FormData();
    formData.append("image", file);
    return request<UploadImageResponseData>("/api/uploads/image", {
      method: "POST",
      body: formData,
    });
  },
};

export const paymentApi = {
  createCheckoutSession: (payload: CreateStripeCheckoutPayload) =>
    request<StripeCheckoutData>("/api/payments/checkout-session", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  createBuyNowCheckoutSession: (payload: BuyNowPayload) =>
    request<StripeCheckoutData>("/api/payments/buy-now/checkout-session", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  getSuccess: (sessionId: string, signal?: AbortSignal) => {
    const query = new URLSearchParams({ session_id: sessionId });
    return request<PaymentResult>(`/api/payments/success?${query}`, { signal });
  },
  getCancel: (orderId: string, signal?: AbortSignal) => {
    const query = new URLSearchParams({ order_id: orderId });
    return request<PaymentResult>(`/api/payments/cancel?${query}`, { signal });
  },
};

export const assistantApi = {
  ask: (payload: AssistantRequest, signal?: AbortSignal) =>
    request<AssistantResponseData>("/api/ai/assistant", {
      method: "POST",
      body: JSON.stringify(payload),
      signal,
    }),
};

export const adminApi = {
  getDashboardStats: (signal?: AbortSignal) =>
    request<AdminDashboardStats>("/api/admin/dashboard/stats", { signal }),
  getStores: (query: AdminStoreListQuery = {}, signal?: AbortSignal) => {
    const params = new URLSearchParams();
    if (query.page !== undefined) params.set("page", String(query.page));
    if (query.limit !== undefined) params.set("limit", String(query.limit));
    const search = query.search?.trim();
    if (search) params.set("search", search);
    if (query.isActive !== undefined) {
      params.set("isActive", String(query.isActive));
    }
    const managerId = query.managerId?.trim();
    if (managerId) params.set("managerId", managerId);
    if (query.sort) params.set("sort", query.sort);
    const queryString = params.toString();
    return request<AdminStoreListData>(
      `/api/admin/stores${queryString ? `?${queryString}` : ""}`,
      { signal }
    );
  },
  getStoreById: (storeId: string, signal?: AbortSignal) =>
    request<AdminStoreData>(
      `/api/admin/stores/${encodeURIComponent(storeId)}`,
      { signal }
    ),
  getStoresAcrossPages: getAdminStoresAcrossPages,
  createStore: (payload: CreateAdminStorePayload, signal?: AbortSignal) =>
    request<StoreDetailData>("/api/stores", {
      method: "POST",
      body: JSON.stringify(payload),
      signal,
    }),
  updateStore: (
    storeId: string,
    payload: UpdateAdminStorePayload,
    signal?: AbortSignal
  ) =>
    request<StoreDetailData>(
      `/api/stores/${encodeURIComponent(storeId)}`,
      {
        method: "PATCH",
        body: JSON.stringify(payload),
        signal,
      }
    ),
  deactivateStore: (storeId: string, signal?: AbortSignal) =>
    request<StoreDetailData>(
      `/api/stores/${encodeURIComponent(storeId)}`,
      { method: "DELETE", signal }
    ),
  getProducts: (
    query: AdminProductListQuery = {},
    signal?: AbortSignal
  ) => {
    const params = new URLSearchParams();
    if (query.page !== undefined) params.set("page", String(query.page));
    if (query.limit !== undefined) params.set("limit", String(query.limit));
    const search = query.search?.trim();
    if (search) params.set("search", search);
    const category = query.category
      ?.trim()
      .replace(/\s+/g, " ")
      .toLowerCase();
    if (category) params.set("category", category);
    const storeId = query.storeId?.trim();
    if (storeId) params.set("storeId", storeId);
    if (query.isActive !== undefined) {
      params.set("isActive", String(query.isActive));
    }
    if (query.isFeatured !== undefined) {
      params.set("isFeatured", String(query.isFeatured));
    }
    if (query.sort) params.set("sort", query.sort);
    const queryString = params.toString();
    return request<AdminProductListData>(
      `/api/admin/products${queryString ? `?${queryString}` : ""}`,
      { signal }
    );
  },
  getProductById: (productId: string, signal?: AbortSignal) =>
    request<AdminProductDetailData>(
      `/api/admin/products/${encodeURIComponent(productId)}`,
      { signal }
    ),
  createProduct: (
    payload: CreateAdminProductPayload,
    signal?: AbortSignal
  ) =>
    request<AdminProductMutationData>("/api/products/admin", {
      method: "POST",
      body: JSON.stringify(payload),
      signal,
    }),
  updateProduct: (
    productId: string,
    payload: UpdateAdminProductPayload,
    signal?: AbortSignal
  ) =>
    request<AdminProductMutationData>(
      `/api/products/admin/${encodeURIComponent(productId)}`,
      {
        method: "PATCH",
        body: JSON.stringify(payload),
        signal,
      }
    ),
  deactivateProduct: (productId: string, signal?: AbortSignal) =>
    request<AdminProductMutationData>(
      `/api/products/admin/${encodeURIComponent(productId)}`,
      { method: "DELETE", signal }
    ),
  getOrders: (query: AdminOrderListQuery = {}, signal?: AbortSignal) => {
    const params = new URLSearchParams();
    if (query.page !== undefined) params.set("page", String(query.page));
    if (query.limit !== undefined) params.set("limit", String(query.limit));
    if (query.status) params.set("status", query.status);
    if (query.paymentStatus) {
      params.set("paymentStatus", query.paymentStatus);
    }
    if (query.paymentMethod) {
      params.set("paymentMethod", query.paymentMethod);
    }
    const storeId = query.storeId?.trim();
    if (storeId) params.set("storeId", storeId);
    const customerId = query.customerId?.trim();
    if (customerId) params.set("customerId", customerId);
    const queryString = params.toString();
    return request<AdminOrderListData>(
      `/api/admin/orders${queryString ? `?${queryString}` : ""}`,
      { signal }
    );
  },
  getOrderById: (orderId: string, signal?: AbortSignal) =>
    request<AdminOrderData>(
      `/api/admin/orders/${encodeURIComponent(orderId)}`,
      { signal }
    ),
  getTransactions: (
    query: AdminTransactionListQuery = {},
    signal?: AbortSignal
  ) => {
    const params = new URLSearchParams();
    if (query.page !== undefined) params.set("page", String(query.page));
    if (query.limit !== undefined) params.set("limit", String(query.limit));
    if (query.paymentStatus) params.set("paymentStatus", query.paymentStatus);
    const queryString = params.toString();
    return request<AdminTransactionListData>(
      `/api/admin/transactions${queryString ? `?${queryString}` : ""}`,
      { signal }
    );
  },
  getContactMessages: (
    query: AdminContactMessageListQuery = {},
    signal?: AbortSignal
  ) => {
    const params = new URLSearchParams();
    if (query.page !== undefined) params.set("page", String(query.page));
    if (query.limit !== undefined) params.set("limit", String(query.limit));
    const queryString = params.toString();
    return request<AdminContactMessageListData>(
      `/api/admin/contact-messages${queryString ? `?${queryString}` : ""}`,
      { signal }
    );
  },
  getManagers: (query: AdminManagerListQuery = {}, signal?: AbortSignal) =>
    request<AdminManagerListData>(buildAdminManagerListPath(query), { signal }),
  getManagersAcrossPages: getAdminManagersAcrossPages,
  getEligibleManagers: async (signal?: AbortSignal) => {
    const managers = await getAdminManagersAcrossPages(true, signal);
    return managers.filter(
      (manager) => manager.isActive && manager.assignedStoreId === null
    );
  },
  getManagerById: (managerId: string, signal?: AbortSignal) =>
    request<AdminManagerData>(
      `/api/admin/managers/${encodeURIComponent(managerId)}`,
      { signal }
    ),
  createManager: (payload: CreateAdminManagerPayload) =>
    request<AdminManagerData>("/api/admin/managers", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  updateManagerStatus: (
    managerId: string,
    payload: UpdateAdminManagerStatusPayload,
    signal?: AbortSignal
  ) =>
    request<AdminManagerData>(
      `/api/admin/managers/${encodeURIComponent(managerId)}/status`,
      {
        method: "PATCH",
        body: JSON.stringify(payload),
        signal,
      }
    ),
};

export const orderApi = {
  getCheckoutQuote: (payload?: Pick<BuyNowPayload, "productId" | "quantity">) =>
    request<CheckoutQuoteData>("/api/orders/quote", {
      method: "POST",
      body: JSON.stringify(payload ?? {}),
    }),
  createCodOrder: (payload: CreateCodOrderPayload) =>
    request<CustomerOrderData>("/api/orders", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  createBuyNowCodOrder: (payload: BuyNowPayload) =>
    request<CustomerOrderData>("/api/orders/buy-now", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  getMyOrders: (page: number, limit: number, signal?: AbortSignal) => {
    const query = new URLSearchParams({
      page: String(page),
      limit: String(limit),
    });
    return request<CustomerOrderListData>(`/api/orders/my?${query}`, {
      signal,
    });
  },
  getMyById: (orderId: string, signal?: AbortSignal) =>
    request<CustomerOrderData>(
      `/api/orders/my/${encodeURIComponent(orderId)}`,
      { signal }
    ),
  getMyInvoice: async (orderId: string, signal?: AbortSignal) => {
    const response = await fetch(
      `${API_BASE_URL}/api/orders/my/${encodeURIComponent(orderId)}/invoice`,
      { credentials: "include", cache: "no-store", signal, headers: { Accept: "application/pdf" } }
    );
    if (!response.ok) {
      let message = "Invoice download failed. Try again.";
      try {
        const payload = await response.json() as ApiEnvelope<unknown>;
        if (typeof payload.message === "string") message = payload.message;
      } catch { /* Keep the safe fallback for non-JSON errors. */ }
      throw new ApiRequestError(message, response.status);
    }
    const blob = await response.blob();
    if (blob.type !== "application/pdf") {
      throw new ApiRequestError("The server did not return a PDF invoice.", response.status);
    }
    const disposition = response.headers.get("Content-Disposition") ?? "";
    const filename = disposition.match(/filename="?([^";]+)"?/i)?.[1]
      ?? `GreenBasket-Invoice-${orderId}.pdf`;
    return { blob, filename };
  },
  cancelMyOrder: (orderId: string, signal?: AbortSignal) =>
    request<CustomerOrderData>(
      `/api/orders/my/${encodeURIComponent(orderId)}/cancel`,
      { method: "POST", signal }
    ),
  getStoreOrders: (
    page: number,
    limit: number,
    status?: OrderStatus,
    signal?: AbortSignal
  ) => {
    const query = new URLSearchParams({
      page: String(page),
      limit: String(limit),
    });
    if (status) query.set("status", status);
    return request<StoreOrderListData>(`/api/orders/store?${query}`, {
      signal,
    });
  },
  getStoreDashboardStats: (signal?: AbortSignal) =>
    request<StoreManagerDashboardStats>("/api/orders/store/dashboard-stats", {
      signal,
    }),
  getStoreOrderDetails: (orderId: string, signal?: AbortSignal) =>
    request<StoreOrderDetailData>(
      `/api/orders/store/${encodeURIComponent(orderId)}`,
      { signal }
    ),
  updateStoreOrderStatus: (
    orderId: string,
    payload: UpdateStoreOrderStatusPayload,
    signal?: AbortSignal
  ) =>
    request<StoreOrderDetailData>(
      `/api/orders/store/${encodeURIComponent(orderId)}/status`,
      {
        method: "PATCH",
        body: JSON.stringify(payload),
        signal,
      }
    ),
};

export const productApi = {
  list: (query: ProductListQuery = {}, signal?: AbortSignal) => {
    const params = new URLSearchParams();
    if (query.page !== undefined) params.set("page", String(query.page));
    if (query.limit !== undefined) params.set("limit", String(query.limit));
    if (query.search) params.set("search", query.search);
    if (query.category) params.set("category", query.category);
    if (query.storeId) params.set("storeId", query.storeId);
    if (query.sort) params.set("sort", query.sort);
    const queryString = params.toString();
    return request<ProductListData>(
      `/api/products${queryString ? `?${queryString}` : ""}`,
      { signal }
    );
  },
  getById: (productId: string, signal?: AbortSignal) =>
    request<ProductDetailData>(
      `/api/products/${encodeURIComponent(productId)}`,
      { signal }
    ),
  getMyStoreProducts: (
    query: MyStoreProductListQuery = {},
    signal?: AbortSignal
  ) => {
    const params = new URLSearchParams();
    if (query.page !== undefined) params.set("page", String(query.page));
    if (query.limit !== undefined) params.set("limit", String(query.limit));
    if (query.search) params.set("search", query.search);
    if (query.category) params.set("category", query.category);
    if (query.sort) params.set("sort", query.sort);
    const queryString = params.toString();
    return request<ProductListData>(
      `/api/products/my-store${queryString ? `?${queryString}` : ""}`,
      { signal }
    );
  },
  createProduct: (payload: ProductWritePayload) =>
    request<ProductDetailData>("/api/products", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  updateProduct: (
    productId: string,
    payload: ProductUpdatePayload,
    signal?: AbortSignal
  ) =>
    request<ProductDetailData>(
      `/api/products/${encodeURIComponent(productId)}`,
      {
        method: "PATCH",
        body: JSON.stringify(payload),
        signal,
      }
    ),
  deactivateProduct: (productId: string, signal?: AbortSignal) =>
    request<ProductDetailData>(
      `/api/products/${encodeURIComponent(productId)}`,
      { method: "DELETE", signal }
    ),
};

export const storeApi = {
  list: (signal?: AbortSignal) =>
    request<StoreListData>("/api/stores", { signal }),
  getById: (storeId: string, signal?: AbortSignal) =>
    request<StoreDetailData>(`/api/stores/${encodeURIComponent(storeId)}`, {
      signal,
    }),
  getMyStore: (signal?: AbortSignal) =>
    request<StoreDetailData>("/api/stores/my-store", { signal }),
  updateMyStore: (payload: StoreUpdateInput, signal?: AbortSignal) =>
    request<StoreDetailData>("/api/stores/my-store", {
      method: "PATCH",
      body: JSON.stringify(payload),
      signal,
    }),
};

export const cartApi = {
  get: (signal?: AbortSignal) => request<CartData>("/api/cart", { signal }),
  addItem: (payload: AddCartItemPayload, signal?: AbortSignal) => {
    assertValidCartQuantity(payload.quantity);
    return request<CartData>("/api/cart/items", {
      method: "POST",
      body: JSON.stringify(payload),
      signal,
    });
  },
  updateItem: (
    productId: string,
    payload: UpdateCartItemPayload,
    signal?: AbortSignal
  ) => {
    assertValidCartQuantity(payload.quantity);
    return request<CartData>(
      `/api/cart/items/${encodeURIComponent(productId)}`,
      {
        method: "PATCH",
        body: JSON.stringify(payload),
        signal,
      }
    );
  },
  removeItem: (productId: string, signal?: AbortSignal) =>
    request<CartData>(
      `/api/cart/items/${encodeURIComponent(productId)}`,
      { method: "DELETE", signal }
    ),
  clear: (signal?: AbortSignal) =>
    request<CartData>("/api/cart", { method: "DELETE", signal }),
};

export const contactApi = {
  submit: (payload: ContactMessagePayload, signal?: AbortSignal) =>
    request<ContactMessageData>("/api/contact", {
      method: "POST",
      body: JSON.stringify(payload),
      signal,
    }),
};
