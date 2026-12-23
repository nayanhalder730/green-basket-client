"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CreditCard,
  Leaf,
  Truck,
  Wallet,
} from "lucide-react";
import { HeroCarousel } from "@/components/storefront/HeroCarousel";
import { MotionButtonFeedback, MotionReveal } from "@/components/storefront/MotionReveal";
import { ProductCard } from "@/components/storefront/ProductCard";
import { ProductImage } from "@/components/storefront/ProductImage";
import { QuickAddToCartButton } from "@/components/storefront/QuickAddToCartButton";
import { Button, ButtonLink } from "@/components/ui/button";
import { productApi, storeApi } from "@/lib/api";
import {
  formatCategory,
  formatProductPrice,
  mapStoresById,
} from "@/lib/catalog-utils";
import type { Product } from "@/lib/product-types";
import type { ProductListData } from "@/lib/product-types";
import type { Store } from "@/lib/store-types";
import {
  buildCategoryHref,
  type DiscountedProduct,
  getDiscountPercentage,
  getHomepageCategoryPreviews,
  selectFreshCollectionProducts,
  selectDiscountedProducts,
  selectFeaturedProducts,
  selectHeroProductImages,
  type HomepageCategoryPreview,
} from "@/lib/homepage-utils";

type CatalogState =
  | { status: "loading" }
  | { status: "ready"; data: ProductListData }
  | { status: "error"; message: string };

type StoreState =
  | { status: "loading" }
  | { status: "ready"; stores: Store[] }
  | { status: "error"; message: string };

const BENEFITS = [
  {
    title: "Fresh quality",
    description:
      "Explore produce and everyday groceries listed by GreenBasket stores, with product details from the live catalogue.",
    Icon: Leaf,
  },
  {
    title: "Affordable prices",
    description:
      "Compare current listed prices and available store reductions to find options that suit your household.",
    Icon: Wallet,
  },
  {
    title: "Convenient delivery",
    description:
      "Build your basket online and provide delivery details when placing an order.",
    Icon: Truck,
  },
  {
    title: "Secure payment",
    description:
      "Payment is handled through Stripe Checkout, while final order status is confirmed by GreenBasket.",
    Icon: CreditCard,
  },
] as const;

export function HomePageExperience() {
  const [catalogState, setCatalogState] = useState<CatalogState>({
    status: "loading",
  });
  const [storeState, setStoreState] = useState<StoreState>({
    status: "loading",
  });
  const [catalogRetry, setCatalogRetry] = useState(0);
  const [storeRetry, setStoreRetry] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    void productApi
      .list({ page: 1, limit: 60, sort: "featured" }, controller.signal)
      .then((data) => setCatalogState({ status: "ready", data }))
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setCatalogState({
          status: "error",
          message:
            error instanceof Error
              ? error.message
              : "The GreenBasket catalogue could not be loaded.",
        });
      });
    return () => controller.abort();
  }, [catalogRetry]);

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

  const products =
    catalogState.status === "ready" ? catalogState.data.products : [];
  const featuredProducts = selectFeaturedProducts(products, 4);
  const offerProducts = selectDiscountedProducts(products, 3);
  const categories = getHomepageCategoryPreviews(products, 6);
  const freshProducts = selectFreshCollectionProducts(products, 4);
  const heroImages = selectHeroProductImages(products, 3);
  const storesById = useMemo(
    () =>
      mapStoresById(
        storeState.status === "ready" ? storeState.stores : []
      ),
    [storeState]
  );
  const catalogueIsComplete =
    catalogState.status === "ready" &&
    catalogState.data.pagination.total <= products.length;

  function retryCatalog() {
    setCatalogState({ status: "loading" });
    setCatalogRetry((retry) => retry + 1);
  }

  function retryStores() {
    setStoreState({ status: "loading" });
    setStoreRetry((retry) => retry + 1);
  }

  return (
    <div className="overflow-x-clip bg-[#f5f3eb] text-[#213b2b]">
      <HeroCarousel heroImages={heroImages} />
      {storeState.status === "error" ? (
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-5 pt-4 text-sm text-[#785642] sm:px-8 lg:px-12">
          <p role="status">
            Store names are temporarily unavailable. Product listings remain
            available. {storeState.message}
          </p>
          <button
            type="button"
            onClick={retryStores}
            className="font-semibold text-[#31573d] underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#47724f]"
          >
            Retry store information
          </button>
        </div>
      ) : null}

      <MotionReveal delay={0.04}>
        <SpecialOffers
          catalogState={catalogState}
          products={offerProducts}
          storesById={storesById}
          storesUnavailable={storeState.status === "error"}
          catalogueIsComplete={catalogueIsComplete}
          onRetry={retryCatalog}
        />
      </MotionReveal>

      <MotionReveal>
        <CategoryDiscovery
          status={catalogState.status}
          categories={categories}
          onRetry={retryCatalog}
        />
      </MotionReveal>

      <MotionReveal delay={0.04}>
        <FeaturedCollection
          catalogState={catalogState}
          products={featuredProducts}
          storesById={storesById}
          storesUnavailable={storeState.status === "error"}
          onRetry={retryCatalog}
        />
      </MotionReveal>

      <MotionReveal>
        <BestSellingNotice />
      </MotionReveal>

      <MotionReveal delay={0.04}>
        <FreshCollection
          catalogState={catalogState}
          products={freshProducts}
          storesById={storesById}
          storesUnavailable={storeState.status === "error"}
          onRetry={retryCatalog}
          catalogueIsComplete={catalogueIsComplete}
        />
      </MotionReveal>

      <MotionReveal>
        <PromotionBanner product={heroImages[0]} />
      </MotionReveal>

      <MotionReveal>
        <WhyGreenBasket />
      </MotionReveal>
      <MotionReveal delay={0.04}>
        <MarketplaceStory />
      </MotionReveal>
    </div>
  );
}

function CategoryDiscovery({
  status,
  categories,
  onRetry,
}: {
  status: CatalogState["status"];
  categories: HomepageCategoryPreview[];
  onRetry: () => void;
}) {
  return (
    <section
      aria-labelledby="category-title"
      className="mx-auto max-w-[1440px] px-5 pb-16 pt-16 sm:px-8 sm:pb-20 sm:pt-20 lg:px-12"
    >
      <div className="flex flex-wrap items-end justify-between gap-5 border-b border-[#d9dfd4] pb-5">
        <div>
          <p className="mb-2 text-[0.66rem] font-semibold tracking-[0.18em] text-[#718460] uppercase">
            Find your next staple
          </p>
          <h2
            id="category-title"
            className="font-serif text-3xl tracking-[-0.035em] text-[#1b3c2a] sm:text-4xl"
          >
            Shop by category
          </h2>
        </div>
        <Link
          href="/shop"
          className="inline-flex items-center gap-2 pb-1 text-sm font-semibold text-[#31573d] underline-offset-4 hover:underline"
        >
          Browse the full shop
          <ArrowRight aria-hidden="true" className="size-4" />
        </Link>
      </div>

      {status === "loading" ? (
        <div
          className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6"
          aria-label="Loading product categories"
          aria-busy="true"
        >
          {Array.from({ length: 6 }, (_, index) => (
            <div
              key={index}
              className="h-[4.25rem] animate-pulse bg-[#e7e9df]"
            />
          ))}
        </div>
      ) : status === "error" ? (
        <CatalogInlineError onRetry={onRetry} />
      ) : categories.length > 0 ? (
        <>
          <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {categories.map(({ category, image }, index) => (
              <Link
                href={buildCategoryHref(category)}
                key={category}
                className={`group relative isolate flex min-h-36 items-end justify-between gap-2 overflow-hidden border-b px-3 py-4 transition-colors motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#47724f] sm:min-h-40 sm:px-4 ${
                  index % 2 === 0
                    ? "border-[#cbd5c7] bg-[#ecefe6] hover:bg-[#e1e8dc]"
                    : "border-[#d6d8cb] bg-[#f0eee4] hover:bg-[#e8e6d9]"
                }`}
              >
                {image ? <ProductImage src={image} alt="" className="absolute inset-0 z-0 size-full opacity-45 transition-transform duration-300 group-hover:scale-105 motion-reduce:transition-none" /> : null}
                <span className="relative z-10 min-w-0 truncate bg-[#f5f3eb]/90 px-2 py-1 font-serif text-base text-[#2e4935] sm:text-lg">
                  {formatCategory(category)}
                </span>
                <ArrowRight
                  aria-hidden="true"
                  className="relative z-10 size-4 shrink-0 bg-[#f5f3eb]/90 text-[#789074] transition-transform group-hover:translate-x-1 motion-reduce:transition-none"
                />
              </Link>
            ))}
          </div>
          <p className="mt-3 text-xs text-[#788676]">
            Categories shown are drawn from the products currently loaded and
            may not cover the full catalogue.
          </p>
        </>
      ) : (
        <div className="mt-5 flex flex-col gap-3 border-b border-[#d9dfd4] py-8 sm:flex-row sm:items-center sm:justify-between">
          <p className="max-w-xl text-sm leading-6 text-[#68766a]">
            Product categories will appear here as stores add items to the
            GreenBasket catalogue.
          </p>
          <Link
            href="/shop"
            className="inline-flex min-h-10 w-fit items-center gap-2 text-sm font-semibold text-[#31573d] underline-offset-4 hover:underline"
          >
            Visit the shop <ArrowRight aria-hidden="true" className="size-4" />
          </Link>
        </div>
      )}
    </section>
  );
}

function FeaturedCollection({
  catalogState,
  products,
  storesById,
  storesUnavailable,
  onRetry,
}: {
  catalogState: CatalogState;
  products: Product[];
  storesById: ReadonlyMap<string, Store>;
  storesUnavailable: boolean;
  onRetry: () => void;
}) {
  return (
    <section
      aria-labelledby="featured-title"
      className="bg-[#eeefe7] py-16 sm:py-20"
    >
      <div className="mx-auto max-w-[1440px] px-5 sm:px-8 lg:px-12">
        <div className="mb-7 flex flex-wrap items-end justify-between gap-4 border-b border-[#d3d9cd] pb-5">
          <div>
            <p className="mb-2 text-[0.66rem] font-semibold tracking-[0.18em] text-[#718460] uppercase">
              Selected from the catalogue
            </p>
            <h2
              id="featured-title"
              className="font-serif text-3xl tracking-[-0.035em] text-[#1b3c2a] sm:text-4xl"
            >
              Featured products
            </h2>
          </div>
          <Link
            href="/shop"
            className="inline-flex min-h-10 items-center gap-2 text-sm font-semibold text-[#31573d] underline-offset-4 hover:underline"
          >
            Explore the shop
            <ArrowRight aria-hidden="true" className="size-4" />
          </Link>
        </div>

        {catalogState.status === "loading" ? (
          <ProductCardsSkeleton />
        ) : catalogState.status === "error" ? (
          <CatalogFailure message={catalogState.message} onRetry={onRetry} />
        ) : products.length > 0 ? (
          <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 sm:gap-x-6 lg:grid-cols-4 lg:gap-x-7">
            {products.map((product, index) => (
              <ProductCard
                key={product.id}
                product={product}
                store={
                  product.storeId
                    ? storesById.get(product.storeId)
                    : undefined
                }
                storeUnavailable={storesUnavailable}
                animateOnView
                entranceDelay={index * 0.07}
              />
            ))}
          </div>
        ) : (
          <div className="border-y border-[#d3d9cd] px-5 py-10 text-center sm:py-12">
            <p className="font-serif text-2xl text-[#294331]">
              No featured products in this catalogue selection.
            </p>
            <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-[#68766a]">
              Browse the shop for the products currently listed by GreenBasket
              stores.
            </p>
            <ButtonLink
              href="/shop"
              className="mt-5 rounded-sm bg-[#1d4934] text-white hover:bg-[#153a29]"
            >
              Browse the shop <ArrowRight aria-hidden="true" />
            </ButtonLink>
          </div>
        )}
      </div>
    </section>
  );
}

function SpecialOffers({
  catalogState,
  products,
  storesById,
  storesUnavailable,
  catalogueIsComplete,
  onRetry,
}: {
  catalogState: CatalogState;
  products: DiscountedProduct[];
  storesById: ReadonlyMap<string, Store>;
  storesUnavailable: boolean;
  catalogueIsComplete: boolean;
  onRetry: () => void;
}) {
  return (
    <section
      id="offers"
      aria-labelledby="offers-title"
      className="mx-auto max-w-[1440px] px-5 py-16 sm:px-8 sm:py-20 lg:px-12"
    >
      <div className="mb-7 flex flex-wrap items-end justify-between gap-4 border-b border-[#d9dfd4] pb-5">
        <div>
          <p className="mb-2 text-[0.66rem] font-semibold tracking-[0.18em] text-[#718460] uppercase">
            Current catalogue pricing
          </p>
          <h2
            id="offers-title"
            className="font-serif text-3xl tracking-[-0.035em] text-[#1b3c2a] sm:text-4xl"
          >
            Flash sale &amp; today’s deals
          </h2>
        </div>
        <ButtonLink href="/shop" variant="outline" className="min-h-11 rounded-sm border-[#c3cfbf] bg-transparent text-[#284a34]">View all deals <ArrowRight aria-hidden="true" /></ButtonLink>
      </div>

      {catalogState.status === "loading" ? (
        <OfferSkeleton />
      ) : catalogState.status === "error" ? (
        <CatalogFailure message={catalogState.message} onRetry={onRetry} />
      ) : products.length > 0 ? (
        <div className="grid overflow-hidden border border-[#d5dccf] bg-[#d5dccf] lg:grid-cols-[1.1fr_0.9fr]">
          <OfferFeature
            product={products[0]}
            store={
              products[0].storeId
                ? storesById.get(products[0].storeId)
                : undefined
            }
            storeUnavailable={storesUnavailable}
          />
          <div className="grid bg-[#f7f5ed]">
            {products.slice(1).length > 0 ? (
              products.slice(1).map((product) => (
                <OfferRow
                  key={product.id}
                  product={product}
                  store={
                    product.storeId
                      ? storesById.get(product.storeId)
                      : undefined
                  }
                  storeUnavailable={storesUnavailable}
                />
              ))
            ) : (
              <div className="flex min-h-64 flex-col justify-center px-7 py-8 sm:px-10">
                <p className="text-[0.65rem] font-semibold tracking-[0.17em] text-[#718460] uppercase">
                  More to explore
                </p>
                <h3 className="mt-3 max-w-sm font-serif text-2xl leading-tight text-[#244431]">
                  Find your next everyday favourite.
                </h3>
                <p className="mt-3 max-w-sm text-sm leading-6 text-[#68766a]">
                  Browse the live shop for current products and store pricing.
                </p>
                <Link
                  href="/shop"
                  className="mt-5 inline-flex w-fit items-center gap-2 text-sm font-semibold text-[#31573d] underline-offset-4 hover:underline"
                >
                  Explore all products
                  <ArrowRight aria-hidden="true" className="size-4" />
                </Link>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-4 border-y border-[#d9dfd4] py-10 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-serif text-2xl text-[#294331]">
              {catalogueIsComplete
                ? "No discounted products in the current catalogue."
                : "No discounted products in this catalogue selection."}
            </p>
            <p className="mt-2 max-w-xl text-sm leading-6 text-[#68766a]">
              Store prices can change. Explore the shop to see current listings
              and any reductions available there.
            </p>
          </div>
          <MotionButtonFeedback>
            <ButtonLink
              href="/shop"
              variant="outline"
              className="min-h-11 rounded-sm border-[#c3cfbf] bg-transparent text-[#284a34]"
            >
              Browse the shop <ArrowRight aria-hidden="true" />
            </ButtonLink>
          </MotionButtonFeedback>
        </div>
      )}
    </section>
  );
}

function OfferFeature({
  product,
  store,
  storeUnavailable,
}: {
  product: DiscountedProduct;
  store: Store | undefined;
  storeUnavailable: boolean;
}) {
  const percent = getDiscountPercentage(product);

  return (
    <article className="grid bg-[#e8ebdf] md:grid-cols-[0.95fr_1.05fr]">
      <Link
        href={`/products/${product.id}`}
        aria-label={`View offer for ${product.name}`}
        className="group block min-w-0 overflow-hidden focus-visible:outline-2 focus-visible:outline-offset-[-3px] focus-visible:outline-[#47724f]"
      >
        <ProductImage
          src={product.images[0]}
          alt={product.name}
          className="aspect-[1.08] h-full w-full min-h-64"
        />
      </Link>
      <div className="flex flex-col justify-center px-6 py-7 sm:px-8">
        <p className="text-[0.65rem] font-semibold tracking-[0.17em] text-[#718460] uppercase">
          {formatCategory(product.category)}
        </p>
        {product.brand ? (
          <p className="mt-3 text-[0.65rem] font-semibold tracking-[0.12em] text-[#7a8877] uppercase">
            {product.brand}
          </p>
        ) : null}
        <h3 className="mt-2 font-serif text-2xl leading-tight tracking-[-0.025em] text-[#213b2b]">
          <Link
            href={`/products/${product.id}`}
            className="rounded-sm focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#47724f]"
          >
            {product.name}
          </Link>
        </h3>
        <p className="mt-2 text-xs text-[#6e7c6d]">
          {storeUnavailable
            ? "Store information unavailable"
            : store?.name ?? "Store unavailable"}
        </p>
        <div className="mt-5 flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <span className="font-serif text-2xl font-semibold tabular-nums text-[#1d4934]">
            {formatProductPrice(product.discountPrice)}
          </span>
          <span className="text-sm tabular-nums text-[#788676] line-through">
            {formatProductPrice(product.price)}
          </span>
          {percent !== null ? (
            <span className="bg-[#d7e0d0] px-2 py-1 text-[0.65rem] font-semibold text-[#38563b]">
              {new Intl.NumberFormat("en-US", {
                maximumFractionDigits: 1,
              }).format(percent)}
              % less
            </span>
          ) : null}
        </div>
        <p className="mt-2 text-xs text-[#788676]">per {product.unit}</p>
        <p className="mt-2 text-xs text-[#68766a]">{product.stock > 0 ? `${product.stock} available` : "Out of stock"}</p>
        <QuickAddToCartButton product={product} className="mt-4 w-fit" />
      </div>
    </article>
  );
}

function OfferRow({
  product,
  store,
  storeUnavailable,
}: {
  product: DiscountedProduct;
  store: Store | undefined;
  storeUnavailable: boolean;
}) {
  const percent = getDiscountPercentage(product);

  return (
    <article className="grid min-h-44 grid-cols-[7.5rem_1fr] border-b border-[#d5dccf] last:border-b-0 sm:grid-cols-[9rem_1fr]">
      <Link
        href={`/products/${product.id}`}
        aria-label={`View offer for ${product.name}`}
        className="group block min-w-0 overflow-hidden focus-visible:outline-2 focus-visible:outline-offset-[-3px] focus-visible:outline-[#47724f]"
      >
        <ProductImage
          src={product.images[0]}
          alt={product.name}
          className="size-full min-h-44"
        />
      </Link>
      <div className="flex min-w-0 flex-col justify-center px-4 py-5 sm:px-6">
        <p className="truncate text-[0.62rem] font-semibold tracking-[0.13em] text-[#718460] uppercase">
          {product.brand ?? formatCategory(product.category)}
        </p>
        <h3 className="mt-1 line-clamp-2 font-serif text-xl leading-tight text-[#244431]">
          <Link
            href={`/products/${product.id}`}
            className="rounded-sm focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#47724f]"
          >
            {product.name}
          </Link>
        </h3>
        <p className="mt-1 truncate text-xs text-[#788676]">
          {storeUnavailable
            ? "Store information unavailable"
            : store?.name ?? "Store unavailable"}
        </p>
        <div className="mt-3 flex flex-wrap items-baseline gap-x-2 gap-y-1">
          <span className="text-sm font-semibold tabular-nums text-[#1d4934]">
            {formatProductPrice(product.discountPrice)}
          </span>
          <span className="text-xs tabular-nums text-[#829083] line-through">
            {formatProductPrice(product.price)}
          </span>
          {percent !== null ? (
            <span className="text-xs font-medium text-[#52714c]">
              {new Intl.NumberFormat("en-US", {
                maximumFractionDigits: 1,
              }).format(percent)}
              % less
            </span>
          ) : null}
        </div>
        <p className="mt-1 text-[0.68rem] text-[#788676]">per {product.unit}</p>
        <p className="mt-1 text-[0.68rem] text-[#68766a]">{product.stock > 0 ? `${product.stock} available` : "Out of stock"}</p>
        <QuickAddToCartButton product={product} className="mt-3 w-fit" />
      </div>
    </article>
  );
}

function BestSellingNotice() {
  return (
    <section aria-labelledby="best-selling-title" className="border-y border-[#d9dfd4] bg-[#f0eee4]">
      <div className="mx-auto flex max-w-[1440px] flex-col gap-5 px-5 py-12 sm:px-8 md:flex-row md:items-center md:justify-between lg:px-12">
        <div>
          <p className="mb-2 text-[0.66rem] font-semibold tracking-[0.18em] text-[#718460] uppercase">Chosen with confidence</p>
          <h2 id="best-selling-title" className="font-serif text-3xl tracking-[-0.035em] text-[#1b3c2a]">Best selling products</h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-[#68766a]">Sales rankings are not available in the current catalogue data, so we can’t reliably identify best sellers yet. Browse the live products and compare current store listings.</p>
        </div>
        <ButtonLink href="/shop" className="w-fit rounded-sm bg-[#1d4934] text-white hover:bg-[#153a29]">View all products <ArrowRight aria-hidden="true" /></ButtonLink>
      </div>
    </section>
  );
}

function FreshCollection({ catalogState, products, storesById, storesUnavailable, onRetry, catalogueIsComplete }: {
  catalogState: CatalogState;
  products: Product[];
  storesById: ReadonlyMap<string, Store>;
  storesUnavailable: boolean;
  onRetry: () => void;
  catalogueIsComplete: boolean;
}) {
  return (
    <section aria-labelledby="fresh-title" className="mx-auto max-w-[1440px] px-5 py-16 sm:px-8 sm:py-20 lg:px-12">
      <div className="mb-7 flex flex-wrap items-end justify-between gap-4 border-b border-[#d9dfd4] pb-5">
        <div><p className="mb-2 text-[0.66rem] font-semibold tracking-[0.18em] text-[#718460] uppercase">From the live catalogue</p><h2 id="fresh-title" className="font-serif text-3xl tracking-[-0.035em] text-[#1b3c2a] sm:text-4xl">Fresh &amp; organic collection</h2></div>
        <Link href="/shop" className="inline-flex items-center gap-2 text-sm font-semibold text-[#31573d] underline-offset-4 hover:underline">Shop collection <ArrowRight aria-hidden="true" className="size-4" /></Link>
      </div>
      <p className="mb-5 text-xs leading-5 text-[#788676]">Products are selected by their existing category, brand, or description text. This does not verify an organic certification.</p>
      {catalogState.status === "loading" ? <ProductCardsSkeleton /> : catalogState.status === "error" ? <CatalogFailure message={catalogState.message} onRetry={onRetry} /> : products.length ? <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 sm:gap-x-6 lg:grid-cols-4 lg:gap-x-7">{products.map((product, index) => <ProductCard key={product.id} product={product} store={product.storeId ? storesById.get(product.storeId) : undefined} storeUnavailable={storesUnavailable} animateOnView entranceDelay={index * 0.07} />)}</div> : <p className="border-y border-[#d9dfd4] py-8 text-sm leading-6 text-[#68766a]">{catalogueIsComplete ? "No products currently match the fresh and healthy terms in their catalogue details." : "No matching products were found in the catalogue selection currently loaded."} <Link href="/shop" className="font-semibold text-[#31573d] underline underline-offset-2">Browse all products</Link></p>}
    </section>
  );
}

function PromotionBanner({ product }: { product?: { src: string; product: Product } }) {
  return (
    <section aria-labelledby="promotion-title" className="bg-[#e8ebdf]">
      <div className="mx-auto grid max-w-[1440px] overflow-hidden md:grid-cols-[1fr_0.85fr]">
        <div className="flex flex-col items-start justify-center px-5 py-12 sm:px-8 sm:py-16 lg:px-12">
          <p className="mb-3 text-[0.66rem] font-semibold tracking-[0.18em] text-[#718460] uppercase">A simpler way to shop local stores</p>
          <h2 id="promotion-title" className="max-w-xl font-serif text-4xl leading-[1.05] tracking-[-0.04em] text-[#1b3c2a] sm:text-5xl">Good food for the everyday table.</h2>
          <p className="mt-4 max-w-lg text-sm leading-7 text-[#68766a]">Explore current grocery listings, compare store prices, and build your basket in one place.</p>
          <ButtonLink href="/shop" className="mt-6 rounded-sm bg-[#1d4934] text-white hover:bg-[#153a29]">Explore the shop <ArrowRight aria-hidden="true" /></ButtonLink>
        </div>
        {product ? <Link href={`/products/${product.product.id}`} aria-label={`Explore ${product.product.name}`} className="group relative block min-h-64 overflow-hidden focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[#47724f] md:min-h-80"><ProductImage src={product.src} alt={product.product.name} className="absolute inset-0 size-full" /></Link> : <div aria-hidden="true" className="min-h-48 bg-[#dce4d5] md:min-h-80" />}
      </div>
    </section>
  );
}

function WhyGreenBasket() {
  return (
    <section
      aria-labelledby="why-title"
      className="bg-[#1d4934] py-16 text-[#f5f3eb] sm:py-20"
    >
      <div className="mx-auto max-w-[1440px] px-5 sm:px-8 lg:px-12">
        <div className="grid gap-8 border-b border-[#59765f] pb-8 md:grid-cols-[0.9fr_1.1fr] md:items-end md:gap-12">
          <div>
            <p className="mb-3 text-[0.66rem] font-semibold tracking-[0.18em] text-[#c1d0b9] uppercase">
              The GreenBasket difference
            </p>
            <h2
              id="why-title"
              className="max-w-lg font-serif text-4xl leading-[1.04] tracking-[-0.04em] sm:text-5xl"
            >
              A little more clarity in the weekly shop.
            </h2>
          </div>
          <p className="max-w-xl text-sm leading-7 text-[#d7e1d2]">
            GreenBasket brings product listings, store details and order
            information into one marketplace experience. Choose what works for
            your household from the options shown.
          </p>
        </div>

        <div className="grid gap-x-8 sm:grid-cols-2 lg:grid-cols-4">
          {BENEFITS.map(({ title, description, Icon }, index) => (
            <article
              key={title}
              className="border-b border-[#59765f] py-6 sm:py-7 lg:border-b-0 lg:border-r lg:pr-6 lg:last:border-r-0"
            >
              <span
                className="mb-5 flex size-10 items-center justify-center border border-[#759078] text-[#e1e8d8]"
                aria-hidden="true"
              >
                <Icon className="size-[18px]" />
              </span>
              <p className="mb-2 text-[0.62rem] font-semibold tracking-[0.14em] text-[#b9cbb1] uppercase">
                0{index + 1}
              </p>
              <h3 className="font-serif text-xl text-[#f5f3eb]">{title}</h3>
              <p className="mt-2 max-w-xs text-sm leading-6 text-[#d0ddcd]">
                {description}
              </p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

function MarketplaceStory() {
  return (
    <section
      aria-labelledby="story-title"
      className="mx-auto grid max-w-[1440px] gap-8 px-5 py-16 sm:px-8 sm:py-20 lg:grid-cols-[0.8fr_1.2fr] lg:items-center lg:gap-16 lg:px-12"
    >
      <div className="relative flex min-h-64 flex-col justify-between border border-[#c9d4c3] bg-[#e8ebdf] p-7 sm:min-h-80 sm:p-10">
        <p className="text-[0.65rem] font-semibold tracking-[0.18em] text-[#718460] uppercase">
          GreenBasket / Marketplace
        </p>
        <div>
          <p className="font-serif text-[clamp(2.5rem,5vw,4.5rem)] leading-[0.9] tracking-[-0.055em] text-[#294331]">
            Browse.
            <br />
            Compare.
            <br />
            Choose.
          </p>
          <div className="mt-6 h-px w-16 bg-[#819475]" aria-hidden="true" />
        </div>
        <p className="text-xs tracking-[0.12em] text-[#71806e] uppercase">
          A clearer everyday shop
        </p>
      </div>

      <div className="py-2">
        <p className="mb-4 text-[0.66rem] font-semibold tracking-[0.18em] text-[#718460] uppercase">
          Discover GreenBasket
        </p>
        <h2
          id="story-title"
          className="max-w-2xl font-serif text-[clamp(2.5rem,5vw,4.5rem)] leading-[0.98] tracking-[-0.05em] text-[#1b3c2a]"
        >
          One marketplace, many ways to fill the basket.
        </h2>
        <p className="mt-5 max-w-xl text-sm leading-7 text-[#596a5d] sm:text-base">
          GreenBasket brings together products listed by its stores in one
          catalogue. Search the range, see the listed store and current price,
          then choose what you would like to add to your customer basket.
        </p>
        <MotionButtonFeedback>
          <ButtonLink
            href="/shop"
            size="lg"
            className="mt-7 h-11 rounded-sm bg-[#1d4934] px-5 text-white hover:bg-[#153a29]"
          >
            Explore the GreenBasket shop
            <ArrowRight aria-hidden="true" className="size-4" />
          </ButtonLink>
        </MotionButtonFeedback>
      </div>
    </section>
  );
}

function CatalogInlineError({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-y border-[#dec7ba] bg-[#fff9f4] px-4 py-4 text-sm text-[#785642]">
      <p>Catalogue information is temporarily unavailable.</p>
      <button
        type="button"
        onClick={onRetry}
        className="font-semibold text-[#31573d] underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#47724f]"
      >
        Retry
      </button>
    </div>
  );
}

function CatalogFailure({
  message,
  onRetry,
}: {
  message: string;
  onRetry: () => void;
}) {
  return (
    <div
      role="alert"
      className="border border-[#dec7ba] bg-[#fff9f4] px-6 py-9 text-center"
    >
      <p className="font-serif text-2xl text-[#49372d]">
        Catalogue details could not be loaded.
      </p>
      <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-[#786557]">
        {message}
      </p>
      <Button
        type="button"
        onClick={onRetry}
        className="mt-5 rounded-sm bg-[#1d4934] text-white hover:bg-[#153a29]"
      >
        Try again
      </Button>
    </div>
  );
}

function ProductCardsSkeleton() {
  return (
    <div
      className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 sm:gap-x-6 lg:grid-cols-4 lg:gap-x-7"
      aria-label="Loading featured products"
      aria-busy="true"
    >
      {Array.from({ length: 4 }, (_, index) => (
        <div key={index}>
          <div className="aspect-[4/4.65] animate-pulse bg-[#e0e4db]" />
          <div className="mt-4 h-3 w-1/3 animate-pulse bg-[#dce2d7]" />
          <div className="mt-3 h-6 w-4/5 animate-pulse bg-[#dce2d7]" />
        </div>
      ))}
      <span className="sr-only">Loading featured products from the catalogue.</span>
    </div>
  );
}

function OfferSkeleton() {
  return (
    <div
      className="grid gap-px bg-[#d5dccf] lg:grid-cols-2"
      aria-label="Loading special offers"
      aria-busy="true"
    >
      <div className="aspect-[1.4] animate-pulse bg-[#e0e4db]" />
      <div className="min-h-64 animate-pulse bg-[#e8ebdf]" />
      <span className="sr-only">Loading current discounted products.</span>
    </div>
  );
}
