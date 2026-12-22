import type { AuthProvider } from "@/lib/auth-types";
import type { Product, ProductSort } from "@/lib/product-types";
import type { Store } from "@/lib/store-types";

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

export interface AdminStoreManagerSummary {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  role: "store_manager";
  isActive: boolean;
  assignedStoreId: string | null;
}

export interface AdminStore extends Store {
  manager: AdminStoreManagerSummary | null;
}

export type AdminStoreSort =
  | "newest"
  | "oldest"
  | "name_asc"
  | "name_desc";

export interface AdminStoreListQuery {
  page?: number;
  limit?: number;
  search?: string;
  isActive?: boolean;
  managerId?: string;
  sort?: AdminStoreSort;
}

export interface AdminStoreListData {
  stores: AdminStore[];
  pagination: AdminPagination;
}

export interface AdminStoreData {
  store: AdminStore;
}

export interface AdminStoreProfilePayload {
  name: string;
  slug?: string;
  description: string;
  logo?: string | null;
  banner?: string | null;
  address: string;
  phone: string;
  email: string;
}

export interface CreateAdminStorePayload extends AdminStoreProfilePayload {
  managerId: string;
}

export type UpdateAdminStorePayload = Partial<
  AdminStoreProfilePayload
> & {
  isActive?: boolean;
  managerId?: string;
};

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

export interface AdminProduct extends Product {
  store: AdminStoreSummary | null;
}

export interface AdminProductListQuery {
  page?: number;
  limit?: number;
  search?: string;
  category?: string;
  storeId?: string;
  isActive?: boolean;
  isFeatured?: boolean;
  sort?: ProductSort;
}

export interface AdminProductListData {
  products: AdminProduct[];
  pagination: AdminPagination;
}

export interface AdminProductDetailData {
  product: AdminProduct;
}

export interface AdminProductProfilePayload {
  name: string;
  slug?: string;
  description: string;
  price: number;
  discountPrice?: number | null;
  category: string;
  brand?: string | null;
  images?: string[];
  stock: number;
  unit: string;
}

export interface CreateAdminProductPayload extends AdminProductProfilePayload {
  storeId: string;
  isFeatured?: boolean;
}

export type UpdateAdminProductPayload = Partial<AdminProductProfilePayload> & {
  isFeatured?: boolean;
  isActive?: boolean;
  storeId?: string;
};

export interface AdminProductMutationData {
  product: Product;
}
