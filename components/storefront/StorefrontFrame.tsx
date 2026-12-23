"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import { StorefrontAssistant } from "@/components/storefront/StorefrontAssistant";

export function StorefrontFrame({
  children,
  footer,
}: {
  children: ReactNode;
  footer: ReactNode;
}) {
  const pathname = usePathname();
  const productDetailPage = /^\/products\/[^/]+$/.test(pathname);

  return (
    <div className="flex min-h-screen flex-col bg-[#f5f3eb] text-[#213b2b]">
      {children}
      {!productDetailPage ? <>{footer}<StorefrontAssistant /></> : null}
    </div>
  );
}
