"use client";

import { usePathname, useSearchParams } from "next/navigation";
import type { ReactNode } from "react";
import { RoleGuard } from "@/components/auth/RoleGuard";
import { CUSTOMER_ONLY } from "@/lib/auth-roles";

export function CustomerRouteGuard({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const query = searchParams.toString();
  const currentPath = query ? `${pathname}?${query}` : pathname;

  return (
    <RoleGuard allow={CUSTOMER_ONLY} currentPath={currentPath}>
      {children}
    </RoleGuard>
  );
}
