import type {
  CustomerOrder,
  OrderPaymentMethod,
  OrderStatus,
} from "@/lib/order-types";
import type { AdminPagination, AdminStoreSummary } from "@/lib/admin-types";
import type { PaymentStatus } from "@/lib/payment-types";

export type AdminOrderStatus = OrderStatus;
export type AdminOrderPaymentStatus = PaymentStatus;
export type AdminOrderPaymentMethod = OrderPaymentMethod;

export interface AdminOrderCustomerSummary {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  isActive: boolean;
}

export interface AdminOrderSummary {
  id: string;
  orderNumber: string;
  orderDate: string;
  storeId: string | null;
  storeName: string | null;
  store: AdminStoreSummary | null;
  customerId: string | null;
  customerName: string | null;
  customer: AdminOrderCustomerSummary | null;
  status: AdminOrderStatus;
  paymentMethod: AdminOrderPaymentMethod;
  paymentStatus: AdminOrderPaymentStatus;
  subtotal: number;
  discountAmount: number;
  deliveryFee: number;
  totalAmount: number;
  itemCount: number;
  createdAt: string;
  updatedAt: string;
}

export type AdminOrderDetail = Omit<CustomerOrder, "store"> & {
  store: AdminStoreSummary | null;
  customer: AdminOrderCustomerSummary | null;
};

export interface AdminOrderListQuery {
  page?: number;
  limit?: number;
  status?: AdminOrderStatus;
  paymentStatus?: AdminOrderPaymentStatus;
  paymentMethod?: AdminOrderPaymentMethod;
  storeId?: string;
  customerId?: string;
}

export interface AdminOrderListData {
  orders: AdminOrderSummary[];
  pagination: AdminPagination;
}

export interface AdminOrderData {
  order: AdminOrderDetail;
}
