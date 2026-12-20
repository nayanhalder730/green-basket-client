import type { ReactNode } from "react";
import { DashboardHeader } from "@/components/auth/DashboardHeader";

/** Shared dashboard chrome: the role-aware header above the page content. */
export function DashboardShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-1 flex-col bg-background">
      <DashboardHeader />
      <div className="flex flex-1 flex-col">{children}</div>
    </div>
  );
}
