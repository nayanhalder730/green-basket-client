"use client";

import { ShieldCheck } from "lucide-react";
import { AuthShell } from "@/components/auth/AuthShell";
import { useAuth } from "@/components/providers/AuthProvider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

/**
 * Shown when session verification failed for a temporary network or server
 * reason. This is not a logout: the user is not redirected to the login page
 * and can retry server verification.
 */
export function SessionRecovery() {
  const { sessionError, restoreSession } = useAuth();

  return (
    <AuthShell>
      <Card className="gap-0">
        <CardHeader className="gap-3 pb-6">
          <Badge
            variant="secondary"
            className="w-fit bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300"
          >
            SESSION CHECK UNAVAILABLE
          </Badge>
          <CardTitle className="text-2xl">
            We couldn&apos;t verify your session
          </CardTitle>
          <CardDescription>
            {sessionError ??
              "GreenBasket could not reach the server right now. You have not been signed out."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div
            role="alert"
            className="flex flex-col items-center gap-4 rounded-lg bg-muted/50 px-4 py-6 text-center"
          >
            <ShieldCheck className="size-8 text-emerald-600" aria-hidden="true" />
            <p className="text-sm text-muted-foreground">
              This is usually temporary. Check your connection and try again —
              your session has not been signed out.
            </p>
            <Button
              type="button"
              size="lg"
              onClick={() => void restoreSession()}
              className="h-10 w-full max-w-xs bg-emerald-600 text-white hover:bg-emerald-700"
            >
              Try again
            </Button>
          </div>
        </CardContent>
      </Card>
    </AuthShell>
  );
}
