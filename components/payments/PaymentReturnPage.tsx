"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import {
  ArrowLeft,
  CircleCheck,
  Clock3,
  LoaderCircle,
  RotateCcw,
  ShieldCheck,
  ShoppingBasket,
  TriangleAlert,
} from "lucide-react";
import { SessionRecovery } from "@/components/auth/SessionRecovery";
import { toast } from "sonner";
import { InvoiceDownloadButton } from "@/components/payments/InvoiceDownloadButton";
import { useAuth } from "@/components/providers/AuthProvider";
import { Badge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
} from "@/components/ui/card";
import {
  buildPaymentLoginUrl,
  getDashboardPath,
} from "@/lib/auth-roles";
import { paymentApi } from "@/lib/api";
import {
  getPaymentErrorMessage,
  getSingleQueryParam,
  isValidOrderId,
  isValidStripeSessionId,
  PAYMENT_STATUS_COPY,
  pollPaymentResult,
} from "@/lib/payment-return";
import type { PaymentResult, PaymentStatus } from "@/lib/payment-types";

type ReturnKind = "success" | "cancel" | "failure";

type PageState =
  | { kind: "loading" }
  | { kind: "error"; message: string; requestKey: string }
  | { kind: "result"; result: PaymentResult; requestKey: string };

const STATUS_STYLES: Record<PaymentStatus, string> = {
  unpaid:
    "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-500/20 dark:bg-amber-500/10 dark:text-amber-200",
  paid:
    "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-500/20 dark:bg-emerald-500/10 dark:text-emerald-200",
  failed:
    "border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-500/20 dark:bg-rose-500/10 dark:text-rose-200",
  refunded:
    "border-sky-200 bg-sky-50 text-sky-800 dark:border-sky-500/20 dark:bg-sky-500/10 dark:text-sky-200",
};

function PaymentReturnShell({ children }: { children: ReactNode }) {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-emerald-50/50 px-4 py-10 dark:bg-background sm:px-6">
      <div className="w-full max-w-xl">
        <Link
          href="/"
          className="mx-auto mb-6 flex w-fit items-center gap-2 rounded-lg text-emerald-950 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-600 dark:text-emerald-100"
        >
          <span className="flex size-9 items-center justify-center rounded-xl bg-emerald-600 text-white">
            <ShoppingBasket className="size-5" aria-hidden="true" />
          </span>
          <span className="font-heading text-lg font-semibold tracking-tight">
            GreenBasket
          </span>
        </Link>

        <Card className="gap-0 rounded-2xl shadow-sm">
          {children}
        </Card>

        <p className="mt-5 flex items-center justify-center gap-1.5 text-center text-xs text-muted-foreground">
          <ShieldCheck
            className="size-3.5 text-emerald-600"
            aria-hidden="true"
          />
          Payment status is verified securely with GreenBasket.
        </p>
      </div>
    </main>
  );
}

export function PaymentReturnLoading({
  message = "Loading your payment details…",
}: {
  message?: string;
}) {
  return (
    <PaymentReturnShell>
      <CardHeader className="gap-3 p-6 sm:p-8">
        <Badge className="w-fit bg-emerald-50 text-emerald-800 dark:bg-emerald-500/10 dark:text-emerald-200">
          ORDER UPDATE
        </Badge>
        <h1 className="font-heading text-2xl font-semibold tracking-tight">
          Checking your payment
        </h1>
        <CardDescription>
          We&apos;re securely checking your GreenBasket order.
        </CardDescription>
      </CardHeader>
      <CardContent className="px-6 pb-8 sm:px-8">
        <div
          role="status"
          aria-live="polite"
          className="flex items-center gap-3 rounded-xl bg-muted/50 p-4 text-sm text-muted-foreground"
        >
          <LoaderCircle
            className="size-5 shrink-0 animate-spin text-emerald-600"
            aria-hidden="true"
          />
          <span>{message}</span>
        </div>
      </CardContent>
    </PaymentReturnShell>
  );
}

function formatOrderStatus(status: string): string {
  return status
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function StatusIcon({ status }: { status: PaymentStatus }) {
  const className = "size-5";
  if (status === "paid") {
    return <CircleCheck className={className} aria-hidden="true" />;
  }
  if (status === "unpaid") {
    return <Clock3 className={className} aria-hidden="true" />;
  }
  if (status === "refunded") {
    return <RotateCcw className={className} aria-hidden="true" />;
  }
  return <TriangleAlert className={className} aria-hidden="true" />;
}

function ReturnActions({
  retry,
  resumeOrderId,
  orderId,
  retryFailed,
  resumeDirect,
}: {
  retry?: () => void;
  resumeOrderId?: string;
  orderId?: string;
  retryFailed?: boolean;
  resumeDirect?: { productId: string; quantity: number };
}) {
  const resumeQuery = resumeOrderId && isValidOrderId(resumeOrderId)
    ? new URLSearchParams({ order_id: resumeOrderId })
    : null;
  if (resumeQuery && resumeDirect) {
    resumeQuery.set("buy_now", resumeDirect.productId);
    resumeQuery.set("quantity", String(resumeDirect.quantity));
  }
  return (
    <CardFooter className="flex flex-col gap-3 px-6 py-5 sm:flex-row sm:justify-between sm:px-8">
      <Link
        href="/"
        className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-emerald-700 px-4 text-sm font-medium text-white transition-colors hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 sm:w-auto"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        Return to GreenBasket
      </Link>
      <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
        {resumeQuery ? (
          <ButtonLink
            variant="outline"
            size="lg"
            href={`/checkout?${resumeQuery.toString()}`}
            className="h-10 w-full sm:w-auto"
          >
            Return to checkout
          </ButtonLink>
        ) : null}
        {orderId && isValidOrderId(orderId) ? (
          <ButtonLink
            variant="outline"
            size="lg"
            href={`/dashboard/customer/orders/${encodeURIComponent(orderId)}`}
            className="h-10 w-full sm:w-auto"
          >
            View order
          </ButtonLink>
        ) : null}
        {retryFailed ? <ButtonLink variant="outline" size="lg" href="/checkout?retry_payment=1" className="h-10 w-full sm:w-auto">Retry payment</ButtonLink> : null}
        {retry ? (
          <Button
            type="button"
            variant="outline"
            size="lg"
            onClick={retry}
            className="h-10 w-full sm:w-auto"
          >
            Check status again
          </Button>
        ) : null}
        <Link
          href="/dashboard/customer/orders"
          className="inline-flex h-10 items-center justify-center rounded-lg px-3 text-sm font-medium text-foreground hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          Customer orders
        </Link>
      </div>
    </CardFooter>
  );
}

function OrderDetails({ result }: { result: PaymentResult }) {
  const currency = result.order.currency?.toUpperCase() ?? "USD";
  const amount = new Intl.NumberFormat("en", {
    style: "currency",
    currency: /^[A-Z]{3}$/.test(currency) ? currency : "USD",
  });
  return (
    <div className="space-y-4 rounded-xl border bg-muted/20 p-4">
      <dl className="grid gap-4 sm:grid-cols-2">
      <div>
        <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
          Order ID
        </dt>
        <dd className="mt-1 break-all font-medium">{result.orderId}</dd>
      </div>
      <div>
        <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
          Order status
        </dt>
        <dd className="mt-1 font-medium">
          {formatOrderStatus(result.orderStatus)}
        </dd>
      </div>
      <div><dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Order number</dt><dd className="mt-1 break-all font-medium">{result.orderNumber}</dd></div>
      <div><dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Order date</dt><dd className="mt-1 font-medium">{new Date(result.order.createdAt).toLocaleString()}</dd></div>
      <div><dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Total {result.paymentStatus === "paid" ? "paid" : "due"}</dt><dd className="mt-1 font-semibold">{amount.format(result.order.totalAmount)}</dd></div>
      {result.order.transactionId ? <div className="sm:col-span-2"><dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Transaction ID</dt><dd className="mt-1 break-all font-medium">{result.order.transactionId}</dd></div> : null}
      {result.order.paidAt ? <div><dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Payment date</dt><dd className="mt-1 font-medium">{new Date(result.order.paidAt).toLocaleString()}</dd></div> : null}
      </dl>
      <div className="border-t pt-3"><h2 className="font-semibold">Purchased products</h2><ul className="mt-2 space-y-2 text-sm">{result.order.items.map((item) => <li key={item.productId} className="flex justify-between gap-3"><span>{item.name} · {item.quantity} {item.unit}</span><span>{amount.format(item.lineSubtotal)}</span></li>)}</ul></div>
      <div className="border-t pt-3"><h2 className="font-semibold">Delivery information</h2><p className="mt-1 text-sm">{result.order.deliveryInfo.name}</p><p className="text-sm">{result.order.deliveryInfo.phone}</p><p className="whitespace-pre-line text-sm">{result.order.deliveryInfo.address}</p></div>
      {result.paymentStatus === "paid" ? <InvoiceDownloadButton orderId={result.orderId} /> : null}
    </div>
  );
}

export function PaymentReturnPage({ kind }: { kind: ReturnKind }) {
  const { status: authStatus, user } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const queryString = searchParams.toString();
  const returnUrl = queryString ? `${pathname}?${queryString}` : pathname;
  const identifierKey = kind === "cancel" ? "order_id" : "session_id";
  const identifier = getSingleQueryParam(
    new URLSearchParams(queryString),
    identifierKey
  );
  const identifierError =
    identifier === null
      ? `The payment return is missing a valid ${identifierKey}.`
      : kind !== "cancel" && !isValidStripeSessionId(identifier)
        ? `The ${identifierKey} is not in a valid format.`
        : kind === "cancel" && !isValidOrderId(identifier)
          ? `The ${identifierKey} is not in a valid format.`
          : null;
  const requestKey = `${kind}:${identifier ?? ""}`;
  const [pageState, setPageState] = useState<PageState>({ kind: "loading" });
  const [retryCount, setRetryCount] = useState(0);
  const redirectedOrderId = useRef<string | null>(null);
  const isCustomer =
    authStatus === "authenticated" && user?.role === "customer";

  useEffect(() => {
    if (authStatus === "unauthenticated") {
      router.replace(buildPaymentLoginUrl(returnUrl) ?? "/login");
      return;
    }
    if (authStatus === "authenticated" && user && user.role !== "customer") {
      router.replace(getDashboardPath(user.role));
    }
  }, [authStatus, returnUrl, router, user]);

  useEffect(() => {
    if (!isCustomer || identifier === null) return;
    if (
      kind !== "cancel"
        ? !isValidStripeSessionId(identifier)
        : !isValidOrderId(identifier)
    ) {
      return;
    }

    const paymentIdentifier = identifier;
    const controller = new AbortController();

    async function loadPaymentResult() {
      try {
        const result =
          kind !== "cancel"
            ? await pollPaymentResult(
                (signal) => paymentApi.getSuccess(paymentIdentifier, signal),
                controller.signal
              )
            : await paymentApi.getCancel(paymentIdentifier, controller.signal);

        if (!controller.signal.aborted) {
          setPageState({ kind: "result", result, requestKey });
        }
      } catch (error) {
        if (!controller.signal.aborted) {
          setPageState({
            kind: "error",
            message: getPaymentErrorMessage(error),
            requestKey,
          });
        }
      }
    }

    void loadPaymentResult();
    return () => controller.abort();
  }, [identifier, isCustomer, kind, requestKey, retryCount]);

  useEffect(() => {
    if (
      kind !== "success" ||
      pageState.kind !== "result" ||
      pageState.requestKey !== requestKey
    ) return;

    if (
      pageState.result.paymentStatus !== "paid" ||
      redirectedOrderId.current === pageState.result.orderId
    ) return;

    redirectedOrderId.current = pageState.result.orderId;
    toast.success("Payment confirmed. Opening the shop.");
    router.replace("/shop");
  }, [kind, pageState, requestKey, router]);

  useEffect(() => {
    if (
      kind === "success" &&
      identifier &&
      pageState.kind === "result" &&
      pageState.requestKey === requestKey &&
      pageState.result.paymentStatus === "failed"
    ) {
      router.replace(`/payment/failure?session_id=${encodeURIComponent(identifier)}`);
    }
  }, [identifier, kind, pageState, requestKey, router]);

  if (authStatus === "error") return <SessionRecovery />;

  if (
    authStatus === "loading" ||
    authStatus === "unauthenticated" ||
    !isCustomer
  ) {
    return (
      <PaymentReturnLoading
        message={
          authStatus === "unauthenticated"
            ? "Taking you to sign in…"
            : authStatus === "authenticated"
              ? "Taking you to your account…"
              : "Verifying your customer session…"
        }
      />
    );
  }

  const isValidIdentifier =
    identifier !== null &&
    (kind !== "cancel"
      ? isValidStripeSessionId(identifier)
      : isValidOrderId(identifier));

  if (identifierError !== null) {
    return (
      <PaymentReturnShell>
        <CardHeader className="gap-3 p-6 sm:p-8">
          <Badge variant="destructive" className="w-fit">
            PAYMENT LINK INVALID
          </Badge>
          <h1 className="font-heading text-2xl font-semibold tracking-tight">
            We couldn&apos;t find the payment details
          </h1>
          <CardDescription>{identifierError}</CardDescription>
        </CardHeader>
        <ReturnActions />
      </PaymentReturnShell>
    );
  }

  function retryPaymentStatus() {
    setPageState({ kind: "loading" });
    setRetryCount((count) => count + 1);
  }

  if (
    pageState.kind === "loading" ||
    pageState.requestKey !== requestKey
  ) {
    return <PaymentReturnLoading message="Retrieving your payment status…" />;
  }

  if (pageState.kind === "error") {
    return (
      <PaymentReturnShell>
        <CardHeader className="gap-3 p-6 sm:p-8">
          <Badge variant="destructive" className="w-fit">
            PAYMENT STATUS UNAVAILABLE
          </Badge>
          <h1 className="font-heading text-2xl font-semibold tracking-tight">
            We couldn&apos;t verify this payment
          </h1>
          <CardDescription>{pageState.message}</CardDescription>
        </CardHeader>
        <CardContent className="px-6 pb-6 sm:px-8">
          <p role="alert" className="rounded-xl bg-destructive/5 p-4 text-sm">
            No payment outcome is assumed from the browser redirect. Check your
            connection and try again.
          </p>
        </CardContent>
        <ReturnActions
          retry={
            isValidIdentifier
              ? retryPaymentStatus
              : undefined
          }
        />
      </PaymentReturnShell>
    );
  }

  const { result } = pageState;
  const paymentCopy = PAYMENT_STATUS_COPY[result.paymentStatus];
  const statusBadgeClass = STATUS_STYLES[result.paymentStatus];
  const isSuccessPage = kind === "success";
  const isFailurePage = kind === "failure";

  return (
    <PaymentReturnShell>
      <CardHeader className="gap-3 p-6 sm:p-8">
        <Badge className="w-fit bg-emerald-50 text-emerald-800 dark:bg-emerald-500/10 dark:text-emerald-200">
          {isFailurePage ? "PAYMENT FAILURE" : isSuccessPage ? "PAYMENT UPDATE" : "CHECKOUT UPDATE"}
        </Badge>
        <h1 className="font-heading text-2xl font-semibold tracking-tight sm:text-3xl">
          {isFailurePage && result.paymentStatus === "failed"
            ? "Payment could not be completed"
            : isFailurePage || isSuccessPage
              ? paymentCopy.title
              : "Checkout cancelled or interrupted"}
        </h1>
        <CardDescription>
          {isFailurePage && result.paymentStatus === "failed"
            ? "GreenBasket confirmed that this payment did not complete. No payment details are shown here. You can review the saved order for its current status."
            : isFailurePage || isSuccessPage
              ? paymentCopy.description
              : "The checkout returned to GreenBasket before it finished. This does not by itself cancel your order; the status below is from your customer account."}
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-5 px-6 pb-6 sm:px-8">
        <div
          role="status"
          aria-live="polite"
          className={`flex items-start gap-3 rounded-xl border p-4 ${statusBadgeClass}`}
        >
          <StatusIcon status={result.paymentStatus} />
          <div>
            <p className="font-semibold">
              Payment {paymentCopy.label.toLowerCase()}
            </p>
            <p className="mt-1 text-sm opacity-90">
              {result.paymentStatus === "unpaid" && (isSuccessPage || isFailurePage)
                ? "We checked with GreenBasket and are still waiting for Stripe's confirmation. You can check again shortly."
                : paymentCopy.description}
            </p>
          </div>
        </div>

        <OrderDetails result={result} />

        {kind === "cancel" && result.paymentStatus === "paid" ? (
          <p className="text-sm text-emerald-800 dark:text-emerald-200">
            Although checkout returned to this page, GreenBasket confirms that
            the payment was received.
          </p>
        ) : null}
      </CardContent>

      <ReturnActions
        retryFailed={result.paymentStatus === "failed"}
        retry={
          result.paymentStatus === "unpaid"
            ? retryPaymentStatus
            : undefined
        }
        resumeOrderId={
          result.paymentStatus === "unpaid" &&
          result.orderStatus === "pending" &&
          isValidOrderId(result.orderId)
            ? result.orderId
            : undefined
        }
        resumeDirect={result.order.isDirectPurchase && result.order.items[0]
          ? { productId: result.order.items[0].productId, quantity: result.order.items[0].quantity }
          : undefined}
        orderId={isFailurePage ? result.orderId : undefined}
      />
    </PaymentReturnShell>
  );
}
