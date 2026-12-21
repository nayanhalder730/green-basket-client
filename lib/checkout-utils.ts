import type { CustomerOrder, DeliveryInfo, StripeCheckoutData } from "./order-types";

const PHONE_PATTERN = /^\+?[0-9][0-9\s\-()]{6,19}$/;
const STRIPE_SESSION_ID_PATTERN = /^cs_(test|live)_[A-Za-z0-9]+$/;

function isValidStripeSessionId(value: string): boolean {
  return STRIPE_SESSION_ID_PATTERN.test(value);
}

export interface DeliveryInfoErrors {
  name?: string;
  phone?: string;
  address?: string;
}

export interface SingleSubmitLock {
  current: boolean;
}

export type StripeCheckoutDecision =
  | { kind: "paid" }
  | { kind: "failed" }
  | { kind: "refunded" }
  | { kind: "cancelled" }
  | { kind: "redirect"; url: string; sessionId: string }
  | {
      kind: "pending";
      reason: "session-missing" | "session-invalid" | "url-missing" | "url-invalid";
      sessionId?: string;
    };

export function acquireSingleSubmitLock(lock: SingleSubmitLock): boolean {
  if (lock.current) return false;
  lock.current = true;
  return true;
}

export function releaseSingleSubmitLock(lock: SingleSubmitLock): void {
  lock.current = false;
}

export function normalizeDeliveryInfo(value: DeliveryInfo): DeliveryInfo {
  return {
    name: value.name.trim(),
    phone: value.phone.trim(),
    address: value.address.trim(),
  };
}

export function validateDeliveryInfo(
  value: DeliveryInfo
): DeliveryInfoErrors {
  const normalized = normalizeDeliveryInfo(value);
  const errors: DeliveryInfoErrors = {};

  if (normalized.name.length < 2 || normalized.name.length > 80) {
    errors.name = "Enter a name between 2 and 80 characters.";
  }
  if (
    normalized.phone.length === 0 ||
    normalized.phone.length > 20 ||
    !PHONE_PATTERN.test(normalized.phone)
  ) {
    errors.phone = "Enter a valid phone number (up to 20 characters).";
  }
  if (normalized.address.length < 5 || normalized.address.length > 300) {
    errors.address = "Enter a delivery address between 5 and 300 characters.";
  }

  return errors;
}

export function isValidStripeCheckoutUrl(value: unknown): value is string {
  if (typeof value !== "string" || value.length === 0) return false;

  try {
    const url = new URL(value);
    return (
      url.protocol === "https:" &&
      url.hostname === "checkout.stripe.com" &&
      url.port === "" &&
      !url.username &&
      !url.password &&
      !url.hash &&
      url.pathname.length > 1
    );
  } catch {
    return false;
  }
}

export function getStripeCheckoutDecision(
  data: StripeCheckoutData
): StripeCheckoutDecision {
  const { order, checkoutSession } = data;

  if (order.paymentStatus === "paid") return { kind: "paid" };
  if (order.paymentStatus === "failed") return { kind: "failed" };
  if (order.paymentStatus === "refunded") return { kind: "refunded" };
  if (order.status === "cancelled") return { kind: "cancelled" };
  if (order.paymentMethod !== "stripe" || order.status !== "pending") {
    return { kind: "cancelled" };
  }
  if (!checkoutSession) return { kind: "pending", reason: "session-missing" };
  if (!isValidStripeSessionId(checkoutSession.id)) {
    return { kind: "pending", reason: "session-invalid" };
  }
  if (checkoutSession.url === null) {
    return {
      kind: "pending",
      reason: "url-missing",
      sessionId: checkoutSession.id,
    };
  }
  if (!isValidStripeCheckoutUrl(checkoutSession.url)) {
    return {
      kind: "pending",
      reason: "url-invalid",
      sessionId: checkoutSession.id,
    };
  }

  return {
    kind: "redirect",
    url: checkoutSession.url,
    sessionId: checkoutSession.id,
  };
}

export function getOrderPaymentMessage(order: CustomerOrder): {
  title: string;
  description: string;
  tone: "success" | "pending" | "error" | "neutral";
} {
  if (order.paymentMethod === "cod") {
    if (order.paymentStatus === "unpaid") {
      return {
        title: "Cash on Delivery",
        description:
          "This order is unpaid. Payment is not marked paid until it is collected and recorded.",
        tone: "pending",
      };
    }
    return {
      title: "Cash on Delivery",
      description:
        "This order's payment status is managed with the order. This page does not mark COD as paid.",
      tone: "neutral",
    };
  }
  if (order.paymentStatus === "paid") {
    return {
      title: "Payment confirmed",
      description: "GreenBasket confirms that payment was received.",
      tone: "success",
    };
  }
  if (order.paymentStatus === "failed") {
    return {
      title: "Payment not completed",
      description: "The payment provider reported that this payment failed.",
      tone: "error",
    };
  }
  if (order.paymentStatus === "refunded") {
    return {
      title: "Payment refunded",
      description: "GreenBasket confirms that this payment was refunded.",
      tone: "neutral",
    };
  }
  return {
    title: "Payment pending",
    description:
      "Payment is not confirmed yet. GreenBasket updates this status after Stripe confirmation.",
    tone: "pending",
  };
}
