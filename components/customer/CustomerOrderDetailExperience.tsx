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
import { InvoiceDownloadButton } from "@/components/payments/InvoiceDownloadButton";
import { Button, ButtonLink } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { orderApi } from "@/lib/api";
import {
  canCancelCustomerOrder,
  formatOrderAmount,
  formatOrderDate,
  formatOrderStatus,
  formatPaymentMethod,
  formatPaymentStatus,
} from "@/lib/customer-order-utils";
import {
  acquireSingleSubmitLock,
  releaseSingleSubmitLock,
} from "@/lib/checkout-utils";
import { isValidOrderId } from "@/lib/payment-return";
import type { CustomerOrder } from "@/lib/order-types";
import { OrderStatusBadge, PaymentStatusBadge } from "./CustomerOrderPrimitives";

type DetailState =
  | { kind: "loading"; requestKey: string }
  | { kind: "error"; requestKey: string; message: string; notFound?: boolean }
  | { kind: "loaded"; requestKey: string; order: CustomerOrder };

function getErrorMessage(error: unknown): string {
  if (error instanceof Error && error.message) return error.message;
  return "We could not retrieve this order. Please try again.";
}

function statusIcon(status: CustomerOrder["status"]) {
  if (status === "delivered") return Check;
  if (status === "cancelled") return X;
  if (status === "pending") return Clock3;
  return Store;
}

function LoadingDetail() {
  return (
    <main className="min-h-full flex-1 bg-[#f6f5ee] px-5 py-10 sm:px-8">
      <div
        role="status"
        className="mx-auto max-w-5xl space-y-5 border-y border-[#dfe3d7] bg-[#fbfaf5] px-6 py-8"
      >
        <span className="sr-only">Loading order details</span>
        <div className="h-5 w-1/3 rounded bg-[#e8ebe2] motion-safe:animate-pulse motion-reduce:animate-none" />
        <div className="h-4 w-2/3 rounded bg-[#e8ebe2] motion-safe:animate-pulse motion-reduce:animate-none" />
        <div className="h-24 rounded bg-[#e8ebe2] motion-safe:animate-pulse motion-reduce:animate-none" />
      </div>
    </main>
  );
}

function DetailError({
  message,
  notFound,
  onRetry,
}: {
  message: string;
  notFound?: boolean;
  onRetry: () => void;
}) {
  return (
    <main className="min-h-full flex-1 bg-[#f6f5ee] px-5 py-10 sm:px-8">
      <section
        role="alert"
        className="mx-auto max-w-3xl border-y border-[#e3d5ca] bg-[#fbf6f1] px-6 py-8 sm:px-9"
      >
        <p className="text-[0.68rem] font-semibold tracking-[0.2em] text-[#805140] uppercase">
          {notFound ? "ORDER NOT FOUND" : "ORDER DETAILS UNAVAILABLE"}
        </p>
        <h1 className="mt-2 font-serif text-3xl text-[#463a32]">
          {notFound ? "We couldn’t find this order" : "We couldn’t retrieve this order"}
        </h1>
        <p className="mt-3 text-sm leading-6 text-[#805140]">{message}</p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Button
            type="button"
            variant="outline"
            onClick={onRetry}
            className="gap-2 border-[#d7bfb0] bg-[#fffaf5] text-[#805140] hover:bg-[#f5ebe2]"
          >
            <RefreshCw aria-hidden="true" className="size-4" />
            Try again
          </Button>
          <Link
            href="/dashboard/customer/orders"
            className="inline-flex min-h-9 items-center rounded-md px-3 text-sm font-semibold text-[#315b42] hover:bg-[#e9eee4]"
          >
            Back to my orders
          </Link>
        </div>
      </section>
    </main>
  );
}

export function CustomerOrderDetailExperience({
  orderId,
}: {
  orderId: string;
}) {
  const [retryKey, setRetryKey] = useState(0);
  const requestKey = `${orderId}:${retryKey}`;
  const [state, setState] = useState<DetailState>({
    kind: "loading",
    requestKey: "",
  });
  const [cancelDialogOpen, setCancelDialogOpen] = useState(false);
  const [isCancelling, setIsCancelling] = useState(false);
  const [cancelError, setCancelError] = useState<{
    orderId: string;
    message: string;
  } | null>(null);
  const [cancelNotice, setCancelNotice] = useState<{
    orderId: string;
    message: string;
  } | null>(null);
  const cancelLock = useRef(false);

  useEffect(() => {
    const controller = new AbortController();

    if (!isValidOrderId(orderId)) {
      return () => controller.abort();
    }

    void orderApi
      .getMyById(orderId, controller.signal)
      .then(({ order }) => {
        if (!controller.signal.aborted) {
          setState({ kind: "loaded", requestKey, order });
        }
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          const notFound =
            typeof error === "object" &&
            error !== null &&
            "status" in error &&
            error.status === 404;
          setState({
            kind: "error",
            requestKey,
            message: notFound
              ? "This order is unavailable in your customer account."
              : getErrorMessage(error),
            notFound,
          });
        }
      });

    return () => controller.abort();
  }, [orderId, retryKey, requestKey]);

  const visibleState =
    state.requestKey === requestKey
      ? state
      : { kind: "loading" as const, requestKey };

  async function submitCancellation() {
    if (
      visibleState.kind !== "loaded" ||
      !canCancelCustomerOrder(visibleState.order) ||
      !acquireSingleSubmitLock(cancelLock)
    ) {
      return;
    }

    setIsCancelling(true);
    setCancelError(null);
    try {
      const response = await orderApi.cancelMyOrder(visibleState.order.id);
      setState({ kind: "loaded", requestKey, order: response.order });
      setCancelNotice({
        orderId,
        message: `GreenBasket returned the updated status: ${formatOrderStatus(response.order.status)}. Payment status has not been changed here.`,
      });
      setCancelDialogOpen(false);
    } catch (error) {
      setCancelError({ orderId, message: getErrorMessage(error) });
    } finally {
      releaseSingleSubmitLock(cancelLock);
      setIsCancelling(false);
    }
  }

  function refreshOrder() {
    setCancelDialogOpen(false);
    setCancelError(null);
    setRetryKey((value) => value + 1);
  }

  if (!isValidOrderId(orderId)) {
    return (
      <DetailError
        message="This order link is invalid or incomplete."
        notFound
        onRetry={refreshOrder}
      />
    );
  }
  if (visibleState.kind === "loading") return <LoadingDetail />;
  if (visibleState.kind === "error") {
    return (
      <DetailError
        message={visibleState.message}
        notFound={visibleState.notFound}
        onRetry={refreshOrder}
      />
    );
  }

  if (visibleState.kind !== "loaded") return <LoadingDetail />;
  const { order } = visibleState;
  const currentCancelError =
    cancelError?.orderId === orderId ? cancelError.message : null;
  const currentCancelNotice =
    cancelNotice?.orderId === orderId ? cancelNotice.message : null;
  const canCancel = canCancelCustomerOrder(order);
  const currency = order.currency ?? "USD";
  const stripeRetryQuery = new URLSearchParams({ order_id: order.id });
  if (order.isDirectPurchase && order.items[0]) {
    stripeRetryQuery.set("buy_now", order.items[0].productId);
    stripeRetryQuery.set("quantity", String(order.items[0].quantity));
  }

  return (
    <main className="min-h-full flex-1 bg-[#f6f5ee] text-[#293c2e]">
      <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-7 sm:py-9">
        <Link
          href="/dashboard/customer/orders"
          className="inline-flex min-h-10 items-center gap-2 rounded-md px-2 text-sm font-semibold text-[#315b42] transition-colors hover:bg-[#e9eee4] motion-reduce:transition-none"
        >
          <ArrowLeft aria-hidden="true" className="size-4" />
          My orders
        </Link>

        <header className="mt-5 rounded-2xl border border-[#dfe3d7] bg-white px-5 py-6 shadow-sm sm:px-8 sm:py-8">
          <div className="flex flex-wrap items-start justify-between gap-5">
            <div>
              <p className="text-[0.68rem] font-semibold tracking-[0.2em] text-[#71806e] uppercase">
                Order details
              </p>
              <h1 className="mt-1 break-all font-serif text-3xl font-medium tracking-[-0.025em] text-[#263e30] sm:text-4xl">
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
              {order.store?.name ?? "Store unavailable"}
            </span>
            <span>{formatPaymentMethod(order.paymentMethod)}</span>
          </div>
        </header>

        {currentCancelNotice ? (
          <p
            role="status"
            className="mt-4 border-l-2 border-[#668163] bg-[#edf2e9] px-4 py-3 text-sm text-[#315b42]"
          >
            {currentCancelNotice}
          </p>
        ) : null}

        <div className="mt-6 grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
          <div className="min-w-0 space-y-5">
            <section aria-labelledby="items-heading" className="rounded-2xl border border-[#dfe3d7] bg-white px-5 py-5 shadow-sm sm:px-6">
              <div className="flex items-end justify-between border-b border-[#dfe3d7] pb-3">
                <h2
                  id="items-heading"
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
                {order.items.map((item) => (
                  <article
                    key={item.productId}
                    className="grid grid-cols-[5rem_minmax(0,1fr)] gap-4 py-5 first:pt-4 sm:grid-cols-[6rem_minmax(0,1fr)_auto] sm:items-center"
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

            <section aria-labelledby="timeline-heading" className="rounded-2xl border border-[#dfe3d7] bg-white px-5 py-5 shadow-sm sm:px-6">
              <div className="border-b border-[#dfe3d7] pb-3">
                <p className="text-[0.68rem] font-semibold tracking-[0.2em] text-[#71806e] uppercase">
                  Progress from the store
                </p>
                <h2
                  id="timeline-heading"
                  className="mt-1 font-serif text-2xl font-medium text-[#263e30]"
                >
                  Order history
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
                        <span className="absolute -left-[1.65rem] top-0 flex size-5 items-center justify-center rounded-full bg-[#edf2e9] text-[#426247] ring-4 ring-[#f6f5ee]">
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
              aria-labelledby="summary-heading"
              className="border-y border-[#dfe3d7] bg-[#fbfaf5] px-5 py-5"
            >
              <h2
                id="summary-heading"
                className="font-serif text-xl font-medium text-[#263e30]"
              >
                Order summary
              </h2>
              <dl className="mt-4 space-y-3 text-sm">
                <div className="flex justify-between gap-4 text-[#68766a]">
                  <dt>Subtotal</dt>
                  <dd className="tabular-nums text-[#354a3a]">
                    {formatOrderAmount(order.subtotal, currency)}
                  </dd>
                </div>
                <div className="flex justify-between gap-4 text-[#68766a]">
                  <dt className="inline-flex items-center gap-1.5">
                    <Tag aria-hidden="true" className="size-3.5" />
                    Discount
                  </dt>
                  <dd className="tabular-nums text-[#315b42]">
                    −{formatOrderAmount(order.discountAmount, currency)}
                  </dd>
                </div>
                <div className="flex justify-between gap-4 text-[#68766a]">
                  <dt>Delivery fee</dt>
                  <dd className="tabular-nums text-[#354a3a]">
                    {formatOrderAmount(order.deliveryFee, currency)}
                  </dd>
                </div>
                <div className="flex justify-between gap-4 border-t border-[#e2e4da] pt-3 font-semibold text-[#263e30]">
                  <dt>Total</dt>
                  <dd className="tabular-nums">
                    {formatOrderAmount(order.totalAmount, currency)}
                  </dd>
                </div>
              </dl>
            </section>

            <section
              aria-labelledby="delivery-heading"
              className="rounded-2xl border border-[#dfe3d7] bg-white px-5 py-5 shadow-sm sm:px-6"
            >
              <h2
                id="delivery-heading"
                className="flex items-center gap-2 font-serif text-xl font-medium text-[#263e30]"
              >
                <MapPin aria-hidden="true" className="size-4 text-[#71806e]" />
                Delivery details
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
              aria-labelledby="payment-heading"
              className="rounded-2xl border border-[#dfe3d7] bg-white px-5 py-5 shadow-sm sm:px-6"
            >
              <h2
                id="payment-heading"
                className="font-serif text-xl font-medium text-[#263e30]"
              >
                Payment
              </h2>
              <dl className="mt-3 space-y-3 text-sm">
                <div className="flex justify-between gap-3">
                  <dt className="text-[#71806e]">Method</dt>
                  <dd className="text-right text-[#354a3a]">
                    {formatPaymentMethod(order.paymentMethod)}
                  </dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-[#71806e]">Status</dt>
                  <dd className="text-right text-[#354a3a]">
                    {formatPaymentStatus(order.paymentStatus)}
                  </dd>
                </div>
                {order.transactionId ? (
                  <div className="border-t border-[#e2e4da] pt-3">
                    <dt className="text-[#71806e]">Transaction ID</dt>
                    <dd className="mt-1 break-all text-xs text-[#526356]">
                      {order.transactionId}
                    </dd>
                  </div>
                ) : null}
                {order.paidAt ? (
                  <div className="flex justify-between gap-3">
                    <dt className="text-[#71806e]">Paid on</dt>
                    <dd className="text-right text-[#354a3a]">
                      {formatOrderDate(order.paidAt, true)}
                    </dd>
                  </div>
                ) : null}
              </dl>
              {order.paymentStatus === "paid" ? <div className="mt-4"><InvoiceDownloadButton orderId={order.id} /></div> : null}
              {order.paymentMethod === "stripe" && order.paymentStatus === "unpaid" && order.status === "pending" ? (
                <ButtonLink variant="outline" href={`/checkout?${stripeRetryQuery.toString()}`} className="mt-4 w-full">Continue Stripe checkout</ButtonLink>
              ) : null}
            </section>

            {canCancel ? (
              <div className="border-l-2 border-[#d9c7b8] bg-[#fbf6f1] px-4 py-4">
                <p className="text-sm leading-5 text-[#765746]">
                  Cancellation requests are checked by GreenBasket. The current
                  order status does not guarantee approval.
                </p>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setCancelDialogOpen(true)}
                  disabled={isCancelling}
                  className="mt-3 border-[#d7bfb0] bg-[#fffaf5] text-[#805140] hover:bg-[#f5ebe2]"
                >
                  Request cancellation
                </Button>
              </div>
            ) : null}

            {currentCancelError && !cancelDialogOpen ? (
              <div
                role="alert"
                className="border-l-2 border-[#a46d54] bg-[#fbf6f1] px-4 py-3 text-sm text-[#805140]"
              >
                <p>{currentCancelError}</p>
                <Button
                  type="button"
                  variant="link"
                  onClick={refreshOrder}
                  className="mt-1 h-auto px-0 text-[#805140]"
                >
                  Refresh order status
                </Button>
              </div>
            ) : null}
          </aside>
        </div>

        <Dialog
          open={cancelDialogOpen}
          onOpenChange={(open) => {
            if (!isCancelling) setCancelDialogOpen(open);
          }}
        >
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Request order cancellation?</DialogTitle>
              <DialogDescription>
                GreenBasket will check whether this order can still be cancelled.
                You’ll see the updated order only after the server confirms the
                result. This request does not change payment status or promise a
                refund.
              </DialogDescription>
            </DialogHeader>
            {currentCancelError ? (
              <p role="alert" className="flex items-start gap-2 text-sm text-[#805140]">
                <AlertTriangle aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                {currentCancelError}
              </p>
            ) : null}
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setCancelDialogOpen(false)}
                disabled={isCancelling}
              >
                Keep order
              </Button>
              {currentCancelError ? (
                <Button
                  type="button"
                  variant="link"
                  onClick={refreshOrder}
                  disabled={isCancelling}
                  className="text-[#805140]"
                >
                  Refresh order status
                </Button>
              ) : null}
              <Button
                type="button"
                onClick={() => void submitCancellation()}
                disabled={isCancelling || currentCancelError !== null}
                className="gap-2 bg-[#315b42] text-white hover:bg-[#244b36]"
              >
                {isCancelling ? (
                  <>
                    <LoaderCircle
                      aria-hidden="true"
                      className="size-4 animate-spin motion-reduce:animate-none"
                    />
                    Sending request
                  </>
                ) : (
                  "Confirm request"
                )}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </main>
  );
}
