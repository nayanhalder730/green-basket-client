import type {
  LoginPayload,
  RegisterPayload,
  UserResponseData,
} from "@/lib/auth-types";
import type { PaymentResult } from "@/lib/payment-types";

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

/**
 * Small fetch wrapper for the Express backend.
 *
 * `credentials: "include"` is what makes the HTTP-only JWT cookies travel
 * with every request. No tokens are ever read or stored by the browser code.
 */
async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const hasBody = options.body !== undefined && options.body !== null;

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...options,
      credentials: "include",
      cache: "no-store",
      headers: {
        Accept: "application/json",
        ...(hasBody ? { "Content-Type": "application/json" } : {}),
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

export const authApi = {
  getMe: () => request<UserResponseData>("/api/auth/me"),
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
  refresh: () =>
    request<UserResponseData>("/api/auth/refresh", { method: "POST" }),
  logout: () => request<void>("/api/auth/logout", { method: "POST" }),
};

export const paymentApi = {
  getSuccess: (sessionId: string, signal?: AbortSignal) => {
    const query = new URLSearchParams({ session_id: sessionId });
    return request<PaymentResult>(`/api/payments/success?${query}`, { signal });
  },
  getCancel: (orderId: string, signal?: AbortSignal) => {
    const query = new URLSearchParams({ order_id: orderId });
    return request<PaymentResult>(`/api/payments/cancel?${query}`, { signal });
  },
};
