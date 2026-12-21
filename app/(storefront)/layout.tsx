import type { ReactNode } from "react";
import Link from "next/link";
import { CartProvider } from "@/components/storefront/CartProvider";
import { StorefrontHeader } from "@/components/storefront/StorefrontHeader";

export default function StorefrontLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <CartProvider>
      <div className="flex min-h-screen flex-col bg-[#f5f3eb] text-[#213b2b]">
        <StorefrontHeader />
        <main className="flex-1">{children}</main>
        <footer className="border-t border-[#d9dfd4] bg-[#eeefe7]">
          <div className="mx-auto flex max-w-[1440px] flex-col gap-3 px-5 py-6 text-xs text-[#68766a] sm:flex-row sm:items-center sm:justify-between sm:px-8 lg:px-12">
            <Link
              href="/"
              className="font-serif text-base font-semibold tracking-[-0.03em] text-[#234632]"
            >
              GreenBasket
            </Link>
            <p>Browse the live GreenBasket product catalogue.</p>
            <Link
              href="/shop"
              className="w-fit underline-offset-4 hover:text-[#234632] hover:underline"
            >
              Continue shopping
            </Link>
          </div>
        </footer>
      </div>
    </CartProvider>
  );
}
