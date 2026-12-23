import type { ReactNode } from "react";
import { CartProvider } from "@/components/storefront/CartProvider";
import { StorefrontFooter } from "@/components/storefront/StorefrontFooter";
import { StorefrontHeader } from "@/components/storefront/StorefrontHeader";
import { StorefrontFrame } from "@/components/storefront/StorefrontFrame";

export default function StorefrontLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <CartProvider>
      <StorefrontFrame footer={<StorefrontFooter />}>
        <StorefrontHeader />
        <main className="min-h-0 flex-1">{children}</main>
      </StorefrontFrame>
    </CartProvider>
  );
}
