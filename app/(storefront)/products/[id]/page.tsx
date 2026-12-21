import { Suspense } from "react";
import type { Metadata } from "next";
import { ProductDetailExperience } from "@/components/storefront/ProductDetailExperience";

export const metadata: Metadata = {
  title: "Product details | GreenBasket",
  description: "Product details from the GreenBasket live catalogue.",
};

export default async function ProductDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<ProductDetailLoading />}>
      <ProductDetailContent params={params} />
    </Suspense>
  );
}

async function ProductDetailContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <ProductDetailExperience key={id} productId={id} />;
}

function ProductDetailLoading() {
  return (
    <div className="mx-auto grid max-w-[1440px] gap-8 px-5 py-10 sm:px-8 lg:grid-cols-2 lg:gap-14 lg:px-12">
      <div className="aspect-square animate-pulse bg-[#e6e8dd]" />
      <div className="space-y-5 py-4" aria-label="Loading product details">
        <div className="h-3 w-28 animate-pulse bg-[#e0e4db]" />
        <div className="h-14 w-3/4 animate-pulse bg-[#e0e4db]" />
        <div className="h-9 w-40 animate-pulse bg-[#e0e4db]" />
      </div>
    </div>
  );
}
