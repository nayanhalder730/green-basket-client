"use client";

import { useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Search, SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ProductCard } from "@/components/storefront/ProductCard";
import { productApi, storeApi } from "@/lib/api";
import {
  buildProductListQuery,
  buildShopQueryString,
  formatCategory,
  getCategoryOptions,
  getNextProductPage,
  getPreviousProductPage,
  mapStoresById,
  SHOP_PAGE_SIZE,
  type ShopQuery,
  updateShopQuery,
} from "@/lib/catalog-utils";
import type { ProductListData } from "@/lib/product-types";
import type { Store } from "@/lib/store-types";

type ProductState =
  | { key: string; status: "ready"; data: ProductListData }
  | { key: string; status: "error"; message: string }
  | { key: string; status: "loading" };

type StoreState =
  | { status: "ready"; stores: Store[] }
  | { status: "error"; message: string }
  | { status: "loading" };

const SORT_LABELS = [
  ["newest", "Newest arrivals"],
  ["featured", "Featured"],
  ["price_asc", "Price: low to high"],
  ["price_desc", "Price: high to low"],
  ["name_asc", "Name: A to Z"],
  ["name_desc", "Name: Z to A"],
] as const;

export function ShopExperience({ query }: { query: ShopQuery }) {
  const router = useRouter();
  const [searchDraft, setSearchDraft] = useState(query.search);
  const [retry, setRetry] = useState(0);
  const [storeRetry, setStoreRetry] = useState(0);
  const [productState, setProductState] = useState<ProductState>({
    key: "",
    status: "loading",
  });
  const [storeState, setStoreState] = useState<StoreState>({
    status: "loading",
  });

  const apiQuery = useMemo(() => buildProductListQuery(query), [query]);
  const requestKey = JSON.stringify(apiQuery);

  useEffect(() => {
    const controller = new AbortController();
    void productApi
      .list(apiQuery, controller.signal)
      .then((data) => {
        setProductState({ key: requestKey, status: "ready", data });
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setProductState({
          key: requestKey,
          status: "error",
          message:
            error instanceof Error
              ? error.message
              : "The product list could not be loaded.",
        });
      });
    return () => controller.abort();
  }, [apiQuery, requestKey, retry]);

  useEffect(() => {
    const controller = new AbortController();
    void storeApi
      .list(controller.signal)
      .then(({ stores }) => setStoreState({ status: "ready", stores }))
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setStoreState({
          status: "error",
          message:
            error instanceof Error
              ? error.message
              : "Store information could not be loaded.",
        });
      });
    return () => controller.abort();
  }, [storeRetry]);

  const result =
    productState.key === requestKey ? productState : { status: "loading" as const };
  const products = result.status === "ready" ? result.data.products : [];
  const pagination = result.status === "ready" ? result.data.pagination : null;
  const categoryOptions = getCategoryOptions(products);
  if (query.category && !categoryOptions.includes(query.category)) {
    categoryOptions.push(query.category);
    categoryOptions.sort((left, right) => left.localeCompare(right));
  }
  const stores = storeState.status === "ready" ? storeState.stores : [];
  const storesById = mapStoresById(stores);
  const hasFilters = Boolean(
    query.search || query.category || query.storeId || query.sort !== "newest"
  );

  function updateQuery(next: ShopQuery) {
    const search = buildShopQueryString(next);
    router.replace(`/shop${search ? `?${search}` : ""}`, { scroll: false });
  }

  function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    updateQuery({
      ...query,
      search: searchDraft.trim().slice(0, 100),
      page: 1,
    });
  }

  function clearFilters() {
    setSearchDraft("");
    updateQuery({
      page: 1,
      search: "",
      category: "",
      storeId: "",
      sort: "newest",
    });
  }

  function setFilter(filter: Partial<ShopQuery>) {
    updateQuery(updateShopQuery(query, filter));
  }

  const categoriesPartial = products.length > 0;
  const storeFilterError =
    storeState.status === "error" ? storeState.message : null;

  return (
    <div className="mx-auto max-w-[1440px] px-5 pb-20 pt-8 sm:px-8 sm:pt-12 lg:px-12">
      <section
        aria-labelledby="shop-title"
        className="relative mb-12 grid overflow-hidden border-b border-[#d9dfd4] pb-10 lg:mb-14 lg:grid-cols-[1.3fr_0.7fr] lg:items-end lg:gap-12 lg:pb-14"
      >
        <div className="max-w-3xl py-3">
          <p className="mb-5 flex items-center gap-2 text-[0.68rem] font-semibold tracking-[0.2em] text-[#66805d] uppercase">
            <span className="h-px w-8 bg-[#8b9c7b]" />
            The GreenBasket market
          </p>
          <h1
            id="shop-title"
            className="max-w-3xl font-serif text-[clamp(3.25rem,7vw,6.4rem)] leading-[0.95] tracking-[-0.055em] text-[#1b3c2a]"
          >
            Good things
            <br />
            for the <em className="font-normal text-[#718460]">everyday.</em>
          </h1>
          <p className="mt-6 max-w-xl text-sm leading-7 text-[#596a5d] sm:text-base">
            Browse the products currently listed by GreenBasket stores. Search
            the catalogue, find a store, and choose what belongs at your table.
          </p>
        </div>
        <div className="mt-9 flex items-end justify-between border-l border-[#b9c7b2] pl-5 lg:mt-0 lg:pb-1">
          <div className="max-w-[17rem]">
            <p className="font-serif text-2xl leading-tight text-[#314b37]">
              A considered shop for your weekly table.
            </p>
            <p className="mt-3 text-xs leading-5 text-[#71806e]">
              Every listing and price is drawn from the live store catalogue.
            </p>
          </div>
          <span className="hidden font-serif text-[5rem] leading-none text-[#d4ddce] sm:block">
            01
          </span>
        </div>
      </section>

      <section aria-label="Product catalogue">
        <div className="mb-6 flex flex-col gap-5 border-b border-[#d9dfd4] pb-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="mb-2 text-[0.66rem] font-semibold tracking-[0.18em] text-[#798675] uppercase">
                Browse the catalogue
              </p>
              <h2 className="font-serif text-3xl tracking-[-0.03em] text-[#203b2b]">
                The market edit
              </h2>
            </div>
            {pagination ? (
              <p className="text-sm text-[#68766a]" aria-live="polite">
                {pagination.total} {pagination.total === 1 ? "product" : "products"}
                {pagination.totalPages > 0 ? (
                  <span>
                    {" "}
                    · Page {pagination.page} of {pagination.totalPages}
                  </span>
                ) : null}
              </p>
            ) : null}
          </div>

          <form
            onSubmit={handleSearch}
            role="search"
            className="grid gap-3 lg:grid-cols-[minmax(250px,1.7fr)_repeat(3,minmax(150px,1fr))_auto]"
          >
            <label className="relative block">
              <span className="sr-only">Search products</span>
              <Search
                aria-hidden="true"
                className="absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-[#788676]"
              />
              <Input
                type="search"
                name="search"
                maxLength={100}
                value={searchDraft}
                onChange={(event) => setSearchDraft(event.target.value)}
                placeholder="Search the catalogue"
                className="h-11 rounded-sm border-[#cfd7cb] bg-[#fbfaf6] pl-10 text-sm text-[#233b2d] placeholder:text-[#829083] focus-visible:ring-[#698664]/40"
              />
            </label>

            <label className="grid gap-1">
              <span className="text-[0.65rem] font-semibold tracking-[0.12em] text-[#758273] uppercase">
                Category
              </span>
              <select
                value={query.category}
                onChange={(event) => setFilter({ category: event.target.value })}
                className="h-10 w-full min-w-0 rounded-sm border border-[#cfd7cb] bg-[#fbfaf6] px-3 text-sm text-[#283f2e] outline-none focus-visible:ring-2 focus-visible:ring-[#698664]/50"
                aria-label="Filter by category"
              >
                <option value="">All categories</option>
                {categoryOptions.map((category) => (
                  <option value={category} key={category}>
                    {formatCategory(category)}
                  </option>
                ))}
              </select>
            </label>

            <label className="grid gap-1">
              <span className="text-[0.65rem] font-semibold tracking-[0.12em] text-[#758273] uppercase">
                Store
              </span>
              <select
                value={query.storeId}
                onChange={(event) => setFilter({ storeId: event.target.value })}
                disabled={storeState.status === "loading" || Boolean(storeFilterError)}
                className="h-10 w-full min-w-0 rounded-sm border border-[#cfd7cb] bg-[#fbfaf6] px-3 text-sm text-[#283f2e] outline-none focus-visible:ring-2 focus-visible:ring-[#698664]/50 disabled:cursor-not-allowed disabled:opacity-60"
                aria-label="Filter by store"
              >
                <option value="">All stores</option>
                {query.storeId &&
                !stores.some((store) => store.id === query.storeId) ? (
                  <option value={query.storeId}>Selected store</option>
                ) : null}
                {stores.map((store) => (
                  <option value={store.id} key={store.id}>
                    {store.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="grid gap-1">
              <span className="text-[0.65rem] font-semibold tracking-[0.12em] text-[#758273] uppercase">
                Sort by
              </span>
              <select
                value={query.sort}
                onChange={(event) =>
                  setFilter({
                    sort: event.target.value as ShopQuery["sort"],
                  })
                }
                className="h-10 w-full min-w-0 rounded-sm border border-[#cfd7cb] bg-[#fbfaf6] px-3 text-sm text-[#283f2e] outline-none focus-visible:ring-2 focus-visible:ring-[#698664]/50"
                aria-label="Sort products"
              >
                {SORT_LABELS.map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>

            <div className="flex items-end gap-2">
              <Button
                type="submit"
                className="h-10 flex-1 rounded-sm bg-[#1d4934] px-4 text-white hover:bg-[#153a29] lg:flex-none"
              >
                Search
              </Button>
              {hasFilters ? (
                <Button
                  type="button"
                  variant="outline"
                  onClick={clearFilters}
                  className="h-10 rounded-sm border-[#cfd7cb] bg-transparent px-3 text-[#42574a] hover:bg-[#e9eee4]"
                >
                  Clear
                </Button>
              ) : null}
            </div>
          </form>

          <p className="flex flex-wrap items-center gap-1.5 text-xs text-[#788676]">
            <SlidersHorizontal aria-hidden="true" className="size-3.5" />
            {categoriesPartial
              ? "Category options reflect products on this page and may not be exhaustive."
              : "Category options appear as products are available in the catalogue."}
            {storeFilterError ? (
              <>
                <span className="ml-1 text-[#935640]" role="status">
                  Store filters are unavailable: {storeFilterError}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setStoreState({ status: "loading" });
                    setStoreRetry((count) => count + 1);
                  }}
                  className="font-semibold text-[#31573d] underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#47724f]"
                >
                  Retry store information
                </button>
              </>
            ) : null}
          </p>
        </div>

        {result.status === "loading" ? (
          <ProductGridSkeleton />
        ) : result.status === "error" ? (
          <div
            role="alert"
            className="my-10 border border-[#dec7ba] bg-[#fff9f4] px-6 py-10 text-center"
          >
            <p className="font-serif text-2xl text-[#49372d]">
              The market is taking a moment.
            </p>
            <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-[#786557]">
              {result.message}
            </p>
            <Button
              type="button"
              onClick={() => setRetry((count) => count + 1)}
              className="mt-5 rounded-sm bg-[#1d4934] text-white hover:bg-[#153a29]"
            >
              Try again
            </Button>
          </div>
        ) : result.data.products.length === 0 ? (
          <div className="my-10 border-y border-[#d9dfd4] px-5 py-16 text-center sm:py-20">
            <p className="mb-3 text-[0.66rem] font-semibold tracking-[0.17em] text-[#788676] uppercase">
              {hasFilters ? "A quiet corner of the market" : "Catalogue update"}
            </p>
            <h3 className="font-serif text-3xl tracking-[-0.03em] text-[#203b2b]">
              {hasFilters ? "No products match just now." : "No products to show yet."}
            </h3>
            <p className="mx-auto mt-3 max-w-lg text-sm leading-6 text-[#68766a]">
              {hasFilters
                ? "Try a different search or clear the filters to browse the full catalogue."
                : "Products will appear here when they are available in the GreenBasket catalogue."}
            </p>
            {hasFilters ? (
              <Button
                type="button"
                variant="outline"
                onClick={clearFilters}
                className="mt-6 rounded-sm border-[#bfcbbb] bg-transparent text-[#234632]"
              >
                Clear filters
              </Button>
            ) : null}
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 sm:gap-x-6 lg:grid-cols-4 lg:gap-x-7 lg:gap-y-10">
              {result.data.products.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  store={
                    product.storeId
                      ? storesById.get(product.storeId)
                      : undefined
                  }
                  storeUnavailable={storeState.status === "error"}
                />
              ))}
            </div>
            {pagination ? (
              <nav
                aria-label="Product pages"
                className="mt-12 flex flex-wrap items-center justify-between gap-4 border-t border-[#d9dfd4] pt-5"
              >
                <p className="text-sm text-[#68766a]">
                  Showing page {pagination.page}
                  {pagination.totalPages > 0
                    ? ` of ${pagination.totalPages}`
                    : ""}
                </p>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    disabled={getPreviousProductPage(pagination) === null}
                    onClick={() => {
                      const page = getPreviousProductPage(pagination);
                      if (page !== null) updateQuery({ ...query, page });
                    }}
                    className="min-h-10 rounded-sm border-[#cfd7cb] bg-transparent text-[#2d4b36]"
                  >
                    <ArrowLeft aria-hidden="true" />
                    Previous
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={getNextProductPage(pagination) === null}
                    onClick={() => {
                      const page = getNextProductPage(pagination);
                      if (page !== null) updateQuery({ ...query, page });
                    }}
                    className="min-h-10 rounded-sm border-[#cfd7cb] bg-transparent text-[#2d4b36]"
                  >
                    Next
                    <ArrowRight aria-hidden="true" />
                  </Button>
                </div>
              </nav>
            ) : null}
          </>
        )}
      </section>
    </div>
  );
}

function ProductGridSkeleton() {
  return (
    <div
      className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 sm:gap-x-6 lg:grid-cols-4 lg:gap-x-7"
      aria-label="Loading products"
      aria-busy="true"
    >
      {Array.from({ length: SHOP_PAGE_SIZE }, (_, index) => (
        <div className="min-w-0" key={index}>
          <div className="aspect-[4/4.65] animate-pulse bg-[#e6e8dd]" />
          <div className="mt-4 h-3 w-1/3 animate-pulse bg-[#e0e4db]" />
          <div className="mt-3 h-6 w-4/5 animate-pulse bg-[#e0e4db]" />
          <div className="mt-3 h-4 w-2/3 animate-pulse bg-[#e0e4db]" />
        </div>
      ))}
      <span className="sr-only">Loading the live product catalogue.</span>
    </div>
  );
}
