"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Minus,
  Plus,
  RefreshCw,
  ShoppingBasket,
  Trash2,
} from "lucide-react";
import { useCart } from "@/components/storefront/CartProvider";
import { ProductImage } from "@/components/storefront/ProductImage";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { ApiRequestError, cartApi } from "@/lib/api";
import {
  canProceedToCheckout,
  canSetCartQuantity,
  getUnavailableItemMessage,
} from "@/lib/cart-utils";
import { formatProductPrice } from "@/lib/catalog-utils";
import {
  acquireSingleSubmitLock,
  releaseSingleSubmitLock,
} from "@/lib/checkout-utils";

function getMutationErrorMessage(error: unknown): string {
  if (error instanceof ApiRequestError && error.status === 409) {
    return "Your basket or product availability changed. We refreshed the basket; review it before continuing.";
  }
  if (error instanceof ApiRequestError && error.status === 401) {
    return "Your customer session may have expired. Sign in again to update your basket.";
  }
  if (error instanceof Error) return error.message;
  return "The basket could not be updated. Refresh and try again.";
}

export function CartPageExperience() {
  const { cart, status, error, setCart, refresh } = useCart();
  const [pendingMutation, setPendingMutation] = useState<string | null>(null);
  const [mutationError, setMutationError] = useState<string | null>(null);
  const [clearDialogOpen, setClearDialogOpen] = useState(false);
  const mutationInFlight = useRef(false);

  async function mutate(
    key: string,
    operation: () => ReturnType<typeof cartApi.removeItem>
  ): Promise<boolean> {
    if (!cart || !acquireSingleSubmitLock(mutationInFlight)) return false;
    setPendingMutation(key);
    setMutationError(null);

    try {
      const result = await operation();
      setCart(result.cart);
      return true;
    } catch (requestError) {
      setMutationError(getMutationErrorMessage(requestError));
      if (
        requestError instanceof ApiRequestError &&
        requestError.status === 409
      ) {
        refresh();
      }
      return false;
    } finally {
      releaseSingleSubmitLock(mutationInFlight);
      setPendingMutation(null);
    }
  }

  const checkoutReady = canProceedToCheckout(cart);
  const isBusy = pendingMutation !== null;

  return (
    <section className="min-h-[65vh] bg-[#f7f5ed] px-4 py-10 text-[#183b2b] sm:px-7 sm:py-14 lg:px-12">
      <div className="mx-auto max-w-[1200px]">
        <Link
          href="/shop"
          className="inline-flex items-center gap-2 rounded-sm text-sm font-medium text-[#53675a] underline-offset-4 hover:text-[#173d2c] hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#47724f]"
        >
          <ArrowLeft aria-hidden="true" className="size-4" />
          Continue shopping
        </Link>

        <div className="mt-7 flex flex-wrap items-end justify-between gap-4 border-b border-[#d9dfd4] pb-6">
          <div>
            <p className="text-[0.68rem] font-semibold tracking-[0.2em] text-[#71806e] uppercase">
              YOUR SELECTION
            </p>
            <h1 className="mt-2 font-serif text-4xl font-medium tracking-[-0.035em] sm:text-5xl">
              Your basket
            </h1>
            <p className="mt-2 max-w-xl text-sm leading-6 text-[#647267]">
              A considered selection, gathered from one GreenBasket store.
            </p>
          </div>
          {cart?.items.length ? (
            <Dialog open={clearDialogOpen} onOpenChange={setClearDialogOpen}>
              <DialogTrigger
                render={
                  <Button
                    type="button"
                    variant="outline"
                    disabled={isBusy}
                    className="border-[#cbd4c8] bg-transparent text-[#42574a] hover:bg-[#edf1e8]"
                  />
                }
              >
                <Trash2 aria-hidden="true" className="size-4" />
                Clear basket
              </DialogTrigger>
              <DialogContent className="border-[#d9dfd4] bg-[#faf9f4] text-[#183b2b]">
                <DialogHeader>
                  <DialogTitle className="font-serif text-2xl">
                    Clear your basket?
                  </DialogTitle>
                  <DialogDescription className="text-[#647267]">
                    All items will be removed from this basket.
                  </DialogDescription>
                </DialogHeader>
                {mutationError ? (
                  <p role="alert" className="text-sm leading-6 text-[#8a4936]">
                    {mutationError}
                  </p>
                ) : null}
                <DialogFooter>
                  <DialogClose
                    render={
                      <Button
                        type="button"
                        variant="outline"
                        className="border-[#cbd4c8] bg-transparent"
                      />
                    }
                  >
                    Keep basket
                  </DialogClose>
                  <Button
                    type="button"
                    disabled={isBusy}
                    onClick={() => {
                      void mutate("clear", () => cartApi.clear()).then((success) => {
                        if (success) setClearDialogOpen(false);
                      });
                    }}
                    className="bg-[#1d4934] text-white hover:bg-[#153a29]"
                  >
                    {pendingMutation === "clear" ? "Clearing…" : "Clear basket"}
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          ) : null}
        </div>

        {status === "loading" || status === "idle" ? (
          <div
            role="status"
            aria-live="polite"
            className="py-16 text-center text-sm text-[#647267]"
          >
            Loading your basket…
          </div>
        ) : status === "error" ? (
          <div className="mx-auto my-12 max-w-xl border border-[#e4c9bd] bg-[#fff7f2] p-6 text-[#754534]">
            <p role="alert">{error ?? "Your basket could not be loaded."}</p>
            {error && /unauthorized|sign in|customer session/i.test(error) ? (
              <Link
                href="/login?next=%2Fcart"
                className="mt-3 inline-flex min-h-9 items-center font-semibold underline-offset-4 hover:underline"
              >
                Sign in again
              </Link>
            ) : null}
            <Button
              type="button"
              variant="outline"
              onClick={refresh}
              className="mt-4 border-[#c6a99c] bg-transparent"
            >
              <RefreshCw aria-hidden="true" className="size-4" />
              Try again
            </Button>
          </div>
        ) : !cart?.items.length ? (
          <section className="mx-auto max-w-xl py-20 text-center">
            <span className="mx-auto flex size-14 items-center justify-center rounded-full border border-[#d2dacd] bg-[#edf1e8] text-[#1d4934]">
              <ShoppingBasket aria-hidden="true" className="size-6" />
            </span>
            <h2 className="mt-5 font-serif text-2xl font-medium">
              Your basket is ready for something good
            </h2>
            <p className="mt-2 text-sm leading-6 text-[#647267]">
              Browse the current catalogue and add groceries from one store.
            </p>
            <Link
              href="/shop"
              className="mt-6 inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-[#1d4934] px-6 text-sm font-semibold text-white transition-colors hover:bg-[#153a29] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#47724f]"
            >
              Explore the shop <ArrowRight aria-hidden="true" className="size-4" />
            </Link>
          </section>
        ) : (
          <div className="grid gap-10 pt-7 lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-14">
            <section aria-labelledby="basket-items-heading">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 id="basket-items-heading" className="font-serif text-xl">
                    {cart.store?.name ?? "Selected store"}
                  </h2>
                  <p className="mt-1 text-xs tracking-wide text-[#71806e] uppercase">
                    {cart.itemCount} {cart.itemCount === 1 ? "item" : "items"}
                  </p>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  disabled={isBusy}
                  onClick={refresh}
                  className="text-[#53675a] hover:bg-[#edf1e8]"
                >
                  <RefreshCw aria-hidden="true" className="size-4" />
                  Refresh basket
                </Button>
              </div>

              {mutationError ? (
                <div className="mb-5 flex items-start gap-3 border border-[#e4c9bd] bg-[#fff7f2] p-4 text-sm text-[#754534]">
                  <AlertTriangle aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                  <div className="min-w-0 flex-1">
                    <p role="alert">{mutationError}</p>
                    {/session may have expired/i.test(mutationError) ? (
                      <Link
                        href="/login?next=%2Fcart"
                        className="mt-1 inline-flex min-h-8 items-center text-sm font-semibold underline-offset-4 hover:underline"
                      >
                        Sign in again
                      </Link>
                    ) : null}
                    <Button
                      type="button"
                      variant="link"
                      onClick={refresh}
                      className="mt-1 h-auto p-0 text-[#754534]"
                    >
                      Refresh basket
                    </Button>
                  </div>
                </div>
              ) : null}

              <div className="border-t border-[#d9dfd4]">
                {cart.items.map((item) => {
                  const name = item.product?.name ?? "Product unavailable";
                  const product = item.product;
                  const itemBusy = pendingMutation === item.productId;
                  const canDecrease =
                    product !== null &&
                    canSetCartQuantity(cart, item, item.quantity - 1);
                  const canIncrease =
                    product !== null &&
                    canSetCartQuantity(cart, item, item.quantity + 1);

                  return (
                    <article
                      key={item.productId}
                      className="grid gap-4 border-b border-[#d9dfd4] py-5 sm:grid-cols-[112px_minmax(0,1fr)_auto] sm:items-start sm:gap-6"
                    >
                      <ProductImage
                        src={product?.images[0]}
                        alt={product?.name ?? "Unavailable grocery"}
                        className="aspect-square w-28 bg-[#e8e9df]"
                      />

                      <div className="min-w-0">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div>
                            {product?.brand ? (
                              <p className="text-[0.65rem] font-semibold tracking-[0.16em] text-[#71806e] uppercase">
                                {product.brand}
                              </p>
                            ) : null}
                            <h3 className="mt-1 font-serif text-xl font-medium leading-snug">
                              {name}
                            </h3>
                            <p className="mt-1 text-sm text-[#647267]">
                              {product?.unit ?? "Unit unavailable"}
                            </p>
                          </div>
                          <div className="text-right sm:hidden">
                            <p className="font-medium tabular-nums">
                              {item.lineTotal === null
                                ? "Price unavailable"
                                : formatProductPrice(item.lineTotal)}
                            </p>
                            <p className="mt-1 text-xs text-[#71806e]">
                              {item.unitPrice === null
                                ? "Unit price unavailable"
                                : `${formatProductPrice(item.unitPrice)} / ${product?.unit ?? "unit"}`}
                            </p>
                          </div>
                        </div>

                        {!item.available ? (
                          <p className="mt-3 border-l-2 border-[#a14d36] pl-3 text-sm leading-6 text-[#8a4936]">
                            {getUnavailableItemMessage(item)}
                          </p>
                        ) : null}

                        <div className="mt-4 flex flex-wrap items-center gap-4">
                          <div
                            role="group"
                            className="inline-flex h-10 items-center border border-[#cbd4c8]"
                            aria-label={`Quantity for ${name}`}
                          >
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              disabled={isBusy || !canDecrease}
                              aria-label={`Reduce ${name} quantity`}
                              onClick={() => {
                                if (!product) return;
                                void mutate(item.productId, () =>
                                  cartApi.updateItem(item.productId, {
                                    quantity: item.quantity - 1,
                                  })
                                );
                              }}
                              className="size-10 rounded-none text-[#1d4934]"
                            >
                              <Minus aria-hidden="true" className="size-4" />
                            </Button>
                            <span
                              aria-live="polite"
                              className="min-w-9 px-1 text-center text-sm tabular-nums"
                            >
                              {item.quantity}
                            </span>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              disabled={isBusy || !canIncrease}
                              aria-label={`Increase ${name} quantity`}
                              onClick={() => {
                                if (!product) return;
                                void mutate(item.productId, () =>
                                  cartApi.updateItem(item.productId, {
                                    quantity: item.quantity + 1,
                                  })
                                );
                              }}
                              className="size-10 rounded-none text-[#1d4934]"
                            >
                              <Plus aria-hidden="true" className="size-4" />
                            </Button>
                          </div>
                          <Button
                            type="button"
                            variant="ghost"
                            disabled={isBusy}
                            onClick={() => {
                              void mutate(item.productId, () =>
                                cartApi.removeItem(item.productId)
                              );
                            }}
                            className="h-10 px-2 text-sm text-[#8a4936] hover:bg-[#f5e8e1] hover:text-[#754534]"
                          >
                            <Trash2 aria-hidden="true" className="size-4" />
                            {itemBusy ? "Removing…" : "Remove"}
                          </Button>
                        </div>
                      </div>

                      <div className="hidden min-w-28 text-right sm:block">
                        <p className="font-medium tabular-nums">
                          {item.lineTotal === null
                            ? "Price unavailable"
                            : formatProductPrice(item.lineTotal)}
                        </p>
                        <p className="mt-1 text-xs text-[#71806e]">
                          {item.unitPrice === null
                            ? "Unit price unavailable"
                            : `${formatProductPrice(item.unitPrice)} / ${product?.unit ?? "unit"}`}
                        </p>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>

            <aside className="h-fit border border-[#d9dfd4] bg-[#fbfaf6] p-5 sm:p-6 lg:sticky lg:top-6">
              <p className="text-[0.66rem] font-semibold tracking-[0.18em] text-[#71806e] uppercase">
                BASKET SUMMARY
              </p>
              <h2 className="mt-2 font-serif text-2xl font-medium">
                Before checkout
              </h2>
              <div className="mt-6 flex items-baseline justify-between border-b border-[#e1e5dc] pb-4">
                <span className="text-sm text-[#647267]">Server cart subtotal</span>
                <span className="font-serif text-2xl font-semibold tabular-nums">
                  {formatProductPrice(cart.subtotal)}
                </span>
              </div>
              <p className="mt-4 text-sm leading-6 text-[#647267]">
                This is the current basket subtotal, not a final order quote.
                Delivery charges and the final total are calculated by the
                server when your order is created. Taxes are not shown because
                no tax calculation is provided.
              </p>

              {cart.hasUnavailableItems ? (
                <div
                  role="alert"
                  className="mt-5 border-l-2 border-[#a14d36] bg-[#f8eee8] p-3 text-sm leading-5 text-[#754534]"
                >
                  Resolve or remove unavailable items before checkout.
                </div>
              ) : null}

              {checkoutReady && !isBusy ? (
                <Link
                  href="/checkout"
                  className="mt-6 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-[#1d4934] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#153a29] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#47724f]"
                >
                  Proceed to checkout
                  <ArrowRight aria-hidden="true" className="size-4" />
                </Link>
              ) : (
                <Button
                  type="button"
                  disabled
                  className="mt-6 min-h-12 w-full rounded-full bg-[#aab7aa] text-sm font-semibold text-white"
                >
                  Proceed to checkout
                  <ArrowRight aria-hidden="true" className="size-4" />
                </Button>
              )}
              <Link
                href="/shop"
                className="mt-4 inline-flex min-h-10 w-full items-center justify-center text-sm font-medium text-[#53675a] underline-offset-4 hover:text-[#173d2c] hover:underline"
              >
                Add more from the shop
              </Link>
            </aside>
          </div>
        )}
      </div>
    </section>
  );
}
