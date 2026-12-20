"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import {
  ArrowLeft,
  CircleCheck,
  LoaderCircle,
  ShieldCheck,
  TriangleAlert,
} from "lucide-react";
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
import { getDashboardPath } from "@/lib/auth-roles";
import type { PublicUser } from "@/lib/auth-types";

type CallbackState = "checking" | "success" | "error";

export default function AuthCallbackPage() {
  const router = useRouter();
  const { status, user, restoreSession } = useAuth();
  const [state, setState] = useState<CallbackState>("checking");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const handled = useRef(false);

  useEffect(() => {
    // The provider's own mount check already calls restoreSession(). Waiting for
    // its result avoids a second /api/auth/me request on the happy path and
    // prevents redirect loops if status changes again.
    if (handled.current || status === "loading") return;
    handled.current = true;

    function succeed(authenticatedUser: PublicUser) {
      setState("success");
      toast.success("Signed in with Google. Welcome to GreenBasket!");
      router.replace(getDashboardPath(authenticatedUser.role));
    }

    if (status === "authenticated" && user) {
      succeed(user);
      return;
    }

    // No session was found — verify once more through the provider in case the
    // first request failed temporarily (e.g. a short network outage).
    void restoreSession().then((restored) => {
      if (restored) {
        succeed(restored);
      } else {
        setState("error");
        setErrorMessage(
          "We couldn't confirm your Google sign-in. Please try again or use your email and password."
        );
      }
    });
  }, [status, user, restoreSession, router]);

  const copy =
    state === "success"
      ? {
          title: "You're signed in",
          description: "Taking you to GreenBasket…",
        }
      : state === "error"
        ? {
            title: "Sign-in couldn't be completed",
            description: "You can try again without losing your basket.",
          }
        : {
            title: "Completing your sign-in",
            description: "Verifying your secure session…",
          };

  return (
    <AuthShell>
      <Card className="animate-in fade-in-0 slide-in-from-bottom-3 gap-0 duration-300">
        <CardHeader className="gap-3 pb-6">
          <Badge
            variant="secondary"
            className="w-fit bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300"
          >
            SECURE SIGN-IN
          </Badge>
          <CardTitle className="text-2xl">{copy.title}</CardTitle>
          <CardDescription>{copy.description}</CardDescription>
        </CardHeader>

        <CardContent>
          {state === "checking" ? (
            <div
              role="status"
              aria-live="polite"
              className="flex flex-col items-center gap-4 py-8 text-center"
            >
              <LoaderCircle
                className="size-8 animate-spin text-emerald-600"
                aria-hidden="true"
              />
              <div>
                <p className="font-heading text-sm font-medium">
                  Checking your Google sign-in
                </p>
                <p className="mt-1 text-sm text-muted-foreground">
                  This usually takes just a moment.
                </p>
              </div>
            </div>
          ) : null}

          {state === "success" ? (
            <div
              role="status"
              aria-live="polite"
              className="flex flex-col items-center gap-4 py-8 text-center"
            >
              <CircleCheck className="size-8 text-emerald-600" aria-hidden="true" />
              <p className="text-sm text-muted-foreground">
                Your session is ready. Redirecting now…
              </p>
            </div>
          ) : null}

          {state === "error" ? (
            <div className="flex flex-col items-center gap-4 py-6 text-center">
              <TriangleAlert
                className="size-8 text-destructive"
                aria-hidden="true"
              />
              <p role="alert" className="text-sm text-muted-foreground">
                {errorMessage}
              </p>
              <Button
                type="button"
                size="lg"
                className="h-11 w-full bg-emerald-600 text-white hover:bg-emerald-700"
                onClick={() => router.push("/login")}
              >
                <ArrowLeft className="size-4" aria-hidden="true" />
                Back to sign in
              </Button>
            </div>
          ) : null}

          <p className="mt-6 flex items-center justify-center gap-1.5 text-center text-xs text-muted-foreground">
            <ShieldCheck className="size-3.5 text-emerald-600" aria-hidden="true" />
            Your session is protected by HTTP-only cookies.
          </p>
        </CardContent>
      </Card>
    </AuthShell>
  );
}
