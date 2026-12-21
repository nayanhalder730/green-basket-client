"use client";

import { useSearchParams } from "next/navigation";
import { ShopExperience } from "@/components/storefront/ShopExperience";
import { parseShopQuery } from "@/lib/catalog-utils";

export function ShopPageContent() {
  const searchParams = useSearchParams();
  const serializedParams = searchParams.toString();
  const query = parseShopQuery(new URLSearchParams(serializedParams));

  return <ShopExperience key={serializedParams} query={query} />;
}
