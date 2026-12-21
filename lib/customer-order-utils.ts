import type {
  CustomerOrder,
  CustomerOrderListData,
  CustomerOrderSummary,
  OrderPaymentMethod,
  OrderStatus,
} from "./order-types";
import type { PaymentStatus } from "./payment-types";

export const CUSTOMER_ORDER_PAGE_SIZE = 10;
export const CUSTOMER_ORDER_STATS_PAGE_SIZE = 50;

export interface CustomerOrderStatusCounts {
  pending: number;
  inProgress: number;
  completed: number;
  cancelled: number;
}

export interface CustomerOrderOverview {
  total: number;
  recentOrders: CustomerOrderSummary[];
  counts: CustomerOrderStatusCounts;
}

export type CustomerOrderPageFetcher = (
  page: number,
  limit: number,
  signal: AbortSignal
) => Promise<CustomerOrderListData>;

function assertPageContract(
  data: CustomerOrderListData,
  expectedPage: number
): void {
  const { page, limit, total, totalPages } = data.pagination;
  if (
    !Array.isArray(data.orders) ||
    page !== expectedPage ||
    limit !== CUSTOMER_ORDER_STATS_PAGE_SIZE ||
    !Number.isSafeInteger(total) ||
    total < 0 ||
    !Number.isSafeInteger(totalPages) ||
    totalPages !==
      (total === 0 ? 0 : Math.ceil(total / CUSTOMER_ORDER_STATS_PAGE_SIZE))
  ) {
    throw new Error("The order list returned unexpected pagination data.");
  }

  const expectedOrderCount = Math.min(
    CUSTOMER_ORDER_STATS_PAGE_SIZE,
    Math.max(0, total - (expectedPage - 1) * CUSTOMER_ORDER_STATS_PAGE_SIZE)
  );
  if (data.orders.length !== expectedOrderCount) {
    throw new Error("The order list did not return the expected page of orders.");
  }
}

function throwIfAborted(signal: AbortSignal): void {
  if (signal.aborted) {
    const error = new Error("Order statistics request was cancelled.");
    error.name = "AbortError";
    throw error;
  }
}

export function countCustomerOrderStatuses(
  orders: readonly Pick<CustomerOrderSummary, "status">[]
): CustomerOrderStatusCounts {
  return orders.reduce<CustomerOrderStatusCounts>(
    (counts, order) => {
      if (order.status === "pending") counts.pending += 1;
      if (
        order.status === "confirmed" ||
        order.status === "ready_for_delivery" ||
        order.status === "out_for_delivery"
      ) {
        counts.inProgress += 1;
      }
      if (order.status === "delivered") counts.completed += 1;
      if (order.status === "cancelled") counts.cancelled += 1;
      return counts;
    },
    { pending: 0, inProgress: 0, completed: 0, cancelled: 0 }
  );
}

export async function loadCustomerOrderOverview(
  fetchPage: CustomerOrderPageFetcher,
  onFirstPage: (total: number, recentOrders: CustomerOrderSummary[]) => void,
  signal: AbortSignal
): Promise<CustomerOrderOverview> {
  const firstPage = await fetchPage(1, CUSTOMER_ORDER_STATS_PAGE_SIZE, signal);
  assertPageContract(firstPage, 1);

  const { total, totalPages } = firstPage.pagination;
  onFirstPage(total, firstPage.orders.slice(0, 5));

  const orders = [...firstPage.orders];
  for (let page = 2; page <= totalPages; page += 1) {
    throwIfAborted(signal);
    const result = await fetchPage(
      page,
      CUSTOMER_ORDER_STATS_PAGE_SIZE,
      signal
    );
    assertPageContract(result, page);
    if (
      result.pagination.total !== total ||
      result.pagination.totalPages !== totalPages
    ) {
      throw new Error(
        "The order list changed while statistics were being calculated. Please try again."
      );
    }
    orders.push(...result.orders);
  }

  if (new Set(orders.map((order) => order.id)).size !== total) {
    throw new Error(
      "Some orders could not be verified across all pages. Please try again."
    );
  }

  return {
    total,
    recentOrders: firstPage.orders.slice(0, 5),
    counts: countCustomerOrderStatuses(orders),
  };
}

export function canCancelCustomerOrder(
  order: Pick<CustomerOrder, "status" | "paymentMethod" | "paymentStatus">
): boolean {
  return (
    order.status === "pending" &&
    !(order.paymentMethod === "stripe" && order.paymentStatus === "paid")
  );
}

export function formatOrderStatus(status: OrderStatus): string {
  return status
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

export function formatOrderDate(value: string, includeTime = false): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Date unavailable";
  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeZone: "UTC",
    ...(includeTime ? { timeStyle: "short" as const } : {}),
  }).format(date);
}

export function formatOrderAmount(value: number, currency = "USD"): string {
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: currency.toUpperCase(),
    }).format(value);
  } catch {
    return `${value.toFixed(2)} ${currency.toUpperCase()}`;
  }
}

export function formatPaymentMethod(method: OrderPaymentMethod): string {
  return method === "cod" ? "Cash on delivery" : "Stripe";
}

export function formatPaymentStatus(status: PaymentStatus): string {
  return status.charAt(0).toUpperCase() + status.slice(1);
}
