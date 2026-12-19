import type { ReactNode } from "react";
import { RoleGuard } from "@/components/auth/RoleGuard";
import { CUSTOMER_DASHBOARD, CUSTOMER_ONLY } from "@/lib/auth-roles";

export default function CustomerDashboardLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <RoleGuard allow={CUSTOMER_ONLY} currentPath={CUSTOMER_DASHBOARD}>
      {children}
    </RoleGuard>
  );
}
