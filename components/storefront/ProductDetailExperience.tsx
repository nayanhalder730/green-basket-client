"use client";

import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  MapPin,
  Minus,
  Plus,
  ShoppingBasket,
  Sprout,
  Tag,
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/components/providers/AuthProvider";
import { useCart } from "@/components/storefront/CartProvider";
import { ProductImage } from "@/components/storefront/ProductImage";
import { Button, ButtonLink } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ApiRequestError, cartApi, productApi, storeApi } from "@/lib/api";
import { buildProductLoginUrl, getDashboardPath } from "@/lib/auth-roles";
import {
  formatCategory,
  formatProductPrice,
  getCartMutationErrorMessage,
  getProductPrice,
} from "@/lib/catalog-utils";
import type { Product } from "@/lib/product-types";
import type { Store } from "@/lib/store-types";

type ProductState =
  | { productId: string; status: "ready"; product: Product }
  | { productId: string; status: "error"; message: string; notFound: boolean }
  | { productId: string; status: "loading" };

type StoreState =
  | { storeId: string; status: "ready"; store: Store }
  | { storeId: string; status: "error"; message: string; notFound: boolean }
  | { storeId: string; status: "loading" };

const PRODUCT_ID_PATTERN = /^[0-9a-fA-F]{24}$/;
const LOW_STOCK_LIMIT = 5;

export function ProductDetailExperience({ productId }: { productId: string }) {
  const router = useRouter();
  const { status: authStatus, user, restoreSession } = useAuth();
  const { setCart } = useCart();
  const [productState, setProductState] = useState<ProductState>({ productId: "", status: "loading" });
  const [storeState, setStoreState] = useState<StoreState>({ storeId: "", status: "loading" });
  const [retry, setRetry] = useState(0);
  const [storeRetry, setStoreRetry] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const [isAdding, setIsAdding] = useState(false);
  const [selectedImage, setSelectedImage] = useState(0);
  const addLock = useRef(false);
  const validId = PRODUCT_ID_PATTERN.test(productId);

  useEffect(() => {
    if (authStatus !== "unauthenticated" || !validId) return;
    router.replace(buildProductLoginUrl(productId) ?? "/login");
  }, [authStatus, productId, router, validId]);

  useEffect(() => {
    if (!validId) return;
    const controller = new AbortController();
    void productApi.getById(productId, controller.signal)
      .then(({ product }) => {
        if (!controller.signal.aborted) setProductState({ productId, status: "ready", product });
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setProductState({
          productId,
          status: "error",
          message: error instanceof Error ? error.message : "Product details could not be loaded.",
          notFound: error instanceof ApiRequestError && error.status === 404,
        });
      });
    return () => controller.abort();
  }, [productId, retry, validId]);

  const productResult = productState.productId === productId
    ? productState
    : ({ productId, status: "loading" as const });
  const storeId = productResult.status === "ready" ? productResult.product.storeId : null;

  useEffect(() => {
    if (!storeId) return;
    const controller = new AbortController();
    void storeApi.getById(storeId, controller.signal)
      .then(({ store }) => {
        if (!controller.signal.aborted) setStoreState({ storeId, status: "ready", store });
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setStoreState({
          storeId,
          status: "error",
          message: error instanceof Error ? error.message : "Store information could not be loaded.",
          notFound: error instanceof ApiRequestError && error.status === 404,
        });
      });
    return () => controller.abort();
  }, [storeId, storeRetry]);

  const storeResult = storeId && storeState.storeId === storeId
    ? storeState
    : ({ storeId: storeId ?? "", status: "loading" as const });

  if (!validId) {
    return <ProductMessage title="This product address is not valid." message="Product pages use the catalogue identifier from GreenBasket." action={<BackToShop />} />;
  }
  if (authStatus === "error") {
    return <ProductMessage title="We couldn't verify your account." message="Retry your secure session check to continue to this product." action={<Button onClick={() => void restoreSession()} variant="outline">Retry session check</Button>} />;
  }
  if (authStatus === "unauthenticated") return <ProductDetailSkeleton />;
  if (productResult.status === "loading") return <ProductDetailSkeleton />;
  if (productResult.status === "error") {
    return (
      <ProductMessage
        eyebrow={productResult.notFound ? "No longer listed" : "Unable to load"}
        title={productResult.notFound ? "This product could not be found." : "We couldn't load this product."}
        message={productResult.message}
        action={<>{!productResult.notFound ? <Button type="button" onClick={() => setRetry((count) => count + 1)}>Try again</Button> : null}<BackToShop /></>}
      />
    );
  }

  const product = productResult.product;
  const images = [...new Set(product.images.filter((image) => typeof image === "string" && image.trim()))];
  const galleryImages = images.slice(0, 4);
  const activeImage = galleryImages[selectedImage] ?? galleryImages[0] ?? null;
  const store = storeResult.status === "ready" ? storeResult.store : null;
  const discounted = product.price > 0 && product.discountPrice !== null && product.discountPrice >= 0 && product.discountPrice < product.price;
  const discountPercent = discounted ? Math.round(((product.price - product.discountPrice!) / product.price) * 100) : 0;
  const stockAvailable = product.isActive && product.stock > 0;
  const lowStock = stockAvailable && product.stock <= LOW_STOCK_LIMIT;
  const unavailableStore = !storeId || storeResult.status === "ready" && !storeResult.store.isActive || storeResult.status === "error" && storeResult.notFound;
  const customerOnly = authStatus === "authenticated" && user?.role !== "customer";
  const storePending = Boolean(storeId) && storeResult.status === "loading";
  const addDisabled = !stockAvailable || unavailableStore || storeResult.status !== "ready" || isAdding || authStatus !== "authenticated" || customerOnly;

  async function handleAddToCart() {
    if (addLock.current || addDisabled) return;
    if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > product.stock) {
      toast.error("Choose a quantity within available stock.");
      return;
    }
    if (authStatus !== "authenticated" || user?.role !== "customer") {
      router.push(buildProductLoginUrl(product.id) ?? "/login");
      return;
    }
    addLock.current = true;
    setIsAdding(true);
    try {
      const { cart } = await cartApi.addItem({ productId: product.id, quantity });
      setCart(cart);
      toast.success(`${product.name} added to your basket.`);
    } catch (error) {
      toast.error(getCartMutationErrorMessage(error));
    } finally {
      addLock.current = false;
      setIsAdding(false);
    }
  }

  const stockLabel = !product.isActive
    ? "Not currently available"
    : product.stock === 0
      ? "Out of stock"
      : lowStock
        ? `Only ${product.stock} ${product.unit} left`
        : `${product.stock} ${product.unit} available`;

  return (
    <div className="h-auto min-h-[calc(100svh-76px)] lg:h-[calc(100svh-76px)] lg:min-h-0 lg:overflow-hidden">
      <div className="mx-auto flex h-full max-w-[1320px] flex-col px-4 py-3 sm:px-7 sm:py-4 lg:px-10">
        <Link href="/shop" className="mb-2 inline-flex min-h-9 w-fit shrink-0 items-center gap-2 text-sm font-medium text-[#647267] transition-colors hover:text-[#1d4934] focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#47724f]">
          <ArrowLeft aria-hidden="true" className="size-4" /> Back to the market
        </Link>

        <div className="grid min-h-0 flex-1 gap-5 pb-2 lg:grid-cols-[minmax(0,1.04fr)_minmax(0,0.96fr)] lg:items-center lg:gap-10">
          <section aria-label={`${product.name} images`} className="flex min-h-0 flex-col justify-center">
            <div className="relative mx-auto h-[min(68vw,330px)] w-full max-w-[540px] overflow-hidden border border-[#e2e5dc] bg-[#f0f0e8] sm:h-[min(50vw,390px)] lg:h-[min(57svh,470px)]">
              <ProductImage key={activeImage ?? "no-image"} src={activeImage} alt={product.name} priority fit="contain" className="size-full bg-[#f0f0e8]" />
              {discounted ? <span className="absolute left-4 top-4 inline-flex items-center gap-1.5 bg-[#244b36] px-3 py-2 text-xs font-semibold tracking-wide text-white"><Tag aria-hidden="true" className="size-3.5" /> Save {discountPercent}%</span> : product.isFeatured ? <span className="absolute left-4 top-4 bg-[#244b36] px-3 py-2 text-xs font-semibold tracking-wide text-white">Featured</span> : null}
            </div>
            {galleryImages.length > 1 ? (
              <div className="mt-3 flex justify-center gap-2" aria-label="Product image gallery">
                {galleryImages.map((image, index) => (
                  <button key={image} type="button" onClick={() => setSelectedImage(index)} aria-label={`Show product image ${index + 1}`} aria-pressed={selectedImage === index} className={`relative size-14 overflow-hidden border bg-[#f0f0e8] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#315b42] ${selectedImage === index ? "border-[#315b42]" : "border-[#d9dfd4]"}`}>
                    <ProductImage src={image} alt="" fit="contain" className="size-full" />
                  </button>
                ))}
              </div>
            ) : null}
          </section>

          <section aria-labelledby="product-title" className="min-h-0 lg:max-h-full lg:overflow-y-auto lg:py-2">
            <div className="flex items-center gap-2 text-xs font-semibold tracking-[0.15em] text-[#718460] uppercase">
              <Sprout aria-hidden="true" className="size-4" /> {formatCategory(product.category)}
              {product.brand ? <span className="ml-1 border-l border-[#cbd4c8] pl-3 text-[#738072]">{product.brand}</span> : null}
            </div>
            <h1 id="product-title" className="mt-2 font-serif text-[clamp(2rem,3.3vw,3.35rem)] leading-[0.98] tracking-[-0.045em] text-[#1b3c2a]">{product.name}</h1>

            <div className="mt-4 flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <p className="font-serif text-3xl font-semibold tabular-nums tracking-[-0.035em] text-[#1d4934]">{formatProductPrice(getProductPrice(product))}</p>
              {discounted ? <p className="text-base tabular-nums text-[#788676] line-through">{formatProductPrice(product.price)}</p> : null}
              <span className="text-sm text-[#738072]">per {product.unit}</span>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2">
              <span className={`inline-flex items-center gap-1.5 border px-2.5 py-1.5 text-xs font-medium ${stockAvailable ? lowStock ? "border-[#e4d5b8] bg-[#f7f0e3] text-[#795a2c]" : "border-[#d3dfcf] bg-[#edf3e9] text-[#315c3d]" : "border-[#e7d3cc] bg-[#fbf0eb] text-[#91483c]"}`}>
                {stockAvailable ? <Check aria-hidden="true" className="size-3.5" /> : null}{unavailableStore ? "Store not currently available" : stockLabel}
              </span>
              {product.isActive ? null : <span className="text-xs text-[#8a5944]">This listing is inactive.</span>}
            </div>

            <div className="mt-4 grid gap-3 border-y border-[#d9dfd4] py-3 sm:grid-cols-2">
              <div className="min-w-0">
                <p className="text-[0.64rem] font-semibold tracking-[0.13em] text-[#7b8878] uppercase">Sold by</p>
                {store ? <p className="mt-1 truncate text-sm font-semibold text-[#2e4935]">{store.name}</p> : storeResult.status === "error" ? <p className="mt-1 text-sm text-[#8a5944]">Store information unavailable</p> : <p className="mt-1 text-sm text-[#758273]" aria-live="polite">Loading store…</p>}
                {store?.address ? <p className="mt-0.5 flex items-start gap-1 text-xs leading-4 text-[#788676]"><MapPin aria-hidden="true" className="mt-0.5 size-3 shrink-0" />{store.address}</p> : null}
              </div>
              <div>
                <p className="text-[0.64rem] font-semibold tracking-[0.13em] text-[#7b8878] uppercase">Category</p>
                <p className="mt-1 text-sm font-medium text-[#2e4935]">{formatCategory(product.category)}</p>
              </div>
            </div>

            {product.description ? <div className="mt-4">
              <h2 className="text-[0.64rem] font-semibold tracking-[0.13em] text-[#71806e] uppercase">About this product</h2>
              <p className="mt-1 max-h-24 overflow-y-auto whitespace-pre-line text-sm leading-5 text-[#596a5d]">{product.description}</p>
            </div> : null}

            <div className="mt-4 border-t border-[#d9dfd4] pt-4">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <label htmlFor="product-quantity" className="mb-2 block text-[0.64rem] font-semibold tracking-[0.13em] text-[#71806e] uppercase">Quantity</label>
                  <div className="flex h-11 items-center border border-[#cfd7cb] bg-[#fbfaf6]">
                    <Button type="button" variant="ghost" size="icon" aria-label="Decrease quantity" disabled={quantity <= 1 || !stockAvailable} onClick={() => setQuantity((current) => Math.max(1, current - 1))} className="size-10 rounded-none text-[#37563d]"><Minus aria-hidden="true" className="size-4" /></Button>
                    <Input id="product-quantity" type="number" inputMode="numeric" min={1} max={Math.max(product.stock, 1)} step={1} value={quantity} onChange={(event) => { const next = Number(event.target.value); if (Number.isSafeInteger(next)) setQuantity(Math.min(Math.max(next, 1), Math.max(product.stock, 1))); }} aria-label={`Quantity for ${product.name}`} disabled={!stockAvailable} className="h-10 w-14 rounded-none border-0 bg-transparent px-1 text-center tabular-nums focus-visible:ring-0" />
                    <Button type="button" variant="ghost" size="icon" aria-label="Increase quantity" disabled={quantity >= product.stock || !stockAvailable} onClick={() => setQuantity((current) => Math.min(product.stock, current + 1))} className="size-10 rounded-none text-[#37563d]"><Plus aria-hidden="true" className="size-4" /></Button>
                  </div>
                </div>
                <div className="flex flex-1 flex-wrap gap-2 sm:justify-end">
                  <Button type="button" size="lg" onClick={handleAddToCart} disabled={addDisabled} aria-busy={isAdding} className="h-11 min-w-44 flex-1 rounded-sm bg-[#1d4934] px-4 text-white hover:bg-[#153a29] sm:flex-none">
                    <ShoppingBasket aria-hidden="true" className="size-4" /> {isAdding ? "Adding…" : customerOnly ? "Customer account required" : "Add to cart"}
                  </Button>
                  <Button type="button" size="lg" variant="outline" disabled={addDisabled} onClick={() => {
                    if (!stockAvailable || unavailableStore || storePending) return;
                    if (authStatus !== "authenticated" || user?.role !== "customer") {
                      router.push(buildProductLoginUrl(product.id) ?? "/login");
                      return;
                    }
                    router.push(`/checkout?buy_now=${encodeURIComponent(product.id)}&quantity=${quantity}`);
                  }} className="h-11 min-w-32 flex-1 rounded-sm border-[#1d4934] text-[#1d4934] hover:bg-[#eef2e9] sm:flex-none">Buy now <ArrowRight aria-hidden="true" className="size-4" /></Button>
                </div>
              </div>
              {customerOnly ? <p role="status" className="mt-2 text-xs text-[#8a5944]">Cart actions are available to customer accounts only. <Link href={user ? getDashboardPath(user.role) : "/login"} className="font-medium underline underline-offset-2">Return to your account</Link>.</p> : null}
              {storeResult.status === "error" && !storeResult.notFound ? <div className="mt-2 text-xs text-[#8a5944]" role="status"><p>{storeResult.message}</p><Button type="button" variant="link" onClick={() => { setStoreState({ storeId: storeResult.storeId, status: "loading" }); setStoreRetry((count) => count + 1); }} className="mt-1 h-auto p-0 text-xs text-[#1d4934]">Retry store details</Button></div> : null}
              <p className="mt-2 text-[0.68rem] leading-4 text-[#788676]">Price and availability are checked again when you add this product or begin checkout.</p>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

function ProductMessage({
  eyebrow = "Product details",
  title,
  message,
  action,
}: {
  eyebrow?: string;
  title: string;
  message: string;
  action: ReactNode;
}) {
  return <main className="flex min-h-[calc(100svh-76px)] items-center justify-center px-5 py-10"><div className="max-w-xl border-y border-[#d9dfd4] py-10 text-center"><p className="text-[0.65rem] font-semibold tracking-[0.17em] text-[#718460] uppercase">{eyebrow}</p><h1 className="mt-3 font-serif text-3xl tracking-tight text-[#1b3c2a]">{title}</h1><p className="mt-3 text-sm leading-6 text-[#68766a]">{message}</p><div className="mt-6 flex justify-center gap-3">{action}</div></div></main>;
}

function ProductDetailSkeleton() {
  return <div role="status" aria-label="Loading product details" aria-busy="true" className="grid min-h-[calc(100svh-76px)] gap-6 px-5 py-6 sm:px-8 lg:h-[calc(100svh-76px)] lg:min-h-0 lg:grid-cols-2 lg:items-center lg:px-12"><div className="mx-auto h-[min(62vw,390px)] w-full max-w-[540px] animate-pulse bg-[#e6e8dd] lg:h-[min(57svh,470px)]" /><div className="space-y-4"><div className="h-3 w-28 animate-pulse bg-[#e0e4db]" /><div className="h-12 w-3/4 animate-pulse bg-[#e0e4db]" /><div className="h-8 w-40 animate-pulse bg-[#e0e4db]" /><div className="h-20 animate-pulse bg-[#e0e4db]" /><div className="h-24 animate-pulse bg-[#e0e4db]" /><span className="sr-only">Loading product information.</span></div></div>;
}

function BackToShop() {
  return <ButtonLink href="/shop" variant="outline" className="rounded-sm border-[#bdcbb8] bg-transparent text-[#284a34]"><ArrowLeft aria-hidden="true" /> Back to shop</ButtonLink>;
}
