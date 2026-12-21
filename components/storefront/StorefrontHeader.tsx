"use client";

import Link from "next/link";
import { useState } from "react";
import {
  ArrowRight,
  Menu,
  ShoppingBasket,
  Sprout,
  X,
} from "lucide-react";
import { useAuth } from "@/components/providers/AuthProvider";
import { useCart } from "@/components/storefront/CartProvider";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetClose,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { getDashboardPath } from "@/lib/auth-roles";
import { formatProductPrice } from "@/lib/catalog-utils";
import { canProceedToCheckout } from "@/lib/cart-utils";

export function StorefrontHeader() {
  const { status, user } = useAuth();
  const { cart, status: cartStatus, error: cartError, refresh } = useCart();
  const [mobileOpen, setMobileOpen] = useState(false);
  const itemCount =
    status === "authenticated" && user?.role === "customer"
      ? cart?.itemCount ?? 0
      : 0;

  const navLinks = (
    <>
      <Link
        href="/"
        onClick={() => setMobileOpen(false)}
        className="text-sm text-[#42574a] transition-colors hover:text-[#173d2c]"
      >
        Home
      </Link>
      <Link
        href="/shop"
        onClick={() => setMobileOpen(false)}
        className="text-sm font-semibold text-[#173d2c]"
        aria-current="page"
      >
        Shop
      </Link>
    </>
  );

  return (
    <header className="relative z-20 border-b border-[#d9dfd4] bg-[#faf9f4] text-[#183b2b]">
      <div className="mx-auto flex min-h-[76px] max-w-[1440px] items-center justify-between gap-5 px-5 sm:px-8 lg:px-12">
        <Link
          href="/"
          className="flex min-w-0 items-center gap-2.5 rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#47724f]"
          aria-label="GreenBasket home"
        >
          <span className="flex size-10 items-center justify-center rounded-full bg-[#1d4934] text-[#f3ead4]">
            <Sprout aria-hidden="true" className="size-5" />
          </span>
          <span className="font-serif text-[1.4rem] font-semibold tracking-[-0.04em]">
            GreenBasket
          </span>
        </Link>

        <nav aria-label="Main navigation" className="hidden items-center gap-9 md:flex">
          {navLinks}
        </nav>

        <div className="hidden items-center gap-3 md:flex">
          {status === "authenticated" && user ? (
            <Link
              href={getDashboardPath(user.role)}
              className="max-w-40 truncate px-2 py-2 text-sm text-[#42574a] hover:text-[#173d2c]"
            >
              {user.name}
            </Link>
          ) : status === "loading" ? (
            <span className="px-2 py-2 text-sm text-[#68786d]" aria-live="polite">
              Account
            </span>
          ) : (
            <>
              <Link
                href="/login"
                className="px-2 py-2 text-sm font-medium text-[#42574a] hover:text-[#173d2c]"
              >
                Sign in
              </Link>
              <Link
                href="/register"
                className="px-2 py-2 text-sm font-medium text-[#42574a] hover:text-[#173d2c]"
              >
                Create account
              </Link>
            </>
          )}
          <CartSheet
            itemCount={itemCount}
            cart={cart}
            status={cartStatus}
            error={cartError}
            refresh={refresh}
          />
        </div>

        <div className="flex items-center gap-2 md:hidden">
          <CartSheet
            itemCount={itemCount}
            cart={cart}
            status={cartStatus}
            error={cartError}
            refresh={refresh}
          />
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label={mobileOpen ? "Close navigation" : "Open navigation"}
            aria-expanded={mobileOpen}
            aria-controls="storefront-mobile-navigation"
            onClick={() => setMobileOpen((open) => !open)}
            className="size-10 border-[#d9dfd4] bg-transparent text-[#173d2c]"
          >
            {mobileOpen ? (
              <X aria-hidden="true" className="size-5" />
            ) : (
              <Menu aria-hidden="true" className="size-5" />
            )}
          </Button>
        </div>
      </div>

      {mobileOpen ? (
        <nav
          id="storefront-mobile-navigation"
          aria-label="Mobile navigation"
          className="grid gap-1 border-t border-[#e5e7df] bg-[#faf9f4] px-5 py-4 md:hidden"
        >
          <div className="grid gap-4 py-2">{navLinks}</div>
          {status === "authenticated" && user ? (
            <Link
              href={getDashboardPath(user.role)}
              onClick={() => setMobileOpen(false)}
              className="border-t border-[#e5e7df] py-3 text-sm text-[#42574a]"
            >
              Account · {user.name}
            </Link>
          ) : (
            <div className="flex gap-5 border-t border-[#e5e7df] pt-3">
              <Link
                href="/login"
                onClick={() => setMobileOpen(false)}
                className="text-sm font-medium text-[#173d2c]"
              >
                Sign in
              </Link>
              <Link
                href="/register"
                onClick={() => setMobileOpen(false)}
                className="text-sm font-medium text-[#173d2c]"
              >
                Create account
              </Link>
            </div>
          )}
        </nav>
      ) : null}
    </header>
  );
}

function CartSheet({
  itemCount,
  cart,
  status,
  error,
  refresh,
}: {
  itemCount: number;
  cart: ReturnType<typeof useCart>["cart"];
  status: ReturnType<typeof useCart>["status"];
  error: ReturnType<typeof useCart>["error"];
  refresh: ReturnType<typeof useCart>["refresh"];
}) {
  const { status: authStatus, user } = useAuth();
  const isCustomer =
    authStatus === "authenticated" && user?.role === "customer";

  return (
    <Sheet>
      <SheetTrigger
        aria-label={`Basket, ${itemCount} ${itemCount === 1 ? "item" : "items"}`}
        className="inline-flex h-10 items-center gap-2 rounded-full border border-[#d1dacd] px-3 text-sm font-medium text-[#173d2c] transition-colors hover:bg-[#edf1e8] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#47724f]"
      >
        <ShoppingBasket aria-hidden="true" className="size-[18px]" />
        <span className="hidden sm:inline">Basket</span>
        <span className="flex min-w-5 items-center justify-center rounded-full bg-[#dfe9d7] px-1.5 py-0.5 text-xs tabular-nums">
          {itemCount}
        </span>
      </SheetTrigger>
      <SheetContent
        side="right"
        className="w-full border-[#d9dfd4] bg-[#faf9f4] p-0 text-[#183b2b] sm:max-w-md"
      >
        <SheetHeader className="border-b border-[#e1e5dc] px-6 py-6">
          <p className="text-[0.68rem] font-semibold tracking-[0.2em] text-[#71806e] uppercase">
            Your selection
          </p>
          <SheetTitle className="font-serif text-2xl font-semibold">
            Your basket
          </SheetTitle>
          <SheetDescription className="text-[#647267]">
            Items are kept together by store.
          </SheetDescription>
        </SheetHeader>

        <div className="flex min-h-0 flex-1 flex-col px-6 py-5">
          {!isCustomer ? (
            <div className="my-auto py-12 text-center">
              <ShoppingBasket className="mx-auto mb-4 size-8 text-[#7c8b79]" aria-hidden="true" />
              <p className="font-serif text-xl font-medium">A basket, just for you</p>
              <p className="mx-auto mt-2 max-w-xs text-sm leading-6 text-[#647267]">
                {authStatus === "authenticated"
                  ? "Basket access is available to customer accounts."
                  : "Sign in with a customer account to see and add your groceries."}
              </p>
              {authStatus === "authenticated" && user ? (
                <Link
                  href={getDashboardPath(user.role)}
                  className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-[#1d4934] underline-offset-4 hover:underline"
                >
                  Return to your account
                  <ArrowRight aria-hidden="true" className="size-4" />
                </Link>
              ) : (
                <Link
                  href="/login"
                  className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-[#1d4934] underline-offset-4 hover:underline"
                >
                  Sign in <ArrowRight aria-hidden="true" className="size-4" />
                </Link>
              )}
            </div>
          ) : status === "loading" ? (
            <div className="my-auto text-center text-sm text-[#647267]" aria-live="polite">
              Loading your basket…
            </div>
          ) : status === "error" ? (
            <div className="my-auto rounded-lg border border-[#e4c9bd] bg-[#fff7f2] p-5 text-sm text-[#754534]">
              <p role="alert">{error}</p>
              <Button
                type="button"
                variant="outline"
                className="mt-4 border-[#c6a99c] bg-transparent"
                onClick={refresh}
              >
                Try again
              </Button>
            </div>
          ) : !cart?.items.length ? (
            <div className="my-auto py-12 text-center">
              <p className="font-serif text-xl font-medium">Your basket is empty</p>
              <p className="mt-2 text-sm text-[#647267]">
                Find something good for the table.
              </p>
              <Link
                href="/shop"
                className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-[#1d4934] underline-offset-4 hover:underline"
              >
                Browse the shop <ArrowRight aria-hidden="true" className="size-4" />
              </Link>
            </div>
          ) : (
            <>
              <p className="mb-4 text-xs tracking-wide text-[#71806e] uppercase">
                {cart.store?.name ? `${cart.store.name} · ` : ""}
                {cart.itemCount}{" "}
                {cart.itemCount === 1 ? "item" : "items"}
              </p>
              <ul className="divide-y divide-[#e2e5dc] overflow-y-auto">
                {cart.items.map((item) => (
                  <li
                    key={item.productId}
                    className="flex items-start justify-between gap-4 py-4"
                  >
                    <div className="min-w-0">
                      <p className="font-medium text-[#1d3929]">
                        {item.product?.name ?? "Product unavailable"}
                      </p>
                      <p className="mt-1 text-sm text-[#647267]">
                        Qty {item.quantity}
                        {item.product?.unit ? ` · ${item.product.unit}` : ""}
                      </p>
                      {!item.available ? (
                        <p className="mt-1 text-xs text-[#a14d36]">
                          This item is no longer available.
                        </p>
                      ) : null}
                    </div>
                    <span className="shrink-0 text-sm font-medium tabular-nums">
                      {item.lineTotal === null
                        ? "Price unavailable"
                        : formatProductPrice(item.lineTotal)}
                    </span>
                  </li>
                ))}
              </ul>
              <div className="mt-auto border-t border-[#e1e5dc] pt-5">
                <div className="flex items-baseline justify-between">
                  <span className="text-sm text-[#647267]">Subtotal</span>
                  <span className="font-serif text-xl font-semibold tabular-nums">
                    {formatProductPrice(cart.subtotal)}
                  </span>
                </div>
                <p className="mt-2 text-xs leading-5 text-[#71806e]">
                  The server calculates delivery and the final order total when
                  your order is created. This subtotal is not a final quote.
                </p>
                <div className="mt-5 grid gap-2">
                  <SheetClose
                    render={
                      <Link
                        href="/cart"
                        className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full border border-[#cbd4c8] px-5 text-sm font-semibold text-[#1d4934] transition-colors hover:bg-[#edf1e8] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#47724f]"
                      />
                    }
                  >
                    View full basket
                    <ArrowRight aria-hidden="true" className="size-4" />
                  </SheetClose>
                  {canProceedToCheckout(cart) ? (
                    <SheetClose
                      render={
                        <Link
                          href="/checkout"
                          className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-[#1d4934] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#153a29] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#47724f]"
                        />
                      }
                    >
                      Proceed to checkout
                      <ArrowRight aria-hidden="true" className="size-4" />
                    </SheetClose>
                  ) : cart.hasUnavailableItems ? (
                    <p className="text-xs leading-5 text-[#8a4936]">
                      Resolve unavailable items in your basket before checkout.
                    </p>
                  ) : null}
                  <SheetClose
                    render={
                      <Link
                        href="/shop"
                        className="inline-flex min-h-10 w-full items-center justify-center gap-2 text-sm font-semibold text-[#53675a] transition-colors hover:text-[#173d2c]"
                      />
                    }
                  >
                    Continue shopping
                    <ArrowRight aria-hidden="true" className="size-4" />
                  </SheetClose>
                </div>
              </div>
            </>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
