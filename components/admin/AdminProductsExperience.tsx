"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { FormEvent, ReactNode } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Package,
  Plus,
  RefreshCw,
  Search,
  Star,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AdminProductStatusActions } from "@/components/admin/AdminProductStatusActions";
import { ProductImage } from "@/components/storefront/ProductImage";
import { adminApi } from "@/lib/api";
import { formatCategory, formatProductPrice } from "@/lib/catalog-utils";
import {
  ADMIN_PRODUCT_PAGE_SIZE,
  ADMIN_PRODUCT_SORT_OPTIONS,
  INITIAL_ADMIN_PRODUCT_FILTERS,
  buildAdminProductListQuery,
  getAdminProductCategories,
  hasActiveAdminProductFilters,
} from "@/lib/admin-product-utils";
import type {
  AdminProductFeaturedFilter,
  AdminProductFilterValues,
  AdminProductStatusFilter,
} from "@/lib/admin-product-utils";
import type {
  AdminProduct,
  AdminProductListData,
  AdminStore,
} from "@/lib/admin-types";
import type { ProductSort } from "@/lib/product-types";

type ProductListState =
  | { key: string; kind: "loading" }
  | { key: string; kind: "error"; message: string }
  | { key: string; kind: "ready"; data: AdminProductListData };

type StoreOptionsState =
  | { kind: "loading" }
  | { kind: "error"; message: string }
  | { kind: "ready"; stores: AdminStore[] };

const SORT_LABELS: Record<ProductSort, string> = {
  newest: "Newest first",
  featured: "Featured first",
  price_asc: "Price low to high",
  price_desc: "Price high to low",
  name_asc: "Name A to Z",
  name_desc: "Name Z to A",
};

function getErrorMessage(error: unknown): string {
  return error instanceof Error && error.message
    ? error.message
    : "Products could not be loaded. Please try again.";
}

function LoadingProducts() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="space-y-4 border-y border-[#d9dfd4] py-6"
    >
      <span className="sr-only">Loading Products</span>
      {[0, 1, 2].map((row) => (
        <div
          key={row}
          className="h-20 rounded-sm bg-[#e9ece3] motion-safe:animate-pulse motion-reduce:animate-none"
        />
      ))}
    </div>
  );
}

export function AdminProductsExperience() {
  const [page, setPage] = useState(1);
  const [retry, setRetry] = useState(0);
  const [storeRetry, setStoreRetry] = useState(0);
  const [draft, setDraft] = useState<AdminProductFilterValues>(
    INITIAL_ADMIN_PRODUCT_FILTERS
  );
  const [appliedFilters, setAppliedFilters] =
    useState<AdminProductFilterValues>(INITIAL_ADMIN_PRODUCT_FILTERS);
  const [categorySuggestions, setCategorySuggestions] = useState<string[]>([]);
  const requestKey = `${page}:${retry}:${JSON.stringify(appliedFilters)}`;
  const [list, setList] = useState<ProductListState>({
    key: "",
    kind: "loading",
  });
  const [storeOptions, setStoreOptions] = useState<StoreOptionsState>({
    kind: "loading",
  });

  useEffect(() => {
    const controller = new AbortController();
    void adminApi
      .getProducts(
        buildAdminProductListQuery(
          appliedFilters,
          page,
          ADMIN_PRODUCT_PAGE_SIZE
        ),
        controller.signal
      )
      .then((data) => {
        if (!controller.signal.aborted) {
          setList({ key: requestKey, kind: "ready", data });
          setCategorySuggestions((current) =>
            getAdminProductCategories([
              ...current.map((category) => ({ category })),
              ...data.products,
            ])
          );
        }
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setList({
            key: requestKey,
            kind: "error",
            message: getErrorMessage(error),
          });
        }
      });

    return () => controller.abort();
  }, [appliedFilters, page, requestKey]);

  useEffect(() => {
    const controller = new AbortController();
    void adminApi
      .getStoresAcrossPages(controller.signal)
      .then((stores) => {
        if (!controller.signal.aborted) {
          setStoreOptions({ kind: "ready", stores });
        }
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setStoreOptions({
            kind: "error",
            message: getErrorMessage(error),
          });
        }
      });

    return () => controller.abort();
  }, [storeRetry]);

  const visible =
    list.key === requestKey
      ? list
      : { key: requestKey, kind: "loading" as const };
  const data = visible.kind === "ready" ? visible.data : null;
  const hasFilters = hasActiveAdminProductFilters(appliedFilters);
  const isEmptyPage = data?.products.length === 0 && data.pagination.total > 0;
  const pageDescription = data
    ? `Page ${data.pagination.totalPages === 0 ? 0 : data.pagination.page} of ${data.pagination.totalPages}`
    : `Page ${page}`;
  const stores =
    storeOptions.kind === "ready" ? storeOptions.stores : [];
  const draftStoreUnavailable =
    Boolean(draft.storeId) && !stores.some((store) => store.id === draft.storeId);

  function applyFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAppliedFilters({
      search: draft.search.trim(),
      category: draft.category.trim(),
      storeId: draft.storeId,
      status: draft.status,
      featured: draft.featured,
      sort: draft.sort,
    });
    setPage(1);
  }

  function resetFilters() {
    setDraft(INITIAL_ADMIN_PRODUCT_FILTERS);
    setAppliedFilters(INITIAL_ADMIN_PRODUCT_FILTERS);
    setPage(1);
  }

  function updateDraft<K extends keyof AdminProductFilterValues>(
    field: K,
    value: AdminProductFilterValues[K]
  ) {
    setDraft((current) => ({ ...current, [field]: value }));
  }

  function refreshProducts() {
    setRetry((value) => value + 1);
  }

  return (
    <main className="flex-1 bg-[#faf9f4] text-[#243c2e]">
      <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 sm:py-11">
        <header className="mb-8 flex flex-col justify-between gap-5 border-b border-[#d9dfd4] pb-7 sm:flex-row sm:items-end">
          <div>
            <p className="mb-2 text-[0.68rem] font-semibold tracking-[0.18em] text-[#748172] uppercase">
              GreenBasket / marketplace / catalogue
            </p>
            <h1 className="font-serif text-4xl tracking-[-0.04em] text-[#1e3e2d] sm:text-5xl">
              Products
            </h1>
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#67766a]">
              Manage every Product across GreenBasket Stores, from catalogue
              details and stock to featured placement.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={refreshProducts}
              disabled={visible.kind === "loading"}
              className="h-10 gap-2 border-[#cbd4c8] bg-[#faf9f4] text-[#244b36] hover:bg-[#f0f1e9]"
            >
              <RefreshCw aria-hidden="true" className="size-4" />
              Refresh
            </Button>
            <Link
              href="/dashboard/admin/products/new"
              className="inline-flex min-h-10 items-center gap-2 bg-[#244b36] px-4 text-sm font-medium text-white transition-colors hover:bg-[#173c2a] motion-reduce:transition-none"
            >
              <Plus aria-hidden="true" className="size-4" />
              Create Product
            </Link>
          </div>
        </header>

        <form
          onSubmit={applyFilters}
          aria-label="Product filters"
          className="mb-6 border-y border-[#d9dfd4] bg-white/50 px-4 py-5 sm:px-5"
        >
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <label className="space-y-2">
              <span className="text-xs font-medium text-[#526657]">
                Search Products
              </span>
              <span className="relative block">
                <Search
                  aria-hidden="true"
                  className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[#839083]"
                />
                <Input
                  value={draft.search}
                  maxLength={100}
                  onChange={(event) =>
                    updateDraft("search", event.target.value)
                  }
                  placeholder="Name, brand, or description"
                  className="h-10 border-[#d9dfd4] bg-[#faf9f4] pl-9"
                />
              </span>
            </label>

            <label className="space-y-2">
              <span className="text-xs font-medium text-[#526657]">
                Category
              </span>
              <Input
                list="admin-product-category-suggestions"
                value={draft.category}
                maxLength={60}
                onChange={(event) =>
                  updateDraft("category", event.target.value)
                }
                placeholder="e.g. fresh produce"
                className="h-10 border-[#d9dfd4] bg-[#faf9f4]"
              />
              <datalist id="admin-product-category-suggestions">
                {categorySuggestions.map((category) => (
                  <option key={category} value={category} />
                ))}
              </datalist>
            </label>

            <FilterSelect
              id="admin-product-store-filter"
              label="Store"
              value={draft.storeId}
              disabled={storeOptions.kind !== "ready"}
              onChange={(value) => updateDraft("storeId", value)}
            >
              <option value="">
                {storeOptions.kind === "loading"
                  ? "Loading Stores"
                  : "All Stores"}
              </option>
              {draftStoreUnavailable ? (
                <option value={draft.storeId}>Selected Store</option>
              ) : null}
              {storeOptions.kind === "ready"
                ? storeOptions.stores.map((store) => (
                    <option key={store.id} value={store.id}>
                      {store.name}
                      {!store.isActive ? " (inactive)" : ""}
                    </option>
                  ))
                : null}
            </FilterSelect>

            <FilterSelect
              id="admin-product-status-filter"
              label="Product status"
              value={draft.status}
              onChange={(value) =>
                updateDraft("status", value as AdminProductStatusFilter)
              }
            >
              <option value="all">All Products</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </FilterSelect>

            <FilterSelect
              id="admin-product-featured-filter"
              label="Featured"
              value={draft.featured}
              onChange={(value) =>
                updateDraft("featured", value as AdminProductFeaturedFilter)
              }
            >
              <option value="all">All Products</option>
              <option value="featured">Featured only</option>
              <option value="not_featured">Not featured</option>
            </FilterSelect>

            <FilterSelect
              id="admin-product-sort"
              label="Sort by"
              value={draft.sort}
              onChange={(value) => updateDraft("sort", value as ProductSort)}
            >
              {ADMIN_PRODUCT_SORT_OPTIONS.map((sort) => (
                <option key={sort} value={sort}>
                  {SORT_LABELS[sort]}
                </option>
              ))}
            </FilterSelect>
          </div>

          <p className="mt-3 text-xs leading-5 text-[#788377]">
            Search uses MongoDB indexed full-text search across Product name,
            brand, and description. It is not arbitrary substring matching.
            Category suggestions come from Products already retrieved in this
            session.
          </p>

          {storeOptions.kind === "error" ? (
            <p
              role="alert"
              className="mt-3 flex flex-wrap items-center gap-2 text-sm text-[#843e32]"
            >
              Store filters are unavailable. {storeOptions.message}
              <Button
                type="button"
                variant="link"
                onClick={() => {
                  setStoreOptions({ kind: "loading" });
                  setStoreRetry((value) => value + 1);
                }}
                className="h-auto p-0 text-[#843e32]"
              >
                Retry Store list
              </Button>
            </p>
          ) : null}

          <div className="mt-4 flex flex-wrap justify-end gap-2 border-t border-[#e2e6dd] pt-4">
            {hasFilters ? (
              <Button
                type="button"
                variant="outline"
                onClick={resetFilters}
                className="border-[#cbd4c8] bg-[#faf9f4] text-[#526657]"
              >
                Clear filters
              </Button>
            ) : null}
            <Button
              type="submit"
              className="gap-2 bg-[#244b36] text-white hover:bg-[#173c2a]"
            >
              Apply filters
            </Button>
          </div>
        </form>

        {data ? (
          <p className="mb-3 text-sm text-[#718071]" aria-live="polite">
            {data.pagination.total.toLocaleString("en-US")}{" "}
            {data.pagination.total === 1 ? "Product" : "Products"}
          </p>
        ) : null}

        {visible.kind === "loading" ? (
          <LoadingProducts />
        ) : visible.kind === "error" ? (
          <div
            role="alert"
            className="flex flex-col items-start gap-4 border-l-2 border-[#a64d3d] bg-[#fbf0eb] px-5 py-4 text-sm text-[#843e32] sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="flex items-start gap-3">
              <AlertTriangle
                aria-hidden="true"
                className="mt-0.5 size-4 shrink-0"
              />
              <div>
                <p className="font-semibold">Products could not be loaded.</p>
                <p className="mt-1">{visible.message}</p>
              </div>
            </div>
            <Button
              type="button"
              variant="outline"
              onClick={refreshProducts}
              className="border-[#d7b7ae] bg-transparent"
            >
              Try again
            </Button>
          </div>
        ) : data?.pagination.total === 0 ? (
          <section className="border-y border-[#d9dfd4] py-14 text-center">
            <Package
              aria-hidden="true"
              className="mx-auto size-8 text-[#7c8b7c]"
            />
            <h2 className="mt-4 font-serif text-2xl text-[#304b39]">
              {hasFilters
                ? "No Products match these filters"
                : "No Products yet"}
            </h2>
            <p className="mt-2 text-sm text-[#718071]">
              {hasFilters
                ? "Adjust the search or filters to see more results."
                : "Create a Product for an active Store when its catalogue details are ready."}
            </p>
            {hasFilters ? (
              <Button
                type="button"
                variant="outline"
                onClick={resetFilters}
                className="mt-5 border-[#cbd4c8] bg-[#faf9f4] text-[#315b42]"
              >
                Clear filters
              </Button>
            ) : (
              <Link
                href="/dashboard/admin/products/new"
                className="mt-5 inline-flex min-h-10 items-center gap-2 bg-[#244b36] px-4 text-sm font-medium text-white hover:bg-[#173c2a]"
              >
                <Plus aria-hidden="true" className="size-4" />
                Create Product
              </Link>
            )}
          </section>
        ) : isEmptyPage ? (
          <div className="border-y border-[#d9dfd4] px-5 py-8 text-center text-sm text-[#718071]">
            This page no longer has Products. Return to the first page to
            refresh the current results.
            <div>
              <Button
                type="button"
                variant="link"
                onClick={() => {
                  setPage(1);
                  refreshProducts();
                }}
                className="mt-2 text-[#315b42]"
              >
                Return to page one
              </Button>
            </div>
          </div>
        ) : data ? (
          <>
            <div className="hidden border-y border-[#d9dfd4] md:block">
              <table className="w-full border-collapse text-left">
                <thead className="bg-[#f2f2ea] text-[0.66rem] font-semibold tracking-[0.12em] text-[#748172] uppercase">
                  <tr>
                    <th scope="col" className="px-4 py-3">Product</th>
                    <th scope="col" className="px-4 py-3">Store</th>
                    <th scope="col" className="px-4 py-3">Price &amp; stock</th>
                    <th scope="col" className="px-4 py-3">Status</th>
                    <th scope="col" className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#e2e6dd]">
                  {data.products.map((product) => (
                    <ProductTableRow
                      key={product.id}
                      product={product}
                      onChanged={refreshProducts}
                    />
                  ))}
                </tbody>
              </table>
            </div>
            <div className="divide-y divide-[#e2e6dd] border-y border-[#d9dfd4] md:hidden">
              {data.products.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  onChanged={refreshProducts}
                />
              ))}
            </div>
            <nav
              aria-label="Product pages"
              className="mt-5 flex items-center justify-between gap-3"
            >
              <Button
                type="button"
                variant="outline"
                disabled={!data.pagination.hasPreviousPage}
                onClick={() => setPage(data.pagination.page - 1)}
                className="gap-2 border-[#cbd4c8] bg-[#faf9f4] text-[#315b42] hover:bg-[#edf1e9]"
              >
                <ArrowLeft aria-hidden="true" className="size-4" />
                Previous
              </Button>
              <span className="text-xs tabular-nums text-[#718071] sm:text-sm">
                {pageDescription}
              </span>
              <Button
                type="button"
                variant="outline"
                disabled={!data.pagination.hasNextPage}
                onClick={() => setPage(data.pagination.page + 1)}
                className="gap-2 border-[#cbd4c8] bg-[#faf9f4] text-[#315b42] hover:bg-[#edf1e9]"
              >
                Next
                <ArrowRight aria-hidden="true" className="size-4" />
              </Button>
            </nav>
          </>
        ) : null}
      </div>
    </main>
  );
}

function FilterSelect({
  id,
  label,
  value,
  disabled,
  onChange,
  children,
}: {
  id: string;
  label: string;
  value: string;
  disabled?: boolean;
  onChange: (value: string) => void;
  children: ReactNode;
}) {
  return (
    <label className="space-y-2">
      <span className="text-xs font-medium text-[#526657]">{label}</span>
      <select
        id={id}
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
        className="h-10 w-full rounded-lg border border-[#d9dfd4] bg-[#faf9f4] px-3 text-sm text-[#304b39] outline-none focus-visible:ring-3 focus-visible:ring-[#47724f]/30 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {children}
      </select>
    </label>
  );
}

function ProductStatusBadges({ product }: { product: AdminProduct }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Badge
        className={
          product.isActive
            ? "border-[#cbd9c8] bg-[#eaf1e8] text-[#315c3d]"
            : "border-[#e7d8bd] bg-[#f7f0e3] text-[#785b31]"
        }
      >
        {product.isActive ? "Active" : "Inactive"}
      </Badge>
      {product.isFeatured ? (
        <Badge className="gap-1 border-[#d6c9a5] bg-[#f7f0e3] text-[#785b31]">
          <Star aria-hidden="true" className="size-3" />
          Featured
        </Badge>
      ) : null}
    </div>
  );
}

function ProductStoreCell({ product }: { product: AdminProduct }) {
  if (product.store) {
    return (
      <div className="min-w-0">
        <Link
          href={`/dashboard/admin/stores/${encodeURIComponent(product.store.id)}`}
          className="font-medium text-[#315b42] underline-offset-4 hover:underline"
        >
          {product.store.name}
        </Link>
        <p className="mt-1 break-all text-xs text-[#788377]">
          {product.store.slug}
        </p>
        {!product.store.isActive ? (
          <Badge className="mt-2 border-[#e7d8bd] bg-[#f7f0e3] text-[#785b31]">
            Store inactive
          </Badge>
        ) : null}
      </div>
    );
  }

  if (product.storeId) {
    return (
      <div className="min-w-0">
        <p className="text-sm text-[#68766a]">Store details unavailable</p>
        <p className="mt-1 break-all text-xs text-[#788377]">
          {product.storeId}
        </p>
      </div>
    );
  }

  return <span className="text-sm text-[#718071]">No Store assigned</span>;
}

function ProductPriceStock({ product }: { product: AdminProduct }) {
  const hasDiscount = product.discountPrice !== null;
  return (
    <div className="min-w-32">
      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
        <span className="font-serif text-lg text-[#1e3e2d]">
          {formatProductPrice(
            hasDiscount && product.discountPrice !== null
              ? product.discountPrice
              : product.price
          )}
        </span>
        {hasDiscount ? (
          <span className="text-xs text-[#8a9387] line-through">
            {formatProductPrice(product.price)}
          </span>
        ) : null}
      </div>
      <p
        className={`mt-1 text-xs ${
          product.stock === 0
            ? "font-semibold text-[#98493d]"
            : "text-[#68766a]"
        }`}
      >
        {product.stock === 0
          ? "Out of stock"
          : `${product.stock} in stock`}{" "}
        · {product.unit}
      </p>
    </div>
  );
}

function ProductActions({
  product,
  onChanged,
}: {
  product: AdminProduct;
  onChanged: () => void;
}) {
  return (
    <div className="flex flex-col items-start gap-2 md:items-end">
      <div className="flex flex-wrap items-center gap-1">
        <Link
          href={`/dashboard/admin/products/${encodeURIComponent(product.id)}`}
          className="inline-flex min-h-9 items-center rounded-md px-2 text-sm font-semibold text-[#315b42] transition-colors hover:bg-[#edf1e9] motion-reduce:transition-none"
        >
          Details
        </Link>
        <Link
          href={`/dashboard/admin/products/${encodeURIComponent(product.id)}/edit`}
          className="inline-flex min-h-9 items-center rounded-md px-2 text-sm font-semibold text-[#315b42] transition-colors hover:bg-[#edf1e9] motion-reduce:transition-none"
        >
          Edit
        </Link>
      </div>
      <AdminProductStatusActions
        product={product}
        onSaved={onChanged}
        compact
      />
    </div>
  );
}

function ProductIdentity({ product }: { product: AdminProduct }) {
  return (
    <div className="flex min-w-0 items-start gap-3">
      <Link
        href={`/dashboard/admin/products/${encodeURIComponent(product.id)}`}
        aria-label={`View ${product.name}`}
        className="group block shrink-0"
      >
        <ProductImage
          src={product.images[0]}
          alt={product.name}
          className="size-14 border border-[#d9dfd4]"
        />
      </Link>
      <div className="min-w-0">
        <Link
          href={`/dashboard/admin/products/${encodeURIComponent(product.id)}`}
          className="font-medium text-[#294633] underline-offset-4 hover:underline"
        >
          {product.name}
        </Link>
        <p className="mt-1 break-all text-xs text-[#788377]">
          {product.slug}
        </p>
        <p className="mt-1 text-xs text-[#68766a]">
          {formatCategory(product.category)}
          {product.brand ? ` · ${product.brand}` : ""}
        </p>
      </div>
    </div>
  );
}

function ProductTableRow({
  product,
  onChanged,
}: {
  product: AdminProduct;
  onChanged: () => void;
}) {
  return (
    <tr className="bg-[#fbfaf5] align-top">
      <th scope="row" className="max-w-80 px-4 py-4 font-normal">
        <ProductIdentity product={product} />
      </th>
      <td className="max-w-52 px-4 py-4">
        <ProductStoreCell product={product} />
      </td>
      <td className="px-4 py-4">
        <ProductPriceStock product={product} />
      </td>
      <td className="px-4 py-4">
        <ProductStatusBadges product={product} />
      </td>
      <td className="px-4 py-4">
        <div className="flex justify-end">
          <ProductActions product={product} onChanged={onChanged} />
        </div>
      </td>
    </tr>
  );
}

function ProductCard({
  product,
  onChanged,
}: {
  product: AdminProduct;
  onChanged: () => void;
}) {
  return (
    <article className="bg-[#fbfaf5] px-4 py-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <ProductIdentity product={product} />
        <ProductStatusBadges product={product} />
      </div>
      <div className="mt-4 grid gap-4 border-t border-[#e5e8df] pt-3 text-sm sm:grid-cols-2">
        <div>
          <p className="text-[0.64rem] font-semibold tracking-[0.12em] text-[#748172] uppercase">
            Store
          </p>
          <div className="mt-1">
            <ProductStoreCell product={product} />
          </div>
        </div>
        <div>
          <p className="text-[0.64rem] font-semibold tracking-[0.12em] text-[#748172] uppercase">
            Price &amp; stock
          </p>
          <div className="mt-1">
            <ProductPriceStock product={product} />
          </div>
        </div>
      </div>
      <div className="mt-3 border-t border-[#e5e8df] pt-3">
        <ProductActions product={product} onChanged={onChanged} />
      </div>
    </article>
  );
}
