import { Suspense } from "react";
import type { Metadata } from "next";
import { ShopPageContent } from "@/components/storefront/ShopPageContent";

export const metadata: Metadata = {
  title: "Shop | GreenBasket",
  description: "Browse the live GreenBasket product catalogue.",
};

export default function ShopPage() {
  return (
    <Suspense fallback={<ShopLoading />}>
      <ShopPageContent />
    </Suspense>
  );
}

function ShopLoading() {
  return (
    <div className="mx-auto max-w-[1440px] px-5 py-16 sm:px-8 lg:px-12">
      <div className="h-3 w-28 animate-pulse bg-[#dfe4d9]" />
      <div className="mt-5 h-20 max-w-2xl animate-pulse bg-[#dfe4d9]" />
      <div className="mt-12 grid grid-cols-2 gap-5 sm:grid-cols-3 lg:grid-cols-4">
        {Array.from({ length: 8 }, (_, index) => (
          <div
            key={index}
            className="aspect-[4/4.65] animate-pulse bg-[#e6e8dd]"
          />
        ))}
      </div>
    </div>
  );
}
