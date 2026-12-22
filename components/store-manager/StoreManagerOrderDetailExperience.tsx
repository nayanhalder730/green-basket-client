"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  CalendarDays,
  Check,
  Clock3,
  LoaderCircle,
  MapPin,
  RefreshCw,
  Store,
  Tag,
  X,
} from "lucide-react";
import { ProductImage } from "@/components/storefront/ProductImage";
import { OrderStatusBadge, PaymentStatusBadge } from "@/components/customer/CustomerOrderPrimitives";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ApiRequestError, orderApi } from "@/lib/api";
import {
  formatOrderAmount,
  formatOrderDate,
  formatOrderStatus,
  formatPaymentMethod,
  formatPaymentStatus,
} from "@/lib/customer-order-utils";
import type { CustomerOrder, OrderStatus } from "@/lib/order-types";
import { getAllowedStoreOrderTransitions } from "@/lib/store-manager-order-utils";
import { isValidOrderId } from "@/lib/payment-return";

type DetailState =
  | { kind: "loading"; key: string }
  | { kind: "error"; key: string; message: string; notFound?: boolean }
  | { kind: "loaded"; key: string; order: CustomerOrder };

type UpdateError = {
  message: string;
  conflict: boolean;
};

function getErrorMessage(error: unknown): string {
  return error instanceof Error && error.message
    ? error.message
    : "Order details could not be retrieved. Please try again.";
}

function statusIcon(status: OrderStatus) {
  if (status === "delivered") return Check;
  if (status === "cancelled") return X;
  if (status === "pending") return Clock3;
  return Store;
}

function statusActionLabel(status: OrderStatus): string {
  if (status === "confirmed") return "Confirm order";
  if (status === "ready_for_delivery") return "Mark ready for delivery";
  if (status === "out_for_delivery") return "Mark out for delivery";
  if (status === "delivered") return "Mark delivered";
  return "Cancel order";
}

function LoadingDetail() {
  return (
    <main className="flex-1 bg-[#faf9f4] px-4 py-10 sm:px-6">
      <div
        role="status"
        aria-live="polite"
        className="mx-auto max-w-5xl space-y-5 border-y border-[#d9dfd4] py-8"
      >
        <span className="sr-only">Loading order details</span>
        <div className="h-5 w-1/3 rounded bg-[#e9ece3] motion-safe:animate-pulse motion-reduce:animate-none" />
        <div className="h-4 w-2/3 rounded bg-[#e9ece3] motion-safe:animate-pulse motion-reduce:animate-none" />
        <div className="h-24 rounded bg-[#e9ece3] motion-safe:animate-pulse motion-reduce:animate-none" />
      </div>
    </main>
  );
}

function DetailError({
  message,
  notFound,
  onRetry,
  retryable = true,
}: {
  message: string;
  notFound?: boolean;
  onRetry: () => void;
  retryable?: boolean;
}) {
  return (
    <main className="flex-1 bg-[#faf9f4] px-4 py-10 sm:px-6">
      <section
        role="alert"
        className="mx-auto max-w-3xl border-y border-[#e3d5ca] bg-[#fbf6f1] px-6 py-8 sm:px-9"
      >
        <p className="text-[0.68rem] font-semibold tracking-[0.2em] text-[#805140] uppercase">
          {notFound ? "ORDER NOT FOUND" : "ORDER DETAILS UNAVAILABLE"}
        </p>
        <h1 className="mt-2 font-serif text-3xl text-[#463a32]">
          {notFound ? "This order is unavailable" : "We couldn’t retrieve this order"}
        </h1>
        <p className="mt-3 text-sm leading-6 text-[#805140]">{message}</p>
        <div className="mt-6 flex flex-wrap gap-3">
          {retryable ? (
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
            href="/dashboard/store-manager/orders"
            className="inline-flex min-h-9 items-center rounded-md px-3 text-sm font-semibold text-[#315b42] hover:bg-[#e9eee4]"
          >
            Back to store orders
          </Link>
        </div>
      </section>
    </main>
  );
}

export function StoreManagerOrderDetailExperience({
  orderId,
}: {
  orderId: string;
}) {
  const [retry, setRetry] = useState(0);
  const requestKey = `${orderId}:${retry}`;
  const [detail, setDetail] = useState<DetailState>({
    kind: "loading",
    key: "",
  });
  const [pendingStatus, setPendingStatus] = useState<OrderStatus | null>(null);
  const [isUpdating, setIsUpdating] = useState(false);
  const [updateError, setUpdateError] = useState<UpdateError | null>(null);
  const updateLock = useRef(false);

  useEffect(() => {
    const controller = new AbortController();
    if (!isValidOrderId(orderId)) {
      return () => controller.abort();
    }

    void orderApi
      .getStoreOrderDetails(orderId, controller.signal)
      .then(({ order }) => {
        if (!controller.signal.aborted) {
          setDetail({ kind: "loaded", key: requestKey, order });
        }
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        const notFound =
          error instanceof ApiRequestError && error.status === 404;
        setDetail({
          kind: "error",
          key: requestKey,
          message: notFound
            ? "This order is not available to your assigned store."
            : getErrorMessage(error),
          notFound,
        });
      });

    return () => controller.abort();
  }, [orderId, requestKey, retry]);

  const visible =
    detail.key === requestKey
      ? detail
      : { kind: "loading" as const, key: requestKey };

  function refreshOrder() {
    setPendingStatus(null);
    setUpdateError(null);
    setRetry((value) => value + 1);
  }

  async function submitStatusUpdate() {
    if (
      visible.kind !== "loaded" ||
      !pendingStatus ||
      !getAllowedStoreOrderTransitions(visible.order).includes(pendingStatus) ||
      updateLock.current
    ) {
      return;
    }

    updateLock.current = true;
    setIsUpdating(true);
    setUpdateError(null);
    try {
      const result = await orderApi.updateStoreOrderStatus(orderId, {
        status: pendingStatus,
      });
      setDetail({ kind: "loaded", key: requestKey, order: result.order });
      setPendingStatus(null);
    } catch (error) {
      setUpdateError({
        message: getErrorMessage(error),
        conflict: error instanceof ApiRequestError && error.status === 409,
      });
    } finally {
      updateLock.current = false;
      setIsUpdating(false);
    }
  }

  if (!isValidOrderId(orderId)) {
    return (
      <DetailError
        message="This order link is invalid or incomplete."
        notFound
        onRetry={refreshOrder}
        retryable={false}
      />
    );
  }
  if (visible.kind === "loading") return <LoadingDetail />;
  if (visible.kind === "error") {
    return (
      <DetailError
        message={visible.message}
        notFound={visible.notFound}
        onRetry={refreshOrder}
      />
    );
  }
  if (visible.kind !== "loaded") return <LoadingDetail />;

  const { order } = visible;
  const allowedTransitions = getAllowedStoreOrderTransitions(order);
  const currency = order.currency ?? "USD";
  const stripePaymentUnconfirmed =
    order.paymentMethod === "stripe" &&
    order.paymentStatus !== "paid" &&
    order.status !== "cancelled" &&
    order.status !== "delivered";
  const stripeCancellationBlocked =
    order.paymentMethod === "stripe" &&
    order.paymentStatus === "paid" &&
    (order.status === "pending" || order.status === "confirmed");

  return (
    <main className="flex-1 bg-[#faf9f4] text-[#243c2e]">
      <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 sm:py-11">
        <Link
          href="/dashboard/store-manager/orders"
          className="inline-flex min-h-10 items-center gap-2 rounded-md px-2 text-sm font-semibold text-[#315b42] transition-colors hover:bg-[#e9eee4] motion-reduce:transition-none"
        >
          <ArrowLeft aria-hidden="true" className="size-4" />
          Store orders
        </Link>

        <header className="mt-5 border-y border-[#d9dfd4] bg-white/60 px-5 py-6 sm:px-8 sm:py-8">
          <div className="flex flex-wrap items-start justify-between gap-5">
            <div>
              <p className="text-[0.68rem] font-semibold tracking-[0.18em] text-[#71806e] uppercase">
                Fulfillment / order detail
              </p>
              <h1 className="mt-1 break-all font-serif text-3xl font-medium tracking-[-0.025em] text-[#1e3e2d] sm:text-4xl">
                {order.orderNumber}
              </h1>
              <p className="mt-2 flex items-center gap-2 text-sm text-[#68766a]">
                <CalendarDays aria-hidden="true" className="size-4" />
                Placed {formatOrderDate(order.createdAt, true)}
              </p>
            </div>
            <div className="flex flex-col items-start gap-2 sm:items-end">
              <OrderStatusBadge status={order.status} />
              <PaymentStatusBadge status={order.paymentStatus} />
            </div>
          </div>
          <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-[#e5e5da] pt-4 text-sm text-[#68766a]">
            <span className="inline-flex items-center gap-2">
              <Store aria-hidden="true" className="size-4 text-[#71806e]" />
              {order.store?.name ?? "Assigned store"}
            </span>
            <span>{formatPaymentMethod(order.paymentMethod)}</span>
            <span>Updated {formatOrderDate(order.updatedAt, true)}</span>
          </div>
        </header>

        {stripePaymentUnconfirmed ? (
          <p
            role="status"
            className="mt-4 border-l-2 border-[#aa7841] bg-[#f7f0e3] px-4 py-3 text-sm text-[#72562e]"
          >
            Stripe does not report this payment as paid. The backend blocks
            fulfillment until payment is confirmed.
          </p>
        ) : null}

        <div className="mt-7 grid items-start gap-9 lg:grid-cols-[minmax(0,1fr)_19rem]">
          <div className="min-w-0 space-y-9">
            <section aria-labelledby="manager-order-items">
              <div className="flex items-end justify-between border-b border-[#d9dfd4] pb-3">
                <h2
                  id="manager-order-items"
                  className="font-serif text-2xl font-medium text-[#263e30]"
                >
                  In this order
                </h2>
                <span className="text-sm text-[#71806e]">
                  {order.items.length}{" "}
                  {order.items.length === 1 ? "product" : "products"}
                </span>
              </div>
              <div className="divide-y divide-[#e2e4da]">
                {order.items.map((item, index) => (
                  <article
                    key={`${item.productId}-${index}`}
                    className="grid grid-cols-[5rem_minmax(0,1fr)] gap-4 py-5 sm:grid-cols-[6rem_minmax(0,1fr)_auto] sm:items-center"
                  >
                    <ProductImage
                      src={item.image}
                      alt={item.name}
                      className="size-20 rounded-sm sm:size-24"
                    />
                    <div className="min-w-0">
                      <h3 className="font-medium text-[#344938]">{item.name}</h3>
                      <p className="mt-1 text-sm text-[#71806e]">
                        Quantity {item.quantity} · {item.unit}
                      </p>
                      <p className="mt-1 text-sm text-[#526356]">
                        {formatOrderAmount(item.effectiveUnitPrice, currency)} each
                        {item.originalPrice > item.effectiveUnitPrice ? (
                          <span className="ml-2 text-[#899087] line-through">
                            {formatOrderAmount(item.originalPrice, currency)}
                          </span>
                        ) : null}
                      </p>
                    </div>
                    <p className="col-start-2 font-medium tabular-nums text-[#273d2e] sm:col-start-auto sm:text-right">
                      {formatOrderAmount(item.lineSubtotal, currency)}
                    </p>
                  </article>
                ))}
              </div>
            </section>

            <section aria-labelledby="manager-order-history">
              <div className="border-b border-[#d9dfd4] pb-3">
                <p className="text-[0.68rem] font-semibold tracking-[0.18em] text-[#71806e] uppercase">
                  Order record
                </p>
                <h2
                  id="manager-order-history"
                  className="mt-1 font-serif text-2xl font-medium text-[#263e30]"
                >
                  Status history
                </h2>
              </div>
              {order.statusHistory.length > 0 ? (
                <ol className="ml-2 mt-5 border-l border-[#cbd6c8]">
                  {order.statusHistory.map((entry, index) => {
                    const Icon = statusIcon(entry.status);
                    return (
                      <li
                        key={`${entry.status}-${entry.changedAt}-${index}`}
                        className="relative ml-5 pb-6 last:pb-0"
                      >
                        <span className="absolute -left-[1.65rem] top-0 flex size-5 items-center justify-center rounded-full bg-[#edf2e9] text-[#426247] ring-4 ring-[#faf9f4]">
                          <Icon aria-hidden="true" className="size-3" />
                        </span>
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <p className="font-medium text-[#344938]">
                            {formatOrderStatus(entry.status)}
                          </p>
                          <time
                            dateTime={entry.changedAt}
                            className="text-xs text-[#788176]"
                          >
                            {formatOrderDate(entry.changedAt, true)}
                          </time>
                        </div>
                        {entry.note ? (
                          <p className="mt-1 text-sm leading-5 text-[#71806e]">
                            {entry.note}
                          </p>
                        ) : null}
                      </li>
                    );
                  })}
                </ol>
              ) : (
                <p className="py-5 text-sm text-[#71806e]">
                  No status history is available for this order.
                </p>
              )}
            </section>
          </div>

          <aside className="space-y-7 lg:sticky lg:top-24">
            <section
              aria-labelledby="manager-order-summary"
              className="border-y border-[#d9dfd4] bg-white/60 px-5 py-5"
            >
              <h2
                id="manager-order-summary"
                className="font-serif text-xl font-medium text-[#263e30]"
              >
                Order summary
              </h2>
              <dl className="mt-4 space-y-3 text-sm">
                <SummaryAmount label="Subtotal" value={order.subtotal} currency={currency} />
                <div className="flex justify-between gap-4 text-[#68766a]">
                  <dt className="inline-flex items-center gap-1.5">
                    <Tag aria-hidden="true" className="size-3.5" />
                    Discount
                  </dt>
                  <dd className="tabular-nums text-[#315b42]">
                    −{formatOrderAmount(order.discountAmount, currency)}
                  </dd>
                </div>
                <SummaryAmount
                  label="Delivery fee"
                  value={order.deliveryFee}
                  currency={currency}
                />
                <div className="flex justify-between gap-4 border-t border-[#e2e4da] pt-3 font-semibold text-[#263e30]">
                  <dt>Total</dt>
                  <dd className="tabular-nums">
                    {formatOrderAmount(order.totalAmount, currency)}
                  </dd>
                </div>
              </dl>
            </section>

            <section
              aria-labelledby="manager-delivery-contact"
              className="border-y border-[#d9dfd4] px-1 py-4"
            >
              <h2
                id="manager-delivery-contact"
                className="flex items-center gap-2 font-serif text-xl font-medium text-[#263e30]"
              >
                <MapPin aria-hidden="true" className="size-4 text-[#71806e]" />
                Delivery contact
              </h2>
              <dl className="mt-3 space-y-2 text-sm leading-6">
                <div>
                  <dt className="sr-only">Recipient</dt>
                  <dd className="font-medium text-[#354a3a]">
                    {order.deliveryInfo.name ?? "Name unavailable"}
                  </dd>
                </div>
                <div>
                  <dt className="sr-only">Phone</dt>
                  <dd className="text-[#68766a]">
                    {order.deliveryInfo.phone ?? "Phone unavailable"}
                  </dd>
                </div>
                <div>
                  <dt className="sr-only">Address</dt>
                  <dd className="whitespace-pre-line text-[#68766a]">
                    {order.deliveryInfo.address ?? "Address unavailable"}
                  </dd>
                </div>
              </dl>
            </section>

            <section
              aria-labelledby="manager-payment"
              className="border-y border-[#d9dfd4] px-1 py-4"
            >
              <h2
                id="manager-payment"
                className="font-serif text-xl font-medium text-[#263e30]"
              >
                Payment
              </h2>
              <dl className="mt-3 space-y-3 text-sm">
                <PaymentValue label="Method" value={formatPaymentMethod(order.paymentMethod)} />
                <PaymentValue label="Status" value={formatPaymentStatus(order.paymentStatus)} />
                {order.transactionId ? (
                  <div className="border-t border-[#e2e4da] pt-3">
                    <dt className="text-[#71806e]">Transaction ID</dt>
                    <dd className="mt-1 break-all text-xs text-[#526356]">
                      {order.transactionId}
                    </dd>
                  </div>
                ) : null}
                {order.paidAt ? (
                  <PaymentValue
                    label="Paid on"
                    value={formatOrderDate(order.paidAt, true)}
                  />
                ) : null}
              </dl>
            </section>

            <section
              aria-labelledby="manager-order-actions"
              className="border-y border-[#d9dfd4] bg-white/40 px-4 py-4"
            >
              <h2
                id="manager-order-actions"
                className="font-serif text-xl font-medium text-[#263e30]"
              >
                Fulfillment
              </h2>
              {allowedTransitions.length > 0 ? (
                <div className="mt-3 flex flex-wrap gap-2">
                  {allowedTransitions.map((nextStatus) => (
                    <Button
                      key={nextStatus}
                      type="button"
                      variant="outline"
                      disabled={isUpdating}
                      onClick={() => {
                        setUpdateError(null);
                        setPendingStatus(nextStatus);
                      }}
                      className={
                        nextStatus === "cancelled"
                          ? "border-[#d7bfb0] bg-[#fffaf5] text-[#805140] hover:bg-[#f5ebe2]"
                          : "border-[#cbd4c8] bg-[#faf9f4] text-[#315b42] hover:bg-[#edf1e9]"
                      }
                    >
                      {statusActionLabel(nextStatus)}
                    </Button>
                  ))}
                </div>
              ) : (
                <p className="mt-3 text-sm leading-6 text-[#718071]">
                  No further status changes are available for this order.
                </p>
              )}
              {stripeCancellationBlocked ? (
                <p className="mt-3 text-xs leading-5 text-[#718071]">
                  Paid Stripe orders cannot be cancelled through manager
                  fulfillment. No refund action is available here.
                </p>
              ) : null}
              {updateError ? (
                <div
                  role="alert"
                  className="mt-4 border-l-2 border-[#a64d3d] bg-[#fbf0eb] px-3 py-3 text-sm text-[#843e32]"
                >
                  <p>{updateError.message}</p>
                  {updateError.conflict ? (
                    <Button
                      type="button"
                      variant="link"
                      onClick={refreshOrder}
                      className="mt-1 h-auto px-0 text-[#805140]"
                    >
                      Refresh order status
                    </Button>
                  ) : null}
                </div>
              ) : null}
            </section>
          </aside>
        </div>

        <Dialog
          open={pendingStatus !== null}
          onOpenChange={(open) => {
            if (!open && !isUpdating) {
              setPendingStatus(null);
              setUpdateError(null);
            }
          }}
        >
          <DialogContent>
            <DialogHeader>
              <DialogTitle>
                {pendingStatus === "cancelled"
                  ? "Cancel this order?"
                  : "Update order status?"}
              </DialogTitle>
              <DialogDescription>
                {pendingStatus === "cancelled"
                  ? "GreenBasket will update the status and restore stock according to the order rules. This action does not change payment status or issue a refund."
                  : `The status will change to ${pendingStatus ? formatOrderStatus(pendingStatus) : ""}. GreenBasket will verify the transition and payment requirements.`}
              </DialogDescription>
            </DialogHeader>
            {updateError ? (
              <p role="alert" className="flex items-start gap-2 text-sm text-[#805140]">
                <AlertTriangle
                  aria-hidden="true"
                  className="mt-0.5 size-4 shrink-0"
                />
                {updateError.message}
              </p>
            ) : null}
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setPendingStatus(null);
                  setUpdateError(null);
                }}
                disabled={isUpdating}
              >
                Keep current status
              </Button>
              {updateError?.conflict ? (
                <Button
                  type="button"
                  variant="link"
                  onClick={refreshOrder}
                  disabled={isUpdating}
                  className="text-[#805140]"
                >
                  Refresh order
                </Button>
              ) : null}
              <Button
                type="button"
                onClick={() => void submitStatusUpdate()}
                disabled={
                  isUpdating ||
                  updateError?.conflict === true ||
                  pendingStatus === null
                }
                className="gap-2 bg-[#315b42] text-white hover:bg-[#244b36]"
              >
                {isUpdating ? (
                  <>
                    <LoaderCircle
                      aria-hidden="true"
                      className="size-4 motion-safe:animate-spin motion-reduce:animate-none"
                    />
                    Updating order
                  </>
                ) : (
                  "Confirm update"
                )}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </main>
  );
}

function SummaryAmount({
  label,
  value,
  currency,
}: {
  label: string;
  value: number;
  currency: string;
}) {
  return (
    <div className="flex justify-between gap-4 text-[#68766a]">
      <dt>{label}</dt>
      <dd className="tabular-nums text-[#354a3a]">
        {formatOrderAmount(value, currency)}
      </dd>
    </div>
  );
}

function PaymentValue({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-[#71806e]">{label}</dt>
      <dd className="text-right text-[#354a3a]">{value}</dd>
    </div>
  );
}
