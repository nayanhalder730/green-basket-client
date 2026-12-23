import type { AdminPagination } from "@/lib/admin-types";
import type { AdminOrderPaymentStatus } from "@/lib/admin-order-types";

export interface AdminTransactionCustomer {
  id: string;
  name: string;
  email: string;
}

export interface AdminTransaction {
  id: string;
  orderId: string;
  orderNumber: string;
  transactionId: string | null;
  customer: AdminTransactionCustomer | null;
  amount: number;
  currency: string | null;
  paymentMethod: "cod" | "stripe";
  paymentStatus: AdminOrderPaymentStatus;
  orderStatus: string;
  paidAt: string | null;
  refundedAt: string | null;
  createdAt: string;
}

export interface AdminTransactionListQuery {
  page?: number;
  limit?: number;
  paymentStatus?: AdminOrderPaymentStatus;
}

export interface AdminTransactionListData {
  transactions: AdminTransaction[];
  pagination: AdminPagination;
}
