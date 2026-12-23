export const PAYMENT_STATUSES = {
  UNPAID: "unpaid",
  PAID: "paid",
  FAILED: "failed",
  REFUNDED: "refunded",
} as const;

export type PaymentStatus =
  (typeof PAYMENT_STATUSES)[keyof typeof PAYMENT_STATUSES];

export type PaymentCallback = "success" | "cancel";

export interface PaymentOrderDetails {
  isDirectPurchase: boolean;
  createdAt: string;
  paymentMethod: "cod" | "stripe";
  transactionId: string | null;
  paidAt: string | null;
  totalAmount: number;
  currency?: string;
  items: Array<{
    productId: string;
    name: string;
    unit: string;
    quantity: number;
    effectiveUnitPrice: number;
    lineSubtotal: number;
  }>;
  deliveryInfo: { name: string | null; phone: string | null; address: string | null };
}

export interface PaymentResult {
  callback: PaymentCallback;
  orderId: string;
  orderNumber: string;
  orderStatus: string;
  paymentStatus: PaymentStatus;
  order: PaymentOrderDetails;
  customer: { name: string | null; email: string | null };
}
