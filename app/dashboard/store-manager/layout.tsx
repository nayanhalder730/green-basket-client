import type { ReactNode } from "react";
import { DashboardShell } from "@/components/auth/DashboardShell";
import { RoleGuard } from "@/components/auth/RoleGuard";
import { STORE_MANAGER_DASHBOARD, STORE_MANAGER_ONLY } from "@/lib/auth-roles";

export default function StoreManagerDashboardLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <RoleGuard allow={STORE_MANAGER_ONLY} currentPath={STORE_MANAGER_DASHBOARD}>
      <DashboardShell>{children}</DashboardShell>
    </RoleGuard>
  );
}
