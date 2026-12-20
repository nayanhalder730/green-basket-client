import type { ReactNode } from "react";
import { DashboardShell } from "@/components/auth/DashboardShell";
import { RoleGuard } from "@/components/auth/RoleGuard";
import { ADMIN_DASHBOARD, ADMIN_ONLY } from "@/lib/auth-roles";

export default function AdminDashboardLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <RoleGuard allow={ADMIN_ONLY} currentPath={ADMIN_DASHBOARD}>
      <DashboardShell>{children}</DashboardShell>
    </RoleGuard>
  );
}
