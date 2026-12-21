"use client";

import { useEffect, useMemo, useState } from "react";
import type { ProductSort } from "@/lib/product-types";
import Link from "next/link";
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  LoaderCircle,
  Search,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { ProductImage } from "@/components/storefront/ProductImage";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { productApi } from "@/lib/api";
import type { Product, ProductListData } from "@/lib/product-types";
import {
  formatCategory,
  formatProductPrice,
  getProductPrice,
} from "@/lib/catalog-utils";
import { MANAGER_PRODUCT_LIST_PAGE_SIZE } from "@/lib/store-manager-utils";

type ProductListState =
  | { status: "loading"; key: string }
  | { status: "error"; key: string; message: string }
  | { status: "ready"; key: string; data: ProductListData };

const SORT_OPTIONS: readonly [ProductSort, string][] = [
  ["newest", "Newest"],
  ["featured", "Featured"],
  ["price_asc", "Price: low to high"],
  ["price_desc", "Price: high to low"],
  ["name_asc", "Name: A to Z"],
  ["name_desc", "Name: Z to A"],
];

export function StoreManagerProductsExperience() {
  const [page, setPage] = useState(1);
  const [searchDraft, setSearchDraft] = useState("");
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [sort, setSort] = useState<ProductSort>("newest");
  const [retry, setRetry] = useState(0);
  const [list, setList] = useState<ProductListState>({
    status: "loading",
    key: "",
  });
  const [deactivationProduct, setDeactivationProduct] =
    useState<Product | null>(null);
  const [deactivationError, setDeactivationError] = useState<string | null>(
    null
  );
  const [deactivatingId, setDeactivatingId] = useState<string | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearch(searchDraft.trim());
      setPage(1);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [searchDraft]);

  const query = useMemo(
    () => ({
      page,
      limit: MANAGER_PRODUCT_LIST_PAGE_SIZE,
      search: search || undefined,
      category: category.trim() || undefined,
      sort,
    }),
    [page, search, category, sort]
  );
  const requestKey = JSON.stringify({ query, retry });

  useEffect(() => {
    const controller = new AbortController();
    void productApi
      .getMyStoreProducts(query, controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) {
          setList({ status: "ready", key: requestKey, data });
        }
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setList({
          status: "error",
          key: requestKey,
          message:
            error instanceof Error
              ? error.message
              : "Products could not be loaded.",
        });
      });
    return () => controller.abort();
  }, [query, requestKey, retry]);

  const current =
    list.key === requestKey ? list : { status: "loading" as const, key: requestKey };
  const products = current.status === "ready" ? current.data.products : [];
  const pagination = current.status === "ready" ? current.data.pagination : null;

  async function deactivateProduct() {
    const product = deactivationProduct;
    if (!product || deactivatingId) return;

    setDeactivatingId(product.id);
    setDeactivationError(null);
    try {
      const { product: updatedProduct } = await productApi.deactivateProduct(
        product.id
      );
      setList((previous) =>
        previous.status === "ready" && previous.key === requestKey
          ? {
              ...previous,
              data: {
                ...previous.data,
                products: previous.data.products.map((item) =>
                  item.id === updatedProduct.id ? updatedProduct : item
                ),
              },
            }
          : previous
      );
      setDeactivationProduct(null);
      toast.success("Product deactivated. It remains in your store records.");
    } catch (error) {
      setDeactivationError(
        error instanceof Error
          ? error.message
          : "The product could not be deactivated."
      );
    } finally {
      setDeactivatingId(null);
    }
  }

  return (
    <main className="flex-1 bg-[#faf9f4] text-[#243c2e]">
      <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 sm:py-11">
        <header className="mb-8 flex flex-col justify-between gap-4 border-b border-[#d9dfd4] pb-7 sm:flex-row sm:items-end">
          <div>
            <p className="mb-2 text-[0.68rem] font-semibold tracking-[0.16em] text-[#748172] uppercase">
              Store manager / catalog
            </p>
            <h1 className="font-serif text-4xl tracking-[-0.04em] text-[#1e3e2d] sm:text-5xl">
              My products
            </h1>
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#67766a]">
              Keep your store assortment current, clear, and ready for
              customers.
            </p>
          </div>
          <Link
            href="/dashboard/store-manager/products/new"
            className="inline-flex min-h-10 items-center justify-center bg-[#244b36] px-4 text-sm font-medium text-white transition-colors hover:bg-[#173c2a] motion-reduce:transition-none"
          >
            Add a product
          </Link>
        </header>

        <section aria-label="Product filters" className="mb-5">
          <div className="grid gap-3 rounded-sm border-y border-[#d9dfd4] bg-white/50 px-4 py-4 sm:grid-cols-[minmax(13rem,1.4fr)_minmax(10rem,1fr)_minmax(12rem,1fr)] sm:items-end sm:px-5">
            <label className="space-y-2">
              <span className="text-xs font-medium text-[#526657]">
                Search products
              </span>
              <span className="relative block">
                <Search
                  aria-hidden="true"
                  className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[#839083]"
                />
                <Input
                  value={searchDraft}
                  maxLength={100}
                  onChange={(event) => setSearchDraft(event.target.value)}
                  placeholder="Name or keyword"
                  aria-label="Search products"
                  className="h-10 border-[#d9dfd4] bg-[#faf9f4] pl-9"
                />
              </span>
            </label>
            <label className="space-y-2">
              <span className="text-xs font-medium text-[#526657]">
                Category
              </span>
              <Input
                value={category}
                maxLength={60}
                onChange={(event) => {
                  setCategory(event.target.value);
                  setPage(1);
                }}
                placeholder="Filter by category"
                className="h-10 border-[#d9dfd4] bg-[#faf9f4]"
              />
            </label>
            <label className="space-y-2">
              <span className="text-xs font-medium text-[#526657]">
                Sort by
              </span>
              <select
                value={sort}
                onChange={(event) => {
                  setSort(event.target.value as ProductSort);
                  setPage(1);
                }}
                className="h-10 w-full rounded-lg border border-[#d9dfd4] bg-[#faf9f4] px-3 text-sm text-[#304b39] outline-none focus-visible:ring-3 focus-visible:ring-[#47724f]/30"
                aria-label="Sort products"
              >
                {SORT_OPTIONS.map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </section>

        {current.status === "loading" ? (
          <div
            role="status"
            aria-live="polite"
            className="flex min-h-52 items-center justify-center gap-3 border-y border-[#d9dfd4] text-sm text-[#67766a]"
          >
            <LoaderCircle className="size-5 motion-safe:animate-spin" aria-hidden="true" />
            Loading products…
          </div>
        ) : current.status === "error" ? (
          <div
            role="alert"
            className="flex items-start gap-3 border-l-2 border-[#a64d3d] bg-[#fbf0eb] px-5 py-4 text-sm text-[#843e32]"
          >
            <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <div className="flex-1">
              <p className="font-semibold">Products could not be loaded.</p>
              <p className="mt-1">{current.message}</p>
            </div>
            <Button
              type="button"
              variant="outline"
              onClick={() => setRetry((value) => value + 1)}
              className="border-[#d7b7ae] bg-transparent"
            >
              Retry
            </Button>
          </div>
        ) : products.length === 0 ? (
          <div className="border-y border-[#d9dfd4] py-14 text-center">
            <p className="font-serif text-2xl text-[#304b39]">
              {search || category ? "No matching products" : "Your catalog is ready"}
            </p>
            <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-[#718071]">
              {search || category
                ? "Adjust the search or category text to see more products."
                : "Add your first product to begin building your store assortment."}
            </p>
            {!search && !category ? (
              <Link
                href="/dashboard/store-manager/products/new"
                className="mt-5 inline-flex items-center text-sm font-semibold text-[#315c3d] underline-offset-4 hover:underline"
              >
                Create a product
              </Link>
            ) : null}
          </div>
        ) : (
          <>
            <div className="hidden border-y border-[#d9dfd4] md:block">
              <table className="w-full border-collapse text-left">
                <thead className="bg-[#f2f2ea] text-[0.66rem] font-semibold tracking-[0.12em] text-[#748172] uppercase">
                  <tr>
                    <th scope="col" className="px-4 py-3">Product</th>
                    <th scope="col" className="px-4 py-3">Price</th>
                    <th scope="col" className="px-4 py-3">Stock</th>
                    <th scope="col" className="px-4 py-3">State</th>
                    <th scope="col" className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#e2e6dd]">
                  {products.map((product) => (
                    <ProductTableRow
                      key={product.id}
                      product={product}
                      onDeactivate={() => {
                        setDeactivationProduct(product);
                        setDeactivationError(null);
                      }}
                    />
                  ))}
                </tbody>
              </table>
            </div>
            <div className="divide-y divide-[#d9dfd4] border-y border-[#d9dfd4] md:hidden">
              {products.map((product) => (
                <ProductMobileRow
                  key={product.id}
                  product={product}
                  onDeactivate={() => {
                    setDeactivationProduct(product);
                    setDeactivationError(null);
                  }}
                />
              ))}
            </div>
            {pagination ? (
              <div className="flex flex-wrap items-center justify-between gap-3 py-4 text-sm text-[#68766a]">
                <p>
                  Page {pagination.page} of {Math.max(pagination.totalPages, 1)}{" "}
                  <span className="text-[#8a9487]">· {pagination.total} products</span>
                </p>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    disabled={!pagination.hasPreviousPage}
                    onClick={() => setPage(pagination.page - 1)}
                    className="border-[#cbd4c8] bg-transparent"
                  >
                    <ChevronLeft aria-hidden="true" className="size-4" />
                    Previous
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={!pagination.hasNextPage}
                    onClick={() => setPage(pagination.page + 1)}
                    className="border-[#cbd4c8] bg-transparent"
                  >
                    Next
                    <ChevronRight aria-hidden="true" className="size-4" />
                  </Button>
                </div>
              </div>
            ) : null}
          </>
        )}
      </div>

      <Dialog
        open={deactivationProduct !== null}
        onOpenChange={(open) => {
          if (!open && !deactivatingId) {
            setDeactivationProduct(null);
            setDeactivationError(null);
          }
        }}
      >
        <DialogContent className="border-[#d9dfd4] bg-[#faf9f4] text-[#183b2b]">
          <DialogHeader>
            <DialogTitle className="font-serif text-2xl">
              Deactivate this product?
            </DialogTitle>
            <DialogDescription className="text-[#647267]">
              {deactivationProduct?.name} will be hidden from the storefront.
              The backend keeps its record; this action does not delete it and
              the manager API does not provide reactivation.
            </DialogDescription>
          </DialogHeader>
          {deactivationError ? (
            <p role="alert" className="text-sm leading-6 text-[#8a4936]">
              {deactivationError}
            </p>
          ) : null}
          <DialogFooter>
            <DialogClose
              render={
                <Button
                  type="button"
                  variant="outline"
                  disabled={Boolean(deactivatingId)}
                  className="border-[#cbd4c8] bg-transparent"
                />
              }
            >
              Keep product
            </DialogClose>
            <Button
              type="button"
              disabled={
                Boolean(deactivatingId) ||
                !deactivationProduct?.isActive
              }
              aria-busy={Boolean(deactivatingId)}
              onClick={() => void deactivateProduct()}
              className="bg-[#8f4437] text-white hover:bg-[#78382d]"
            >
              {deactivatingId ? (
                <LoaderCircle className="size-4 motion-safe:animate-spin" aria-hidden="true" />
              ) : (
                <Trash2 className="size-4" aria-hidden="true" />
              )}
              {deactivatingId ? "Deactivating…" : "Deactivate product"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </main>
  );
}

function ProductTableRow({
  product,
  onDeactivate,
}: {
  product: Product;
  onDeactivate: () => void;
}) {
  return (
    <tr className="align-middle hover:bg-white/60">
      <td className="px-4 py-3">
        <div className="flex min-w-56 items-center gap-3">
          <ProductImage
            src={product.images[0]}
            alt={product.name}
            className="size-14 shrink-0"
          />
          <div className="min-w-0">
            <p className="truncate font-medium text-[#294633]">{product.name}</p>
            <p className="mt-1 text-xs text-[#788377]">
              {formatCategory(product.category)} · {product.unit}
            </p>
          </div>
        </div>
      </td>
      <td className="px-4 py-3">
        <p className="font-medium tabular-nums text-[#244b36]">
          {formatProductPrice(getProductPrice(product))}
        </p>
        {product.discountPrice !== null &&
        product.discountPrice < product.price ? (
          <p className="text-xs tabular-nums text-[#879084] line-through">
            {formatProductPrice(product.price)}
          </p>
        ) : null}
      </td>
      <td className="px-4 py-3 text-sm tabular-nums text-[#53675a]">
        {product.stock} {product.unit}
      </td>
      <td className="px-4 py-3">
        <ProductStateBadge product={product} />
      </td>
      <td className="px-4 py-3">
        <ProductActions product={product} onDeactivate={onDeactivate} />
      </td>
    </tr>
  );
}

function ProductMobileRow({
  product,
  onDeactivate,
}: {
  product: Product;
  onDeactivate: () => void;
}) {
  return (
    <article className="flex gap-3 bg-white/40 p-4">
      <ProductImage
        src={product.images[0]}
        alt={product.name}
        className="size-20 shrink-0"
      />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <h2 className="truncate font-medium text-[#294633]">{product.name}</h2>
            <p className="mt-1 text-xs text-[#788377]">
              {formatCategory(product.category)} · {product.stock} {product.unit}
            </p>
          </div>
          <ProductStateBadge product={product} />
        </div>
        <div className="mt-2 flex items-end justify-between gap-3">
          <div>
            <p className="font-medium tabular-nums text-[#244b36]">
              {formatProductPrice(getProductPrice(product))}
            </p>
            {product.discountPrice !== null &&
            product.discountPrice < product.price ? (
              <p className="text-xs tabular-nums text-[#879084] line-through">
                {formatProductPrice(product.price)}
              </p>
            ) : null}
          </div>
          <ProductActions product={product} onDeactivate={onDeactivate} />
        </div>
      </div>
    </article>
  );
}

function ProductStateBadge({ product }: { product: Product }) {
  return (
    <Badge
      className={
        product.isActive
          ? "border-[#cbd9c8] bg-[#eaf1e8] text-[#315c3d]"
          : "border-[#deded5] bg-[#eeeee8] text-[#686f64]"
      }
    >
      {product.isActive ? "Active" : "Inactive"}
    </Badge>
  );
}

function ProductActions({
  product,
  onDeactivate,
}: {
  product: Product;
  onDeactivate: () => void;
}) {
  return (
    <div className="flex items-center justify-end gap-2">
      <Link
        href={`/dashboard/store-manager/products/${encodeURIComponent(product.id)}/edit`}
        className="inline-flex min-h-8 items-center px-2 text-xs font-semibold text-[#315c3d] underline-offset-4 hover:underline"
      >
        Edit
      </Link>
      {product.isActive ? (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={onDeactivate}
          aria-label={`Deactivate ${product.name}`}
          className="text-[#8a4936] hover:bg-[#f7eae6] hover:text-[#8a4936]"
        >
          <Trash2 aria-hidden="true" className="size-3.5" />
          <span className="hidden sm:inline">Deactivate</span>
        </Button>
      ) : null}
    </div>
  );
}
