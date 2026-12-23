import type { PaymentResult, PaymentStatus } from "./payment-types";

export const PAYMENT_POLL_INTERVAL_MS = 2_000;
export const PAYMENT_POLL_MAX_ATTEMPTS = 5;

export const PAYMENT_STATUS_COPY: Readonly<
  Record<
    PaymentStatus,
    { label: string; title: string; description: string }
  >
> = {
  unpaid: {
    label: "Pending",
    title: "Payment is processing",
    description:
      "Stripe has returned you to GreenBasket, but we are still waiting for payment confirmation.",
  },
  paid: {
    label: "Paid",
    title: "Payment confirmed",
    description: "GreenBasket has received confirmation of your payment.",
  },
  failed: {
    label: "Failed",
    title: "Payment was not completed",
    description:
      "The payment provider reported that this payment did not complete.",
  },
  refunded: {
    label: "Refunded",
    title: "Payment refunded",
    description:
      "The backend reports that this payment has been refunded.",
  },
};

export function getSingleQueryParam(
  searchParams: Pick<URLSearchParams, "getAll">,
  key: string
): string | null {
  const values = searchParams.getAll(key);
  return values.length === 1 && values[0] ? values[0] : null;
}

export function isValidStripeSessionId(value: string): boolean {
  return /^cs_(test|live)_[A-Za-z0-9]+$/.test(value);
}

export function isValidOrderId(value: string): boolean {
  return /^[0-9a-fA-F]{24}$/.test(value);
}

export function getConfirmedProductPath(result: PaymentResult): string | null {
  if (result.paymentStatus !== "paid") return null;
  const productId = result.order.items[0]?.productId;
  return productId && isValidOrderId(productId)
    ? `/products/${encodeURIComponent(productId)}`
    : null;
}

export function getPaymentErrorMessage(error: unknown): string {
  if (
    error instanceof Error &&
    error.name === "ApiRequestError" &&
    error.message
  ) {
    return error.message;
  }

  return "We couldn't retrieve the payment status. Please try again.";
}

function createAbortError(): Error {
  const error = new Error("Payment status check was cancelled.");
  error.name = "AbortError";
  return error;
}

function throwIfAborted(signal: AbortSignal): void {
  if (signal.aborted) throw createAbortError();
}

function waitForPoll(delayMs: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(createAbortError());
      return;
    }

    const finish = () => {
      signal.removeEventListener("abort", abort);
      resolve();
    };
    const timer = setTimeout(finish, delayMs);
    const abort = () => {
      clearTimeout(timer);
      signal.removeEventListener("abort", abort);
      reject(createAbortError());
    };

    signal.addEventListener("abort", abort, { once: true });
  });
}

export async function pollPaymentResult(
  fetchResult: (signal: AbortSignal) => Promise<PaymentResult>,
  signal: AbortSignal,
  wait: (delayMs: number, signal: AbortSignal) => Promise<void> = waitForPoll
): Promise<PaymentResult> {
  let result = await fetchResult(signal);

  for (
    let attempt = 1;
    result.paymentStatus === "unpaid" &&
    attempt < PAYMENT_POLL_MAX_ATTEMPTS;
    attempt += 1
  ) {
    await wait(PAYMENT_POLL_INTERVAL_MS, signal);
    throwIfAborted(signal);
    result = await fetchResult(signal);
  }

  return result;
}
