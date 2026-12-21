import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import type {
  CustomerOrderSummary,
  OrderStatus,
} from "@/lib/order-types";
import {
  formatOrderAmount,
  formatOrderDate,
  formatOrderStatus,
  formatPaymentMethod,
  formatPaymentStatus,
} from "@/lib/customer-order-utils";

const ORDER_STATUS_TONES: Record<OrderStatus, string> = {
  pending: "bg-[#f4edd8] text-[#725a27]",
  confirmed: "bg-[#e8eee3] text-[#456044]",
  ready_for_delivery: "bg-[#e8eee3] text-[#456044]",
  out_for_delivery: "bg-[#e8eee3] text-[#456044]",
  delivered: "bg-[#e5eee5] text-[#315b42]",
  cancelled: "bg-[#f3e8e2] text-[#805140]",
};

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  return (
    <span
      className={`inline-flex w-fit items-center rounded-full px-2.5 py-1 text-xs font-semibold ${ORDER_STATUS_TONES[status]}`}
    >
      {formatOrderStatus(status)}
    </span>
  );
}

export function PaymentStatusBadge({
  status,
}: {
  status: CustomerOrderSummary["paymentStatus"];
}) {
  const tone =
    status === "paid"
      ? "bg-[#e5eee5] text-[#315b42]"
      : status === "unpaid"
        ? "bg-[#f4edd8] text-[#725a27]"
        : "bg-[#f3e8e2] text-[#805140]";

  return (
    <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${tone}`}>
      {formatPaymentStatus(status)}
    </span>
  );
}

export function CustomerOrderSummaryRow({
  order,
}: {
  order: CustomerOrderSummary;
}) {
  return (
    <article className="grid gap-4 border-b border-[#e5e5da] py-5 last:border-b-0 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <Link
            href={`/dashboard/customer/orders/${encodeURIComponent(order.id)}`}
            className="font-serif text-lg font-medium text-[#244b36] underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#315b42]"
          >
            {order.orderNumber}
          </Link>
          <span className="text-sm text-[#788176]">
            {order.storeName ?? "Store unavailable"}
          </span>
        </div>
        <p className="mt-1 text-sm text-[#70796f]">
          {formatOrderDate(order.createdAt)} · {order.itemCount}{" "}
          {order.itemCount === 1 ? "item" : "items"} ·{" "}
          {formatPaymentMethod(order.paymentMethod)}
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <OrderStatusBadge status={order.status} />
          <PaymentStatusBadge status={order.paymentStatus} />
        </div>
      </div>

      <div className="flex items-center justify-between gap-4 sm:justify-end">
        <p className="font-medium tabular-nums text-[#273d2e]">
          {formatOrderAmount(order.totalAmount)}
        </p>
        <Link
          href={`/dashboard/customer/orders/${encodeURIComponent(order.id)}`}
          className="inline-flex min-h-10 items-center gap-1 rounded-md px-2 text-sm font-semibold text-[#315b42] transition-colors hover:bg-[#edf1e9] motion-reduce:transition-none"
        >
          View details
          <ArrowUpRight aria-hidden="true" className="size-4" />
        </Link>
      </div>
    </article>
  );
}
