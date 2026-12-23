import type { PaymentStatus } from "./payment-types";
import type { PublicCartStore } from "./store-types";

export type OrderPaymentMethod = "cod" | "stripe";

export type OrderStatus =
  | "pending"
  | "confirmed"
  | "ready_for_delivery"
  | "out_for_delivery"
  | "delivered"
  | "cancelled";

export interface DeliveryInfo {
  name: string;
  phone: string;
  address: string;
}

export interface OrderDeliveryInfo {
  name: string | null;
  phone: string | null;
  address: string | null;
}

export interface OrderItemSnapshot {
  productId: string;
  name: string;
  image: string | null;
  unit: string;
  quantity: number;
  originalPrice: number;
  effectiveUnitPrice: number;
  discountPerUnit: number;
  discountAmount: number;
  lineSubtotal: number;
}

export interface OrderStatusHistoryEntry {
  status: OrderStatus;
  changedAt: string;
  note: string | null;
}

export interface CustomerOrder {
  id: string;
  orderNumber: string;
  customerId: string | null;
  storeId: string | null;
  items: OrderItemSnapshot[];
  deliveryInfo: OrderDeliveryInfo;
  subtotal: number;
  discountAmount: number;
  deliveryFee: number;
  totalAmount: number;
  paymentMethod: OrderPaymentMethod;
  paymentStatus: PaymentStatus;
  transactionId: string | null;
  paidAt: string | null;
  currency?: string;
  refundedAt?: string;
  status: OrderStatus;
  statusHistory: OrderStatusHistoryEntry[];
  createdAt: string;
  updatedAt: string;
  store: PublicCartStore | null;
  isDirectPurchase?: boolean;
}

export interface CustomerOrderData {
  order: CustomerOrder;
}

export interface CustomerOrderSummary {
  id: string;
  orderNumber: string;
  storeId: string;
  storeName: string | null;
  status: OrderStatus;
  paymentMethod: OrderPaymentMethod;
  paymentStatus: PaymentStatus;
  totalAmount: number;
  itemCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface CustomerOrderPagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
}

export interface CustomerOrderListData {
  orders: CustomerOrderSummary[];
  pagination: CustomerOrderPagination;
}

export interface StoreOrderSummary {
  id: string;
  orderNumber: string;
  storeId: string;
  storeName: string | null;
  status: OrderStatus;
  paymentMethod: OrderPaymentMethod;
  paymentStatus: PaymentStatus;
  totalAmount: number;
  itemCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface StoreOrderListData {
  orders: StoreOrderSummary[];
  pagination: CustomerOrderPagination;
}

export interface StoreOrderDetailData {
  order: CustomerOrder;
}

export interface UpdateStoreOrderStatusPayload {
  status: OrderStatus;
}

export interface CreateCodOrderPayload {
  paymentMethod: "cod";
  deliveryInfo: DeliveryInfo;
}

export interface CreateStripeCheckoutPayload {
  deliveryInfo: DeliveryInfo;
  paymentMethod?: "stripe";
}

export interface BuyNowPayload {
  productId: string;
  quantity: number;
  deliveryInfo: DeliveryInfo;
}

export interface CheckoutQuote {
  storeId: string;
  items: OrderItemSnapshot[];
  subtotal: number;
  discountAmount: number;
  deliveryFee: number;
  totalAmount: number;
}

export interface CustomerInvoiceData extends CustomerOrderData {
  customer: { name: string | null; email: string | null };
}

export interface CheckoutQuoteData {
  quote: CheckoutQuote;
}

export interface StripeCheckoutSession {
  id: string;
  url: string | null;
  currency: string;
  expiresAt: string | null;
}

export interface StripeCheckoutData extends CustomerOrderData {
  checkoutSession?: StripeCheckoutSession | null;
}
