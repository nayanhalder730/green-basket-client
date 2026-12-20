"use client";

import { useEffect, useRef } from "react";
import type { ReactNode } from "react";
import { useRouter } from "next/navigation";
import { LoaderCircle, ShieldCheck } from "lucide-react";
import { AuthShell } from "@/components/auth/AuthShell";
import { SessionRecovery } from "@/components/auth/SessionRecovery";
import { useAuth } from "@/components/providers/AuthProvider";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { UserRole } from "@/lib/auth-types";
import {
  getDashboardPath,
  isRoleAllowed,
  sanitizeRedirectPath,
} from "@/lib/auth-roles";

interface RoleGuardProps {
  allow: readonly UserRole[];
  currentPath: string;
  children: ReactNode;
}

export function AccessLoading() {
  return (
    <AuthShell>
      <Card className="gap-0">
        <CardHeader className="gap-3 pb-6">
          <Badge
            variant="secondary"
            className="w-fit bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300"
          >
            SECURE AREA
          </Badge>
          <CardTitle className="text-2xl">Checking your access</CardTitle>
          <CardDescription>
            Please wait while we verify your session and role.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div
            role="status"
            aria-live="polite"
            className="flex flex-col items-center gap-4 py-8 text-center"
          >
            <LoaderCircle
              className="size-8 animate-spin text-emerald-600"
              aria-hidden="true"
            />
            <p className="text-sm text-muted-foreground">
              This usually takes just a moment.
            </p>
            <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <ShieldCheck className="size-3.5 text-emerald-600" aria-hidden="true" />
              Your session is protected by HTTP-only cookies.
            </p>
          </div>
        </CardContent>
      </Card>
    </AuthShell>
  );
}

/** Client-side guard: no protected UI is rendered until the role is verified. */
export function RoleGuard({ allow, currentPath, children }: RoleGuardProps) {
  const { status, user } = useAuth();
  const router = useRouter();
  const wasAuthenticated = useRef(false);
  const allowed =
    status === "authenticated" && user !== null && isRoleAllowed(user.role, allow);

  useEffect(() => {
    if (status === "loading" || status === "error") return;

    if (status === "unauthenticated" || !user) {
      // After a confirmed sign-out, go straight to the login page. Only a
      // direct unauthenticated visit needs the intended destination preserved.
      if (wasAuthenticated.current) {
        router.replace("/login");
        return;
      }
      const destination = sanitizeRedirectPath(currentPath) ?? "/dashboard";
      router.replace(`/login?next=${encodeURIComponent(destination)}`);
      return;
    }

    wasAuthenticated.current = true;

    if (!isRoleAllowed(user.role, allow)) {
      router.replace(getDashboardPath(user.role));
    }
  }, [status, user, allow, currentPath, router]);

  if (status === "error") return <SessionRecovery />;
  if (!allowed) return <AccessLoading />;
  return <>{children}</>;
}
