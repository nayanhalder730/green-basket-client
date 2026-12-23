"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { usePathname } from "next/navigation";
import { LoaderCircle, LogOut, Menu, ShoppingBasket, TriangleAlert } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/components/providers/AuthProvider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  createLogoutController,
  type LogoutController,
} from "@/lib/auth-logout";
import { getDashboardPath, getRoleLabel } from "@/lib/auth-roles";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";

function getInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "?";
  const first = parts[0]?.[0] ?? "";
  const last = parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? "") : "";
  return `${first}${last}`.toUpperCase();
}

/**
 * Shared dashboard header: role-aware navigation, the signed-in profile, and a
 * Sign out action that uses the existing AuthProvider logout flow.
 */
export function DashboardHeader({ mobileNavigation }: { mobileNavigation: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [menuState, setMenuState] = useState({ pathname, open: false });
  const menuOpen = menuState.pathname === pathname && menuState.open;
  const { user, logout } = useAuth();
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState<string | null>(null);

  const [logoutController] = useState<LogoutController>(() =>
    createLogoutController({
      logout,
      onStart: () => {
        setIsLoggingOut(true);
        setLogoutError(null);
      },
      onSuccess: () => {
        toast.success("You have been signed out.");
        router.replace("/login");
      },
      onError: (message) => {
        setLogoutError(message);
        toast.error(message);
      },
      onSettled: () => {
        setIsLoggingOut(false);
      },
    })
  );

  const dashboardPath = user ? getDashboardPath(user.role) : "/dashboard";

  function handleLogout() {
    void logoutController.logout();
  }

  return (
    <header className="sticky top-0 z-40 border-b border-[#e1e6dd] bg-white/95 backdrop-blur supports-[backdrop-filter]:bg-white/90">
      <div className="flex w-full items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <Sheet
            open={menuOpen}
            onOpenChange={(open) => setMenuState({ pathname, open })}
          >
            <SheetTrigger render={<Button type="button" variant="outline" size="icon" className="lg:hidden" aria-label="Open dashboard navigation" />}>
              <Menu className="size-4" aria-hidden="true" />
            </SheetTrigger>
            <SheetContent side="left" className="w-[min(20rem,85vw)] p-4 lg:hidden">
              <SheetHeader className="px-2 pb-3"><SheetTitle>Dashboard menu</SheetTitle></SheetHeader>
              {mobileNavigation}
            </SheetContent>
          </Sheet>
          <Link
            href={dashboardPath}
            className="flex items-center gap-2.5 rounded-lg"
            aria-label="GreenBasket dashboard"
          >
            <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white">
              <ShoppingBasket className="size-4" aria-hidden="true" />
            </span>
            <span className="font-heading text-lg font-semibold tracking-tight">
              Green<span className="text-emerald-600 dark:text-emerald-400">Basket</span>
            </span>
          </Link>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 sm:gap-3">
          {user ? (
            <div className="flex min-w-0 items-center gap-2.5">
              <span
                aria-hidden="true"
                className="flex size-9 shrink-0 items-center justify-center rounded-full bg-emerald-600/10 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-600/20 dark:text-emerald-300"
              >
                {getInitials(user.name)}
              </span>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <p className="max-w-[9rem] truncate text-sm font-medium sm:max-w-[14rem]">
                    {user.name}
                  </p>
                  <Badge
                    variant="secondary"
                    className="bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300"
                  >
                    {getRoleLabel(user.role)}
                  </Badge>
                </div>
                <p className="max-w-[11rem] truncate text-xs text-muted-foreground sm:max-w-[16rem]">
                  {user.email}
                </p>
              </div>
            </div>
          ) : null}

          <Button
            type="button"
            variant="outline"
            size="lg"
            onClick={handleLogout}
            disabled={isLoggingOut}
            aria-busy={isLoggingOut}
            className="h-9 gap-2"
          >
            {isLoggingOut ? (
              <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
            ) : (
              <LogOut className="size-4" aria-hidden="true" />
            )}
            {isLoggingOut ? "Signing out…" : "Sign out"}
          </Button>
        </div>
      </div>

      {logoutError ? (
        <div className="border-t border-destructive/20 bg-destructive/5">
          <div className="mx-auto flex w-full max-w-6xl items-start gap-2 px-4 py-2.5 text-sm text-destructive sm:px-6">
            <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <p role="alert">{logoutError}</p>
          </div>
        </div>
      ) : null}
    </header>
  );
}
