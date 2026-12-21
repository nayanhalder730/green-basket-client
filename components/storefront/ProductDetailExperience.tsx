"use client";

import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Check,
  Minus,
  Plus,
  ShoppingBasket,
  Tag,
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/components/providers/AuthProvider";
import { ProductImage } from "@/components/storefront/ProductImage";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ApiRequestError, cartApi, productApi, storeApi } from "@/lib/api";
import type { Product } from "@/lib/product-types";
import type { Store } from "@/lib/store-types";
import {
  buildProductLoginUrl,
  getDashboardPath,
} from "@/lib/auth-roles";
import {
  formatCategory,
  formatProductPrice,
  getCartMutationErrorMessage,
  getProductPrice,
} from "@/lib/catalog-utils";
import { useCart } from "@/components/storefront/CartProvider";

type ProductState =
  | { productId: string; status: "ready"; product: Product }
  | { productId: string; status: "error"; message: string; notFound: boolean }
  | { productId: string; status: "loading" };

type StoreState =
  | { storeId: string; status: "ready"; store: Store }
  | {
      storeId: string;
      status: "error";
      message: string;
      notFound: boolean;
    }
  | { storeId: string; status: "loading" };

const PRODUCT_ID_PATTERN = /^[0-9a-fA-F]{24}$/;

export function ProductDetailExperience({ productId }: { productId: string }) {
  const router = useRouter();
  const { status: authStatus, user } = useAuth();
  const { setCart } = useCart();
  const [productState, setProductState] = useState<ProductState>({
    productId: "",
    status: "loading",
  });
  const [storeState, setStoreState] = useState<StoreState>({
    storeId: "",
    status: "loading",
  });
  const [retry, setRetry] = useState(0);
  const [storeRetry, setStoreRetry] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const [isAdding, setIsAdding] = useState(false);
  const [selectedImage, setSelectedImage] = useState(0);
  const validId = PRODUCT_ID_PATTERN.test(productId);

  useEffect(() => {
    if (!validId) return;
    const controller = new AbortController();
    void productApi
      .getById(productId, controller.signal)
      .then(({ product }) => {
        setProductState({ productId, status: "ready", product });
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setProductState({
          productId,
          status: "error",
          message:
            error instanceof Error
              ? error.message
              : "Product details could not be loaded.",
          notFound: error instanceof ApiRequestError && error.status === 404,
        });
      });
    return () => controller.abort();
  }, [productId, retry, validId]);

  const productResult =
    productState.productId === productId
      ? productState
      : ({ productId, status: "loading" as const });
  const storeId =
    productResult.status === "ready" ? productResult.product.storeId : null;

  useEffect(() => {
    if (!storeId) return;
    const controller = new AbortController();
    void storeApi
      .getById(storeId, controller.signal)
      .then(({ store }) => {
        setStoreState({ storeId, status: "ready", store });
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setStoreState({
          storeId,
          status: "error",
          message:
            error instanceof Error
              ? error.message
              : "Store information could not be loaded.",
          notFound: error instanceof ApiRequestError && error.status === 404,
        });
      });
    return () => controller.abort();
  }, [storeId, storeRetry]);

  const storeResult =
    storeId && storeState.storeId === storeId
      ? storeState
      : ({ storeId: storeId ?? "", status: "loading" as const });

  if (!validId) {
    return (
      <ProductMessage
        eyebrow="Product details"
        title="This product address is not valid."
        message="Product pages use the catalogue identifier from GreenBasket."
        action={<BackToShop />}
      />
    );
  }

  if (productResult.status === "loading") {
    return <ProductDetailSkeleton />;
  }

  if (productResult.status === "error") {
    return (
      <ProductMessage
        eyebrow={productResult.notFound ? "No longer listed" : "Unable to load"}
        title={
          productResult.notFound
            ? "This product could not be found."
            : "We couldn't load this product."
        }
        message={productResult.message}
        action={
          <>
            {!productResult.notFound ? (
              <Button
                type="button"
                onClick={() => setRetry((count) => count + 1)}
                className="rounded-sm bg-[#1d4934] text-white hover:bg-[#153a29]"
              >
                Try again
              </Button>
            ) : null}
            <BackToShop />
          </>
        }
      />
    );
  }

  const product = productResult.product;
  const images = product.images.filter(Boolean);
  const activeImage = images[selectedImage] ?? images[0] ?? null;
  const store =
    storeResult.status === "ready" ? storeResult.store : null;
  const discounted =
    product.discountPrice !== null &&
    product.discountPrice >= 0 &&
    product.discountPrice < product.price;
  const stockAvailable = product.stock > 0 && product.isActive;
  const unavailableStore =
    (storeResult.status === "ready" && !storeResult.store.isActive) ||
    (storeResult.status === "error" && storeResult.notFound);
  const customerOnly =
    authStatus === "authenticated" && user?.role !== "customer";
  const addDisabled =
    !stockAvailable ||
    unavailableStore ||
    isAdding ||
    authStatus === "loading" ||
    customerOnly;

  async function handleAddToCart() {
    if (!stockAvailable || unavailableStore || isAdding) return;

    if (authStatus === "authenticated" && user?.role !== "customer") {
      toast.error("Only customer accounts can add products to a basket.");
      return;
    }

    if (authStatus !== "authenticated" || user?.role !== "customer") {
      const loginUrl = buildProductLoginUrl(product.id);
      if (!loginUrl) {
        toast.error("This product cannot be added from its current address.");
        return;
      }
      router.push(loginUrl);
      return;
    }

    if (!Number.isSafeInteger(quantity) || quantity < 1) {
      toast.error("Choose a valid quantity before adding this product.");
      return;
    }
    if (quantity > product.stock) {
      toast.error("The selected quantity is greater than the available stock.");
      return;
    }

    setIsAdding(true);
    try {
      const { cart } = await cartApi.addItem({
        productId: product.id,
        quantity,
      });
      setCart(cart);
      toast.success(`${product.name} added to your basket.`);
    } catch (error) {
      toast.error(getCartMutationErrorMessage(error));
    } finally {
      setIsAdding(false);
    }
  }

  const stockMessage =
    product.stock > 0
      ? `${product.stock} ${product.unit} available`
      : "Currently out of stock";

  return (
    <div className="mx-auto max-w-[1440px] px-5 pb-20 pt-7 sm:px-8 sm:pt-10 lg:px-12">
      <Link
        href="/shop"
        className="mb-7 inline-flex min-h-10 items-center gap-2 rounded-sm text-sm font-medium text-[#5c705f] transition-colors hover:text-[#1d4934] focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#47724f]"
      >
        <ArrowLeft aria-hidden="true" className="size-4" />
        Back to the market
      </Link>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1.05fr)_minmax(380px,0.8fr)] lg:items-start lg:gap-14">
        <section aria-label={`${product.name} images`} className="min-w-0">
          <div className="relative">
            <ProductImage
              key={activeImage ?? "no-image"}
              src={activeImage}
              alt={product.name}
              priority
              className="aspect-[0.96] w-full bg-[#e7e9dd] sm:aspect-[1.12] lg:aspect-[0.96]"
            />
            {product.isFeatured ? (
              <span className="absolute top-4 left-4 inline-flex items-center gap-1.5 bg-[#1d4934] px-3 py-2 text-xs font-semibold tracking-[0.1em] text-white uppercase">
                <Tag aria-hidden="true" className="size-3.5" />
                Featured
              </span>
            ) : null}
          </div>
          {images.length > 1 ? (
            <div className="mt-3 flex gap-3 overflow-x-auto pb-1" aria-label="Choose product image">
              {images.map((image, index) => (
                <button
                  type="button"
                  key={`${image}-${index}`}
                  onClick={() => setSelectedImage(index)}
                  aria-label={`Show product image ${index + 1}`}
                  aria-pressed={selectedImage === index}
                  className={`relative size-[4.5rem] shrink-0 overflow-hidden border-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#47724f] ${
                    selectedImage === index
                      ? "border-[#1d4934]"
                      : "border-transparent"
                  }`}
                >
                  <ProductImage
                    src={image}
                    alt=""
                    className="size-full"
                  />
                </button>
              ))}
            </div>
          ) : null}
          <div className="mt-6 hidden border-t border-[#d9dfd4] pt-5 sm:block">
            <p className="text-[0.65rem] font-semibold tracking-[0.15em] text-[#788676] uppercase">
              Product notes
            </p>
            <p className="mt-2 max-w-xl text-sm leading-6 text-[#647267]">
              Product details and availability are provided by the selected
              GreenBasket store and may change as its catalogue is updated.
            </p>
          </div>
        </section>

        <section aria-labelledby="product-title" className="min-w-0 lg:pt-5">
          <p className="mb-5 flex items-center gap-2 text-[0.67rem] font-semibold tracking-[0.18em] text-[#718460] uppercase">
            <span className="h-px w-8 bg-[#8b9c7b]" />
            {formatCategory(product.category)}
          </p>
          {product.brand ? (
            <p className="mb-2 text-xs font-semibold tracking-[0.14em] text-[#758273] uppercase">
              {product.brand}
            </p>
          ) : null}
          <h1
            id="product-title"
            className="font-serif text-[clamp(2.6rem,5vw,4.6rem)] leading-[0.98] tracking-[-0.055em] text-[#1b3c2a]"
          >
            {product.name}
          </h1>

          <div className="mt-6 flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <p className="font-serif text-3xl font-semibold tabular-nums tracking-[-0.035em] text-[#1d4934]">
              {formatProductPrice(getProductPrice(product))}
            </p>
            {discounted ? (
              <>
                <p className="text-base tabular-nums text-[#788676] line-through">
                  {formatProductPrice(product.price)}
                </p>
                <span className="bg-[#e5eadf] px-2 py-1 text-[0.65rem] font-semibold tracking-wide text-[#476343] uppercase">
                  <span className="sr-only">Discounted price</span>
                  Price reduced
                </span>
              </>
            ) : null}
            <span className="w-full text-sm text-[#738072]">per {product.unit}</span>
          </div>

          <div className="mt-7 grid gap-0 border-y border-[#d9dfd4]">
            <DetailRow label="From this store">
              {store ? (
                <span>{store.name}</span>
              ) : storeResult.status === "error" ? (
                <span className="text-[#8a5944]" role="status">
                  Store information unavailable
                </span>
              ) : storeId ? (
                <span className="text-[#758273]" aria-live="polite">
                  Loading store…
                </span>
              ) : (
                <span className="text-[#758273]">Store unavailable</span>
              )}
            </DetailRow>
            <DetailRow label="Availability">
              <span
                className={
                  stockAvailable && !unavailableStore
                    ? "inline-flex items-center gap-1.5 text-[#4e7049]"
                    : "text-[#98523f]"
                }
              >
                {stockAvailable && !unavailableStore ? (
                  <Check aria-hidden="true" className="size-4" />
                ) : null}
                {unavailableStore
                  ? "Store not currently available"
                  : product.isActive
                    ? stockMessage
                    : "Product not currently active"}
              </span>
            </DetailRow>
            <DetailRow label="Unit">{product.unit}</DetailRow>
          </div>

          {product.description ? (
            <div className="mt-7">
              <h2 className="mb-2 text-xs font-semibold tracking-[0.15em] text-[#71806e] uppercase">
                About this product
              </h2>
              <p className="max-w-2xl whitespace-pre-line text-sm leading-7 text-[#596a5d]">
                {product.description}
              </p>
            </div>
          ) : null}

          <div className="mt-8 border-t border-[#d9dfd4] pt-6">
            <label
              htmlFor="product-quantity"
              className="mb-3 block text-xs font-semibold tracking-[0.13em] text-[#71806e] uppercase"
            >
              Quantity
            </label>
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex h-11 items-center border border-[#cfd7cb] bg-[#fbfaf6]">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label="Decrease quantity"
                  disabled={quantity <= 1 || !stockAvailable}
                  onClick={() => setQuantity((current) => Math.max(1, current - 1))}
                  className="size-10 rounded-none text-[#37563d]"
                >
                  <Minus aria-hidden="true" className="size-4" />
                </Button>
                <Input
                  id="product-quantity"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={Math.max(product.stock, 1)}
                  step={1}
                  value={quantity}
                  onChange={(event) => {
                    const next = Number(event.target.value);
                    if (Number.isSafeInteger(next)) {
                      setQuantity(
                        Math.min(Math.max(next, 1), Math.max(product.stock, 1))
                      );
                    }
                  }}
                  aria-label={`Quantity for ${product.name}`}
                  disabled={!stockAvailable}
                  className="h-10 w-14 rounded-none border-0 bg-transparent px-1 text-center tabular-nums focus-visible:ring-0"
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label="Increase quantity"
                  disabled={quantity >= product.stock || !stockAvailable}
                  onClick={() =>
                    setQuantity((current) => Math.min(product.stock, current + 1))
                  }
                  className="size-10 rounded-none text-[#37563d]"
                >
                  <Plus aria-hidden="true" className="size-4" />
                </Button>
              </div>

              <Button
                type="button"
                size="lg"
                onClick={handleAddToCart}
                disabled={addDisabled}
                className="h-11 min-w-48 flex-1 rounded-sm bg-[#1d4934] px-5 text-white hover:bg-[#153a29] sm:flex-none"
              >
                <ShoppingBasket aria-hidden="true" className="size-4" />
                {isAdding
                  ? "Adding…"
                  : authStatus === "authenticated" && user?.role === "customer"
                    ? "Add to basket"
                    : "Sign in to add"}
              </Button>
            </div>
            {customerOnly ? (
              <p className="mt-3 text-sm text-[#8a5944]" role="status">
                Cart actions are available to customer accounts only.{" "}
                <Link
                  href={user ? getDashboardPath(user.role) : "/login"}
                  className="font-medium underline underline-offset-2"
                >
                  Return to your account
                </Link>
                .
              </p>
            ) : null}
            {!stockAvailable && product.isActive ? (
              <p className="mt-3 text-sm text-[#8a5944]" role="status">
                This product is not currently available to add.
              </p>
            ) : null}
            {unavailableStore ? (
              <p className="mt-3 text-sm text-[#8a5944]" role="status">
                This store is not currently available, so the item cannot be added.
              </p>
            ) : null}
            {authStatus === "loading" ? (
              <p className="mt-3 text-xs text-[#758273]" aria-live="polite">
                Checking your customer session…
              </p>
            ) : null}
            {storeResult.status === "error" ? (
              <div className="mt-3 text-xs text-[#8a5944]" role="status">
                <p>{storeResult.message}</p>
                {!storeResult.notFound ? (
                  <Button
                    type="button"
                    variant="link"
                    onClick={() => {
                      setStoreState({ storeId: storeResult.storeId, status: "loading" });
                      setStoreRetry((count) => count + 1);
                    }}
                    className="mt-1 h-auto p-0 text-xs text-[#1d4934]"
                  >
                    Retry store details
                  </Button>
                ) : null}
              </div>
            ) : null}
          </div>

          <p className="mt-6 text-xs leading-5 text-[#788676]">
            Basket totals and availability are confirmed by the store when you
            add the item.
          </p>
        </section>
      </div>
    </div>
  );
}

function DetailRow({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="grid grid-cols-[minmax(110px,0.38fr)_1fr] gap-4 border-b border-[#e5e8e0] py-4 text-sm last:border-b-0">
      <span className="text-[#768374]">{label}</span>
      <span className="font-medium text-[#2e4935]">{children}</span>
    </div>
  );
}

function ProductMessage({
  eyebrow,
  title,
  message,
  action,
}: {
  eyebrow: string;
  title: string;
  message: string;
  action: ReactNode;
}) {
  return (
    <div className="mx-auto max-w-[1440px] px-5 py-16 sm:px-8 sm:py-24 lg:px-12">
      <div className="mx-auto max-w-2xl border-y border-[#d9dfd4] py-12 text-center sm:py-16">
        <p className="mb-4 text-[0.67rem] font-semibold tracking-[0.18em] text-[#718460] uppercase">
          {eyebrow}
        </p>
        <h1 className="font-serif text-3xl tracking-[-0.03em] text-[#1b3c2a] sm:text-4xl">
          {title}
        </h1>
        <p className="mx-auto mt-3 max-w-lg text-sm leading-6 text-[#68766a]">
          {message}
        </p>
        <div className="mt-7 flex flex-wrap justify-center gap-3">{action}</div>
      </div>
    </div>
  );
}

function ProductDetailSkeleton() {
  return (
    <div
      className="mx-auto grid max-w-[1440px] gap-8 px-5 py-10 sm:px-8 lg:grid-cols-2 lg:gap-14 lg:px-12"
      aria-label="Loading product details"
      aria-busy="true"
    >
      <div className="aspect-square animate-pulse bg-[#e6e8dd]" />
      <div className="space-y-5 py-4">
        <div className="h-3 w-28 animate-pulse bg-[#e0e4db]" />
        <div className="h-14 w-3/4 animate-pulse bg-[#e0e4db]" />
        <div className="h-9 w-40 animate-pulse bg-[#e0e4db]" />
        <div className="mt-8 h-28 animate-pulse bg-[#e0e4db]" />
        <span className="sr-only">Loading product information.</span>
      </div>
    </div>
  );
}

function BackToShop() {
  return (
    <Button
      render={<Link href="/shop" />}
      variant="outline"
      className="rounded-sm border-[#bdcbb8] bg-transparent text-[#284a34]"
    >
      <ArrowLeft aria-hidden="true" />
      Back to shop
    </Button>
  );
}
