import type {
  OrderStatus,
  StoreOrderSummary,
} from "@/lib/order-types";
import type {
  Pagination,
  Product,
  ProductWritePayload,
} from "@/lib/product-types";
import type { Store, StoreUpdateInput } from "@/lib/store-types";

export const PRODUCT_STATS_PAGE_SIZE = 60;
export const ORDER_STATS_PAGE_SIZE = 50;
export const MANAGER_PRODUCT_LIST_PAGE_SIZE = 12;

export interface StoreProfileFormValues {
  name: string;
  description: string;
  logo: string;
  banner: string;
  address: string;
  phone: string;
  email: string;
}

export type StoreProfileFormErrors = Partial<
  Record<keyof StoreProfileFormValues, string>
>;

export function storeProfileValuesFromStore(
  store: Pick<
    Store,
    "name" | "description" | "logo" | "banner" | "address" | "phone" | "email"
  >
): StoreProfileFormValues {
  return {
    name: store.name,
    description: store.description,
    logo: store.logo ?? "",
    banner: store.banner ?? "",
    address: store.address,
    phone: store.phone,
    email: store.email,
  };
}

export function validateStoreProfile(values: StoreProfileFormValues): {
  errors: StoreProfileFormErrors;
  payload?: StoreUpdateInput;
} {
  const errors: StoreProfileFormErrors = {};
  const name = values.name.trim();
  const description = values.description.trim();
  const logo = values.logo.trim();
  const banner = values.banner.trim();
  const address = values.address.trim();
  const phone = values.phone.trim();
  const email = values.email.trim().toLowerCase();
  const isHttpUrl = (value: string) => /^https?:\/\/\S+$/i.test(value);

  if (name.length < 2 || name.length > 100) {
    errors.name = "Store name must be between 2 and 100 characters.";
  }
  if (description.length < 10 || description.length > 2000) {
    errors.description = "Description must be between 10 and 2000 characters.";
  }
  if (logo && !isHttpUrl(logo)) {
    errors.logo = "Logo must be a valid HTTP or HTTPS URL.";
  }
  if (banner && !isHttpUrl(banner)) {
    errors.banner = "Banner must be a valid HTTP or HTTPS URL.";
  }
  if (address.length < 5 || address.length > 300) {
    errors.address = "Address must be between 5 and 300 characters.";
  }
  if (!/^\+?[0-9][0-9\s\-()]{6,19}$/.test(phone)) {
    errors.phone = "Enter a valid store phone number.";
  }
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    errors.email = "Enter a valid email address (up to 254 characters).";
  }

  if (Object.keys(errors).length > 0) return { errors };

  return {
    errors,
    payload: {
      name,
      description,
      logo: logo || null,
      banner: banner || null,
      address,
      phone,
      email,
    },
  };
}

export interface PageResult<T> {
  items: T[];
  pagination: Pagination;
}

export async function fetchAllPages<T extends { id: string }>(
  loadPage: (
    page: number,
    limit: number,
    signal?: AbortSignal
  ) => Promise<PageResult<T>>,
  limit: number,
  signal?: AbortSignal
): Promise<{ items: T[]; total: number }> {
  const first = await loadPage(1, limit, signal);
  const total = first.pagination.total;
  const totalPages = first.pagination.totalPages;

  if (
    !Number.isSafeInteger(total) ||
    total < 0 ||
    !Number.isSafeInteger(totalPages) ||
    totalPages < 0 ||
    first.pagination.page !== 1 ||
    first.items.length > limit
  ) {
    throw new Error("The server returned invalid pagination data.");
  }

  if (total === 0) {
    if (first.items.length !== 0) {
      throw new Error("The server returned inconsistent pagination data.");
    }
    return { items: [], total: 0 };
  }

  if (totalPages < 1) {
    throw new Error("The server returned incomplete pagination data.");
  }

  const items = [...first.items];
  const ids = new Set(items.map((item) => item.id));
  for (let page = 2; page <= totalPages; page += 1) {
    if (signal?.aborted) {
      throw new Error("The request was cancelled.");
    }

    const result = await loadPage(page, limit, signal);
    if (
      result.pagination.page !== page ||
      result.pagination.total !== total ||
      result.pagination.totalPages !== totalPages ||
      result.items.length > limit
    ) {
      throw new Error(
        "The results changed while loading. Refresh and try again."
      );
    }

    for (const item of result.items) {
      if (ids.has(item.id)) {
        throw new Error(
          "The results changed while loading. Refresh and try again."
        );
      }
      ids.add(item.id);
      items.push(item);
    }
  }

  if (items.length !== total) {
    throw new Error("Some records could not be loaded. Refresh and try again.");
  }

  return { items, total };
}

export interface ProductStatistics {
  total: number;
  available: number;
  lowStock: number;
  outOfStock: number;
}

export function calculateProductStatistics(
  products: readonly Pick<Product, "isActive" | "stock">[],
  total: number
): ProductStatistics {
  const activeProducts = products.filter((product) => product.isActive);
  return {
    total,
    available: activeProducts.filter((product) => product.stock > 0).length,
    lowStock: activeProducts.filter(
      (product) => product.stock >= 1 && product.stock <= 5
    ).length,
    outOfStock: activeProducts.filter((product) => product.stock === 0).length,
  };
}

export interface OrderStatistics {
  total: number;
  pending: number;
  inProgress: number;
  delivered: number;
  cancelled: number;
}

const IN_PROGRESS_STATUSES: readonly OrderStatus[] = [
  "confirmed",
  "ready_for_delivery",
  "out_for_delivery",
];

export function calculateOrderStatistics(
  orders: readonly Pick<StoreOrderSummary, "status">[],
  total: number
): OrderStatistics {
  return {
    total,
    pending: orders.filter((order) => order.status === "pending").length,
    inProgress: orders.filter((order) =>
      IN_PROGRESS_STATUSES.includes(order.status)
    ).length,
    delivered: orders.filter((order) => order.status === "delivered").length,
    cancelled: orders.filter((order) => order.status === "cancelled").length,
  };
}

export interface ProductFormValues {
  name: string;
  slug: string;
  description: string;
  price: string;
  discountPrice: string;
  category: string;
  brand: string;
  images: string;
  stock: string;
  unit: string;
}

export type ProductFormErrors = Partial<Record<keyof ProductFormValues, string>>;

export function validateProductForm(values: ProductFormValues): {
  errors: ProductFormErrors;
  payload?: ProductWritePayload;
} {
  const errors: ProductFormErrors = {};
  const name = values.name.trim();
  const description = values.description.trim();
  const category = values.category.trim().toLowerCase();
  const brand = values.brand.trim();
  const slug = values.slug.trim();
  const unit = values.unit.trim().toLowerCase();
  const imageUrls = values.images
    .split(/\r?\n/)
    .map((image) => image.trim())
    .filter(Boolean);
  const price = Number(values.price);
  const stock = Number(values.stock);
  const discountPrice =
    values.discountPrice.trim() === "" ? undefined : Number(values.discountPrice);

  if (name.length < 2 || name.length > 150) {
    errors.name = "Name must be between 2 and 150 characters.";
  }
  if (description.length < 10 || description.length > 2000) {
    errors.description = "Description must be between 10 and 2000 characters.";
  }
  if (!Number.isFinite(price) || price <= 0) {
    errors.price = "Enter a price greater than zero.";
  }
  if (
    discountPrice !== undefined &&
    (!Number.isFinite(discountPrice) ||
      discountPrice <= 0 ||
      discountPrice >= price)
  ) {
    errors.discountPrice =
      "Discount price must be positive and less than the regular price.";
  }
  if (category.length < 2 || category.length > 60) {
    errors.category = "Category must be between 2 and 60 characters.";
  }
  if (brand.length > 100) {
    errors.brand = "Brand cannot exceed 100 characters.";
  }
  if (
    values.stock.trim() === "" ||
    !Number.isSafeInteger(stock) ||
    stock < 0
  ) {
    errors.stock = "Stock must be a whole number of zero or more.";
  }
  if (
    unit.length < 1 ||
    unit.length > 30 ||
    !/^[a-z0-9]+(?:[ .-][a-z0-9]+)*$/.test(unit)
  ) {
    errors.unit = "Use 1-30 letters, numbers, spaces, dots, or hyphens.";
  }
  if (slug && (slug.length > 180 || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug))) {
    errors.slug =
      "Use lowercase letters, numbers, and single hyphens (up to 180 characters).";
  }
  if (imageUrls.length > 10) {
    errors.images = "Add no more than 10 image URLs.";
  } else if (imageUrls.some((image) => !isValidProductImageUrl(image))) {
    errors.images = "Each image must be a valid HTTP or HTTPS URL up to 2048 characters.";
  }

  if (Object.keys(errors).length > 0) {
    return { errors };
  }

  return {
    errors,
    payload: {
      name,
      ...(slug ? { slug } : {}),
      description,
      price,
      ...(discountPrice !== undefined ? { discountPrice } : {}),
      category,
      brand: brand || null,
      images: imageUrls,
      stock,
      unit,
    },
  };
}

export function isValidProductImageUrl(value: string): boolean {
  if (value.length > 2048 || !/^https?:\/\/\S+$/i.test(value)) {
    return false;
  }

  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}
