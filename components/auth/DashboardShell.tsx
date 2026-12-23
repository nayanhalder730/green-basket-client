import type { ReactNode } from "react";
import { DashboardHeader } from "@/components/auth/DashboardHeader";
import { Separator } from "@/components/ui/separator";

/** Shared responsive dashboard frame with persistent desktop navigation. */
export function DashboardShell({ children, sidebar }: { children: ReactNode; sidebar: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-1 flex-col bg-[#f7f8f4] text-[#202920]">
      <DashboardHeader mobileNavigation={sidebar} />
      <div className="flex min-h-0 flex-1">
        <aside className="sticky top-[61px] hidden h-[calc(100dvh-61px)] w-64 shrink-0 flex-col border-r border-[#e1e6dd] bg-white px-4 py-6 lg:flex">
          <div className="mb-5 px-3 text-xs font-semibold uppercase tracking-[0.14em] text-[#788477]">Workspace</div>
          {sidebar}
        </aside>
        <Separator orientation="vertical" className="hidden lg:block" />
        <main className="min-w-0 flex-1 overflow-x-hidden px-4 py-6 sm:px-6 lg:px-9 lg:py-8">{children}</main>
      </div>
    </div>
  );
}
