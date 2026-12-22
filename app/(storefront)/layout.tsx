import type { ReactNode } from "react";
import { CartProvider } from "@/components/storefront/CartProvider";
import { StorefrontAssistant } from "@/components/storefront/StorefrontAssistant";
import { StorefrontFooter } from "@/components/storefront/StorefrontFooter";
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
        <StorefrontFooter />
        <StorefrontAssistant />
      </div>
    </CartProvider>
  );
}
