import type {
  AdminOrderPaymentMethod,
  AdminOrderPaymentStatus,
  AdminOrderStatus,
} from "@/lib/admin-order-types";

export const ADMIN_ORDER_PAGE_SIZE = 10;
export const ADMIN_ORDER_MAX_PAGE_SIZE = 50;

export const ADMIN_ORDER_STATUSES: readonly AdminOrderStatus[] = [
  "pending",
  "confirmed",
  "ready_for_delivery",
  "out_for_delivery",
  "delivered",
  "cancelled",
];

export const ADMIN_ORDER_PAYMENT_STATUSES: readonly AdminOrderPaymentStatus[] =
  ["unpaid", "paid", "failed", "refunded"];

export const ADMIN_ORDER_PAYMENT_METHODS: readonly AdminOrderPaymentMethod[] =
  ["cod", "stripe"];

export function isValidAdminOrderId(value: string): boolean {
  return /^[0-9a-fA-F]{24}$/.test(value.trim());
}

export function formatAdminOrderDate(
  value: string,
  includeTime = false
): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Date unavailable";
  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeZone: "UTC",
    ...(includeTime ? { timeStyle: "short" as const } : {}),
  }).format(date);
}

export function formatAdminOrderAmount(
  value: number,
  currency?: string | null
): string {
  if (currency) {
    try {
      return new Intl.NumberFormat("en-US", {
        style: "currency",
        currency: currency.toUpperCase(),
      }).format(value);
    } catch {
      return `${formatUnqualifiedAmount(value)} ${currency.toUpperCase()}`;
    }
  }

  return formatUnqualifiedAmount(value);
}

function formatUnqualifiedAmount(value: number): string {
  return new Intl.NumberFormat("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}
