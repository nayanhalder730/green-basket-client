"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  Clock3,
  LoaderCircle,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import { CustomerRouteGuard } from "@/components/storefront/CustomerRouteGuard";
import { useCart } from "@/components/storefront/CartProvider";
import { ProductImage } from "@/components/storefront/ProductImage";
import { Button, ButtonLink } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ApiRequestError, orderApi, paymentApi, productApi } from "@/lib/api";
import {
  canProceedToCheckout,
  canResumeStripeCheckout,
  getOrderDeliveryInfo,
} from "@/lib/cart-utils";
import { formatProductPrice } from "@/lib/catalog-utils";
import {
  acquireSingleSubmitLock,
  getOrderPaymentMessage,
  getStripeCheckoutDecision,
  normalizeDeliveryInfo,
  releaseSingleSubmitLock,
  validateDeliveryInfo,
} from "@/lib/checkout-utils";
import type { StripeCheckoutDecision } from "@/lib/checkout-utils";
import {
  getSingleQueryParam,
  isValidOrderId,
} from "@/lib/payment-return";
import type {
  CheckoutQuote,
  CustomerOrder,
  DeliveryInfo,
  OrderPaymentMethod,
} from "@/lib/order-types";
import type { Product } from "@/lib/product-types";

type OrderRequestState =
  | { requestKey: string; kind: "loaded"; order: CustomerOrder }
  | {
      requestKey: string;
      kind: "error";
      message: string;
      status?: number;
    };

type DeliveryField = keyof DeliveryInfo;

function getErrorMessage(error: unknown): string {
  if (error instanceof Error && error.message) return error.message;
  return "We could not complete this request. Please try again.";
}

function isAmbiguousSubmissionError(error: unknown): boolean {
  if (!(error instanceof ApiRequestError)) return true;
  return error.status === 0 || error.status >= 500;
}

function formatOrderStatus(status: string): string {
  return status
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function paymentStatusClasses(tone: "success" | "pending" | "error" | "neutral") {
  if (tone === "success") {
    return "border-[#c7d8c3] bg-[#edf4e9] text-[#244d35]";
  }
  if (tone === "error") {
    return "border-[#e4c9bd] bg-[#fff7f2] text-[#754534]";
  }
  if (tone === "pending") {
    return "border-[#e3d8b9] bg-[#f7f2e3] text-[#705b2c]";
  }
  return "border-[#d9dfd4] bg-[#f2f2eb] text-[#53675a]";
}

function OrderReceipt({
  order,
  notice,
  statusHref,
  resumable,
  resuming,
  refreshing,
  refreshError,
  onResume,
  onRefresh,
}: {
  order: CustomerOrder;
  notice?: string | null;
  statusHref?: string | null;
  resumable: boolean;
  resuming: boolean;
  refreshing: boolean;
  refreshError: string | null;
  onResume: () => void;
  onRefresh: () => void;
}) {
  const paymentMessage = getOrderPaymentMessage(order);

  return (
    <section
      aria-labelledby="order-update-heading"
      className="mx-auto max-w-4xl py-8"
    >
      <p className="text-[0.68rem] font-semibold tracking-[0.2em] text-[#71806e] uppercase">
        {order.paymentMethod === "cod" ? "ORDER PLACED" : "ORDER UPDATE"}
      </p>
      <h1
        id="order-update-heading"
        className="mt-2 font-serif text-4xl font-medium tracking-[-0.035em] sm:text-5xl"
      >
        {order.paymentMethod === "cod" ? "Thank you for your order" : "Your order"}
      </h1>
      <p className="mt-2 text-sm leading-6 text-[#647267]">
        {order.paymentMethod === "cod"
          ? "The order details below were returned by GreenBasket."
          : "Order and payment details below are retrieved from your customer account."}
      </p>
      {order.store?.name ? (
        <p className="mt-3 text-xs font-semibold tracking-[0.12em] text-[#71806e] uppercase">
          {order.store.name}
        </p>
      ) : null}

      <div
        role="status"
        aria-live="polite"
        className={`mt-7 flex items-start gap-3 border p-4 ${paymentStatusClasses(paymentMessage.tone)}`}
      >
        {paymentMessage.tone === "success" ? (
          <Check aria-hidden="true" className="mt-0.5 size-5 shrink-0" />
        ) : (
          <Clock3 aria-hidden="true" className="mt-0.5 size-5 shrink-0" />
        )}
        <div>
          <p className="font-semibold">{paymentMessage.title}</p>
          <p className="mt-1 text-sm leading-6">{paymentMessage.description}</p>
        </div>
      </div>

      {notice ? (
        <div
          role="alert"
          className="mt-4 flex items-start gap-3 border border-[#e3d8b9] bg-[#f7f2e3] p-4 text-sm leading-6 text-[#705b2c]"
        >
          <AlertTriangle aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          <p>{notice}</p>
        </div>
      ) : null}

      <div className="mt-6 grid gap-8 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div>
          <dl className="grid gap-4 border-y border-[#d9dfd4] py-5 sm:grid-cols-2">
            <div>
              <dt className="text-xs font-semibold tracking-[0.14em] text-[#71806e] uppercase">
                Order number
              </dt>
              <dd className="mt-1 font-medium">{order.orderNumber}</dd>
            </div>
            <div>
              <dt className="text-xs font-semibold tracking-[0.14em] text-[#71806e] uppercase">
                Order status
              </dt>
              <dd className="mt-1 font-medium">
                {formatOrderStatus(order.status)}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-semibold tracking-[0.14em] text-[#71806e] uppercase">
                Delivery contact
              </dt>
              <dd className="mt-1 leading-6">
                {order.deliveryInfo.name ?? "Not available"}
                <br />
                {order.deliveryInfo.phone ?? "Not available"}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-semibold tracking-[0.14em] text-[#71806e] uppercase">
                Delivery address
              </dt>
              <dd className="mt-1 leading-6">
                {order.deliveryInfo.address ?? "Not available"}
              </dd>
            </div>
          </dl>

          <h2 className="mt-7 font-serif text-2xl font-medium">Order items</h2>
          <ul className="mt-3 divide-y divide-[#e1e5dc] border-y border-[#d9dfd4]">
            {order.items.map((item) => (
              <li
                key={`${item.productId}-${item.name}`}
                className="flex items-center gap-4 py-4"
              >
                <ProductImage
                  src={item.image}
                  alt={item.name}
                  className="size-16 shrink-0 bg-[#e8e9df]"
                />
                <div className="min-w-0 flex-1">
                  <p className="font-serif text-lg leading-snug">{item.name}</p>
                  <p className="mt-1 text-xs text-[#647267]">
                    {item.quantity} × {formatProductPrice(item.effectiveUnitPrice)} / {item.unit}
                    {item.originalPrice > item.effectiveUnitPrice
                      ? ` · was ${formatProductPrice(item.originalPrice)}`
                      : ""}
                  </p>
                </div>
                <p className="shrink-0 text-sm font-medium tabular-nums">
                  {formatProductPrice(item.lineSubtotal)}
                </p>
              </li>
            ))}
          </ul>
        </div>

        <aside className="h-fit border border-[#d9dfd4] bg-[#fbfaf6] p-5">
          <p className="text-[0.66rem] font-semibold tracking-[0.18em] text-[#71806e] uppercase">
            SERVER ORDER TOTAL
          </p>
          <div className="mt-5 space-y-3 border-b border-[#e1e5dc] pb-4 text-sm">
            <div className="flex justify-between gap-4">
              <span className="text-[#647267]">Subtotal</span>
              <span className="tabular-nums">{formatProductPrice(order.subtotal)}</span>
            </div>
            {order.discountAmount > 0 ? (
              <div className="flex justify-between gap-4">
                <span className="text-[#647267]">Discount</span>
                <span className="tabular-nums">
                  −{formatProductPrice(order.discountAmount)}
                </span>
              </div>
            ) : null}
            <div className="flex justify-between gap-4">
              <span className="text-[#647267]">Delivery</span>
              <span className="tabular-nums">{formatProductPrice(order.deliveryFee)}</span>
            </div>
          </div>
          <div className="mt-4 flex items-baseline justify-between gap-4">
            <span className="font-medium">Order total</span>
            <span className="font-serif text-2xl font-semibold tabular-nums">
              {formatProductPrice(order.totalAmount)}
            </span>
          </div>
          <p className="mt-2 text-xs leading-5 text-[#71806e]">
            Amounts are the server&apos;s saved order snapshot. No tax has been
            added.
          </p>
        </aside>
      </div>

      {refreshError ? (
        <div className="mt-5 text-sm text-[#8a4936]">
          <p role="alert">{refreshError}</p>
          {/unauthorized|session/i.test(refreshError) ? (
            <Link
              href={`/login?next=${encodeURIComponent(`/checkout?order_id=${order.id}`)}`}
              className="mt-1 inline-block font-semibold underline-offset-4 hover:underline"
            >
              Sign in again
            </Link>
          ) : null}
        </div>
      ) : null}

      <div className="mt-7 flex flex-wrap gap-3">
        {resumable ? (
          <Button
            type="button"
            disabled={resuming}
            onClick={onResume}
            className="min-h-11 rounded-full bg-[#1d4934] px-5 text-white hover:bg-[#153a29]"
          >
            {resuming ? (
              <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
            ) : (
              <ArrowRight aria-hidden="true" className="size-4" />
            )}
            Resume Stripe checkout
          </Button>
        ) : null}
        {statusHref ? (
          <ButtonLink
            href={statusHref}
            variant="outline"
            className="min-h-11 border-[#cbd4c8] bg-transparent text-[#1d4934]"
          >
            Check Stripe payment status
          </ButtonLink>
        ) : null}
        <Button
          type="button"
          variant="outline"
          disabled={refreshing}
          onClick={onRefresh}
          className="min-h-11 border-[#cbd4c8] bg-transparent text-[#53675a]"
        >
          {refreshing ? (
            <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
          ) : (
            <RefreshCw aria-hidden="true" className="size-4" />
          )}
          Refresh order status
        </Button>
        <Link
          href="/shop"
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-5 text-sm font-semibold text-[#53675a] underline-offset-4 hover:text-[#173d2c] hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#47724f]"
        >
          Continue shopping
        </Link>
      </div>
    </section>
  );
}

function CartOrderSummary({ quote, quoteLoading, quoteError }: { quote: CheckoutQuote | null; quoteLoading: boolean; quoteError: string | null }) {
  const { cart } = useCart();

  if (!cart) return null;

  return (
    <aside className="h-fit border border-[#d9dfd4] bg-[#fbfaf6] p-5 lg:sticky lg:top-6">
      <p className="text-[0.66rem] font-semibold tracking-[0.18em] text-[#71806e] uppercase">
        YOUR BASKET
      </p>
      <h2 className="mt-2 font-serif text-2xl font-medium">
        {cart.store?.name ?? "Selected store"}
      </h2>
      <ul className="mt-5 divide-y divide-[#e1e5dc] border-y border-[#e1e5dc]">
        {cart.items.map((item) => (
          <li key={item.productId} className="flex items-center gap-3 py-3">
            <ProductImage
              src={item.product?.images[0]}
              alt={item.product?.name ?? "Unavailable grocery"}
              className="size-12 shrink-0 bg-[#e8e9df]"
            />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">
                {item.product?.name ?? "Product unavailable"}
              </p>
              <p className="mt-0.5 text-xs text-[#647267]">
                Qty {item.quantity}
              </p>
            </div>
            <span className="shrink-0 text-sm tabular-nums">
              {item.lineTotal === null
                ? "Unavailable"
                : formatProductPrice(item.lineTotal)}
            </span>
          </li>
        ))}
      </ul>
      {quote ? <dl className="mt-4 space-y-2 border-t border-[#e1e5dc] pt-4 text-sm">
        <div className="flex justify-between gap-3"><dt>Subtotal</dt><dd>{formatProductPrice(quote.subtotal)}</dd></div>
        <div className="flex justify-between gap-3 text-[#315b42]"><dt>Discount</dt><dd>−{formatProductPrice(quote.discountAmount)}</dd></div>
        <div className="flex justify-between gap-3"><dt>Delivery</dt><dd>{formatProductPrice(quote.deliveryFee)}</dd></div>
        <div className="flex justify-between gap-3 border-t border-[#e1e5dc] pt-3 font-semibold"><dt>Total</dt><dd>{formatProductPrice(quote.totalAmount)}</dd></div>
      </dl> : <p role={quoteError ? "alert" : "status"} className="mt-4 text-xs leading-5 text-[#71806e]">{quoteError ?? (quoteLoading ? "Calculating a current server quote…" : "A server quote will appear when the basket is available.")}</p>}
      <p className="mt-3 text-xs leading-5 text-[#71806e]">The server revalidates prices and stock when the order is created.</p>
      {cart.hasUnavailableItems ? (
        <p
          role="alert"
          className="mt-4 border-l-2 border-[#a14d36] bg-[#f8eee8] p-3 text-sm leading-5 text-[#754534]"
        >
          Your basket has unavailable items. Return to the basket to resolve
          them before starting a new checkout.
        </p>
      ) : null}
    </aside>
  );
}

export function CheckoutExperience() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryString = searchParams.toString();
  const params = new URLSearchParams(queryString);
  const hasOrderQuery = searchParams.has("order_id");
  const orderId = getSingleQueryParam(params, "order_id");
  const orderQueryIsValid =
    hasOrderQuery &&
    orderId !== null &&
    isValidOrderId(orderId) &&
    [...params.keys()].every((key) => ["order_id", "buy_now", "quantity"].includes(key)) &&
    (params.has("buy_now") === params.has("quantity"));
  const buyNowProductId = getSingleQueryParam(params, "buy_now");
  const buyNowQuantityRaw = getSingleQueryParam(params, "quantity");
  const buyNowQuantity = buyNowQuantityRaw ? Number(buyNowQuantityRaw) : NaN;
  const buyNowMode = Boolean(buyNowProductId && /^[0-9a-fA-F]{24}$/.test(buyNowProductId) && Number.isSafeInteger(buyNowQuantity) && buyNowQuantity > 0);
  const retryPaymentMode = searchParams.has("retry_payment");
  const [buyNowProduct, setBuyNowProduct] = useState<Product | null>(null);
  const [quoteState, setQuoteState] = useState<{ key: string; quote: CheckoutQuote | null; loading: boolean; error: string | null }>({ key: "", quote: null, loading: false, error: null });
  const [orderRetryCount, setOrderRetryCount] = useState(0);
  const orderRequestKey = `${orderId ?? ""}:${orderRetryCount}`;
  const [orderRequest, setOrderRequest] = useState<OrderRequestState | null>(
    null
  );
  const [completedOrder, setCompletedOrder] = useState<CustomerOrder | null>(
    null
  );
  const [completedSession, setCompletedSession] = useState<{
    orderId: string;
    sessionId: string;
  } | null>(null);
  const [checkoutNotice, setCheckoutNotice] = useState<string | null>(null);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [submissionBlockedReason, setSubmissionBlockedReason] = useState<
    string | null
  >(null);
  const [submittingMethod, setSubmittingMethod] =
    useState<OrderPaymentMethod | null>(null);
  const [redirecting, setRedirecting] = useState(false);
  const [resumeError, setResumeError] = useState<string | null>(null);
  const [refreshError, setRefreshError] = useState<string | null>(null);
  const [isRefreshingOrder, setIsRefreshingOrder] = useState(false);
  const [isResuming, setIsResuming] = useState(false);
  const [paymentMethod, setPaymentMethod] =
    useState<OrderPaymentMethod>(buyNowMode || retryPaymentMode ? "stripe" : "cod");
  const [deliveryInfo, setDeliveryInfo] = useState<DeliveryInfo>({
    name: "",
    phone: "",
    address: "",
  });
  const [deliveryErrors, setDeliveryErrors] = useState<
    Partial<Record<DeliveryField, string>>
  >({});
  const { cart, status: cartStatus, error: cartError, refresh } = useCart();
  const submissionInFlight = useRef(false);
  const quoteKey = buyNowMode && buyNowProductId
    ? `buy:${buyNowProductId}:${buyNowQuantity}`
    : `cart:${cart?.id ?? "none"}:${cart?.updatedAt ?? ""}:${cart?.items.map((item) => `${item.productId}:${item.quantity}`).join(",") ?? ""}`;
  const cartHasItems = Boolean(cart?.items.length);

  useEffect(() => {
    if (buyNowMode || retryPaymentMode) setPaymentMethod("stripe");
  }, [buyNowMode, retryPaymentMode]);

  useEffect(() => {
    if (!buyNowMode && !cartHasItems) return;
    const controller = new AbortController();
    setQuoteState({ key: quoteKey, quote: null, loading: true, error: null });
    const payload = buyNowMode && buyNowProductId
      ? { productId: buyNowProductId, quantity: buyNowQuantity }
      : undefined;
    void orderApi.getCheckoutQuote(payload)
      .then(({ quote }) => { if (!controller.signal.aborted) setQuoteState({ key: quoteKey, quote, loading: false, error: null }); })
      .catch((error: unknown) => { if (!controller.signal.aborted) setQuoteState({ key: quoteKey, quote: null, loading: false, error: getErrorMessage(error) }); });
    return () => controller.abort();
  }, [buyNowMode, buyNowProductId, buyNowQuantity, quoteKey, cartHasItems]);

  const visibleQuote = quoteState.key === quoteKey ? quoteState.quote : null;
  const quoteLoading = quoteState.key === quoteKey && quoteState.loading;
  const quoteError = quoteState.key === quoteKey ? quoteState.error : null;

  useEffect(() => {
    if (!buyNowMode || !buyNowProductId) return;
    const controller = new AbortController();
    void productApi.getById(buyNowProductId, controller.signal)
      .then(({ product }) => { if (!controller.signal.aborted) setBuyNowProduct(product); })
      .catch(() => { if (!controller.signal.aborted) setBuyNowProduct(null); });
    return () => controller.abort();
  }, [buyNowMode, buyNowProductId]);

  useEffect(() => {
    if (!orderQueryIsValid || !orderId) return;
    const controller = new AbortController();

    void orderApi
      .getMyById(orderId, controller.signal)
      .then((data) => {
        if (!data?.order) throw new Error("The order response was incomplete.");
        if (!controller.signal.aborted) {
          setOrderRequest({
            requestKey: orderRequestKey,
            kind: "loaded",
            order: data.order,
          });
        }
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setOrderRequest({
            requestKey: orderRequestKey,
            kind: "error",
            message: getErrorMessage(error),
            ...(error instanceof ApiRequestError
              ? { status: error.status }
              : {}),
          });
        }
      });

    return () => controller.abort();
  }, [orderId, orderQueryIsValid, orderRequestKey]);

  function setDeliveryField(field: DeliveryField, value: string) {
    setDeliveryInfo((current) => ({ ...current, [field]: value }));
    setDeliveryErrors((current) => ({ ...current, [field]: undefined }));
    setCheckoutError(null);
  }

  function applyCompletedOrder(
    order: CustomerOrder,
    notice: string | null = null,
    sessionId: string | null = null
  ) {
    setCompletedOrder(order);
    setCheckoutNotice(notice);
    setCompletedSession(
      sessionId ? { orderId: order.id, sessionId } : null
    );
    if (isValidOrderId(order.id)) {
      const query = new URLSearchParams({ order_id: order.id });
      if (buyNowMode && buyNowProductId) {
        query.set("buy_now", buyNowProductId);
        query.set("quantity", String(buyNowQuantity));
      }
      router.replace(`/checkout?${query.toString()}`, {
        scroll: false,
      });
    }
  }

  async function createStripeCheckout(
    info: DeliveryInfo,
    resumeOrder?: CustomerOrder
  ): Promise<boolean> {
    const data = buyNowMode && buyNowProductId
      ? await paymentApi.createBuyNowCheckoutSession({ productId: buyNowProductId, quantity: buyNowQuantity, deliveryInfo: info })
      : await paymentApi.createCheckoutSession({ deliveryInfo: info });
    if (!data?.order || !isValidOrderId(data.order.id)) {
      throw new Error("GreenBasket returned incomplete checkout details.");
    }

    if (resumeOrder && data.order.id !== resumeOrder.id) {
      applyCompletedOrder(
        data.order,
        "GreenBasket returned a different order while resuming. No Stripe redirect was started; review the saved order details."
      );
      return false;
    }

    const decision: StripeCheckoutDecision = getStripeCheckoutDecision(data);
    if (decision.kind === "redirect") {
      setCheckoutError(null);
      setRedirecting(true);
      window.location.assign(decision.url);
      return true;
    }

    refresh();
    if (decision.kind === "paid") {
      applyCompletedOrder(data.order);
      return false;
    }

    if (decision.kind === "failed") {
      applyCompletedOrder(
        data.order,
        "The server reports that this Stripe payment failed."
      );
      return false;
    }
    if (decision.kind === "refunded") {
      applyCompletedOrder(
        data.order,
        "The server reports that this Stripe payment was refunded."
      );
      return false;
    }
    if (decision.kind === "cancelled") {
      applyCompletedOrder(
        data.order,
        "This order is no longer pending. Review its latest server status before placing another order."
      );
      return false;
    }

    const pendingCopy =
      decision.reason === "url-missing"
        ? "Stripe has not provided an active checkout link. The payment remains unconfirmed."
        : decision.reason === "url-invalid"
          ? "The checkout link could not be verified, so no external redirect was made."
          : "The order was created, but an active Stripe checkout link was not returned.";
    applyCompletedOrder(data.order, pendingCopy, decision.sessionId ?? null);

    if (decision.reason === "url-missing" && decision.sessionId) {
      const query = new URLSearchParams({ session_id: decision.sessionId });
      router.replace(`/payment/success?${query.toString()}`, { scroll: false });
    }
    return false;
  }

  async function submitCheckout(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submissionBlockedReason || submissionInFlight.current) return;

    const normalizedInfo = normalizeDeliveryInfo(deliveryInfo);
    const errors = validateDeliveryInfo(normalizedInfo);
    setDeliveryErrors(errors);
    if (Object.keys(errors).length > 0) return;

    if (!buyNowMode && !canProceedToCheckout(cart)) {
      setCheckoutError(
        "Your basket must contain available items from one active store before checkout."
      );
      return;
    }

    if (!acquireSingleSubmitLock(submissionInFlight)) return;
    setSubmittingMethod(paymentMethod);
    setCheckoutError(null);
    setCheckoutNotice(null);

    let keepSubmissionLocked = false;
    try {
      if (paymentMethod === "cod") {
        const data = buyNowMode && buyNowProductId
          ? await orderApi.createBuyNowCodOrder({ productId: buyNowProductId, quantity: buyNowQuantity, deliveryInfo: normalizedInfo })
          : await orderApi.createCodOrder({ paymentMethod: "cod", deliveryInfo: normalizedInfo });
        if (!data?.order || !isValidOrderId(data.order.id)) {
          throw new Error("GreenBasket returned incomplete order details.");
        }
        refresh();
        applyCompletedOrder(
          data.order,
          data.order.paymentMethod !== "cod" ||
            data.order.paymentStatus !== "unpaid"
            ? "The order was created, but its payment response differed from the expected unpaid Cash on Delivery state. Review the saved order before taking further action."
            : null
        );
      } else {
        keepSubmissionLocked = await createStripeCheckout(normalizedInfo);
      }
    } catch (error) {
      setCheckoutError(getErrorMessage(error));
      if (error instanceof ApiRequestError && error.status === 409) {
        refresh();
        if (paymentMethod === "stripe") {
          setSubmissionBlockedReason(
            "An existing Stripe checkout is still being reconciled. Check your customer orders before starting another checkout."
          );
        }
      } else if (isAmbiguousSubmissionError(error)) {
        setSubmissionBlockedReason(
          "We could not confirm whether GreenBasket completed this request. Do not submit again yet; check your customer orders first."
        );
      }
    } finally {
      if (!keepSubmissionLocked) {
        releaseSingleSubmitLock(submissionInFlight);
        setSubmittingMethod(null);
      }
    }
  }

  async function resumeStripeCheckout(order: CustomerOrder) {
    if (submissionBlockedReason || submissionInFlight.current) return;
    const savedInfo = getOrderDeliveryInfo(order);
    const directOrderMatches = buyNowMode && buyNowProductId && order.items.length === 1 &&
      order.items[0].productId === buyNowProductId && order.items[0].quantity === buyNowQuantity;
    if (!savedInfo || (!directOrderMatches && !canResumeStripeCheckout(cart, order))) {
      setResumeError(
        "This pending checkout no longer matches your current basket or delivery details. Review your basket before starting a new checkout."
      );
      return;
    }

    if (!acquireSingleSubmitLock(submissionInFlight)) return;
    setIsResuming(true);
    setResumeError(null);
    setCheckoutNotice(null);

    let keepSubmissionLocked = false;
    try {
      keepSubmissionLocked = await createStripeCheckout(savedInfo, order);
    } catch (error) {
      setResumeError(getErrorMessage(error));
      if (error instanceof ApiRequestError && error.status === 409) {
        setSubmissionBlockedReason(
          "The existing Stripe checkout is still being reconciled. Refresh the order status before trying again."
        );
      } else if (isAmbiguousSubmissionError(error)) {
        setSubmissionBlockedReason(
          "We could not confirm the checkout status. Refresh the saved order before trying again."
        );
      }
    } finally {
      if (!keepSubmissionLocked) {
        releaseSingleSubmitLock(submissionInFlight);
        setIsResuming(false);
      }
    }
  }

  async function refreshOrderStatus(order: CustomerOrder) {
    setIsRefreshingOrder(true);
    setRefreshError(null);
    setCheckoutNotice(null);
    try {
      const data = await orderApi.getMyById(order.id);
      if (!data?.order || data.order.id !== order.id) {
        throw new Error("GreenBasket returned incomplete order details.");
      }
      setCompletedOrder(data.order);
      if (hasOrderQuery) {
        setOrderRequest({
          requestKey: orderRequestKey,
          kind: "loaded",
          order: data.order,
        });
      }
    } catch (error) {
      setRefreshError(getErrorMessage(error));
    } finally {
      setIsRefreshingOrder(false);
    }
  }

  function renderReceipt(order: CustomerOrder) {
    const resumable = canResumeStripeCheckout(cart, order);
    const statusHref =
      completedSession?.orderId === order.id
        ? `/payment/success?${new URLSearchParams({
            session_id: completedSession.sessionId,
          }).toString()}`
        : null;

    return (
      <OrderReceipt
        order={order}
        notice={completedOrder?.id === order.id ? checkoutNotice : null}
        statusHref={statusHref}
        resumable={resumable && !submissionBlockedReason}
        resuming={isResuming}
        refreshing={isRefreshingOrder}
        refreshError={refreshError || resumeError}
        onResume={() => void resumeStripeCheckout(order)}
        onRefresh={() => void refreshOrderStatus(order)}
      />
    );
  }

  if (redirecting) {
    return (
      <section
        role="status"
        aria-live="polite"
        className="mx-auto max-w-3xl px-4 py-24 text-center text-[#183b2b]"
      >
        <LoaderCircle
          aria-hidden="true"
          className="mx-auto size-9 animate-spin text-[#1d4934]"
        />
        <h1 className="mt-5 font-serif text-3xl">Opening secure checkout</h1>
        <p className="mt-2 text-sm leading-6 text-[#647267]">
          GreenBasket is taking you to the verified Stripe Checkout page.
        </p>
      </section>
    );
  }

  const loadedQueryOrder =
    hasOrderQuery &&
    orderRequest?.requestKey === orderRequestKey &&
    orderRequest.kind === "loaded"
      ? orderRequest.order
      : null;
  const visibleCompletedOrder =
    completedOrder &&
    hasOrderQuery &&
    completedOrder.id === orderId
      ? completedOrder
      : null;
  const visibleOrder = loadedQueryOrder ?? visibleCompletedOrder;

  if (visibleOrder) {
    return (
      <section className="min-h-[65vh] bg-[#f7f5ed] px-4 py-10 text-[#183b2b] sm:px-7 sm:py-14 lg:px-12">
        <div className="mx-auto max-w-[1200px]">
          {renderReceipt(visibleOrder)}
        </div>
      </section>
    );
  }

  if (hasOrderQuery) {
    return (
      <section className="min-h-[65vh] bg-[#f7f5ed] px-4 py-10 text-[#183b2b] sm:px-7 sm:py-14 lg:px-12">
        <div className="mx-auto max-w-[1200px]">
          {!orderQueryIsValid ? (
            <div className="mx-auto max-w-xl border border-[#e4c9bd] bg-[#fff7f2] p-6 text-[#754534]">
              <h1 className="font-serif text-2xl">Order link is not valid</h1>
              <p className="mt-2 text-sm leading-6">
                Open a customer-scoped order link from GreenBasket to view its
                status.
              </p>
              <Link
                href="/cart"
                className="mt-5 inline-flex min-h-10 items-center gap-2 text-sm font-semibold underline-offset-4 hover:underline"
              >
                <ArrowLeft aria-hidden="true" className="size-4" />
                Return to your basket
              </Link>
            </div>
          ) : orderRequest?.requestKey !== orderRequestKey ? (
            <div
              role="status"
              aria-live="polite"
              className="py-20 text-center text-sm text-[#647267]"
            >
              <LoaderCircle
                aria-hidden="true"
                className="mx-auto size-7 animate-spin text-[#1d4934]"
              />
              <p className="mt-4">Retrieving your saved order…</p>
            </div>
          ) : orderRequest.kind === "error" ? (
            <div className="mx-auto max-w-xl border border-[#e4c9bd] bg-[#fff7f2] p-6 text-[#754534]">
              <h1 className="font-serif text-2xl">
                We couldn&apos;t verify this order
              </h1>
              <p role="alert" className="mt-2 text-sm leading-6">
                {orderRequest.message}
              </p>
              {orderRequest.status === 401 ? (
                <Link
                  href={`/login?next=${encodeURIComponent(`/checkout?order_id=${orderId}`)}`}
                  className="mt-3 inline-flex min-h-9 items-center font-semibold underline-offset-4 hover:underline"
                >
                  Sign in again
                </Link>
              ) : null}
              <div className="mt-5 flex flex-wrap gap-3">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setOrderRetryCount((count) => count + 1)}
                  className="border-[#c6a99c] bg-transparent"
                >
                  <RefreshCw aria-hidden="true" className="size-4" />
                  Try again
                </Button>
                <Link
                  href="/cart"
                  className="inline-flex min-h-10 items-center gap-2 px-3 text-sm font-semibold underline-offset-4 hover:underline"
                >
                  Return to basket
                </Link>
              </div>
            </div>
          ) : (
            renderReceipt(orderRequest.order)
          )}
        </div>
      </section>
    );
  }

  if (!buyNowMode && (cartStatus === "loading" || cartStatus === "idle")) {
    return (
      <section
        role="status"
        aria-live="polite"
        className="min-h-[65vh] bg-[#f7f5ed] px-4 py-20 text-center text-sm text-[#647267]"
      >
        Loading your basket for checkout…
      </section>
    );
  }

  if (!buyNowMode && cartStatus === "error") {
    return (
      <section className="min-h-[65vh] bg-[#f7f5ed] px-4 py-16 text-[#183b2b]">
        <div className="mx-auto max-w-xl border border-[#e4c9bd] bg-[#fff7f2] p-6 text-[#754534]">
          <h1 className="font-serif text-2xl">Your basket could not load</h1>
          <p role="alert" className="mt-2 text-sm leading-6">
            {cartError ?? "Try refreshing your basket before checkout."}
          </p>
          {cartError && /unauthorized|sign in|customer session/i.test(cartError) ? (
            <Link
              href="/login?next=%2Fcheckout"
              className="mt-3 inline-flex min-h-9 items-center font-semibold underline-offset-4 hover:underline"
            >
              Sign in again
            </Link>
          ) : null}
          <Button
            type="button"
            variant="outline"
            onClick={refresh}
            className="mt-4 border-[#c6a99c] bg-transparent"
          >
            <RefreshCw aria-hidden="true" className="size-4" />
            Try again
          </Button>
        </div>
      </section>
    );
  }

  if (!buyNowMode && !cart?.items.length) {
    return (
      <section className="min-h-[65vh] bg-[#f7f5ed] px-4 py-20 text-center text-[#183b2b]">
        <h1 className="font-serif text-3xl">Your basket is empty</h1>
        <p className="mt-2 text-sm text-[#647267]">
          Add groceries from the shop before starting checkout.
        </p>
        <Link
          href="/shop"
          className="mt-6 inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-[#1d4934] px-6 text-sm font-semibold text-white hover:bg-[#153a29]"
        >
          Browse the shop <ArrowRight aria-hidden="true" className="size-4" />
        </Link>
      </section>
    );
  }

  if (!buyNowMode && !canProceedToCheckout(cart)) {
    return (
      <section className="min-h-[65vh] bg-[#f7f5ed] px-4 py-12 text-[#183b2b] sm:px-7 lg:px-12">
        <div className="mx-auto max-w-3xl border border-[#e3d8b9] bg-[#fbf7e9] p-6">
          <p className="text-[0.66rem] font-semibold tracking-[0.18em] text-[#71806e] uppercase">
            BASKET NEEDS ATTENTION
          </p>
          <h1 className="mt-2 font-serif text-3xl">
            Resolve unavailable items first
          </h1>
          <p className="mt-2 text-sm leading-6 text-[#647267]">
            GreenBasket cannot create an order until every basket item is
            available from the selected store.
          </p>
          <Link
            href="/cart"
            className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-full bg-[#1d4934] px-5 text-sm font-semibold text-white hover:bg-[#153a29]"
          >
            Review your basket <ArrowRight aria-hidden="true" className="size-4" />
          </Link>
        </div>
      </section>
    );
  }

  const isSubmitting = submittingMethod !== null;
  const currentErrors = deliveryErrors;
  const loginNext = encodeURIComponent("/checkout");

  return (
    <section className="min-h-[65vh] bg-[#f7f5ed] px-4 py-10 text-[#183b2b] sm:px-7 sm:py-14 lg:px-12">
      <div className="mx-auto max-w-[1200px]">
        <Link
          href="/cart"
          className="inline-flex items-center gap-2 rounded-sm text-sm font-medium text-[#53675a] underline-offset-4 hover:text-[#173d2c] hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#47724f]"
        >
          <ArrowLeft aria-hidden="true" className="size-4" />
          Back to basket
        </Link>
        <div className="mt-7 border-b border-[#d9dfd4] pb-6">
          <p className="text-[0.68rem] font-semibold tracking-[0.2em] text-[#71806e] uppercase">
            DELIVERY AND PAYMENT
          </p>
          <h1 className="mt-2 font-serif text-4xl font-medium tracking-[-0.035em] sm:text-5xl">
            A little more detail
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-[#647267]">
            Add a delivery contact and address, then choose how you would like
            to pay.
          </p>
        </div>

        <div className="grid gap-10 pt-7 lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-14">
          <form noValidate onSubmit={(event) => void submitCheckout(event)}>
            <section aria-labelledby="delivery-heading">
              <h2 id="delivery-heading" className="font-serif text-2xl">
                Delivery information
              </h2>
              <p className="mt-1 text-sm text-[#647267]">
                Use a name and phone number the delivery team can identify.
              </p>
              <div className="mt-5 grid gap-5 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="delivery-name"
                    className="mb-2 block text-sm font-medium"
                  >
                    Name
                  </label>
                  <Input
                    id="delivery-name"
                    autoComplete="name"
                    maxLength={80}
                    minLength={2}
                    required
                    disabled={isSubmitting || Boolean(submissionBlockedReason)}
                    value={deliveryInfo.name}
                    aria-invalid={Boolean(currentErrors.name)}
                    aria-describedby={
                      currentErrors.name ? "delivery-name-error" : undefined
                    }
                    onChange={(event) =>
                      setDeliveryField("name", event.currentTarget.value)
                    }
                    className="h-12 rounded-none border-[#cbd4c8] bg-[#fbfaf6] px-3 focus-visible:border-[#47724f] focus-visible:ring-[#47724f]/30"
                  />
                  {currentErrors.name ? (
                    <p
                      id="delivery-name-error"
                      className="mt-1.5 text-sm text-[#8a4936]"
                    >
                      {currentErrors.name}
                    </p>
                  ) : null}
                </div>
                <div>
                  <label
                    htmlFor="delivery-phone"
                    className="mb-2 block text-sm font-medium"
                  >
                    Phone number
                  </label>
                  <Input
                    id="delivery-phone"
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel"
                    maxLength={20}
                    required
                    disabled={isSubmitting || Boolean(submissionBlockedReason)}
                    value={deliveryInfo.phone}
                    aria-invalid={Boolean(currentErrors.phone)}
                    aria-describedby={
                      currentErrors.phone ? "delivery-phone-error" : undefined
                    }
                    onChange={(event) =>
                      setDeliveryField("phone", event.currentTarget.value)
                    }
                    className="h-12 rounded-none border-[#cbd4c8] bg-[#fbfaf6] px-3 focus-visible:border-[#47724f] focus-visible:ring-[#47724f]/30"
                  />
                  {currentErrors.phone ? (
                    <p
                      id="delivery-phone-error"
                      className="mt-1.5 text-sm text-[#8a4936]"
                    >
                      {currentErrors.phone}
                    </p>
                  ) : null}
                  {!currentErrors.phone ? (
                    <p className="mt-1.5 text-xs leading-5 text-[#71806e]">
                      Use 7–20 characters: digits, spaces, parentheses, hyphens
                      and an optional leading +.
                    </p>
                  ) : null}
                </div>
                <div className="sm:col-span-2">
                  <label
                    htmlFor="delivery-address"
                    className="mb-2 block text-sm font-medium"
                  >
                    Delivery address
                  </label>
                  <textarea
                    id="delivery-address"
                    autoComplete="street-address"
                    maxLength={300}
                    minLength={5}
                    required
                    disabled={isSubmitting || Boolean(submissionBlockedReason)}
                    value={deliveryInfo.address}
                    aria-invalid={Boolean(currentErrors.address)}
                    aria-describedby={
                      currentErrors.address
                        ? "delivery-address-error"
                        : undefined
                    }
                    onChange={(event) =>
                      setDeliveryField("address", event.currentTarget.value)
                    }
                    className="min-h-28 w-full resize-y border border-[#cbd4c8] bg-[#fbfaf6] px-3 py-3 text-base outline-none transition-colors placeholder:text-[#829084] focus-visible:border-[#47724f] focus-visible:ring-3 focus-visible:ring-[#47724f]/30 disabled:cursor-not-allowed disabled:opacity-60 md:text-sm"
                  />
                  {currentErrors.address ? (
                    <p
                      id="delivery-address-error"
                      className="mt-1.5 text-sm text-[#8a4936]"
                    >
                      {currentErrors.address}
                    </p>
                  ) : null}
                </div>
              </div>
            </section>

            <fieldset
              disabled={isSubmitting || Boolean(submissionBlockedReason)}
              className="mt-10 border-0 p-0"
            >
              <legend className="font-serif text-2xl">Payment method</legend>
              <p className="mt-1 text-sm text-[#647267]">
                Choose one of the payment methods available for GreenBasket.
              </p>
              <div className="mt-5 grid gap-3 sm:grid-cols-2">
                {!buyNowMode && !retryPaymentMode ? <label
                  className={`flex cursor-pointer gap-3 border p-4 transition-colors focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[#47724f] ${
                    paymentMethod === "cod"
                      ? "border-[#1d4934] bg-[#edf1e8]"
                      : "border-[#d9dfd4] bg-[#fbfaf6] hover:bg-[#f1f1e9]"
                  }`}
                >
                  <input
                    type="radio"
                    name="paymentMethod"
                    value="cod"
                    checked={paymentMethod === "cod"}
                    onChange={() => setPaymentMethod("cod")}
                    className="mt-1 size-4 accent-[#1d4934]"
                  />
                  <span>
                    <span className="block font-semibold">
                      Cash on Delivery
                    </span>
                    <span className="mt-1 block text-sm leading-5 text-[#647267]">
                      Pay in cash when the order is delivered. The order starts
                      as unpaid.
                    </span>
                  </span>
                </label> : null}
                <label
                  className={`flex cursor-pointer gap-3 border p-4 transition-colors focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[#47724f] ${
                    paymentMethod === "stripe"
                      ? "border-[#1d4934] bg-[#edf1e8]"
                      : "border-[#d9dfd4] bg-[#fbfaf6] hover:bg-[#f1f1e9]"
                  }`}
                >
                  <input
                    type="radio"
                    name="paymentMethod"
                    value="stripe"
                    checked={paymentMethod === "stripe"}
                    onChange={() => setPaymentMethod("stripe")}
                    className="mt-1 size-4 accent-[#1d4934]"
                  />
                  <span>
                    <span className="block font-semibold">
                      Stripe online payment
                    </span>
                    <span className="mt-1 block text-sm leading-5 text-[#647267]">
                      Continue to Stripe&apos;s secure hosted checkout. Payment
                      is confirmed only after GreenBasket records it.
                    </span>
                  </span>
                </label>
              </div>
            </fieldset>

            {checkoutError ? (
              <div
                role="alert"
                className="mt-6 flex items-start gap-3 border border-[#e4c9bd] bg-[#fff7f2] p-4 text-sm leading-6 text-[#754534]"
              >
                <AlertTriangle
                  aria-hidden="true"
                  className="mt-0.5 size-4 shrink-0"
                />
                <div>
                  <p>{checkoutError}</p>
                  {checkoutError &&
                  /unauthorized|session|customer account/i.test(checkoutError) ? (
                    <Link
                      href={`/login?next=${loginNext}`}
                      className="mt-1 inline-block font-semibold underline-offset-4 hover:underline"
                    >
                      Sign in again
                    </Link>
                  ) : null}
                </div>
              </div>
            ) : null}

            {submissionBlockedReason ? (
              <div
                role="alert"
                className="mt-4 border-l-2 border-[#a14d36] bg-[#f8eee8] p-4 text-sm leading-6 text-[#754534]"
              >
                {submissionBlockedReason}{" "}
                <Link
                  href="/dashboard/customer"
                  className="font-semibold underline-offset-4 hover:underline"
                >
                  Review customer orders
                </Link>
                .
              </div>
            ) : null}

            <div className="mt-7 border-t border-[#d9dfd4] pt-5">
              <p className="flex items-start gap-2 text-xs leading-5 text-[#71806e]">
                <ShieldCheck
                  aria-hidden="true"
                  className="mt-0.5 size-4 shrink-0 text-[#47724f]"
                />
                Final pricing, discounts, delivery charges and the order total
                are calculated by GreenBasket when the server creates your
                order. No tax is included in this preview.
              </p>
              <Button
                type="submit"
                disabled={isSubmitting || Boolean(submissionBlockedReason)}
                className="mt-5 min-h-12 w-full rounded-full bg-[#1d4934] text-sm font-semibold text-white hover:bg-[#153a29] disabled:bg-[#aab7aa] sm:w-auto sm:min-w-60"
              >
                {isSubmitting ? (
                  <LoaderCircle
                    aria-hidden="true"
                    className="size-4 animate-spin"
                  />
                ) : (
                  <Check aria-hidden="true" className="size-4" />
                )}
                {isSubmitting
                  ? paymentMethod === "cod"
                    ? "Creating your order…"
                    : "Preparing Stripe checkout…"
                  : paymentMethod === "cod"
                    ? "Place COD order"
                    : "Continue to Stripe"}
              </Button>
            </div>
          </form>

          {buyNowMode ? (
            <aside className="h-fit border border-[#d9dfd4] bg-[#fbfaf6] p-5 lg:sticky lg:top-6">
              <p className="text-[0.66rem] font-semibold tracking-[0.18em] text-[#71806e] uppercase">BUY NOW</p>
              {buyNowProduct ? <div className="mt-4 flex items-center gap-3">
                <ProductImage src={buyNowProduct.images[0]} alt={buyNowProduct.name} className="size-16 shrink-0 bg-[#e8e9df]" />
                <div><h2 className="font-serif text-xl">{buyNowProduct.name}</h2><p className="text-sm text-[#647267]">Quantity {buyNowQuantity} · {buyNowProduct.unit}</p></div>
              </div> : <p role="status" className="mt-4 text-sm text-[#647267]">Loading selected product…</p>}
              {visibleQuote ? <dl className="mt-4 space-y-2 border-t border-[#e1e5dc] pt-4 text-sm">
                <div className="flex justify-between gap-3"><dt>Subtotal</dt><dd>{formatProductPrice(visibleQuote.subtotal)}</dd></div>
                <div className="flex justify-between gap-3"><dt>Discount</dt><dd>−{formatProductPrice(visibleQuote.discountAmount)}</dd></div>
                <div className="flex justify-between gap-3"><dt>Delivery</dt><dd>{formatProductPrice(visibleQuote.deliveryFee)}</dd></div>
                <div className="flex justify-between gap-3 border-t pt-3 font-semibold"><dt>Total</dt><dd>{formatProductPrice(visibleQuote.totalAmount)}</dd></div>
              </dl> : <p role={quoteError ? "alert" : "status"} className="mt-4 text-xs text-[#71806e]">{quoteError ?? (quoteLoading ? "Calculating server quote…" : "Quote unavailable")}</p>}
              <p className="mt-4 border-t border-[#e1e5dc] pt-4 text-xs leading-5 text-[#71806e]">Only this product will be ordered. Your existing basket stays unchanged. The server verifies stock and recalculates the final total.</p>
            </aside>
          ) : <CartOrderSummary quote={visibleQuote} quoteLoading={quoteLoading} quoteError={quoteError} />}
        </div>
      </div>
    </section>
  );
}

export function CheckoutPage() {
  return (
    <CustomerRouteGuard>
      <CheckoutExperience />
    </CustomerRouteGuard>
  );
}
