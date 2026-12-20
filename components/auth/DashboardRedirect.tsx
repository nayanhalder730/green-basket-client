"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { AccessLoading } from "@/components/auth/RoleGuard";
import { SessionRecovery } from "@/components/auth/SessionRecovery";
import { useAuth } from "@/components/providers/AuthProvider";
import { getDashboardPath } from "@/lib/auth-roles";

/** Sends a signed-in visitor to their own dashboard, or to login. */
export function DashboardRedirect() {
  const { status, user } = useAuth();
  const router = useRouter();
  const handled = useRef(false);

  useEffect(() => {
    if (handled.current || status === "loading" || status === "error") return;
    handled.current = true;

    if (status === "unauthenticated" || !user) {
      router.replace("/login?next=%2Fdashboard");
      return;
    }
    router.replace(getDashboardPath(user.role));
  }, [status, user, router]);

  if (status === "error") return <SessionRecovery />;
  return <AccessLoading />;
}
