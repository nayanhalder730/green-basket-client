import type {
  AdminProduct,
  AdminProductListQuery,
  AdminStore,
  CreateAdminProductPayload,
  UpdateAdminProductPayload,
} from "@/lib/admin-types";
import type { ProductSort } from "@/lib/product-types";

export const ADMIN_PRODUCT_PAGE_SIZE = 12;
export const ADMIN_PRODUCT_MAX_IMAGES = 10;
export const ADMIN_PRODUCT_MAX_IMAGE_URL_LENGTH = 2048;

export const ADMIN_PRODUCT_SORT_OPTIONS = [
  "newest",
  "featured",
  "price_asc",
  "price_desc",
  "name_asc",
  "name_desc",
] as const satisfies readonly ProductSort[];

export type AdminProductStatusFilter = "all" | "active" | "inactive";
export type AdminProductFeaturedFilter = "all" | "featured" | "not_featured";

export interface AdminProductFilterValues {
  search: string;
  category: string;
  storeId: string;
  status: AdminProductStatusFilter;
  featured: AdminProductFeaturedFilter;
  sort: ProductSort;
}

export const INITIAL_ADMIN_PRODUCT_FILTERS: AdminProductFilterValues = {
  search: "",
  category: "",
  storeId: "",
  status: "all",
  featured: "all",
  sort: "newest",
};

export function isValidAdminProductId(value: string): boolean {
  return /^[0-9a-fA-F]{24}$/.test(value);
}

export function normalizeAdminProductCategory(value: string): string {
  return value.trim().replace(/\s+/g, " ").toLowerCase();
}

export function isValidAdminProductImageUrl(value: string): boolean {
  if (
    value.length > ADMIN_PRODUCT_MAX_IMAGE_URL_LENGTH ||
    !/^https?:\/\/\S+$/i.test(value)
  ) {
    return false;
  }

  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

export function parseAdminProductImages(value: string): string[] {
  return value
    .split(/\r?\n/)
    .map((image) => image.trim())
    .filter(Boolean);
}

export function buildAdminProductListQuery(
  filters: AdminProductFilterValues,
  page: number,
  limit = ADMIN_PRODUCT_PAGE_SIZE
): AdminProductListQuery {
  const search = filters.search.trim();
  const category = normalizeAdminProductCategory(filters.category);
  const storeId = filters.storeId.trim();

  return {
    page,
    limit,
    ...(search ? { search } : {}),
    ...(category ? { category } : {}),
    ...(storeId ? { storeId } : {}),
    ...(filters.status !== "all"
      ? { isActive: filters.status === "active" }
      : {}),
    ...(filters.featured !== "all"
      ? { isFeatured: filters.featured === "featured" }
      : {}),
    sort: filters.sort,
  };
}

export function hasActiveAdminProductFilters(
  filters: AdminProductFilterValues
): boolean {
  return Boolean(
    filters.search.trim() ||
      normalizeAdminProductCategory(filters.category) ||
      filters.storeId.trim() ||
      filters.status !== "all" ||
      filters.featured !== "all"
  );
}

export function getAdminProductCategories(
  products: readonly Pick<AdminProduct, "category">[]
): string[] {
  return [
    ...new Set(
      products
        .map((product) => product.category.trim())
        .filter(Boolean)
    ),
  ].sort((left, right) => left.localeCompare(right));
}

export interface AdminProductStoreOption {
  id: string;
  name: string;
  isActive: boolean;
  isCurrent: boolean;
}

/**
 * Create forms only offer active Stores. Edit forms also retain the product's
 * current Store as a visible option even when that Store is inactive or its
 * summary is unavailable, so an untouched association stays intact.
 */
export function getAdminProductStoreOptions(
  stores: readonly AdminStore[],
  {
    mode,
    currentStoreId,
  }: {
    mode: "create" | "edit";
    currentStoreId?: string | null;
  }
): AdminProductStoreOption[] {
  const activeStores = stores
    .filter((store) => store.isActive)
    .map((store) => ({
      id: store.id,
      name: store.name,
      isActive: true,
      isCurrent: false,
    }));

  if (mode === "create") return activeStores;

  const currentId = currentStoreId?.trim() ?? "";
  if (!currentId) return activeStores;

  const existingIndex = activeStores.findIndex(
    (store) => store.id === currentId
  );
  if (existingIndex >= 0) {
    const [current] = activeStores.splice(existingIndex, 1);
    return [{ ...current, isCurrent: true }, ...activeStores];
  }

  const currentStore = stores.find((store) => store.id === currentId);
  return [
    {
      id: currentId,
      name: currentStore?.name ?? "Current Store unavailable",
      isActive: Boolean(currentStore?.isActive),
      isCurrent: true,
    },
    ...activeStores,
  ];
}

export function canActivateAdminProduct(
  product: Pick<AdminProduct, "storeId" | "store">
): boolean {
  return Boolean(product.storeId && product.store?.isActive);
}

export interface AdminProductFormValues {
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
  storeId: string;
  isFeatured: boolean;
}

export type AdminProductFormErrors = Partial<
  Record<keyof AdminProductFormValues, string>
>;

export interface ValidatedAdminProductFormValues {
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
  storeId: string;
  isFeatured: boolean;
}

export interface AdminProductValidationOptions {
  mode?: "create" | "edit";
  activeStoreIds?: readonly string[];
  currentStoreId?: string | null;
}

export function getAdminProductFormValues(
  product?: AdminProduct | null
): AdminProductFormValues {
  return {
    name: product?.name ?? "",
    slug: product?.slug ?? "",
    description: product?.description ?? "",
    price: product ? String(product.price) : "",
    discountPrice:
      product?.discountPrice === null || product?.discountPrice === undefined
        ? ""
        : String(product.discountPrice),
    category: product?.category ?? "",
    brand: product?.brand ?? "",
    images: product?.images.join("\n") ?? "",
    stock: product ? String(product.stock) : "0",
    unit: product?.unit ?? "",
    storeId: product?.storeId ?? "",
    isFeatured: product?.isFeatured ?? false,
  };
}

function parseFormNumber(raw: string): number {
  if (!/^(?:\d+\.?\d*|\.\d+)$/.test(raw)) return Number.NaN;
  return Number(raw);
}

export function validateAdminProductForm(
  values: AdminProductFormValues,
  options: AdminProductValidationOptions = {}
): {
  errors: AdminProductFormErrors;
  values?: ValidatedAdminProductFormValues;
} {
  const mode = options.mode ?? "create";
  const errors: AdminProductFormErrors = {};
  const name = values.name.trim();
  const slug = values.slug.trim();
  const description = values.description.trim();
  const category = normalizeAdminProductCategory(values.category);
  const brand = values.brand.trim();
  const unit = values.unit.trim().replace(/\s+/g, " ").toLowerCase();
  const images = parseAdminProductImages(values.images);
  const storeId = values.storeId.trim();

  const rawPrice = values.price.trim();
  const price = rawPrice ? parseFormNumber(rawPrice) : Number.NaN;
  const rawStock = values.stock.trim();
  const stock = rawStock ? parseFormNumber(rawStock) : Number.NaN;
  const rawDiscountPrice = values.discountPrice.trim();
  const discountPrice = rawDiscountPrice
    ? parseFormNumber(rawDiscountPrice)
    : null;

  if (name.length < 2 || name.length > 150) {
    errors.name = "Name must be between 2 and 150 characters.";
  }
  if (
    slug &&
    (slug.length > 180 || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug))
  ) {
    errors.slug =
      "Use lowercase letters, numbers, and single hyphens (up to 180 characters).";
  }
  if (description.length < 10 || description.length > 2000) {
    errors.description =
      "Description must be between 10 and 2000 characters.";
  }
  if (!Number.isFinite(price) || price <= 0) {
    errors.price = "Enter a finite price greater than zero.";
  }
  if (
    discountPrice !== null &&
    (!Number.isFinite(discountPrice) ||
      discountPrice <= 0 ||
      (Number.isFinite(price) && discountPrice >= price))
  ) {
    errors.discountPrice =
      "Discount price must be positive and strictly lower than the regular price.";
  }
  if (category.length < 2 || category.length > 60) {
    errors.category = "Category must be between 2 and 60 characters.";
  }
  if (brand.length > 100) {
    errors.brand = "Brand cannot exceed 100 characters.";
  }
  if (images.length > ADMIN_PRODUCT_MAX_IMAGES) {
    errors.images = `Add no more than ${ADMIN_PRODUCT_MAX_IMAGES} image URLs.`;
  } else if (images.some((image) => !isValidAdminProductImageUrl(image))) {
    errors.images =
      "Each image must be a valid HTTP or HTTPS URL up to 2048 characters.";
  }
  if (
    rawStock === "" ||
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
    errors.unit =
      "Use 1-30 letters, numbers, spaces, dots, or hyphens.";
  }
  if (!isValidAdminProductId(storeId)) {
    errors.storeId =
      mode === "create"
        ? "Choose an active Store."
        : "Choose an active Store or keep the current assignment.";
  } else if (options.activeStoreIds) {
    const currentStoreId = options.currentStoreId?.trim() ?? "";
    const keepsCurrentStore =
      mode === "edit" && Boolean(currentStoreId) && storeId === currentStoreId;
    if (!keepsCurrentStore && !options.activeStoreIds.includes(storeId)) {
      errors.storeId =
        mode === "create"
          ? "Choose an active Store."
          : "Reassign only to an active Store, or keep the current assignment.";
    }
  }

  if (Object.keys(errors).length > 0) return { errors };

  return {
    errors,
    values: {
      name,
      slug,
      description,
      price,
      discountPrice,
      category,
      brand: brand || null,
      images,
      stock,
      unit,
      storeId,
      isFeatured: Boolean(values.isFeatured),
    },
  };
}

export function buildCreateAdminProductPayload(
  values: ValidatedAdminProductFormValues
): CreateAdminProductPayload {
  return {
    storeId: values.storeId,
    name: values.name,
    ...(values.slug ? { slug: values.slug } : {}),
    description: values.description,
    price: values.price,
    discountPrice: values.discountPrice,
    category: values.category,
    brand: values.brand,
    images: values.images,
    stock: values.stock,
    unit: values.unit,
    isFeatured: values.isFeatured,
  };
}

function arraysEqual(left: readonly string[], right: readonly string[]) {
  return (
    left.length === right.length &&
    left.every((value, index) => value === right[index])
  );
}

/**
 * Builds a minimal PATCH body. In particular, an unchanged storeId is omitted
 * because the backend validates every supplied storeId as an active Store.
 */
export function buildUpdateAdminProductPayload(
  original: AdminProduct,
  values: ValidatedAdminProductFormValues
): UpdateAdminProductPayload {
  const payload: UpdateAdminProductPayload = {};

  if (values.name !== original.name) payload.name = values.name;
  if (values.slug !== original.slug) payload.slug = values.slug;
  if (values.description !== original.description) {
    payload.description = values.description;
  }
  if (values.price !== original.price) payload.price = values.price;
  if (values.discountPrice !== original.discountPrice) {
    payload.discountPrice = values.discountPrice;
  }
  if (values.category !== original.category) {
    payload.category = values.category;
  }
  if (values.brand !== original.brand) payload.brand = values.brand;
  if (!arraysEqual(values.images, original.images)) {
    payload.images = values.images;
  }
  if (values.stock !== original.stock) payload.stock = values.stock;
  if (values.unit !== original.unit) payload.unit = values.unit;
  if (values.isFeatured !== original.isFeatured) {
    payload.isFeatured = values.isFeatured;
  }
  if (values.storeId !== (original.storeId ?? "")) {
    payload.storeId = values.storeId;
  }

  return payload;
}
