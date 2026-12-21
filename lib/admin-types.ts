import type { AuthProvider } from "@/lib/auth-types";

export interface AdminPagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
}

export interface AdminDashboardStats {
  users: {
    totalCustomers: number;
    totalStoreManagers: number;
    totalAdmins: number;
  };
  stores: {
    totalStores: number;
  };
  products: {
    totalProducts: number;
  };
  orders: {
    totalOrders: number;
    pendingOrders: number;
    confirmedOrders: number;
    deliveredOrders: number;
    cancelledOrders: number;
  };
  revenue: {
    totalRevenue: number;
    successfulPaymentCount: number;
  };
}

export interface AdminStoreSummary {
  id: string;
  name: string;
  slug: string;
  logo: string | null;
  isActive: boolean;
}

export interface AdminManager {
  id: string;
  name: string;
  email: string;
  authProvider: AuthProvider;
  avatarUrl: string | null;
  phone: string | null;
  role: "store_manager";
  isActive: boolean;
  assignedStoreId: string | null;
  assignedStore: AdminStoreSummary | null;
  createdAt: string;
  updatedAt: string;
}

export interface AdminManagerListQuery {
  page?: number;
  limit?: number;
  isActive?: boolean;
}

export interface AdminManagerListData {
  managers: AdminManager[];
  pagination: AdminPagination;
}

export interface AdminManagerData {
  manager: AdminManager;
}

export interface CreateAdminManagerPayload {
  name: string;
  email: string;
  password: string;
}

export interface UpdateAdminManagerStatusPayload {
  isActive: boolean;
}
