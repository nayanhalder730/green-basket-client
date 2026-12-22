"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  LoaderCircle,
  RefreshCw,
  Star,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { AdminProductStatusActions } from "@/components/admin/AdminProductStatusActions";
import { ProductImage } from "@/components/storefront/ProductImage";
import { adminApi } from "@/lib/api";
import { formatAdminDate } from "@/lib/admin-utils";
import {
  canActivateAdminProduct,
  isValidAdminProductId,
} from "@/lib/admin-product-utils";
import { formatCategory, formatProductPrice } from "@/lib/catalog-utils";
import type { AdminProduct } from "@/lib/admin-types";

type ProductDetailState =
  | { key: string; kind: "loading" }
  | {
      key: string;
      kind: "error";
      message: string;
      notFound: boolean;
    }
  | { key: string; kind: "ready"; product: AdminProduct };

function getErrorMessage(error: unknown): string {
  return error instanceof Error && error.message
    ? error.message
    : "Product details could not be loaded. Please try again.";
}

function isNotFoundError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "status" in error &&
    (error as { status?: unknown }).status === 404
  );
}

export function AdminProductDetailExperience({
  productId,
}: {
  productId: string;
}) {
  const [retry, setRetry] = useState(0);
  const requestKey = `${productId}:${retry}`;
  const [state, setState] = useState<ProductDetailState>({
    key: "",
    kind: "loading",
  });
  const validId = isValidAdminProductId(productId);

  useEffect(() => {
    if (!validId) return;
    const controller = new AbortController();

    void adminApi
      .getProductById(productId, controller.signal)
      .then(({ product }) => {
        if (!controller.signal.aborted) {
          setState({ key: requestKey, kind: "ready", product });
        }
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setState({
            key: requestKey,
            kind: "error",
            message: getErrorMessage(error),
            notFound: isNotFoundError(error),
          });
        }
      });

    return () => controller.abort();
  }, [productId, requestKey, validId]);

  const visible = !validId
    ? {
        key: requestKey,
        kind: "error" as const,
        message: "This Product link is invalid.",
        notFound: false,
      }
    : state.key === requestKey
      ? state
      : { key: requestKey, kind: "loading" as const };
  const product = visible.kind === "ready" ? visible.product : null;

  return (
    <main className="flex-1 bg-[#faf9f4] text-[#243c2e]">
      <div className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6 sm:py-11">
        <Link
          href="/dashboard/admin/products"
          className="mb-6 inline-flex min-h-9 items-center gap-2 text-sm font-medium text-[#315b42] transition-colors hover:text-[#173c2a] motion-reduce:transition-none"
        >
          <ArrowLeft aria-hidden="true" className="size-4" />
          Back to Products
        </Link>

        {visible.kind === "loading" ? (
          <div
            role="status"
            aria-live="polite"
            className="flex items-center gap-3 border-y border-[#d9dfd4] py-10 text-sm text-[#718071]"
          >
            <LoaderCircle
              aria-hidden="true"
              className="size-5 motion-safe:animate-spin motion-reduce:animate-none"
            />
            Loading Product details
          </div>
        ) : null}

        {visible.kind === "error" ? (
          <section
            role="alert"
            className="flex flex-col items-start gap-4 border-l-2 border-[#a64d3d] bg-[#fbf0eb] px-5 py-4 text-sm text-[#843e32] sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="flex items-start gap-3">
              <AlertTriangle
                aria-hidden="true"
                className="mt-0.5 size-4 shrink-0"
              />
              <div>
                <h1 className="font-semibold">
                  {!validId
                    ? "Invalid Product link"
                    : visible.notFound
                      ? "Product not found"
                      : "Product details unavailable"}
                </h1>
                <p className="mt-1">{visible.message}</p>
              </div>
            </div>
            {validId ? (
              <Button
                type="button"
                variant="outline"
                onClick={() => setRetry((value) => value + 1)}
                className="gap-2 border-[#d7b7ae] bg-transparent"
              >
                <RefreshCw aria-hidden="true" className="size-4" />
                Try again
              </Button>
            ) : null}
          </section>
        ) : null}

        {product ? (
          <>
            <header className="mb-8 border-b border-[#d9dfd4] pb-7">
              <p className="mb-2 text-[0.68rem] font-semibold tracking-[0.18em] text-[#748172] uppercase">
                GreenBasket / marketplace / Product
              </p>
              <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
                <div className="min-w-0">
                  <div className="mb-3 flex flex-wrap items-center gap-3">
                    <ProductStatusBadge isActive={product.isActive} />
                    {product.isFeatured ? (
                      <Badge className="gap-1 border-[#d6c9a5] bg-[#f7f0e3] text-[#785b31]">
                        <Star aria-hidden="true" className="size-3" />
                        Featured
                      </Badge>
                    ) : null}
                    <span className="text-xs font-medium tracking-[0.08em] text-[#748172] uppercase">
                      {formatCategory(product.category)}
                    </span>
                  </div>
                  <h1 className="break-words font-serif text-4xl tracking-[-0.04em] text-[#1e3e2d] sm:text-5xl">
                    {product.name}
                  </h1>
                  <p className="mt-2 break-all text-sm text-[#788377]">
                    {product.slug}
                  </p>
                </div>
                <div className="flex flex-wrap items-start gap-2">
                  <Link
                    href={`/dashboard/admin/products/${encodeURIComponent(product.id)}/edit`}
                    className="inline-flex min-h-10 items-center justify-center border border-[#cbd4c8] bg-[#faf9f4] px-4 text-sm font-medium text-[#315b42] transition-colors hover:bg-[#edf1e9] motion-reduce:transition-none"
                  >
                    Edit Product
                  </Link>
                  <AdminProductStatusActions
                    product={product}
                    onSaved={() => setRetry((value) => value + 1)}
                  />
                </div>
              </div>
            </header>

            <div className="grid gap-8 lg:grid-cols-[minmax(0,1.35fr)_minmax(18rem,0.85fr)]">
              <div>
                <section aria-labelledby="admin-product-gallery-heading">
                  <SectionHeading id="admin-product-gallery-heading">
                    Product gallery
                  </SectionHeading>
                  <ProductGallery
                    key={`${product.id}:${product.updatedAt}`}
                    product={product}
                  />
                </section>

                <section
                  aria-labelledby="admin-product-profile-heading"
                  className="mt-9"
                >
                  <SectionHeading id="admin-product-profile-heading">
                    Product profile
                  </SectionHeading>
                  <div className="border-b border-[#e2e6dd] py-4">
                    <p className="text-[0.64rem] font-semibold tracking-[0.12em] text-[#748172] uppercase">
                      Description
                    </p>
                    <p className="mt-2 whitespace-pre-line text-sm leading-6 text-[#405344]">
                      {product.description}
                    </p>
                  </div>
                  <dl className="grid gap-x-8 sm:grid-cols-2">
                    <DetailField label="Brand">
                      {product.brand ?? "No brand listed"}
                    </DetailField>
                    <DetailField label="Category">
                      {formatCategory(product.category)}
                    </DetailField>
                    <DetailField label="Created">
                      {formatAdminDate(product.createdAt)}
                    </DetailField>
                    <DetailField label="Last updated">
                      {formatAdminDate(product.updatedAt)}
                    </DetailField>
                  </dl>
                </section>
              </div>

              <aside className="space-y-8">
                <section aria-labelledby="admin-product-pricing-heading">
                  <SectionHeading id="admin-product-pricing-heading">
                    Pricing &amp; inventory
                  </SectionHeading>
                  <div className="border-y border-[#d9dfd4] bg-white/50 px-4 py-4">
                    <p className="text-[0.64rem] font-semibold tracking-[0.12em] text-[#748172] uppercase">
                      Current price
                    </p>
                    <div className="mt-2 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                      <span className="font-serif text-3xl tracking-[-0.03em] text-[#1e3e2d]">
                        {formatProductPrice(
                          product.discountPrice ?? product.price
                        )}
                      </span>
                      {product.discountPrice !== null ? (
                        <span className="text-sm text-[#8a9387] line-through">
                          {formatProductPrice(product.price)}
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-2 text-xs leading-5 text-[#68766a]">
                      {product.discountPrice !== null
                        ? `Regular price ${formatProductPrice(product.price)} · Discount price ${formatProductPrice(product.discountPrice)}`
                        : "No discount price is set for this Product."}
                    </p>
                    <dl className="mt-4 grid grid-cols-2 gap-4 border-t border-[#e5e8df] pt-4">
                      <div>
                        <dt className="text-[0.64rem] font-semibold tracking-[0.12em] text-[#748172] uppercase">
                          Stock
                        </dt>
                        <dd
                          className={`mt-1 text-sm font-medium ${
                            product.stock === 0
                              ? "text-[#98493d]"
                              : "text-[#405344]"
                          }`}
                        >
                          {product.stock === 0
                            ? "Out of stock"
                            : `${product.stock} available`}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[0.64rem] font-semibold tracking-[0.12em] text-[#748172] uppercase">
                          Unit
                        </dt>
                        <dd className="mt-1 text-sm text-[#405344]">
                          {product.unit}
                        </dd>
                      </div>
                    </dl>
                  </div>
                </section>

                <section aria-labelledby="admin-product-placement-heading">
                  <SectionHeading id="admin-product-placement-heading">
                    Placement
                  </SectionHeading>
                  <dl className="border-y border-[#d9dfd4] bg-white/50 px-4 py-2">
                    <DetailField label="Product status">
                      <ProductStatusBadge isActive={product.isActive} />
                    </DetailField>
                    <DetailField label="Featured status">
                      {product.isFeatured
                        ? "Featured across the marketplace."
                        : "Not featured."}
                    </DetailField>
                    {!product.isActive && !canActivateAdminProduct(product) ? (
                      <p className="border-t border-[#e5e8df] py-4 text-sm leading-6 text-[#785b31]">
                        This Product needs an active Store before it can be
                        activated. Assign one from Edit Product first.
                      </p>
                    ) : null}
                  </dl>
                </section>

                <section aria-labelledby="admin-product-store-heading">
                  <SectionHeading id="admin-product-store-heading">
                    Associated Store
                  </SectionHeading>
                  {product.store ? (
                    <div className="border-y border-[#d9dfd4] bg-white/50 px-4 py-4">
                      <div className="flex items-start gap-3">
                        <ProductImage
                          src={product.store.logo}
                          alt={`${product.store.name} logo`}
                          className="size-14 shrink-0 border border-[#d9dfd4]"
                        />
                        <div className="min-w-0">
                          <Link
                            href={`/dashboard/admin/stores/${encodeURIComponent(product.store.id)}`}
                            className="font-serif text-xl text-[#294633] underline-offset-4 hover:underline"
                          >
                            {product.store.name}
                          </Link>
                          <p className="mt-1 break-all text-xs text-[#788377]">
                            {product.store.slug}
                          </p>
                          <div className="mt-2">
                            <StoreStatusBadge isActive={product.store.isActive} />
                          </div>
                        </div>
                      </div>
                      {!product.store.isActive ? (
                        <p className="mt-4 border-t border-[#e5e8df] pt-3 text-xs leading-5 text-[#785b31]">
                          This Store is inactive. Products can keep this
                          association, but activation requires reassigning the
                          Product to an active Store.
                        </p>
                      ) : null}
                    </div>
                  ) : (
                    <div className="border-y border-[#d9dfd4] bg-white/50 px-4 py-4 text-sm leading-6 text-[#718071]">
                      {product.storeId
                        ? "The Product retains a Store ID, but the Store summary is unavailable. Edit the Product to assign an active Store before activation."
                        : "No Store is assigned. Edit the Product to assign an active Store."}
                      {product.storeId ? (
                        <p className="mt-2 break-all text-xs text-[#788377]">
                          {product.storeId}
                        </p>
                      ) : null}
                    </div>
                  )}
                  <p className="mt-3 text-xs leading-5 text-[#788377]">
                    Product details can be updated without changing the Store.
                    Reassignment is only offered to active Stores.
                  </p>
                </section>
              </aside>
            </div>
          </>
        ) : null}
      </div>
    </main>
  );
}

function ProductGallery({ product }: { product: AdminProduct }) {
  const [selectedIndex, setSelectedIndex] = useState(0);
  const images = product.images;
  const safeIndex = images[selectedIndex] ? selectedIndex : 0;
  const selectedImage = images[safeIndex] ?? null;

  if (images.length === 0) {
    return (
      <figure className="border-y border-[#d9dfd4] bg-[#eef0e8]">
        <ProductImage
          src={null}
          alt={`${product.name} has no imagery`}
          className="aspect-[4/3] w-full"
        />
        <figcaption className="px-3 py-2 text-xs text-[#718071]">
          No product imagery has been added yet.
        </figcaption>
      </figure>
    );
  }

  return (
    <div>
      <figure className="border-y border-[#d9dfd4] bg-[#eef0e8]">
        <ProductImage
          src={selectedImage}
          alt={`${product.name} image ${safeIndex + 1}`}
          priority
          className="aspect-[4/3] w-full"
        />
        <figcaption className="flex items-center justify-between gap-3 px-3 py-2 text-xs text-[#718071]">
          <span>Product image {safeIndex + 1}</span>
          <span>
            {images.length} {images.length === 1 ? "image" : "images"}
          </span>
        </figcaption>
      </figure>
      {images.length > 1 ? (
        <div className="mt-3 grid grid-cols-4 gap-2 sm:grid-cols-5">
          {images.map((image, index) => (
            <button
              key={`${image}-${index}`}
              type="button"
              aria-label={`Show image ${index + 1} of ${images.length}`}
              aria-pressed={index === safeIndex}
              onClick={() => setSelectedIndex(index)}
              className={`group border p-0.5 transition-colors motion-reduce:transition-none ${
                index === safeIndex
                  ? "border-[#244b36] bg-[#eef2e9]"
                  : "border-[#d9dfd4] bg-[#faf9f4] hover:border-[#7d9278]"
              }`}
            >
              <ProductImage
                src={image}
                alt={`${product.name} thumbnail ${index + 1}`}
                className="aspect-square w-full"
              />
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

function ProductStatusBadge({ isActive }: { isActive: boolean }) {
  return (
    <Badge
      className={
        isActive
          ? "border-[#cbd9c8] bg-[#eaf1e8] text-[#315c3d]"
          : "border-[#e7d8bd] bg-[#f7f0e3] text-[#785b31]"
      }
    >
      {isActive ? "Active" : "Inactive"}
    </Badge>
  );
}

function StoreStatusBadge({ isActive }: { isActive: boolean }) {
  return (
    <Badge
      className={
        isActive
          ? "border-[#cbd9c8] bg-[#eaf1e8] text-[#315c3d]"
          : "border-[#e7d8bd] bg-[#f7f0e3] text-[#785b31]"
      }
    >
      {isActive ? "Store active" : "Store inactive"}
    </Badge>
  );
}

function SectionHeading({
  id,
  children,
}: {
  id: string;
  children: ReactNode;
}) {
  return (
    <h2
      id={id}
      className="mb-3 border-b border-[#d9dfd4] pb-3 font-serif text-2xl text-[#244b36]"
    >
      {children}
    </h2>
  );
}

function DetailField({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="border-b border-[#e2e6dd] py-4">
      <dt className="text-[0.64rem] font-semibold tracking-[0.12em] text-[#748172] uppercase">
        {label}
      </dt>
      <dd className="mt-2 text-sm leading-6 text-[#405344]">{children}</dd>
    </div>
  );
}
