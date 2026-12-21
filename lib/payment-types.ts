export const PAYMENT_STATUSES = {
  UNPAID: "unpaid",
  PAID: "paid",
  FAILED: "failed",
  REFUNDED: "refunded",
} as const;

export type PaymentStatus =
  (typeof PAYMENT_STATUSES)[keyof typeof PAYMENT_STATUSES];

export type PaymentCallback = "success" | "cancel";

export interface PaymentResult {
  callback: PaymentCallback;
  orderId: string;
  orderNumber: string;
  orderStatus: string;
  paymentStatus: PaymentStatus;
}
