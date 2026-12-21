export type ProductSort =
  | "newest"
  | "featured"
  | "price_asc"
  | "price_desc"
  | "name_asc"
  | "name_desc";

export interface Product {
  id: string;
  name: string;
  slug: string;
  description: string;
  price: number;
  discountPrice: number | null;
  category: string;
  brand: string | null;
  images: string[];
  stock: number;
  unit: string;
  storeId: string | null;
  isActive: boolean;
  isFeatured: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
}

export interface ProductListQuery {
  page?: number;
  limit?: number;
  search?: string;
  category?: string;
  storeId?: string;
  sort?: ProductSort;
}

export interface MyStoreProductListQuery {
  page?: number;
  limit?: number;
  search?: string;
  category?: string;
  sort?: ProductSort;
}

export interface ProductWritePayload {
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

export type ProductUpdatePayload = Partial<ProductWritePayload>;

export interface ProductListData {
  products: Product[];
  pagination: Pagination;
}

export interface ProductDetailData {
  product: Product;
}
