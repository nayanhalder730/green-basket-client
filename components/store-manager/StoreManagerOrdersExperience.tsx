"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  ClipboardList,
} from "lucide-react";
import { OrderStatusBadge, PaymentStatusBadge } from "@/components/customer/CustomerOrderPrimitives";
import { Button } from "@/components/ui/button";
import { orderApi } from "@/lib/api";
import {
  formatOrderAmount,
  formatOrderDate,
  formatPaymentMethod,
} from "@/lib/customer-order-utils";
import type {
  OrderStatus,
  StoreOrderListData,
  StoreOrderSummary,
} from "@/lib/order-types";
import { STORE_ORDER_PAGE_SIZE } from "@/lib/store-manager-order-utils";

type ListState =
  | { kind: "loading"; key: string }
  | { kind: "error"; key: string; message: string }
  | { kind: "loaded"; key: string; data: StoreOrderListData };

const ORDER_STATUSES: readonly OrderStatus[] = [
  "pending",
  "confirmed",
  "ready_for_delivery",
  "out_for_delivery",
  "delivered",
  "cancelled",
];

function getErrorMessage(error: unknown): string {
  return error instanceof Error && error.message
    ? error.message
    : "Orders could not be loaded. Please try again.";
}

function LoadingOrders() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="space-y-4 border-y border-[#d9dfd4] py-6"
    >
      <span className="sr-only">Loading store orders</span>
      {[0, 1, 2].map((row) => (
        <div
          key={row}
          className="h-16 rounded-sm bg-[#e9ece3] motion-safe:animate-pulse motion-reduce:animate-none"
        />
      ))}
    </div>
  );
}

export function StoreManagerOrdersExperience() {
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<OrderStatus | "all">("all");
  const [retry, setRetry] = useState(0);
  const requestKey = `${page}:${status}:${retry}`;
  const [list, setList] = useState<ListState>({
    kind: "loading",
    key: "",
  });

  useEffect(() => {
    const controller = new AbortController();
    void orderApi
      .getStoreOrders(
        page,
        STORE_ORDER_PAGE_SIZE,
        status === "all" ? undefined : status,
        controller.signal
      )
      .then((data) => {
        if (!controller.signal.aborted) {
          setList({ kind: "loaded", key: requestKey, data });
        }
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setList({
            kind: "error",
            key: requestKey,
            message: getErrorMessage(error),
          });
        }
      });
    return () => controller.abort();
  }, [page, requestKey, retry, status]);

  const visible =
    list.key === requestKey ? list : { kind: "loading" as const, key: requestKey };
  const data = visible.kind === "loaded" ? visible.data : null;
  const noOrders = data?.pagination.total === 0;
  const pageLabel = data
    ? `${data.pagination.totalPages === 0 ? 0 : data.pagination.page} of ${data.pagination.totalPages}`
    : `${page}`;

  return (
    <main className="flex-1 bg-[#faf9f4] text-[#243c2e]">
      <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 sm:py-11">
        <header className="mb-8 flex flex-col justify-between gap-4 border-b border-[#d9dfd4] pb-7 sm:flex-row sm:items-end">
          <div>
            <p className="mb-2 text-[0.68rem] font-semibold tracking-[0.16em] text-[#748172] uppercase">
              Store manager / fulfillment
            </p>
            <h1 className="font-serif text-4xl tracking-[-0.04em] text-[#1e3e2d] sm:text-5xl">
              Store orders
            </h1>
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#67766a]">
              Review each basket and move eligible orders through fulfillment.
            </p>
          </div>
          <Link
            href="/dashboard/store-manager"
            className="inline-flex min-h-10 items-center gap-2 self-start rounded-md px-3 text-sm font-semibold text-[#315b42] transition-colors hover:bg-[#e9eee4] motion-reduce:transition-none sm:self-auto"
          >
            Overview
            <ArrowRight aria-hidden="true" className="size-4" />
          </Link>
        </header>

        <section
          aria-label="Order filters"
          className="mb-5 flex flex-col gap-3 border-y border-[#d9dfd4] bg-white/50 px-4 py-4 sm:flex-row sm:items-end sm:justify-between sm:px-5"
        >
          <label className="max-w-sm space-y-2">
            <span className="text-xs font-medium text-[#526657]">
              Filter by status
            </span>
            <select
              value={status}
              onChange={(event) => {
                setStatus(event.target.value as OrderStatus | "all");
                setPage(1);
              }}
              className="h-10 w-full rounded-lg border border-[#d9dfd4] bg-[#faf9f4] px-3 text-sm text-[#304b39] outline-none focus-visible:ring-3 focus-visible:ring-[#47724f]/30"
              aria-label="Filter orders by status"
            >
              <option value="all">All statuses</option>
              {ORDER_STATUSES.map((value) => (
                <option key={value} value={value}>
                  {value.replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase())}
                </option>
              ))}
            </select>
          </label>
          {data ? (
            <p className="text-sm text-[#718071]" aria-live="polite">
              {data.pagination.total.toLocaleString("en-US")}{" "}
              {data.pagination.total === 1 ? "order" : "orders"}
            </p>
          ) : null}
        </section>

        {visible.kind === "loading" ? (
          <LoadingOrders />
        ) : visible.kind === "error" ? (
          <div
            role="alert"
            className="flex flex-col items-start gap-4 border-l-2 border-[#a64d3d] bg-[#fbf0eb] px-5 py-4 text-sm text-[#843e32] sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="flex items-start gap-3">
              <AlertTriangle
                aria-hidden="true"
                className="mt-0.5 size-4 shrink-0"
              />
              <div>
                <p className="font-semibold">Orders could not be loaded.</p>
                <p className="mt-1">{visible.message}</p>
              </div>
            </div>
            <Button
              type="button"
              variant="outline"
              onClick={() => setRetry((value) => value + 1)}
              className="border-[#d7b7ae] bg-transparent"
            >
              Retry
            </Button>
          </div>
        ) : noOrders ? (
          <div className="border-y border-[#d9dfd4] py-14 text-center">
            <ClipboardList
              aria-hidden="true"
              className="mx-auto size-8 text-[#7c8b7c]"
            />
            <h2 className="mt-4 font-serif text-2xl text-[#304b39]">
              {status === "all" ? "No store orders yet" : "No orders in this status"}
            </h2>
            <p className="mt-2 text-sm text-[#718071]">
              {status === "all"
                ? "Orders placed with your assigned store will appear here."
                : "Choose another status to see more orders."}
            </p>
          </div>
        ) : data ? (
          <>
            <div className="hidden border-y border-[#d9dfd4] md:block">
              <table className="w-full border-collapse text-left">
                <thead className="bg-[#f2f2ea] text-[0.66rem] font-semibold tracking-[0.12em] text-[#748172] uppercase">
                  <tr>
                    <th scope="col" className="px-4 py-3">Order</th>
                    <th scope="col" className="px-4 py-3">Status</th>
                    <th scope="col" className="px-4 py-3">Payment</th>
                    <th scope="col" className="px-4 py-3">Total</th>
                    <th scope="col" className="px-4 py-3 text-right">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#e2e6dd]">
                  {data.orders.map((order) => (
                    <OrderTableRow key={order.id} order={order} />
                  ))}
                </tbody>
              </table>
            </div>
            <div className="divide-y divide-[#e2e6dd] border-y border-[#d9dfd4] md:hidden">
              {data.orders.map((order) => (
                <OrderCard key={order.id} order={order} />
              ))}
            </div>
            <nav
              aria-label="Store order pages"
              className="mt-5 flex items-center justify-between gap-3"
            >
              <Button
                type="button"
                variant="outline"
                disabled={!data.pagination.hasPreviousPage}
                onClick={() => setPage(data.pagination.page - 1)}
                className="gap-2 border-[#cbd4c8] bg-[#faf9f4] text-[#315b42] hover:bg-[#edf1e9]"
              >
                <ArrowLeft aria-hidden="true" className="size-4" />
                Previous
              </Button>
              <span className="text-xs tabular-nums text-[#718071] sm:text-sm">
                Page {pageLabel}
              </span>
              <Button
                type="button"
                variant="outline"
                disabled={!data.pagination.hasNextPage}
                onClick={() => setPage(data.pagination.page + 1)}
                className="gap-2 border-[#cbd4c8] bg-[#faf9f4] text-[#315b42] hover:bg-[#edf1e9]"
              >
                Next
                <ArrowRight aria-hidden="true" className="size-4" />
              </Button>
            </nav>
          </>
        ) : null}
      </div>
    </main>
  );
}

function OrderTableRow({ order }: { order: StoreOrderSummary }) {
  return (
    <tr className="bg-[#fbfaf5]">
      <th scope="row" className="px-4 py-4 font-normal">
        <Link
          href={`/dashboard/store-manager/orders/${encodeURIComponent(order.id)}`}
          className="font-medium text-[#294633] underline-offset-4 hover:underline"
        >
          {order.orderNumber}
        </Link>
        <p className="mt-1 text-xs text-[#788377]">
          {formatOrderDate(order.createdAt)} · {order.itemCount}{" "}
          {order.itemCount === 1 ? "item" : "items"}
        </p>
      </th>
      <td className="px-4 py-4">
        <OrderStatusBadge status={order.status} />
      </td>
      <td className="px-4 py-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm text-[#68766a]">
            {formatPaymentMethod(order.paymentMethod)}
          </span>
          <PaymentStatusBadge status={order.paymentStatus} />
        </div>
      </td>
      <td className="px-4 py-4 font-medium tabular-nums text-[#244b36]">
        {formatOrderAmount(order.totalAmount)}
      </td>
      <td className="px-4 py-4 text-right">
        <OrderDetailsLink order={order} />
      </td>
    </tr>
  );
}

function OrderCard({ order }: { order: StoreOrderSummary }) {
  return (
    <article className="bg-[#fbfaf5] px-4 py-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <Link
            href={`/dashboard/store-manager/orders/${encodeURIComponent(order.id)}`}
            className="break-all font-medium text-[#294633] underline-offset-4 hover:underline"
          >
            {order.orderNumber}
          </Link>
          <p className="mt-1 text-xs text-[#788377]">
            {formatOrderDate(order.createdAt)} · {order.itemCount}{" "}
            {order.itemCount === 1 ? "item" : "items"}
          </p>
        </div>
        <p className="font-medium tabular-nums text-[#244b36]">
          {formatOrderAmount(order.totalAmount)}
        </p>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <OrderStatusBadge status={order.status} />
        <PaymentStatusBadge status={order.paymentStatus} />
        <span className="text-xs text-[#718071]">
          {formatPaymentMethod(order.paymentMethod)}
        </span>
      </div>
      <div className="mt-3">
        <OrderDetailsLink order={order} />
      </div>
    </article>
  );
}

function OrderDetailsLink({ order }: { order: StoreOrderSummary }) {
  return (
    <Link
      href={`/dashboard/store-manager/orders/${encodeURIComponent(order.id)}`}
      className="inline-flex min-h-9 items-center rounded-md px-2 text-sm font-semibold text-[#315b42] transition-colors hover:bg-[#edf1e9] motion-reduce:transition-none"
    >
      View order
    </Link>
  );
}
