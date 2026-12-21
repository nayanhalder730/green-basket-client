"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  RefreshCw,
} from "lucide-react";
import { ProductImage } from "@/components/storefront/ProductImage";
import {
  OrderStatusBadge,
  PaymentStatusBadge,
} from "@/components/customer/CustomerOrderPrimitives";
import { Button } from "@/components/ui/button";
import { ApiRequestError, adminApi } from "@/lib/api";
import {
  formatAdminOrderAmount,
  formatAdminOrderDate,
  isValidAdminOrderId,
} from "@/lib/admin-order-utils";
import {
  formatOrderStatus,
  formatPaymentMethod,
} from "@/lib/customer-order-utils";
import type { AdminOrderDetail } from "@/lib/admin-order-types";

type DetailState =
  | { key: string; kind: "loading" }
  | { key: string; kind: "error"; message: string; notFound?: boolean }
  | { key: string; kind: "ready"; order: AdminOrderDetail };

function getErrorMessage(error: unknown): string {
  return error instanceof Error && error.message
    ? error.message
    : "Order details could not be loaded. Please try again.";
}

function LoadingOrder() {
  return (
    <main className="flex-1 bg-[#faf9f4] px-4 py-10 text-[#243c2e] sm:px-6">
      <div
        role="status"
        aria-live="polite"
        className="mx-auto max-w-5xl space-y-5 border-y border-[#d9dfd4] py-8"
      >
        <span className="sr-only">Loading Admin order details</span>
        <div className="h-5 w-1/3 rounded bg-[#e9ece3] motion-safe:animate-pulse motion-reduce:animate-none" />
        <div className="h-4 w-2/3 rounded bg-[#e9ece3] motion-safe:animate-pulse motion-reduce:animate-none" />
        <div className="h-28 rounded bg-[#e9ece3] motion-safe:animate-pulse motion-reduce:animate-none" />
      </div>
    </main>
  );
}

function OrderDetailError({
  message,
  notFound,
  onRetry,
}: {
  message: string;
  notFound?: boolean;
  onRetry: () => void;
}) {
  return (
    <main className="flex-1 bg-[#faf9f4] px-4 py-10 text-[#243c2e] sm:px-6">
      <section
        role="alert"
        className="mx-auto max-w-3xl border-y border-[#e3d5ca] bg-[#fbf6f1] px-6 py-8 sm:px-9"
      >
        <div className="flex items-start gap-3 text-[#805140]">
          <AlertTriangle
            aria-hidden="true"
            className="mt-1 size-5 shrink-0"
          />
          <div>
            <p className="text-[0.68rem] font-semibold tracking-[0.2em] uppercase">
              {notFound ? "ORDER NOT FOUND" : "ORDER DETAILS UNAVAILABLE"}
            </p>
            <h1 className="mt-2 font-serif text-3xl text-[#463a32]">
              {notFound
                ? "This order is unavailable"
                : "We could not retrieve this order"}
            </h1>
            <p className="mt-3 text-sm leading-6">{message}</p>
          </div>
        </div>
        <div className="mt-6 flex flex-wrap gap-3 pl-8">
          {!notFound ? (
            <Button
              type="button"
              variant="outline"
              onClick={onRetry}
              className="gap-2 border-[#d7bfb0] bg-[#fffaf5] text-[#805140] hover:bg-[#f5ebe2]"
            >
              <RefreshCw aria-hidden="true" className="size-4" />
              Try again
            </Button>
          ) : null}
          <Link
            href="/dashboard/admin/orders"
            className="inline-flex min-h-9 items-center rounded-md px-3 text-sm font-semibold text-[#315b42] hover:bg-[#e9eee4]"
          >
            Back to orders
          </Link>
        </div>
      </section>
    </main>
  );
}

export function AdminOrderDetailExperience({
  orderId,
}: {
  orderId: string;
}) {
  const [retry, setRetry] = useState(0);
  const requestKey = `${orderId}:${retry}`;
  const [state, setState] = useState<DetailState>({
    key: "",
    kind: "loading",
  });
  const validId = isValidAdminOrderId(orderId);

  useEffect(() => {
    if (!validId) return;
    const controller = new AbortController();

    void adminApi
      .getOrderById(orderId, controller.signal)
      .then(({ order }) => {
        if (!controller.signal.aborted) {
          setState({ key: requestKey, kind: "ready", order });
        }
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          const notFound =
            error instanceof ApiRequestError && error.status === 404;
          setState({
            key: requestKey,
            kind: "error",
            message: getErrorMessage(error),
            notFound,
          });
        }
      });

    return () => controller.abort();
  }, [orderId, requestKey, validId]);

  const visible = !validId
    ? {
        key: requestKey,
        kind: "error" as const,
        message: "This order link is invalid.",
        notFound: true,
      }
    : state.key === requestKey
      ? state
      : { key: requestKey, kind: "loading" as const };

  function retryOrder() {
    setRetry((value) => value + 1);
  }

  if (visible.kind === "loading") return <LoadingOrder />;
  if (visible.kind === "error") {
    return (
      <OrderDetailError
        message={visible.message}
        notFound={visible.notFound}
        onRetry={retryOrder}
      />
    );
  }

  const { order } = visible;
  const missingCurrency = !order.currency;

  return (
    <main className="flex-1 bg-[#faf9f4] text-[#243c2e]">
      <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 sm:py-11">
        <Link
          href="/dashboard/admin/orders"
          className="mb-6 inline-flex min-h-9 items-center gap-2 text-sm font-medium text-[#315b42] transition-colors hover:text-[#173c2a] motion-reduce:transition-none"
        >
          <ArrowLeft aria-hidden="true" className="size-4" />
          Back to orders
        </Link>

        <header className="mb-8 flex flex-col justify-between gap-4 border-b border-[#d9dfd4] pb-7 sm:flex-row sm:items-end">
          <div>
            <p className="mb-2 text-[0.68rem] font-semibold tracking-[0.18em] text-[#748172] uppercase">
              GreenBasket / administration / order
            </p>
            <h1 className="font-serif text-4xl tracking-[-0.04em] text-[#1e3e2d] sm:text-5xl">
              {order.orderNumber}
            </h1>
            <p className="mt-3 text-sm text-[#67766a]">
              Placed {formatAdminOrderDate(order.createdAt, true)}
            </p>
          </div>
          <OrderStatusBadge status={order.status} />
        </header>

        <div className="grid gap-9 lg:grid-cols-[minmax(0,1.4fr)_minmax(17rem,0.8fr)]">
          <div className="space-y-9">
            <section aria-labelledby="admin-order-items-heading">
              <SectionHeading id="admin-order-items-heading">
                Order items
              </SectionHeading>
              <div className="divide-y divide-[#e2e6dd] border-y border-[#d9dfd4] bg-white/50">
                {order.items.length > 0 ? (
                  order.items.map((item, index) => (
                    <article
                      key={`${item.productId}:${index}`}
                      className="flex gap-4 px-4 py-4 sm:px-5"
                    >
                      <ProductImage
                        src={item.image}
                        alt={item.name}
                        className="size-16 shrink-0 rounded-sm sm:size-20"
                      />
                      <div className="min-w-0 flex-1">
                        <h3 className="font-medium text-[#344938]">
                          {item.name}
                        </h3>
                        <p className="mt-1 text-xs text-[#788377]">
                          Quantity {item.quantity} · {item.unit}
                        </p>
                        <p className="mt-1 text-xs text-[#788377]">
                          Unit price{" "}
                          {formatAdminOrderAmount(
                            item.effectiveUnitPrice,
                            order.currency
                          )}
                        </p>
                      </div>
                      <p className="shrink-0 pt-1 text-right text-sm font-medium tabular-nums text-[#354a3a]">
                        {formatAdminOrderAmount(
                          item.lineSubtotal,
                          order.currency
                        )}
                      </p>
                    </article>
                  ))
                ) : (
                  <p className="px-4 py-5 text-sm text-[#718071] sm:px-5">
                    No product snapshots were returned for this order.
                  </p>
                )}
              </div>
            </section>

            <section aria-labelledby="admin-delivery-heading">
              <SectionHeading id="admin-delivery-heading">
                Delivery information
              </SectionHeading>
              <dl className="grid gap-x-8 sm:grid-cols-2">
                <DetailField label="Contact name">
                  {order.deliveryInfo.name ?? "Not provided"}
                </DetailField>
                <DetailField label="Contact phone">
                  {order.deliveryInfo.phone ?? "Not provided"}
                </DetailField>
                <div className="sm:col-span-2">
                  <DetailField label="Delivery address">
                    {order.deliveryInfo.address ?? "Not provided"}
                  </DetailField>
                </div>
              </dl>
            </section>

            <section aria-labelledby="admin-status-history-heading">
              <SectionHeading id="admin-status-history-heading">
                Status history
              </SectionHeading>
              {order.statusHistory.length > 0 ? (
                <ol className="border-y border-[#d9dfd4] bg-white/50">
                  {order.statusHistory.map((entry, index) => (
                    <li
                      key={`${entry.status}:${entry.changedAt}:${index}`}
                      className="flex gap-3 border-b border-[#e5e8df] px-4 py-4 last:border-b-0 sm:px-5"
                    >
                      <span
                        aria-hidden="true"
                        className="mt-1.5 size-2 shrink-0 rounded-full bg-[#47724f]"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="font-medium text-[#354a3a]">
                          {formatOrderStatus(entry.status)}
                        </p>
                        {entry.note ? (
                          <p className="mt-1 text-sm text-[#67766a]">
                            {entry.note}
                          </p>
                        ) : null}
                      </div>
                      <time
                        dateTime={entry.changedAt}
                        className="shrink-0 text-right text-xs text-[#788377]"
                      >
                        {formatAdminOrderDate(entry.changedAt, true)}
                      </time>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="border-y border-[#d9dfd4] bg-white/50 px-4 py-4 text-sm text-[#718071]">
                  No status history was returned for this order.
                </p>
              )}
            </section>
          </div>

          <aside className="space-y-8">
            <section aria-labelledby="admin-customer-heading">
              <SectionHeading id="admin-customer-heading">
                Customer
              </SectionHeading>
              {order.customer ? (
                <dl className="border-y border-[#d9dfd4] bg-white/50 px-4 sm:px-5">
                  <DetailField label="Name">{order.customer.name}</DetailField>
                  <DetailField label="Email">
                    {order.customer.email}
                  </DetailField>
                  <DetailField label="Phone">
                    {order.customer.phone ?? "Not provided"}
                  </DetailField>
                  <DetailField label="Account status">
                    {order.customer.isActive ? "Active" : "Inactive"}
                  </DetailField>
                </dl>
              ) : (
                <MissingRelatedRecord
                  label="Customer"
                  id={order.customerId}
                />
              )}
            </section>

            <section aria-labelledby="admin-store-heading">
              <SectionHeading id="admin-store-heading">Store</SectionHeading>
              {order.store ? (
                <dl className="border-y border-[#d9dfd4] bg-white/50 px-4 sm:px-5">
                  <DetailField label="Name">{order.store.name}</DetailField>
                  <DetailField label="Slug">{order.store.slug}</DetailField>
                  <DetailField label="Account status">
                    {order.store.isActive ? "Active" : "Inactive"}
                  </DetailField>
                </dl>
              ) : (
                <MissingRelatedRecord label="Store" id={order.storeId} />
              )}
            </section>

            <section aria-labelledby="admin-payment-heading">
              <SectionHeading id="admin-payment-heading">
                Payment
              </SectionHeading>
              <dl className="border-y border-[#d9dfd4] bg-white/50 px-4 sm:px-5">
                <DetailField label="Method">
                  {formatPaymentMethod(order.paymentMethod)}
                </DetailField>
                <div className="border-b border-[#e2e6dd] py-4">
                  <dt className="text-[0.64rem] font-semibold tracking-[0.12em] text-[#748172] uppercase">
                    Payment status
                  </dt>
                  <dd className="mt-2">
                    <PaymentStatusBadge status={order.paymentStatus} />
                  </dd>
                </div>
                {order.transactionId ? (
                  <DetailField label="Transaction ID">
                    <span className="break-all">{order.transactionId}</span>
                  </DetailField>
                ) : null}
                {order.paidAt ? (
                  <DetailField label="Paid at">
                    {formatAdminOrderDate(order.paidAt, true)}
                  </DetailField>
                ) : null}
                {order.currency ? (
                  <DetailField label="Currency">
                    {order.currency.toUpperCase()}
                  </DetailField>
                ) : null}
                {order.refundedAt ? (
                  <DetailField label="Refunded at">
                    {formatAdminOrderDate(order.refundedAt, true)}
                  </DetailField>
                ) : null}
              </dl>
            </section>

            <section aria-labelledby="admin-financial-heading">
              <SectionHeading id="admin-financial-heading">
                Financial summary
              </SectionHeading>
              <dl className="border-y border-[#d9dfd4] bg-white/50 px-4 sm:px-5">
                <AmountField
                  label="Subtotal"
                  value={order.subtotal}
                  currency={order.currency}
                />
                <AmountField
                  label="Discount"
                  value={order.discountAmount}
                  currency={order.currency}
                />
                <AmountField
                  label="Delivery fee"
                  value={order.deliveryFee}
                  currency={order.currency}
                />
                <div className="flex items-baseline justify-between gap-4 py-4">
                  <dt className="font-semibold text-[#344938]">Total</dt>
                  <dd className="text-right font-serif text-xl font-semibold tabular-nums text-[#244b36]">
                    {formatAdminOrderAmount(
                      order.totalAmount,
                      order.currency
                    )}
                  </dd>
                </div>
              </dl>
              {missingCurrency ? (
                <p className="mt-2 text-xs leading-5 text-[#788377]">
                  Currency was not provided; amounts are shown without a
                  currency symbol.
                </p>
              ) : null}
            </section>
          </aside>
        </div>
      </div>
    </main>
  );
}

function SectionHeading({
  id,
  children,
}: {
  id: string;
  children: string;
}) {
  return (
    <h2
      id={id}
      className="mb-3 border-b border-[#d9dfd4] pb-3 font-serif text-2xl text-[#244b36]"
    >
      {children}
    </h2>
  );
}

function DetailField({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="border-b border-[#e2e6dd] py-4 last:border-b-0">
      <dt className="text-[0.64rem] font-semibold tracking-[0.12em] text-[#748172] uppercase">
        {label}
      </dt>
      <dd className="mt-2 text-sm leading-6 text-[#405344]">{children}</dd>
    </div>
  );
}

function AmountField({
  label,
  value,
  currency,
}: {
  label: string;
  value: number;
  currency?: string;
}) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-b border-[#e2e6dd] py-3 last:border-b-0">
      <dt className="text-sm text-[#68766a]">{label}</dt>
      <dd className="text-right text-sm tabular-nums text-[#405344]">
        {formatAdminOrderAmount(value, currency)}
      </dd>
    </div>
  );
}

function MissingRelatedRecord({
  label,
  id,
}: {
  label: string;
  id: string | null;
}) {
  return (
    <p className="border-y border-[#d9dfd4] bg-white/50 px-4 py-4 text-sm leading-6 text-[#718071] sm:px-5">
      {id
        ? `${label} record is unavailable.`
        : `No ${label.toLowerCase()} is associated with this order.`}
    </p>
  );
}
