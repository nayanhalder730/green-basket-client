import type {
  Pagination,
  Product,
  ProductListQuery,
  ProductSort,
} from "./product-types";
import type { Store } from "./store-types";

export const SHOP_PAGE_SIZE = 12;
export const CATALOG_CURRENCY = "USD";
const PRODUCT_SORT_OPTIONS = [
  "newest",
  "featured",
  "price_asc",
  "price_desc",
  "name_asc",
  "name_desc",
] as const satisfies readonly ProductSort[];

export interface ShopQuery {
  page: number;
  search: string;
  category: string;
  storeId: string;
  sort: ProductSort;
}

function getSingleParam(
  params: Pick<URLSearchParams, "getAll">,
  key: string
): string | null {
  const values = params.getAll(key);
  return values.length === 1 ? values[0] ?? null : null;
}

function parsePage(value: string | null): number {
  if (!value || !/^\d+$/.test(value)) return 1;
  const page = Number(value);
  return Number.isSafeInteger(page) && page >= 1 && page <= 1_000_000
    ? page
    : 1;
}

function isObjectId(value: string): boolean {
  return /^[0-9a-fA-F]{24}$/.test(value);
}

function isProductSort(value: string | null): value is ProductSort {
  return value !== null && (PRODUCT_SORT_OPTIONS as readonly string[]).includes(value);
}

export function parseShopQuery(params: Pick<URLSearchParams, "getAll">): ShopQuery {
  const search = getSingleParam(params, "search")?.trim() ?? "";
  const category =
    getSingleParam(params, "category")
      ?.trim()
      .replace(/\s+/g, " ")
      .toLowerCase() ?? "";
  const rawStoreId = getSingleParam(params, "storeId") ?? "";
  const rawSort = getSingleParam(params, "sort");

  return {
    page: parsePage(getSingleParam(params, "page")),
    search,
    category,
    storeId: isObjectId(rawStoreId) ? rawStoreId : "",
    sort: isProductSort(rawSort) ? rawSort : "newest",
  };
}

export function buildShopQueryString(query: ShopQuery): string {
  const params = new URLSearchParams();
  if (query.search) params.set("search", query.search);
  if (query.category) params.set("category", query.category);
  if (query.storeId) params.set("storeId", query.storeId);
  if (query.sort !== "newest") params.set("sort", query.sort);
  if (query.page > 1) params.set("page", String(query.page));
  return params.toString();
}

export function buildProductListQuery(query: ShopQuery): ProductListQuery {
  return {
    page: query.page,
    limit: SHOP_PAGE_SIZE,
    search: query.search || undefined,
    category: query.category || undefined,
    storeId: query.storeId || undefined,
    sort: query.sort,
  };
}

export function updateShopQuery(
  query: ShopQuery,
  changes: Partial<ShopQuery>
): ShopQuery {
  return { ...query, ...changes, page: 1 };
}

export function getCategoryOptions(products: readonly Product[]): string[] {
  return [...new Set(products.map((product) => product.category).filter(Boolean))]
    .sort((left, right) => left.localeCompare(right));
}

export function formatCategory(category: string): string {
  return category.replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export function mapStoresById(
  stores: readonly Store[]
): ReadonlyMap<string, Store> {
  return new Map(stores.map((store) => [store.id, store]));
}

export function getProductPrice(product: Product): number {
  return product.discountPrice !== null &&
    product.discountPrice >= 0 &&
    product.discountPrice < product.price
    ? product.discountPrice
    : product.price;
}

export function formatProductPrice(price: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: CATALOG_CURRENCY,
  }).format(price);
}

export function getNextProductPage(
  pagination: Pagination
): number | null {
  return pagination.hasNextPage ? pagination.page + 1 : null;
}

export function getPreviousProductPage(
  pagination: Pagination
): number | null {
  return pagination.hasPreviousPage ? pagination.page - 1 : null;
}

export function getCartMutationErrorMessage(error: unknown): string {
  if (!(error instanceof Error)) {
    return "We couldn't update your basket. Please try again.";
  }

  if (error.name === "ApiRequestError") {
    const status =
      "status" in error && typeof error.status === "number"
        ? error.status
        : undefined;
    if (status === 401 || status === 403) {
      return "Sign in with a customer account to add products to your basket.";
    }
    if (status === 409 && /one store at a time/i.test(error.message)) {
      return "Your basket contains items from another store. Remove those items before adding this product.";
    }
    return error.message;
  }

  return "We couldn't update your basket. Please try again.";
}
