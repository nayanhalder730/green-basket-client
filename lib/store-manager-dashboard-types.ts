export interface StoreManagerDashboardStats {
  products: {
    total: number;
    available: number;
    lowStock: number;
    outOfStock: number;
    lowStockThreshold: number;
  };
  orders: {
    total: number;
    pending: number;
    completed: number;
  };
  sales: {
    total: number;
    successfulOrderCount: number;
  };
}
